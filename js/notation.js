/* Pythagora — interactive staff notation (SVG + Bravura/SMuFL glyphs).
 *
 * The chord is engraved on a grand staff, with an extra treble-15ma staff above and a
 * bass-15mb staff below when partials go beyond comfortable ledger-line range.
 * Notes can be dragged vertically to retune them (snapping to the active grid),
 * clicked to audition/select, double-clicked to mute; double-clicking an empty
 * staff position adds a new note.
 */
'use strict';

const Notation = (() => {
  const SP = 10; // one staff space in SVG units
  const FONT = 4 * SP; // SMuFL fonts: 1 em = 4 staff spaces
  const NOTE_W = 1.688 * SP;
  const STEP = SP / 2;

  // [xmin, ymin, xmax, ymax] in staff spaces (y up), from Bravura's metadata.
  const ACC_BOX = {
    natural: [0, -1.34, 0.672, 1.364],
    sharp: [0, -1.392, 0.996, 1.4],
    flat: [0, -0.7, 0.904, 1.756],
    qflat: [0.004, -0.7, 0.908, 1.756],
    tqflat: [0.004, -0.7, 1.864, 1.756],
    qsharp: [0, -1.412, 0.716, 1.228],
    tqsharp: [0.012, -1.388, 1.268, 1.476],
    flatDown: [-0.284, -1.408, 0.904, 1.748],
    flatUp: [-0.284, -0.728, 0.904, 2.14],
    natDown: [0, -1.68, 0.952, 1.372],
    natUp: [-0.28, -1.328, 0.676, 1.704],
    sharpDown: [0, -2.056, 1.072, 1.4],
    sharpUp: [-0.08, -1.392, 0.996, 2.036],
  };

  const STAVES = {
    s15: { clef: '', clefLine: 3, topDia: 38, shift: -14, name: 'Treble 15ma' },
    treble: { clef: '', clefLine: 3, topDia: 38, shift: 0, name: 'Treble' },
    bass: { clef: '', clefLine: 1, topDia: 26, shift: 0, name: 'Bass' },
    b15: { clef: '', clefLine: 1, topDia: 26, shift: 14, name: 'Bass 15mb' },
  };
  const ORDER = ['s15', 'treble', 'bass', 'b15'];

  const staffFor = Theory.staffFor;

  let svg = null;
  let host = null;
  let cb = {};
  let layout = null; // last computed layout, used for hit-testing and positioning
  let frozen = null; // staff positions kept still while dragging
  let drag = null;
  let lastClick = { id: null, time: 0 };

  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

  function init(container, callbacks) {
    host = container;
    cb = callbacks;
    svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'score');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Chord in staff notation');
    host.appendChild(svg);
    svg.addEventListener('pointerdown', onDown);
    svg.addEventListener('pointermove', onMove);
    svg.addEventListener('pointerup', onUp);
    svg.addEventListener('pointercancel', onUp);
    svg.addEventListener('pointerleave', () => { if (!drag) cb.onHover(null); });
    svg.addEventListener('dblclick', onDblClick);
    new ResizeObserver(() => cb.requestRender()).observe(host);
  }

  /* ---------- layout ---------- */

  function computeLayout(state, chord, ui) {
    const view = state.view;
    const inst = Engine.instrument;
    const items = [];
    for (const n of chord.byPitch) {
      if (n.muted && !view.showMuted) continue;
      let staff = staffFor(n.staffMidi);
      if (drag && drag.id === n.id && drag.staff) {
        const w = n.spelled.dia + STAVES[drag.staff].shift - STAVES[drag.staff].topDia;
        if (w <= 14 && w >= -22) staff = drag.staff; // keep the dragged note on its staff while practical
      }
      const def = STAVES[staff];
      const acc = n.spelled.acc === 'natural' && !view.showNaturals ? null : n.spelled.acc;
      items.push({
        note: n,
        staff,
        written: n.spelled.dia + def.shift,
        acc,
        outOfRange: !!(inst.range && (n.target < inst.range[0] - 0.01 || n.target > inst.range[1] + 0.01)),
      });
    }

    const present = new Set(['treble', 'bass']);
    items.forEach((it) => present.add(it.staff));
    if (frozen) frozen.staves.forEach((s) => present.add(s));
    const staves = ORDER.filter((k) => present.has(k));

    // vertical extents of each staff (in units beyond its top/bottom line)
    const ext = {};
    for (const k of staves) {
      const def = STAVES[k];
      let above = 0;
      let below = 0;
      for (const it of items) {
        if (it.staff !== k) continue;
        above = Math.max(above, (it.written - def.topDia) * STEP);
        below = Math.max(below, (def.topDia - 8 - it.written) * STEP);
      }
      ext[k] = { above: above + 2.2 * SP, below: below + 2.2 * SP };
    }

    // staff top-line y positions
    const staffY = {};
    if (frozen && staves.every((k) => k in frozen.staffY)) {
      Object.assign(staffY, frozen.staffY);
    } else {
      let y = Math.max(4 * SP, ext[staves[0]].above + SP);
      staves.forEach((k, i) => {
        if (i > 0) {
          const prev = staves[i - 1];
          const gap = Math.max(6 * SP, ext[prev].below + ext[k].above);
          y += 4 * SP + gap;
        }
        staffY[k] = y;
      });
    }

    for (const it of items) {
      const def = STAVES[it.staff];
      it.y = staffY[it.staff] + (def.topDia - it.written) * STEP;
    }

    // notehead columns: a note moves right until no note in that column is within a second
    let maxCol = 0;
    for (const k of staves) {
      const list = items.filter((it) => it.staff === k).sort((a, b) => a.written - b.written || a.note.target - b.note.target);
      const placed = [];
      for (const it of list) {
        let c = 0;
        while (placed.some((o) => o.col === c && Math.abs(o.written - it.written) <= 1)) c++;
        it.col = c;
        maxCol = Math.max(maxCol, c);
        placed.push(it);
      }
    }

    // accidental columns, top to bottom, per staff
    const PAD = 0.12 * SP;
    let accBlock = 0;
    for (const k of staves) {
      const cols = [];
      const list = items.filter((it) => it.staff === k && it.acc).sort((a, b) => a.y - b.y);
      for (const it of list) {
        const box = ACC_BOX[it.acc];
        it.accTop = it.y - box[3] * SP;
        it.accBot = it.y - box[1] * SP;
        it.accW = (box[2] - box[0]) * SP;
        let c = 0;
        for (;; c++) {
          if (!cols[c]) cols[c] = { items: [], w: 0 };
          const clash = cols[c].items.some((o) => it.accTop < o.accBot + PAD && it.accBot > o.accTop - PAD);
          if (!clash) break;
        }
        cols[c].items.push(it);
        cols[c].w = Math.max(cols[c].w, it.accW);
        it.accCol = c;
      }
      let offset = 0.32 * SP;
      cols.forEach((col) => {
        col.right = offset;
        offset += col.w + 0.16 * SP;
      });
      for (const it of list) {
        it.accRightOffset = cols[it.accCol].right;
      }
      accBlock = Math.max(accBlock, offset);
    }

    // horizontal layout: [brace|clefs  accidentals chord ‖]  labels — centred in the view
    const labelsOn = view.showNumbers || view.showCents;
    const digits = Math.max(1, ...items.map((it) => (it.note.kind === 'extra' ? 1 : String(it.note.n).length)));
    const pillW = 1.25 * SP + digits * 0.62 * SP;
    const labelW = (view.showNumbers ? pillW + 0.5 * SP : 0) + (view.showCents ? 4.4 * SP : 0);
    const notesW = NOTE_W * (maxCol + 1);
    const clefW = 1.6 * SP + 3.6 * SP;
    const systemW = 2.2 * SP + clefW + 2.4 * SP + accBlock + notesW + 3 * SP;
    const contentW = systemW + (labelsOn ? 2.4 * SP + labelW : 0) + 1.5 * SP;

    const pxW = Math.max(280, host.clientWidth || 800);
    const estHeight = (frozen ? frozen.bottom - frozen.top : null) || Math.max(24 * SP, items.length * 1.62 * SP + 6 * SP);
    const zoom = Math.max(0.6, Math.min(1.6, pxW / contentW, Math.max(0.75, 820 / estHeight)));
    const width = Math.max(contentW, pxW / zoom);
    const ox = (width - contentW) / 2;
    const leftEdge = ox + 2.2 * SP;
    const clefEnd = leftEdge + clefW;
    const chordX = clefEnd + 2.4 * SP + accBlock;
    const staffEnd = chordX + notesW + 3 * SP;

    for (const it of items) {
      it.x = chordX + it.col * NOTE_W;
      it.cx = it.x + NOTE_W / 2;
    }
    const labelX = staffEnd + 2.4 * SP;

    // label placement: keep labels near their notes without overlapping
    const labels = labelsOn ? [...items].sort((a, b) => a.y - b.y || b.note.target - a.note.target) : [];
    const GAP = 1.62 * SP;
    labels.forEach((it) => { it.ly = it.y; });
    for (let iter = 0; iter < 80; iter++) {
      let moved = false;
      for (let i = 1; i < labels.length; i++) {
        const a = labels[i - 1];
        const b = labels[i];
        const overlap = a.ly + GAP - b.ly;
        if (overlap > 0.01) {
          a.ly -= overlap / 2;
          b.ly += overlap / 2;
          moved = true;
        }
      }
      if (!moved) break;
    }
    for (let i = 1; i < labels.length; i++) labels[i].ly = Math.max(labels[i].ly, labels[i - 1].ly + GAP);

    const lastStaff = staves[staves.length - 1];
    let top = 0;
    let bottom = staffY[lastStaff] + 4 * SP + ext[lastStaff].below + SP;
    if (labels.length) {
      top = Math.min(top, labels[0].ly - 1.6 * SP);
      bottom = Math.max(bottom, labels[labels.length - 1].ly + 1.6 * SP);
    }
    if (frozen) {
      top = Math.min(top, frozen.top);
      bottom = Math.max(bottom, frozen.bottom);
    }

    return { items, staves, staffY, width, top, bottom, zoom, chordX, notesW, maxCol, labelX, pillW, leftEdge, clefEnd, staffEnd, labelsOn, view };
  }

  /* ---------- drawing ---------- */

  function glyph(ch, x, y, cls = '', extra = '') {
    return `<text class="g ${cls}" x="${x.toFixed(2)}" y="${y.toFixed(2)}" ${extra}>${ch}</text>`;
  }

  function render(state, chord, ui) {
    if (!svg) return;
    const L = computeLayout(state, chord, ui);
    layout = L;
    const out = [];
    const { width, top, bottom, staves, staffY } = L;
    const height = bottom - top;
    svg.setAttribute('viewBox', `0 ${top.toFixed(1)} ${width.toFixed(1)} ${height.toFixed(1)}`);
    svg.style.height = `${(height * L.zoom).toFixed(0)}px`;
    svg.style.fontSize = `${FONT}px`;

    out.push(`<rect class="bg" x="0" y="${top}" width="${width}" height="${height}"/>`);

    const sysTop = staffY[staves[0]];
    const sysBot = staffY[staves[staves.length - 1]] + 4 * SP;
    const x0 = L.leftEdge + 1.6 * SP;
    const x1 = L.staffEnd;

    // staves
    for (const k of staves) {
      const y = staffY[k];
      for (let i = 0; i < 5; i++) out.push(`<line class="staff" x1="${x0}" x2="${x1}" y1="${y + i * SP}" y2="${y + i * SP}"/>`);
      out.push(glyph(STAVES[k].clef, x0 + 0.9 * SP, y + STAVES[k].clefLine * SP, 'clef'));
    }
    out.push(`<line class="sysline" x1="${x0}" x2="${x0}" y1="${sysTop}" y2="${sysBot}"/>`);
    // final barline (thin + thick) through the whole system
    out.push(`<line class="barline" x1="${x1 - 0.85 * SP}" x2="${x1 - 0.85 * SP}" y1="${sysTop}" y2="${sysBot}"/>`);
    out.push(`<rect class="barline-thick" x="${x1 - 0.5 * SP}" y="${sysTop}" width="${0.5 * SP}" height="${sysBot - sysTop}"/>`);
    // brace spanning the system
    const braceH = sysBot - sysTop;
    const s = braceH / FONT;
    out.push(`<text class="g brace" transform="translate(${L.leftEdge - 0.2 * SP} ${sysBot}) scale(${Math.min(1.9, 0.55 + s * 0.38).toFixed(3)} ${s.toFixed(3)})"></text>`);

    // ledger lines
    for (const k of staves) {
      const def = STAVES[k];
      const list = L.items.filter((it) => it.staff === k);
      const ledger = (d) => {
        const users = list.filter((it) => (d > def.topDia ? it.written >= d : it.written <= d));
        if (!users.length) return;
        const c0 = Math.min(...users.map((u) => u.col));
        const c1 = Math.max(...users.map((u) => u.col));
        const lx0 = L.chordX + c0 * NOTE_W - 0.4 * SP;
        const lx1 = L.chordX + (c1 + 1) * NOTE_W + 0.4 * SP;
        const y = staffY[k] + (def.topDia - d) * STEP;
        out.push(`<line class="ledger" x1="${lx0}" x2="${lx1}" y1="${y}" y2="${y}"/>`);
      };
      const maxW = Math.max(-1e9, ...list.map((it) => it.written));
      const minW = Math.min(1e9, ...list.map((it) => it.written));
      for (let d = def.topDia + 2; d <= maxW; d += 2) ledger(d);
      for (let d = def.topDia - 10; d >= minW; d -= 2) ledger(d);
    }

    // leader lines + labels
    const view = L.view;
    const familyColors = view.colorFamilies;
    if (L.labelsOn) {
      for (const it of L.items) {
        const n = it.note;
        const nx = L.chordX + L.notesW + 0.5 * SP;
        const lx = L.labelX - 0.5 * SP;
        const mx = (nx + lx) / 2;
        const cls = labelClass(it, ui);
        out.push(`<path class="leader ${cls}" d="M${nx} ${it.y} C${mx} ${it.y} ${mx} ${it.ly} ${lx} ${it.ly}"/>`);
        out.push(labelSvg(it, L, ui, familyColors));
      }
    }

    // noteheads and accidentals
    for (const it of L.items) {
      const n = it.note;
      const cls = noteClass(it, ui);
      out.push(`<g class="note ${cls}" data-id="${n.id}">`);
      if (it.acc) {
        const box = ACC_BOX[it.acc];
        const right = L.chordX - it.accRightOffset;
        out.push(glyph(Theory.ACC[it.acc].glyph, right - box[2] * SP, it.y, 'acc'));
      }
      if (it.outOfRange) out.push(`<ellipse class="range-ring" cx="${it.cx}" cy="${it.y}" rx="${NOTE_W * 0.85}" ry="${SP * 0.95}"/>`);
      out.push(glyph('', it.x, it.y, 'head'));
      out.push('</g>');
    }

    svg.innerHTML = out.join('');
  }

  function noteClass(it, ui) {
    const n = it.note;
    const c = [];
    if (n.muted) c.push('muted');
    if (n.edited) c.push('edited');
    if (n.kind === 'extra') c.push('extra');
    if (ui.selected === n.id) c.push('selected');
    if (ui.hover === n.id) c.push('hover');
    if (it.outOfRange) c.push('oor');
    return c.join(' ');
  }

  function labelClass(it, ui) { return noteClass(it, ui); }

  function labelSvg(it, L, ui, familyColors) {
    const n = it.note;
    const view = L.view;
    const parts = [`<g class="label ${labelClass(it, ui)}" data-id="${n.id}" style="--h:${familyColors ? n.hue : 220}">`];
    let x = L.labelX;
    const y = it.ly;
    if (view.showNumbers) {
      const txt = n.kind === 'extra' ? '+' : String(n.n);
      const w = L.pillW;
      parts.push(`<rect class="pill${n.edited ? ' pill-edited' : ''}" x="${x}" y="${y - 0.72 * SP}" width="${w}" height="${1.44 * SP}" rx="${0.72 * SP}"/>`);
      parts.push(`<text class="pill-text" x="${x + w / 2}" y="${y + 0.38 * SP}">${esc(txt)}</text>`);
      x += w + 0.5 * SP;
    }
    if (view.showCents) {
      const c = Math.round(n.labelCents);
      const txt = n.kind === 'extra' && c === 0 ? '' : Theory.formatCents(c);
      parts.push(`<text class="cents${c === 0 ? ' zero' : ''}" x="${x}" y="${y + 0.4 * SP}">${esc(txt)}</text>`);
    }
    parts.push('</g>');
    return parts.join('');
  }

  /* ---------- interaction ---------- */

  function toSvg(e) {
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    return pt.matrixTransform(svg.getScreenCTM().inverse());
  }

  function hitTest(e) {
    if (!layout) return null;
    const tagged = e.target.closest && e.target.closest('[data-id]');
    if (tagged) return tagged.getAttribute('data-id');
    const p = toSvg(e);
    let best = null;
    let bestD = Infinity;
    for (const it of layout.items) {
      const left = layout.chordX - (it.acc ? it.accRightOffset + it.accW : 0) - 0.6 * SP;
      const right = it.x + NOTE_W + 0.6 * SP;
      if (p.x < left || p.x > right) continue;
      const d = Math.abs(p.y - it.y);
      if (d < 0.8 * SP && d < bestD) { best = it.note.id; bestD = d; }
    }
    return best;
  }

  function findNote(id) { return Store.getChord().notes.find((n) => n.id === id); }

  function onDown(e) {
    if (e.button !== 0) return;
    const id = hitTest(e);
    if (!id) {
      cb.onSelect(null);
      return;
    }
    const n = findNote(id);
    if (!n) return;
    const it = layout.items.find((q) => q.note.id === id);
    const extra = n.kind === 'extra' ? Store.state.extras.find((x) => x.id === id) : null;
    drag = {
      id,
      pointerId: e.pointerId,
      y0: toSvg(e).y,
      target0: n.target,
      shift0: n.shift,
      midi0: extra ? extra.midi : null,
      lastDelta: 0,
      moved: false,
      staff: it ? it.staff : null,
      preview: !Engine.playing && !n.muted,
    };
    frozen = { staves: [...layout.staves], staffY: { ...layout.staffY }, top: layout.top, bottom: layout.bottom };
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
      const id = hitTest(e);
      cb.onHover(id, e.clientX, e.clientY);
      svg.style.cursor = id ? 'ns-resize' : 'default';
      return;
    }
    const y = toSvg(e).y;
    if (!drag.moved && Math.abs(y - drag.y0) < 2.5) return;
    if (!drag.moved) {
      drag.moved = true;
      Store.beginGesture();
      cb.onSelect(drag.id, { silent: true });
    }
    const chord = Store.getChord();
    const fine = e.shiftKey ? 0.2 : 1;
    const semis = ((drag.y0 - y) / STEP) * (12 / 7) * fine;
    const step = chord.centsMode ? 0.01 : chord.step;
    let tgt = Theory.snap(drag.target0 + semis, step);
    tgt = Math.min(Theory.MAX_MIDI, Math.max(Theory.MIN_MIDI, tgt));
    const delta = Math.round((tgt - drag.target0) * 1e6) / 1e6;
    if (delta === drag.lastDelta) return;
    drag.lastDelta = delta;
    if (drag.midi0 != null) Store.editNote(drag.id, { midi: drag.midi0 + delta }, { history: false });
    else Store.editNote(drag.id, { shift: Math.round((drag.shift0 + delta) * 1e6) / 1e6 }, { history: false });
    if (drag.preview) {
      const n = findNote(drag.id);
      if (n) Engine.previewMove(n.freq);
    }
    cb.onHover(drag.id, e.clientX, e.clientY);
  }

  function onUp(e) {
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
      const isDouble = lastClick.id === d.id && now - lastClick.time < 380;
      lastClick = { id: d.id, time: now };
      if (isDouble) {
        cb.onToggleMute(d.id);
        lastClick = { id: null, time: 0 };
      } else {
        cb.onSelect(d.id, { toggle: true, noSound: d.previewing });
      }
    }
    cb.requestRender();
  }

  function onDblClick(e) {
    if (hitTest(e)) return; // handled as mute toggle in onUp
    if (!layout) return;
    const p = toSvg(e);
    if (p.x < layout.clefEnd || p.x > layout.staffEnd) return;
    // nearest staff to the pointer
    let best = null;
    let bestD = Infinity;
    for (const k of layout.staves) {
      const yTop = layout.staffY[k];
      const d = p.y < yTop ? yTop - p.y : p.y > yTop + 4 * SP ? p.y - yTop - 4 * SP : 0;
      if (d < bestD) { bestD = d; best = k; }
    }
    if (!best || bestD > 6 * SP) return;
    const def = STAVES[best];
    const written = def.topDia + Math.round((layout.staffY[best] - p.y) / STEP);
    const dia = written - def.shift;
    const letter = Theory.mod(dia, 7);
    const octave = Math.floor(dia / 7);
    const midi = 12 * (octave + 1) + Theory.LETTER_PC[letter];
    if (midi < Theory.MIN_MIDI || midi > Theory.MAX_MIDI) return;
    cb.onAdd(midi);
  }

  /* Screen position of a note (for floating toolbars). */
  function locate(id) {
    if (!layout || !svg) return null;
    const it = layout.items.find((q) => q.note.id === id);
    if (!it) return null;
    const m = svg.getScreenCTM();
    if (!m) return null;
    const pt = svg.createSVGPoint();
    pt.x = it.cx;
    pt.y = it.y;
    const p = pt.matrixTransform(m);
    return { x: p.x, y: p.y };
  }

  return { init, render, locate, get dragging() { return !!drag; } };
})();
