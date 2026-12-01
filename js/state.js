/* Pythagora — application state, history (undo/redo), persistence and the derived chord. */
'use strict';

const Store = (() => {
  const STORAGE_KEY = 'pythagora.v1';

  const DEFAULTS = {
    params: {
      fundId: 'C',
      octave: 2,
      fundamentalHz: Theory.midiToFreq(36),
      fundSource: 'note', // 'note' | 'hz' — which control last defined the fundamental
      series: 'harmonic',
      first: 1,
      last: 16,
      stretch: 1,
      exponent: 1,
      addHz: 0,
      a4: 440,
      quantize: 'quarter',
      spelling: 'auto',
      filter: 'all',
    },
    edits: {}, // partial number → { shift (semitones), muted, gain }
    extras: [], // notes added by hand: { id, midi, muted, gain }
    view: { showNumbers: true, showCents: true, showMuted: true, showNaturals: false, colorFamilies: true },
    sound: { instrument: 'bowed', tuning: 'notated', balance: 'natural', volume: 0.8, reverb: 0.3, arpRate: 7 },
    exportOpts: { layout: 'grand', annotate: true },
  };

  const clone = (o) => JSON.parse(JSON.stringify(o));

  function merge(base, over) {
    if (!over || typeof over !== 'object') return base;
    for (const k of Object.keys(base)) {
      if (!(k in over)) continue;
      const b = base[k];
      if (b && typeof b === 'object' && !Array.isArray(b) && Object.keys(b).length) base[k] = merge(b, over[k]);
      else base[k] = over[k];
    }
    return base;
  }

  function fromHash() {
    const m = location.hash.match(/s=([A-Za-z0-9_-]+)/);
    if (!m) return null;
    try {
      const json = decodeURIComponent(escape(atob(m[1].replace(/-/g, '+').replace(/_/g, '/'))));
      return JSON.parse(json);
    } catch (e) { return null; }
  }

  function fromStorage() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'); } catch (e) { return null; }
  }

  let state = merge(clone(DEFAULTS), fromHash() || fromStorage());
  const ui = { selected: null, hover: null, dragging: null };
  const listeners = new Set();
  const undoStack = [];
  const redoStack = [];
  let lastCoalesce = null;
  let lastCoalesceTime = 0;
  let chord = null;
  let scheduled = false;
  let saveTimer = null;

  function snapshot() { return JSON.stringify({ params: state.params, edits: state.edits, extras: state.extras }); }

  function pushHistory(coalesce) {
    const now = Date.now();
    if (coalesce && coalesce === lastCoalesce && now - lastCoalesceTime < 1500) {
      lastCoalesceTime = now;
      return;
    }
    lastCoalesce = coalesce || null;
    lastCoalesceTime = now;
    undoStack.push(snapshot());
    if (undoStack.length > 200) undoStack.shift();
    redoStack.length = 0;
  }

  function restore(snap) {
    const s = JSON.parse(snap);
    state.params = s.params;
    state.edits = s.edits;
    state.extras = s.extras;
    lastCoalesce = null;
    changed();
  }

  function changed() {
    chord = null;
    if (!scheduled) {
      scheduled = true;
      requestAnimationFrame(() => {
        scheduled = false;
        const c = getChord();
        listeners.forEach((fn) => fn(state, c, ui));
      });
    }
    clearTimeout(saveTimer);
    saveTimer = setTimeout(save, 400);
  }

  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { /* private mode */ }
  }

  /* ---------- derived chord ---------- */

  function weightFor(n, balance) {
    if (!n) return 0.5;
    if (balance === 'equal') return 1;
    if (balance === 'soft') return 1 / Math.sqrt(n);
    return 1 / n;
  }

  function deriveChord() {
    const p = state.params;
    const ctx = Theory.spellingContext(p);
    const centsMode = p.quantize === 'cents';
    const step = Theory.gridStep(p.quantize);
    const filter = Theory.FILTERS[p.filter] || Theory.FILTERS.all;
    const series = Theory.computeSeries(p);
    const clampM = (m) => Math.min(Theory.MAX_MIDI, Math.max(Theory.MIN_MIDI, m));
    const notes = [];
    const outOfRange = [];
    const balance = state.sound.balance;

    for (const s of series) {
      if (!s.valid) { outOfRange.push(s); continue; }
      const e = state.edits[s.n] || {};
      const shift = e.shift || 0;
      const base = centsMode ? s.midi : Theory.snap(s.midi, step);
      let target = clampM(base + shift);
      if (!centsMode) target = Theory.snap(target, step);
      const staffMidi = centsMode ? Math.round(target) : target;
      const octShift = 12 * Math.round(shift / 12);
      const pureMidi = s.midi + shift;
      const writtenCents = (target - staffMidi) * 100;
      const pureDev = (s.midi + octShift - target) * 100;
      notes.push({
        id: 'p' + s.n,
        n: s.n,
        kind: 'partial',
        mult: s.mult,
        exactMidi: s.midi,
        exactFreq: s.freq,
        shift,
        edited: Math.abs(shift) > 1e-9,
        target,
        staffMidi,
        pureMidi,
        spelled: Theory.spell(staffMidi, ctx),
        writtenCents,
        pureDev,
        labelCents: centsMode ? writtenCents : pureDev,
        etCents: (s.midi - Math.round(s.midi)) * 100,
        muted: e.muted != null ? e.muted : !filter(s.n),
        gainMul: e.gain != null ? e.gain : 1,
        hue: Theory.familyHue(s.n),
      });
    }

    for (const x of state.extras) {
      const target = clampM(centsMode ? x.midi : Theory.snap(x.midi, step));
      const staffMidi = centsMode ? Math.round(target) : target;
      const writtenCents = (target - staffMidi) * 100;
      notes.push({
        id: x.id,
        n: null,
        kind: 'extra',
        exactMidi: target,
        exactFreq: Theory.midiToFreq(target, p.a4),
        shift: 0,
        edited: true,
        target,
        staffMidi,
        pureMidi: target,
        spelled: Theory.spell(staffMidi, ctx),
        writtenCents,
        pureDev: 0,
        labelCents: writtenCents,
        etCents: writtenCents,
        muted: !!x.muted,
        gainMul: x.gain != null ? x.gain : 1,
        hue: 210,
      });
    }

    for (const nt of notes) {
      nt.weight = weightFor(nt.n, balance);
      nt.gain = nt.weight * nt.gainMul;
      nt.freqNotated = Theory.midiToFreq(nt.target, p.a4);
      nt.freqPure = Theory.midiToFreq(nt.pureMidi, p.a4);
      nt.freq = state.sound.tuning === 'pure' ? nt.freqPure : nt.freqNotated;
    }

    const byPitch = [...notes].sort((a, b) => a.target - b.target);
    return { notes, byPitch, active: byPitch.filter((x) => !x.muted), outOfRange, centsMode, step };
  }

  function getChord() {
    if (!chord) chord = deriveChord();
    return chord;
  }

  /* ---------- public API ---------- */

  function update(mutator, { history = true, coalesce = null } = {}) {
    if (history) pushHistory(coalesce);
    mutator(state);
    changed();
  }

  function editNote(id, patch, opts) {
    update((s) => {
      if (id.startsWith('p')) {
        const n = Number(id.slice(1));
        const e = Object.assign({}, s.edits[n], patch);
        if (!e.shift) delete e.shift;
        if (e.gain == null || e.gain === 1) delete e.gain;
        if (e.muted == null) delete e.muted;
        if (Object.keys(e).length) s.edits[n] = e;
        else delete s.edits[n];
      } else {
        const x = s.extras.find((q) => q.id === id);
        if (x) Object.assign(x, patch);
      }
    }, opts);
  }

  function setUi(patch) {
    Object.assign(ui, patch);
    changed();
  }

  function shareUrl() {
    const json = JSON.stringify({ params: state.params, edits: state.edits, extras: state.extras, view: state.view, sound: state.sound });
    const b64 = btoa(unescape(encodeURIComponent(json))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    return location.href.split('#')[0] + '#s=' + b64;
  }

  return {
    DEFAULTS,
    get state() { return state; },
    ui,
    getChord,
    update,
    editNote,
    setUi,
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    refresh: changed,
    undo() { if (undoStack.length) { redoStack.push(snapshot()); restore(undoStack.pop()); } },
    redo() { if (redoStack.length) { undoStack.push(snapshot()); restore(redoStack.pop()); } },
    canUndo: () => undoStack.length > 0,
    canRedo: () => redoStack.length > 0,
    beginGesture() { pushHistory(null); lastCoalesce = '__gesture'; lastCoalesceTime = Date.now(); },
    resetAll() {
      update((s) => {
        const keepSound = s.sound;
        const keepView = s.view;
        Object.assign(s, clone(DEFAULTS));
        s.sound = keepSound;
        s.view = keepView;
      });
    },
    shareUrl,
    clearHash() { if (location.hash) history.replaceState(null, '', location.pathname + location.search); },
  };
})();
