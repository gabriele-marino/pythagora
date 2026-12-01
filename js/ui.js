/* Pythagora — controls, help, transport, instrument picker, dialogs and shortcuts. */
'use strict';

const UI = (() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  /* ---------- help texts (shown from the ⓘ buttons) ---------- */

  const HELP = {
    fundamental: ['Fundamental', 'The pitch the series grows from — partial 1. Choose a note name and octave (C4 = middle C), or type any frequency in Hz to start between the keys, e.g. from a measured instrument spectrum.'],
    hz: ['Fundamental frequency (Hz)', 'Updates automatically when you change the note name or octave. Type a value to use an exact frequency instead; the note name then shows the nearest note and how far away it is.'],
    a4: ['Reference pitch (A4)', 'Concert pitch used to name notes and compute frequencies. 440 Hz is standard; orchestras often tune to 442–443 Hz.'],
    series: ['Harmonic or subharmonic', '<b>Harmonic</b>: partials are multiples of the fundamental (f₀×1, ×2, ×3…). Intervals get smaller going up: octave, fifth, fourth, major third…<br><b>Subharmonic</b>: the mirror image (f₀÷1, ÷2, ÷3…). The fundamental is the top note and the series goes down.'],
    partials: ['Partials', 'Which partial numbers to generate (default 1–16). Starting higher (e.g. 7–19) gives you only the dense, microtonal upper part of the spectrum.'],
    filter: ['Keep partials', 'A quick way to thin out the spectrum. <b>Odd</b> sounds hollow, like a clarinet. <b>Even</b> keeps the fundamental plus the even partials, which is the series an octave up. <b>Primes</b> keeps 1, 2, 3, 5, 7, 11, 13…, each new prime adding a new interval colour. <b>Octaves</b> keeps 1, 2, 4, 8… You can still mute or unmute single notes afterwards.'],
    formula: ['The formula', 'Every partial is computed with this formula:<br><code>fₙ = f₀ · (s(n−1)+1)ˣ + α</code><br>and for subharmonics<br><code>fₙ = f₀ / (s(n−1)+1)ˣ − α</code><br>With s = 1, x = 1 and α = 0 you get the natural series.'],
    stretch: ['Scaling / stretch factor  s', 'Multiplies the distance between partials (default 1 = standard harmonic series).<br>s = 2 gives ratios 1, 3, 5, 7… (only odd partials). s = 0.5 gives 1, 1.5, 2, 2.5…, which adds partials <i>between</i> the harmonics. Values that are not whole numbers or simple fractions make inharmonic, bell-like spectra.'],
    exponent: ['Exponent  x', 'Bends the whole series (default 1 = no curve). With x > 1 the series is <b>stretched</b>: higher partials get progressively sharper, like a piano’s strings or a bell. With x < 1 it is <b>compressed</b> and the partials crowd together. Small values such as 1.02 or 0.97 already sound very different.'],
    add: ['Frequency addition  α (Hz)', 'Adds the same number of hertz to every partial (subtracts it for subharmonics), as in frequency shifting or ring modulation. The partials stay the same distance apart in Hz but lose their harmonic ratios, so the sound turns metallic and inharmonic.'],
    quantize: ['Quantize microtones', 'How finely pitches are notated and played.<br><b>Semitone</b>: ordinary sharps and flats.<br><b>¼-tone</b>: adds Stein–Zimmermann quarter-tone accidentals (±50¢).<br><b>⅛-tone</b>: adds arrows to the accidentals (±25¢).<br><b>Cents</b>: keeps every exact pitch, writes the nearest semitone and shows the deviation in cents.'],
    spelling: ['Spelling', '<b>Auto</b> names each note by its interval above the fundamental, so the 7th partial of C is a B♭ rather than an A♯. <b>♯</b> and <b>♭</b> force sharps or flats.'],
    display: ['Display', 'Choose what the staff shows. Partial numbers and cents labels sit to the right of the chord. Ghost notes are muted partials, drawn faintly so you can click to bring them back. Colour families: partials an octave apart (3, 6, 12, 24…) share a colour.'],
    tuning: ['Playback tuning', '<b>Written</b> plays exactly what is notated, rounded to your quantize grid. <b>Pure</b> plays the true partial frequencies, keeping your octave transpositions and edits. Switch while the chord sounds to hear what the rounding changes.'],
    balance: ['Spectral balance', 'How loud each partial is. <b>Natural</b> (1/n) is like most real instruments, where higher partials are softer. <b>Soft</b> (1/√n) is brighter. <b>Equal</b> plays every note at the same level, like an orchestra voicing of the chord. Drag a partial up or down in the spectrum view to set its level by hand.'],
    instrument: ['Timbre', 'Synthesis timbres are generated in your browser, tuned to the exact cent, and work offline. Sampled instruments are real recordings (General MIDI soundfont, FluidR3) re-pitched for each microtone. They download once (≈2–3 MB) the first time you pick one. Notes outside an instrument’s practical range are circled in red.'],
    presets: ['Starting points', 'Classic spectra to explore. Loading one replaces the series settings and clears your note edits (undo with ⌘Z / Ctrl+Z).'],
  };

  const PRESETS = [
    { name: 'Natural series', sub: 'C2 · partials 1–16', p: { fundId: 'C', octave: 2, series: 'harmonic', first: 1, last: 16, stretch: 1, exponent: 1, addHz: 0, filter: 'all' } },
    { name: 'Trombone low E', sub: 'E1 · 1–24 — the spectrum behind Grisey’s Partiels', p: { fundId: 'E', octave: 1, series: 'harmonic', first: 1, last: 24, stretch: 1, exponent: 1, addHz: 0, filter: 'all' } },
    { name: 'Upper partials', sub: 'C2 · 7–19, a microtonal cluster', p: { fundId: 'C', octave: 2, series: 'harmonic', first: 7, last: 19, stretch: 1, exponent: 1, addHz: 0, filter: 'all' } },
    { name: 'Odd partials', sub: 'B♭1 · hollow, clarinet-like', p: { fundId: 'Bb', octave: 1, series: 'harmonic', first: 1, last: 21, stretch: 1, exponent: 1, addHz: 0, filter: 'odd' } },
    { name: 'Subharmonic', sub: 'C7 · undertones 1–16', p: { fundId: 'C', octave: 7, series: 'subharmonic', first: 1, last: 16, stretch: 1, exponent: 1, addHz: 0, filter: 'all' } },
    { name: 'Stretched spectrum', sub: 'D2 · exponent 1.04, piano-like', p: { fundId: 'D', octave: 2, series: 'harmonic', first: 1, last: 16, stretch: 1, exponent: 1.04, addHz: 0, filter: 'all' } },
    { name: 'Compressed spectrum', sub: 'G1 · exponent 0.94', p: { fundId: 'G', octave: 1, series: 'harmonic', first: 1, last: 16, stretch: 1, exponent: 0.94, addHz: 0, filter: 'all' } },
    { name: 'Frequency shift', sub: 'A1 · α = +61 Hz, inharmonic', p: { fundId: 'A', octave: 1, series: 'harmonic', first: 1, last: 14, stretch: 1, exponent: 1, addHz: 61, filter: 'all' } },
  ];

  let hoverTimer = null;
  let dragging = false;
  let toastTimer = null;
  let lastInstrument = null;
  let prepareTimer = null;

  /* ---------- helpers ---------- */

  function noteHTML(sp, hideNatural = true) {
    const a = Theory.ACC[sp.acc];
    const acc = sp.acc === 'natural' && hideNatural ? '' : `<span class="smufl">${a.glyph}</span>`;
    return `<span class="nn">${Theory.LETTERS[sp.letter]}${acc}<span class="oct">${sp.octave}</span></span>`;
  }

  function getPath(obj, path) { return path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj); }
  function setPath(obj, path, v) {
    const ks = path.split('.');
    const last = ks.pop();
    ks.reduce((o, k) => o[k], obj)[last] = v;
  }

  function toast(msg, kind = '') {
    const t = $('#toast');
    t.innerHTML = msg;
    t.className = 'show ' + kind;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.className = ''; }, 2600);
  }

  /* ---------- parameter binding ---------- */

  function nearestFund(midi) {
    const N = Math.round(midi);
    const pc = Theory.mod(N, 12);
    const pref = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'][pc];
    return { fundId: pref, octave: Math.floor(N / 12) - 1 };
  }

  function applyParam(path, raw, el) {
    const s = Store.state;
    const type = el && el.dataset.type;
    let v = raw;
    if (type === 'number') {
      v = parseFloat(String(raw).replace(',', '.'));
      if (!isFinite(v)) return;
      if (el.min !== '' && el.min != null && v < Number(el.min) && el.type === 'number' && el.dataset.clamp !== 'no') v = Number(el.min);
      if (el.max !== '' && el.max != null && v > Number(el.max) && el.type === 'number' && el.dataset.clamp !== 'no') v = Number(el.max);
    } else if (type === 'int') {
      v = parseInt(raw, 10);
      if (!isFinite(v)) return;
    } else if (type === 'bool') v = !!raw;
    const coalesce = el && (el.type === 'range' || el.type === 'number') ? path : null;
    const history = !path.startsWith('sound.') && !path.startsWith('view.') && !path.startsWith('exportOpts.');

    Store.update((st) => {
      setPath(st, path, v);
      const p = st.params;
      if (path === 'params.fundId' || path === 'params.octave' || path === 'params.a4') {
        if (path !== 'params.a4' || p.fundSource === 'note') {
          p.fundSource = 'note';
          p.fundamentalHz = Theory.midiToFreq(Theory.fundamentalMidi(p.fundId, p.octave), p.a4);
        }
      }
      if (path === 'params.fundamentalHz') {
        p.fundamentalHz = Math.min(20000, Math.max(1, v));
        p.fundSource = 'hz';
        Object.assign(p, nearestFund(Theory.freqToMidi(p.fundamentalHz, p.a4)));
      }
      if (path === 'params.first' || path === 'params.last') {
        p.first = Math.max(1, Math.min(200, p.first | 0));
        p.last = Math.max(1, Math.min(200, p.last | 0));
        if (path === 'params.first' && p.last < p.first) p.last = p.first;
        if (path === 'params.last' && p.first > p.last) p.first = p.last;
        if (p.last - p.first > 63) {
          if (path === 'params.first') p.last = p.first + 63;
          else p.first = p.last - 63;
        }
      }
      if (path === 'params.filter') {
        for (const k of Object.keys(st.edits)) {
          delete st.edits[k].muted;
          if (!Object.keys(st.edits[k]).length) delete st.edits[k];
        }
      }
    }, { history, coalesce });
  }

  function bindControls() {
    // fundamental note select
    const sel = $('#fund-note');
    sel.innerHTML = Theory.FUNDAMENTALS.map((f) => `<option value="${f.id}">${f.label}</option>`).join('');
    const oct = $('#fund-oct');
    oct.innerHTML = Array.from({ length: 9 }, (_, i) => `<option value="${i}">${i}</option>`).join('');

    for (const el of $$('[data-bind]')) {
      const path = el.dataset.bind;
      if (el.classList.contains('seg')) {
        el.addEventListener('click', (e) => {
          const b = e.target.closest('button[data-value]');
          if (!b) return;
          let v = b.dataset.value;
          if (el.dataset.type === 'number') v = Number(v);
          applyParam(path, v, el);
        });
      } else if (el.type === 'checkbox') {
        el.addEventListener('change', () => applyParam(path, el.checked, { dataset: { type: 'bool' } }));
      } else if (el.tagName === 'SELECT') {
        el.addEventListener('change', () => applyParam(path, el.dataset.type === 'int' ? el.value : el.value, el));
      } else if (el.type === 'range') {
        el.addEventListener('input', () => applyParam(path, el.value, el));
      } else {
        el.addEventListener('change', () => applyParam(path, el.value, el));
        el.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') { el.blur(); }
          if (e.key === 'ArrowUp' || e.key === 'ArrowDown') e.stopPropagation();
        });
      }
    }

    // ± steppers for number inputs
    for (const b of $$('[data-step-for]')) {
      b.addEventListener('click', () => {
        const input = $('#' + b.dataset.stepFor);
        const step = Number(input.step) || 1;
        const v = (parseFloat(input.value) || 0) + step * Number(b.dataset.dir);
        applyParam(input.dataset.bind, Math.round(v * 1e6) / 1e6, input);
      });
    }

    $('#reset-distortion').addEventListener('click', () => {
      Store.update((s) => { s.params.stretch = 1; s.params.exponent = 1; s.params.addHz = 0; });
    });
    $('#play-fund').addEventListener('click', () => {
      Engine.audition({ freq: Store.state.params.fundamentalHz }, 1.6);
    });
  }

  function syncControls(state) {
    for (const el of $$('[data-bind]')) {
      const v = getPath(state, el.dataset.bind);
      if (el.classList.contains('seg')) {
        for (const b of $$('button[data-value]', el)) b.classList.toggle('on', String(b.dataset.value) === String(v));
      } else if (el.type === 'checkbox') el.checked = !!v;
      else if (document.activeElement !== el) {
        if (el.dataset.bind === 'params.fundamentalHz') el.value = Theory.trimNum(v, 3);
        else if (el.type === 'number') el.value = Theory.trimNum(Number(v), 4);
        else el.value = v;
      }
    }
    for (const out of $$('[data-out]')) {
      const v = getPath(state, out.dataset.out);
      const fmt = out.dataset.fmt;
      out.textContent = fmt === 'pct' ? Math.round(v * 100) + '%' : fmt === 'hz' ? `${v > 0 ? '+' : ''}${Theory.trimNum(v, 2)} Hz` : Theory.trimNum(v, 3);
    }
    const p = state.params;
    // fundamental deviation badge when the frequency was typed
    const devEl = $('#fund-dev');
    if (p.fundSource === 'hz') {
      const m = Theory.freqToMidi(p.fundamentalHz, p.a4);
      devEl.textContent = Theory.formatCents((m - Math.round(m)) * 100);
      devEl.hidden = false;
    } else devEl.hidden = true;

    // live formula
    const sub = p.series === 'subharmonic';
    let base = p.stretch === 1 ? 'n' : `(${Theory.trimNum(p.stretch)}(n−1)+1)`;
    if (p.exponent !== 1) base += `<sup>${Theory.trimNum(p.exponent)}</sup>`;
    const a = p.addHz;
    const signed = sub ? -a : a;
    const aTxt = a === 0 ? '' : ` ${signed > 0 ? '+' : '−'} ${Theory.trimNum(Math.abs(a), 2)}`;
    $('#formula').innerHTML = `f<sub>n</sub> = ${Theory.trimNum(p.fundamentalHz, 2)} ${sub ? '/' : '·'} ${base}${aTxt}`;
    $('#distortion-reset-wrap').classList.toggle('dirty', p.stretch !== 1 || p.exponent !== 1 || p.addHz !== 0);
  }

  /* ---------- help popovers ---------- */

  function bindHelp() {
    const pop = $('#popover');
    let current = null;
    const show = (btn) => {
      const h = HELP[btn.dataset.help];
      if (!h) return;
      current = btn;
      pop.innerHTML = `<h4>${h[0]}</h4><p>${h[1]}</p>`;
      pop.classList.add('show');
      const r = btn.getBoundingClientRect();
      const pw = Math.min(330, window.innerWidth - 24);
      pop.style.width = pw + 'px';
      let left = r.left + r.width / 2 - pw / 2;
      left = Math.max(12, Math.min(window.innerWidth - pw - 12, left));
      pop.style.left = left + 'px';
      const ph = pop.offsetHeight;
      const below = r.bottom + 10 + ph < window.innerHeight;
      pop.style.top = (below ? r.bottom + 10 : r.top - ph - 10) + 'px';
    };
    const hide = () => { pop.classList.remove('show'); current = null; };
    pop.addEventListener('click', hide);
    document.addEventListener('mouseover', (e) => {
      const b = e.target.closest('[data-help]');
      if (b) show(b);
      else if (current && !e.target.closest('#popover')) hide();
    });
    document.addEventListener('focusin', (e) => {
      const b = e.target.closest('[data-help]');
      if (b) show(b);
    });
    document.addEventListener('click', (e) => {
      const b = e.target.closest('[data-help]');
      if (b) { e.preventDefault(); if (current === b) hide(); else show(b); }
    });
    window.addEventListener('scroll', hide, true);
  }

  /* ---------- presets ---------- */

  function bindPresets() {
    const box = $('#presets');
    box.innerHTML = PRESETS.map((pr, i) => `<button class="preset" data-i="${i}"><b>${pr.name}</b><span>${pr.sub}</span></button>`).join('');
    box.addEventListener('click', (e) => {
      const b = e.target.closest('.preset');
      if (!b) return;
      const pr = PRESETS[Number(b.dataset.i)];
      Store.update((s) => {
        Object.assign(s.params, pr.p);
        s.params.fundSource = 'note';
        s.params.fundamentalHz = Theory.midiToFreq(Theory.fundamentalMidi(s.params.fundId, s.params.octave), s.params.a4);
        s.edits = {};
        s.extras = [];
      });
      Store.setUi({ selected: null });
      toast(`Loaded <b>${pr.name}</b>`);
    });
  }

  /* ---------- transport ---------- */

  function activeNotes() {
    return Store.getChord().active.map((n) => ({ id: n.id, freq: n.freq, gain: n.gain }));
  }

  async function ensureInstrument() {
    const inst = Engine.instrument;
    if (Engine.instrumentReady(inst)) {
      await Engine.prepare(activeNotes()).catch(() => {});
      return true;
    }
    try {
      await Engine.prepare(activeNotes());
      return true;
    } catch (e) {
      toast(`Couldn’t download the <b>${esc(inst.name)}</b> samples (offline?). Switched to synthesized strings.`, 'warn');
      Store.update((s) => { s.sound.instrument = 'bowed'; }, { history: false });
      return false;
    }
  }

  async function play(arpeggio = null) {
    Engine.context();
    if (Engine.playing && !arpeggio) { Engine.stopChord(); return; }
    const ok = await ensureInstrument();
    if (!ok) Engine.setInstrument('bowed');
    const notes = activeNotes();
    if (!notes.length) { toast('All notes are muted.'); return; }
    Engine.startChord(notes, { arpeggio, rate: Store.state.sound.arpRate });
  }

  function bindTransport() {
    $('#play').addEventListener('click', () => play());
    $('#arp-up').addEventListener('click', () => play('up'));
    $('#arp-down').addEventListener('click', () => play('down'));
    Engine.on((ev) => {
      if (ev.type === 'playing') {
        document.body.classList.toggle('is-playing', ev.on);
        $('#play').setAttribute('aria-pressed', String(ev.on));
        $('#play .label').textContent = ev.on ? 'Stop' : 'Play chord';
        Spectrum.ensureLoop();
      }
      if (ev.type === 'loading') setLoading(ev.progress);
      if (ev.type === 'ready') { setLoading(null); renderPicker(); }
      if (ev.type === 'error') setLoading(null);
    });
  }

  function setLoading(progress) {
    const el = $('#loading');
    if (progress == null) { el.hidden = true; return; }
    el.hidden = false;
    $('#loading i').style.width = Math.round(progress * 100) + '%';
    $('#loading span').textContent = `Loading ${Engine.instrument.name} samples… ${Math.round(progress * 100)}%`;
  }

  /* ---------- instrument picker ---------- */

  function renderPicker() {
    const cur = Store.state.sound.instrument;
    const box = $('#picker');
    const name = (m) => {
      const sp = Theory.spell(m, { pref: 'flats', fundLetter: 0, fundPc: 0, fundFlat: true });
      return Theory.noteText(sp);
    };
    box.innerHTML = Instruments.GROUPS.map((g) => {
      const items = Instruments.LIST.filter((i) => i.group === g.id).map((i) => {
        const status = Engine.bankStatus(i);
        const badge = i.sf ? (status === 'ready' ? '' : '<em class="dl" title="Downloads on first use">↓</em>') : '';
        const title = i.blurb || (i.range ? `Practical range ${name(i.range[0])}–${name(i.range[1])}` : '');
        return `<button class="inst${i.id === cur ? ' on' : ''}" data-id="${i.id}" title="${esc(title)}"><span class="ico">${i.icon}</span><span>${i.name}</span>${badge}</button>`;
      }).join('');
      return `<div class="pgroup"><h5>${g.label} <small>${g.note}</small></h5><div class="pgrid">${items}</div></div>`;
    }).join('');
    const inst = Instruments.byId(cur);
    $('#inst-btn .ico').textContent = inst.icon;
    $('#inst-btn .name').textContent = inst.name;
    $('#inst-btn .kind').textContent = inst.sf ? 'sampled' : 'synthesis';
  }

  function bindPicker() {
    const btn = $('#inst-btn');
    const pop = $('#picker');
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      pop.classList.toggle('show');
      btn.setAttribute('aria-expanded', pop.classList.contains('show'));
    });
    document.addEventListener('click', (e) => {
      if (!e.target.closest('#picker') && !e.target.closest('#inst-btn')) pop.classList.remove('show');
    });
    pop.addEventListener('click', async (e) => {
      const b = e.target.closest('.inst');
      if (!b) return;
      Engine.context();
      Store.update((s) => { s.sound.instrument = b.dataset.id; }, { history: false });
      pop.classList.remove('show');
    });
  }

  async function onInstrumentChange(id) {
    const inst = Engine.setInstrument(id);
    renderPicker();
    if (inst.sf) {
      const ok = await ensureInstrument();
      if (!ok) return;
    }
    if (Engine.instrument.id === id) Engine.restartChord();
  }

  /* ---------- floating note toolbar & tooltip ---------- */

  function noteInfo(n, state) {
    const p = state.params;
    const ctx = Theory.spellingContext(p);
    const et = Theory.spell(Math.round(n.exactMidi), ctx);
    const lines = [];
    if (n.kind === 'extra') lines.push('<b>Added note</b>');
    else lines.push(`<b>Partial ${n.n}</b> <span class="muted">${p.series === 'subharmonic' ? '÷' : '×'}${Theory.trimNum(n.mult, 4)}</span>`);
    lines.push(`Written ${noteHTML(n.spelled)} ${Store.getChord().centsMode ? Theory.formatCents(n.writtenCents) : ''} · ${n.freqNotated.toFixed(2)} Hz`);
    if (n.kind !== 'extra') {
      lines.push(`Pure ${n.exactFreq.toFixed(2)} Hz · ${noteHTML(et)} ${Theory.formatCents(n.etCents)}`);
      if (n.edited) lines.push(`<span class="hl">Edited: ${Theory.formatCents(n.shift * 100)} from the partial</span>`);
      else lines.push(`Pure partial is <b>${Theory.formatCents(n.pureDev)}</b> from written`);
    }
    if (n.muted) lines.push('<span class="muted">Muted — double-click to bring back</span>');
    const inst = Engine.instrument;
    if (inst.range && (n.target < inst.range[0] || n.target > inst.range[1])) lines.push(`<span class="warn">Outside the ${esc(inst.name.toLowerCase())}’s practical range</span>`);
    return lines.join('<br>');
  }

  function showTooltip(id, x, y) {
    const tip = $('#tooltip');
    clearTimeout(hoverTimer);
    if (!id || x == null) { tip.classList.remove('show'); return; }
    const n = Store.getChord().notes.find((q) => q.id === id);
    if (!n) { tip.classList.remove('show'); return; }
    tip.innerHTML = noteInfo(n, Store.state);
    const w = tip.offsetWidth || 240;
    const left = Math.min(window.innerWidth - w - 12, x + 16);
    tip.style.left = left + 'px';
    tip.style.top = (y + 18) + 'px';
    tip.classList.add('show');
  }

  function renderToolbar() {
    const bar = $('#note-toolbar');
    const id = Store.ui.selected;
    const chord = Store.getChord();
    const n = id && chord.notes.find((q) => q.id === id);
    if (!n) { bar.classList.remove('show'); bar.innerHTML = ''; return; }
    const stepLabel = chord.centsMode ? '1 semitone' : Theory.QUANTIZE[Store.state.params.quantize].label;
    const cents = chord.centsMode && Math.round(n.writtenCents) ? ' ' + Theory.formatCents(n.writtenCents) : '';
    bar.innerHTML = `
      <span class="tb-title" style="--h:${n.hue}"><i></i>${n.kind === 'extra' ? 'Added note' : 'Partial ' + n.n} · ${noteHTML(n.spelled)}${cents}</span>
      <button data-act="listen" title="Listen">▶</button>
      <button data-act="down" title="Down one ${stepLabel} (↓)">−</button>
      <button data-act="up" title="Up one ${stepLabel} (↑)">+</button>
      <button data-act="oct-down" title="Octave down (Shift+↓)">8<sub>vb</sub></button>
      <button data-act="oct-up" title="Octave up (Shift+↑)">8<sup>va</sup></button>
      <button data-act="mute" title="${n.muted ? 'Unmute' : 'Mute'} (M or double-click)">${n.muted ? 'Unmute' : 'Mute'}</button>
      ${n.edited && n.kind !== 'extra' ? '<button data-act="reset" title="Back to the pure partial (R)">Reset</button>' : ''}
      ${n.kind === 'extra' ? '<button data-act="delete" title="Delete (⌫)">Delete</button>' : ''}
      <span class="tb-info">${n.freqNotated.toFixed(2)} Hz · ↑↓ step · ⇧↑↓ octave · Esc</span>`;
    bar.classList.add('show');
  }

  function bindToolbar() {
    $('#note-toolbar').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-act]');
      const id = Store.ui.selected;
      if (!b || !id) return;
      noteAction(id, b.dataset.act);
    });
  }

  function noteAction(id, act, opts = {}) {
    const chord = Store.getChord();
    const n = chord.notes.find((q) => q.id === id);
    if (!n) return;
    const step = chord.centsMode ? 1 : chord.step;
    const move = (delta) => {
      if (n.kind === 'extra') {
        const x = Store.state.extras.find((q) => q.id === id);
        Store.editNote(id, { midi: Math.min(Theory.MAX_MIDI, Math.max(Theory.MIN_MIDI, x.midi + delta)) }, { coalesce: 'nudge-' + id });
      } else {
        const tgt = Math.min(Theory.MAX_MIDI, Math.max(Theory.MIN_MIDI, n.target + delta));
        Store.editNote(id, { shift: Math.round((n.shift + tgt - n.target) * 1e6) / 1e6 }, { coalesce: 'nudge-' + id });
      }
      if (!Engine.playing && !n.muted) {
        setTimeout(() => {
          const m = Store.getChord().notes.find((q) => q.id === id);
          if (m) Engine.audition(m, 0.9);
        }, 0);
      }
    };
    switch (act) {
      case 'listen': Engine.audition(n); break;
      case 'up': move(opts.fine ? 0.01 : step); break;
      case 'down': move(opts.fine ? -0.01 : -step); break;
      case 'oct-up': move(12); break;
      case 'oct-down': move(-12); break;
      case 'mute': toggleMute(id); break;
      case 'reset': Store.editNote(id, { shift: 0 }); break;
      case 'delete':
        if (n.kind === 'extra') {
          Store.update((s) => { s.extras = s.extras.filter((q) => q.id !== id); });
          Store.setUi({ selected: null });
        } else toggleMute(id);
        break;
      default:
    }
  }

  function toggleMute(id) {
    const n = Store.getChord().notes.find((q) => q.id === id);
    if (!n) return;
    Store.editNote(id, { muted: !n.muted });
  }

  function select(id, opts = {}) {
    if (id && opts.toggle && Store.ui.selected === id) {
      Store.setUi({ selected: null });
      return;
    }
    Store.setUi({ selected: id });
    if (id && !opts.silent && !Engine.playing) {
      const n = Store.getChord().notes.find((q) => q.id === id);
      if (n && !n.muted && !opts.noSound) Engine.audition(n, 1.1);
    }
  }

  function addNote(midi) {
    const id = 'x' + Date.now().toString(36);
    Store.update((s) => { s.extras.push({ id, midi }); });
    Store.setUi({ selected: id });
    Engine.audition({ freq: Theory.midiToFreq(midi, Store.state.params.a4) }, 1);
  }

  /* ---------- keyboard ---------- */

  function bindKeys() {
    document.addEventListener('keydown', (e) => {
      const tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
      if ($('dialog[open]')) return;
      // Space is the play key: don't let it also "click" whatever button has focus
      if (e.key === ' ' && tag === 'button') e.target.blur();
      const mod = e.metaKey || e.ctrlKey;
      const id = Store.ui.selected;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) Store.redo(); else Store.undo();
        return;
      }
      if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); Store.redo(); return; }
      if (mod) return;
      switch (e.key) {
        case ' ': e.preventDefault(); play(); break;
        case 'a': case 'A': play(e.shiftKey ? 'down' : 'up'); break;
        case 'p': case 'P':
          Store.update((s) => { s.sound.tuning = s.sound.tuning === 'pure' ? 'notated' : 'pure'; }, { history: false });
          toast(Store.state.sound.tuning === 'pure' ? 'Playing <b>pure</b> partials' : 'Playing <b>written</b> pitches');
          break;
        case '?': openGuide(); break;
        case 'Escape': Store.setUi({ selected: null }); $('#picker').classList.remove('show'); break;
        case 'ArrowUp': case 'ArrowDown':
          if (!id) return;
          e.preventDefault();
          if (e.shiftKey) noteAction(id, e.key === 'ArrowUp' ? 'oct-up' : 'oct-down');
          else noteAction(id, e.key === 'ArrowUp' ? 'up' : 'down', { fine: e.altKey });
          break;
        case 'ArrowLeft': case 'ArrowRight': {
          const list = Store.getChord().byPitch.filter((n) => !n.muted || Store.state.view.showMuted);
          if (!list.length) return;
          e.preventDefault();
          const dir = e.key === 'ArrowLeft' ? -1 : 1;
          const i = list.findIndex((n) => n.id === id);
          const j = i < 0 ? (dir > 0 ? 0 : list.length - 1) : (i + dir + list.length) % list.length;
          select(list[j].id);
          break;
        }
        case 'm': case 'M': if (id) toggleMute(id); break;
        case 'r': case 'R': if (id) noteAction(id, 'reset'); break;
        case 'Backspace': case 'Delete': if (id) { e.preventDefault(); noteAction(id, 'delete'); } break;
        default:
      }
    });
  }

  /* ---------- dialogs ---------- */

  function openGuide() { $('#guide').showModal(); }

  function bindDialogs() {
    $('#guide-btn').addEventListener('click', openGuide);
    for (const d of $$('dialog')) {
      d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
      for (const c of $$('[data-close]', d)) c.addEventListener('click', () => d.close());
    }
    $$('.open-export').forEach((b) => b.addEventListener('click', () => { $('#export').showModal(); renderExportPreview(); }));
    $('#export').addEventListener('click', async (e) => {
      const b = e.target.closest('[data-export]');
      if (!b) return;
      const state = Store.state;
      const chord = Store.getChord();
      const stem = Exporter.fileStem(state);
      if (!chord.active.length) { toast('Nothing to export: every note is muted.', 'warn'); return; }
      const kind = b.dataset.export;
      if (kind === 'musicxml') {
        Exporter.download(stem + '.musicxml', Exporter.musicXML(state, chord), 'application/vnd.recordare.musicxml+xml');
        toast('MusicXML downloaded — open it in Sibelius with <b>File › Open</b>.');
      } else if (kind === 'midi') {
        Exporter.download(stem + '.mid', Exporter.midiFile(state, chord), 'audio/midi');
        toast('MIDI file downloaded.');
      } else if (kind === 'wav') {
        b.disabled = true;
        b.textContent = 'Rendering…';
        try {
          const buf = await Engine.renderChord(chord.active.map((n) => ({ id: n.id, freq: n.freq, gain: n.gain })));
          Exporter.download(stem + '.wav', Exporter.wavFromBuffer(buf));
          toast('Audio rendered and downloaded.');
        } catch (err) {
          toast('Could not render audio: ' + esc(err.message || err), 'warn');
        }
        b.disabled = false;
        b.textContent = 'Download .wav';
      } else if (kind === 'tsv') {
        await copyText(Exporter.tsv(state, chord));
        toast('Table copied — paste it into Excel or Google Sheets.');
      }
    });
  }

  function renderExportPreview() {
    const s = Store.state;
    const c = Store.getChord();
    const groups = { s15: 0, treble: 0, bass: 0, b15: 0 };
    c.active.forEach((n) => { groups[Theory.staffFor(n.staffMidi)]++; });
    const layout = s.exportOpts.layout === 'staves'
      ? `${c.active.length} staves, one per note, highest at the top`
      : `one chord on a grand staff${groups.s15 ? ' + a treble 15ma staff' : ''}${groups.b15 ? ' + a bass 15mb staff' : ''}`;
    $('#export-summary').innerHTML = `<b>${esc(Exporter.describe(s))}</b><br>${c.active.length} notes · ${layout} · ${Theory.QUANTIZE[s.params.quantize].label.toLowerCase()} accidentals`;
    const score = $('#score .score');
    if (score) {
      const copy = score.cloneNode(true);
      copy.removeAttribute('style');
      copy.querySelectorAll('.muted, .selected, .hover').forEach((e) => e.classList.remove('selected', 'hover'));
      copy.querySelectorAll('.note.muted, .label.muted, .leader.muted').forEach((e) => e.remove());
      $('#export-preview').replaceChildren(copy);
    }
  }

  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); } catch (e) {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
  }

  function bindTopbar() {
    $('#undo').addEventListener('click', () => Store.undo());
    $('#redo').addEventListener('click', () => Store.redo());
    $('#share').addEventListener('click', async () => {
      await copyText(Store.shareUrl());
      toast('Link copied. It reopens this exact chord, edits included.');
    });
    $('#reset-edits').addEventListener('click', () => {
      Store.update((s) => { s.edits = {}; s.extras = []; });
      Store.setUi({ selected: null });
    });
    $('#copy-tsv').addEventListener('click', async () => {
      await copyText(Exporter.tsv(Store.state, Store.getChord()));
      toast('Table copied — paste it into Excel or Google Sheets.');
    });
    const themeBtn = $('#theme-btn');
    const applyTheme = (t) => {
      document.documentElement.dataset.theme = t;
      try { localStorage.setItem('pythagora.theme', t); } catch (e) { /* ignore */ }
    };
    let theme = 'dark';
    try { theme = localStorage.getItem('pythagora.theme') || 'dark'; } catch (e) { /* ignore */ }
    applyTheme(theme);
    themeBtn.addEventListener('click', () => applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));
  }

  /* ---------- out-of-range helper ---------- */

  /* Octave shift of the fundamental that brings the most partials into the writable range. */
  function bestOctaveShift(p) {
    let best = null;
    for (let k = -8; k <= 8; k++) {
      const f0 = p.fundamentalHz * Math.pow(2, k);
      if (f0 < 8 || f0 > 20000) continue;
      const valid = Theory.computeSeries({ ...p, fundamentalHz: f0 }).filter((x) => x.valid);
      if (!valid.length) continue;
      // most partials in range first, then the register closest to the middle of the staff
      const centre = (Math.min(...valid.map((x) => x.midi)) + Math.max(...valid.map((x) => x.midi))) / 2;
      const score = valid.length * 100 - Math.abs(centre - 62);
      if (!best || score > best.score) best = { k, count: valid.length, score };
    }
    return best || { k: 0, count: 0 };
  }

  function renderRangeNote(state, chord) {
    const el = $('#range-note');
    const out = chord.outOfRange.length;
    if (!out) { el.hidden = true; return; }
    const p = state.params;
    const sub = p.series === 'subharmonic';
    const best = bestOctaveShift(p);
    let action = '';
    if (best.k !== 0 && best.count > chord.notes.filter((n) => n.kind === 'partial').length) {
      const target = p.fundSource === 'hz'
        ? `${Theory.trimNum(p.fundamentalHz * Math.pow(2, best.k), 2)} Hz`
        : `${Theory.FUNDAMENTALS.find((x) => x.id === p.fundId).label}${p.octave + best.k}`;
      action = `<button class="ghost-btn" data-shift="${best.k}">Move the fundamental to ${esc(target)}</button>`;
    }
    el.innerHTML = `<span><b>${out} partial${out > 1 ? 's' : ''}</b> fall${out > 1 ? '' : 's'} outside the writable range (C0–C9)${sub ? ' — subharmonics go <i>down</i> from the fundamental, so start high' : ''}.</span>${action}`;
    el.hidden = false;
  }

  function bindRangeNote() {
    $('#range-note').addEventListener('click', (e) => {
      const b = e.target.closest('[data-shift]');
      if (!b) return;
      const k = Number(b.dataset.shift);
      Store.update((s) => {
        const p = s.params;
        if (p.fundSource === 'hz') p.fundamentalHz *= Math.pow(2, k);
        else {
          p.octave = Math.max(0, Math.min(8, p.octave + k));
          p.fundamentalHz = Theory.midiToFreq(Theory.fundamentalMidi(p.fundId, p.octave), p.a4);
        }
      });
    });
  }

  /* ---------- render ---------- */

  function render(state, chord, ui) {
    syncControls(state);
    const p = state.params;
    // title
    const f = Theory.FUNDAMENTALS.find((x) => x.id === p.fundId);
    const fundName = p.fundSource === 'hz' ? `${Theory.trimNum(p.fundamentalHz, 2)} Hz` : `${f.label}${p.octave}`;
    $('#score-title').innerHTML = `${p.series === 'subharmonic' ? 'Subharmonic' : 'Harmonic'} series on <em>${esc(fundName)}</em>`;
    const edits = Object.values(state.edits).filter((e) => e.shift).length + state.extras.length;
    const muted = chord.notes.filter((n) => n.muted).length;
    $('#score-sub').textContent = [
      `f₀ = ${p.fundamentalHz.toFixed(2)} Hz`,
      `${chord.active.length} of ${chord.notes.length} notes sounding`,
      `${Theory.QUANTIZE[p.quantize].label} notation`,
      edits ? `${edits} edited` : null,
      chord.outOfRange.length ? `${chord.outOfRange.length} out of range` : null,
    ].filter(Boolean).join(' · ');
    $('#reset-edits').hidden = !(edits || Object.values(state.edits).some((e) => e.muted != null || e.gain != null));
    $('#undo').disabled = !Store.canUndo();
    $('#redo').disabled = !Store.canRedo();
    $('#muted-count').textContent = muted ? `${muted} muted` : '';

    if (state.sound.instrument !== lastInstrument) {
      const first = lastInstrument === null;
      lastInstrument = state.sound.instrument;
      if (first) {
        Engine.setInstrument(lastInstrument);
        renderPicker();
        // a sampled instrument restored from the last session: fetch it now so the first click sounds
        if (Engine.instrument.sf) Engine.preload().catch(() => {});
      } else onInstrumentChange(lastInstrument);
    }
    Engine.setVolume(state.sound.volume);
    Engine.setReverb(state.sound.reverb);
    Engine.updateChord(chord.active.map((n) => ({ id: n.id, freq: n.freq, gain: n.gain })));
    if (Engine.instrument.sf && Engine.instrumentReady()) {
      clearTimeout(prepareTimer);
      prepareTimer = setTimeout(() => Engine.prepare(activeNotes()).catch(() => {}), 150);
    }
    if ($('#export').open) renderExportPreview();
    renderToolbar();
    renderRangeNote(state, chord);
  }

  function init() {
    bindControls();
    bindHelp();
    bindPresets();
    bindTransport();
    bindPicker();
    bindToolbar();
    bindKeys();
    bindDialogs();
    bindTopbar();
    bindRangeNote();
  }

  return {
    init, render, noteHTML, toast, select, addNote, toggleMute, showTooltip, play, openGuide,
    setDragging(v) { dragging = v; document.body.classList.toggle('is-dragging', v); },
    get dragging() { return dragging; },
  };
})();
