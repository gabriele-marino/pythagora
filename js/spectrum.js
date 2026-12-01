/* Pythagora — spectrum view.
 *
 * Partials on a logarithmic frequency axis over a semitone ribbon. Drag a partial
 * sideways to retune it, up/down to change its loudness. The thin ghost line marks
 * the pure (unrounded) partial, so the cost of each rounding is visible. While sound
 * is playing, the live analyser spectrum glows behind the partials.
 */
'use strict';

const Spectrum = (() => {
  const H = 250;
  const KEYS_H = 22;
  const BASE = H - KEYS_H - 8;
  const TOP = 40;
  const PAD = 26;
  const DB_RANGE = 42;

  let wrap = null;
  let svg = null;
  let canvas = null;
  let cursorG = null;
  let cb = {};
  let L = null;
  let frozen = null;
  let drag = null;
  let lastClick = { id: null, time: 0 };
  let loopOn = false;
  let freqData = null;

  function init(container, callbacks) {
    wrap = container;
    cb = callbacks;
    canvas = document.createElement('canvas');
    canvas.className = 'spectrum-live';
    svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'spectrum-svg');
    wrap.append(canvas, svg);
    svg.addEventListener('pointerdown', onDown);
    svg.addEventListener('pointermove', onMove);
    svg.addEventListener('pointerup', onUp);
    svg.addEventListener('pointercancel', onUp);
    svg.addEventListener('pointerleave', () => { if (!drag) { setCursor(null); cb.onHover(null); } });
    new ResizeObserver(() => cb.requestRender()).observe(wrap);
  }

  function computeRange(chord, state) {
    const fs = [state.params.fundamentalHz];
    for (const n of chord.notes) {
      if (n.muted && !state.view.showMuted) continue;
      fs.push(n.freqNotated, n.freqPure);
    }
    let lo = Math.max(18, Math.min(...fs) / 1.4);
    let hi = Math.min(20000, Math.max(...fs) * 1.4);
    const minOct = 3;
    const span = Math.log2(hi / lo);
    if (span < minOct) {
      const grow = Math.pow(2, (minOct - span) / 2);
      lo = Math.max(16, lo / grow);
      hi = Math.min(20000, hi * grow);
    }
    return { lo, hi };
  }

  function render(state, chord, ui) {
    if (!svg) return;
    const W = Math.max(300, wrap.clientWidth || 800);
    const range = frozen || computeRange(chord, state);
    const { lo, hi } = range;
    const lspan = Math.log2(hi / lo);
    const x = (f) => PAD + (Math.log2(f / lo) / lspan) * (W - 2 * PAD);
    const maxGain = Math.max(1e-6, ...chord.notes.map((n) => n.gain));
    const yFor = (g) => {
      const db = Math.max(-DB_RANGE, 20 * Math.log10(Math.max(1e-9, g) / maxGain));
      return BASE - Math.max(0.06, 1 + db / DB_RANGE) * (BASE - TOP);
    };
    L = { W, lo, hi, x, yFor, maxGain, range, items: [] };

    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.style.height = H + 'px';
    canvas.width = Math.round(W * devicePixelRatio);
    canvas.height = Math.round(H * devicePixelRatio);
    canvas.style.height = H + 'px';

    const a4 = state.params.a4;
    const out = [];

    // semitone ribbon
    const mLo = Math.ceil(Theory.freqToMidi(lo, a4));
    const mHi = Math.floor(Theory.freqToMidi(hi, a4));
    for (let m = mLo - 1; m <= mHi + 1; m++) {
      const x0 = Math.max(PAD, x(Theory.midiToFreq(m - 0.5, a4)));
      const x1 = Math.min(W - PAD, x(Theory.midiToFreq(m + 0.5, a4)));
      if (x1 <= x0) continue;
      const black = [1, 3, 6, 8, 10].includes(Theory.mod(m, 12));
      out.push(`<rect class="key ${black ? 'black' : 'white'}" x="${x0.toFixed(2)}" y="${H - KEYS_H}" width="${(x1 - x0).toFixed(2)}" height="${KEYS_H}"/>`);
    }
    // octave grid
    for (let m = Math.ceil(mLo / 12) * 12; m <= mHi; m += 12) {
      const gx = x(Theory.midiToFreq(m, a4));
      out.push(`<line class="grid" x1="${gx}" x2="${gx}" y1="${TOP - 18}" y2="${H - KEYS_H}"/>`);
      out.push(`<text class="grid-label" x="${gx + 3}" y="${H - 7}">C${m / 12 - 1}</text>`);
    }
    // fundamental
    const f0 = state.params.fundamentalHz;
    if (f0 >= lo && f0 <= hi) {
      const fx = x(f0);
      out.push(`<line class="fund" x1="${fx}" x2="${fx}" y1="${TOP - 26}" y2="${BASE}"/>`);
      out.push(`<text class="fund-label" x="${fx - 7}" y="${TOP - 16}" text-anchor="end">f₀</text>`);
    }
    out.push(`<line class="baseline" x1="${PAD}" x2="${W - PAD}" y1="${BASE}" y2="${BASE}"/>`);

    const fam = state.view.colorFamilies;
    const sorted = [...chord.notes].filter((n) => !n.muted || state.view.showMuted).sort((a, b) => a.gain - b.gain);
    for (const n of sorted) {
      const nx = x(n.freqNotated);
      const ny = yFor(n.gain);
      const px = x(n.freqPure);
      const cls = [n.muted ? 'muted' : '', n.edited ? 'edited' : '', ui.selected === n.id ? 'selected' : '', ui.hover === n.id ? 'hover' : ''].join(' ');
      L.items.push({ id: n.id, x: nx, y: ny, note: n });
      out.push(`<g class="partial ${cls}" data-id="${n.id}" style="--h:${fam ? n.hue : 220}">`);
      if (Math.abs(px - nx) > 0.6) out.push(`<line class="pure" x1="${px}" x2="${px}" y1="${ny}" y2="${BASE}"/>`);
      out.push(`<line class="stem" x1="${nx}" x2="${nx}" y1="${ny}" y2="${BASE}"/>`);
      out.push(`<circle class="handle" cx="${nx}" cy="${ny}" r="5.5"/>`);
      out.push(`<text class="num" x="${nx}" y="${ny - 10}">${n.kind === 'extra' ? '+' : n.n}</text>`);
      out.push('</g>');
    }
    out.push('<g class="cursor"></g>');
    svg.innerHTML = out.join('');
    cursorG = svg.querySelector('.cursor');
    ensureLoop();
  }

  /* ---------- live analyser ---------- */

  function ensureLoop() {
    if (loopOn || !Engine.analyser) return;
    loopOn = true;
    requestAnimationFrame(drawLive);
  }

  function drawLive() {
    const an = Engine.analyser;
    const g = canvas.getContext('2d');
    if (!an || !L) { loopOn = false; return; }
    if (!freqData || freqData.length !== an.frequencyBinCount) freqData = new Float32Array(an.frequencyBinCount);
    an.getFloatFrequencyData(freqData);
    const dpr = devicePixelRatio;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, L.W, H);
    const binHz = Engine.sampleRate / an.fftSize;
    let loud = false;
    g.beginPath();
    g.moveTo(PAD, BASE);
    const steps = Math.floor(L.W - 2 * PAD);
    for (let i = 0; i <= steps; i += 1) {
      const f = L.lo * Math.pow(2, (i / steps) * Math.log2(L.hi / L.lo));
      const bin = Math.min(freqData.length - 1, Math.round(f / binHz));
      const db = freqData[bin];
      const v = Math.max(0, Math.min(1, (db + 100) / 70));
      if (v > 0.02) loud = true;
      g.lineTo(PAD + i, BASE - v * (BASE - TOP));
    }
    g.lineTo(L.W - PAD, BASE);
    g.closePath();
    if (loud) {
      const grad = g.createLinearGradient(0, TOP, 0, BASE);
      grad.addColorStop(0, 'rgba(236, 196, 116, 0.5)');
      grad.addColorStop(1, 'rgba(236, 196, 116, 0.02)');
      g.fillStyle = grad;
      g.fill();
    }
    requestAnimationFrame(drawLive);
  }

  /* ---------- interaction ---------- */

  function toSvg(e) {
    const r = svg.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * L.W, y: ((e.clientY - r.top) / r.height) * H };
  }

  function hit(e) {
    if (!L) return null;
    const t = e.target.closest && e.target.closest('[data-id]');
    if (t) return t.getAttribute('data-id');
    const p = toSvg(e);
    let best = null;
    let bd = 9;
    for (const it of L.items) {
      const dx = Math.abs(p.x - it.x);
      if (dx < bd && p.y > it.y - 18 && p.y < BASE + 4) { bd = dx; best = it.id; }
    }
    return best;
  }

  function setCursor(p) {
    if (!cursorG) return;
    if (!p || !L || p.x < PAD || p.x > L.W - PAD) { cursorG.innerHTML = ''; return; }
    const f = L.lo * Math.pow(2, ((p.x - PAD) / (L.W - 2 * PAD)) * Math.log2(L.hi / L.lo));
    const st = Store.state;
    const m = Theory.freqToMidi(f, st.params.a4);
    const sp = Theory.spell(Math.round(m), Theory.spellingContext(st.params));
    const txt = `${f < 1000 ? f.toFixed(1) : Math.round(f)} Hz · ${Theory.noteText(sp)} ${Theory.formatCents((m - Math.round(m)) * 100)}`;
    const right = p.x > L.W - 170;
    cursorG.innerHTML = `<line class="cursor-line" x1="${p.x}" x2="${p.x}" y1="${TOP - 26}" y2="${H - KEYS_H}"/>` +
      `<text class="cursor-text" x="${p.x + (right ? -6 : 6)}" y="${TOP - 26}" text-anchor="${right ? 'end' : 'start'}">${txt}</text>`;
  }

  function onDown(e) {
    if (e.button !== 0 || !L) return;
    const id = hit(e);
    if (!id) { cb.onSelect(null); return; }
    const n = Store.getChord().notes.find((q) => q.id === id);
    if (!n) return;
    const extra = n.kind === 'extra' ? Store.state.extras.find((x) => x.id === id) : null;
    const p = toSvg(e);
    drag = {
      id, x0: p.x, y0: p.y, axis: null, moved: false, pointerId: e.pointerId,
      target0: n.target, shift0: n.shift, midi0: extra ? extra.midi : null,
      gain0: n.gainMul, lastDelta: 0,
      preview: !Engine.playing && !n.muted,
    };
    frozen = { ...L.range };
    try { svg.setPointerCapture(e.pointerId); } catch (err) { /* synthetic pointer */ }
    if (drag.preview) {
      drag.holdTimer = setTimeout(() => startPreview(drag), 170);
    }
    cb.onDragState(true);
    e.preventDefault();
  }

  function startPreview(d) {
    if (!d || !d.preview || d.previewing) return;
    const n = Store.getChord().notes.find((q) => q.id === d.id);
    if (!n) return;
    d.previewing = true;
    Engine.previewStart(n);
  }

  function onMove(e) {
    if (!drag) {
      const id = hit(e);
      cb.onHover(id, e.clientX, e.clientY);
      svg.style.cursor = id ? 'grab' : 'crosshair';
      setCursor(id ? null : toSvg(e));
      return;
    }
    const p = toSvg(e);
    const dx = p.x - drag.x0;
    const dy = p.y - drag.y0;
    if (!drag.axis) {
      if (Math.hypot(dx, dy) < 4) return;
      drag.axis = Math.abs(dx) >= Math.abs(dy) ? 'pitch' : 'gain';
      drag.moved = true;
      Store.beginGesture();
      cb.onSelect(drag.id, { silent: true });
    }
    svg.style.cursor = 'grabbing';
    if (drag.axis === 'pitch') {
      const chord = Store.getChord();
      const pxPerSemi = (L.W - 2 * PAD) / (12 * Math.log2(L.hi / L.lo));
      const semis = (dx / pxPerSemi) * (e.shiftKey ? 0.2 : 1);
      const step = chord.centsMode ? 0.01 : chord.step;
      let tgt = Theory.snap(drag.target0 + semis, step);
      tgt = Math.min(Theory.MAX_MIDI, Math.max(Theory.MIN_MIDI, tgt));
      const delta = Math.round((tgt - drag.target0) * 1e6) / 1e6;
      if (delta === drag.lastDelta) return;
      drag.lastDelta = delta;
      if (drag.midi0 != null) Store.editNote(drag.id, { midi: drag.midi0 + delta }, { history: false });
      else Store.editNote(drag.id, { shift: Math.round((drag.shift0 + delta) * 1e6) / 1e6 }, { history: false });
      if (drag.preview) {
        const n = Store.getChord().notes.find((q) => q.id === drag.id);
        if (n) { startPreview(drag); Engine.previewMove(n.freq); }
      }
    } else {
      const db = (-dy / (BASE - TOP)) * DB_RANGE;
      const g = Math.min(8, Math.max(0.01, drag.gain0 * Math.pow(10, db / 20)));
      Store.editNote(drag.id, { gain: Math.round(g * 1000) / 1000 }, { history: false });
    }
    cb.onHover(drag.id, e.clientX, e.clientY);
  }

  function onUp() {
    if (!drag) return;
    const d = drag;
    drag = null;
    frozen = null;
    try { svg.releasePointerCapture(d.pointerId); } catch (err) { /* ignore */ }
    clearTimeout(d.holdTimer);
    if (d.previewing) Engine.previewStop();
    cb.onDragState(false);
    if (!d.moved) {
      const now = performance.now();
      if (lastClick.id === d.id && now - lastClick.time < 380) {
        cb.onToggleMute(d.id);
        lastClick = { id: null, time: 0 };
      } else {
        lastClick = { id: d.id, time: now };
        cb.onSelect(d.id, { toggle: true, noSound: d.previewing });
      }
    }
    cb.requestRender();
  }

  return { init, render, ensureLoop };
})();
