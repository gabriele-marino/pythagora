/* Pythagora — exports: MusicXML (Sibelius, Dorico, MuseScore, Finale), MIDI with
 * microtonal pitch bends, WAV audio and tab-separated text. */
'use strict';

const Exporter = (() => {
  const xmlEsc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  function describe(state) {
    const p = state.params;
    const f = Theory.FUNDAMENTALS.find((x) => x.id === p.fundId);
    const fund = p.fundSource === 'hz' ? `${Theory.trimNum(p.fundamentalHz, 2)} Hz` : `${f ? f.label : p.fundId}${p.octave}`;
    const kind = p.series === 'subharmonic' ? 'Subharmonic' : 'Harmonic';
    const mods = [];
    if (p.stretch !== 1) mods.push(`s=${Theory.trimNum(p.stretch)}`);
    if (p.exponent !== 1) mods.push(`x=${Theory.trimNum(p.exponent)}`);
    if (p.addHz !== 0) mods.push(`α=${Theory.trimNum(p.addHz, 2)} Hz`);
    return `${kind} series on ${fund}, partials ${p.first}–${p.last}${mods.length ? ' (' + mods.join(', ') + ')' : ''}`;
  }

  function fileStem(state) {
    const p = state.params;
    const fund = p.fundSource === 'hz' ? `${Math.round(p.fundamentalHz)}Hz` : `${p.fundId.replace('#', 's')}${p.octave}`;
    return `pythagora-${p.series}-${fund}-${p.first}-${p.last}`;
  }

  function download(name, data, type) {
    const blob = data instanceof Blob ? data : new Blob([data], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  /* ---------- MusicXML ---------- */

  const CLEFS = {
    s15: '<sign>G</sign><line>2</line><clef-octave-change>2</clef-octave-change>',
    treble: '<sign>G</sign><line>2</line>',
    bass: '<sign>F</sign><line>4</line>',
    b15: '<sign>F</sign><line>4</line><clef-octave-change>-2</clef-octave-change>',
  };

  function centsText(n) {
    const c = Math.round(n.labelCents);
    return c === 0 ? '' : Theory.formatCents(c, { unit: false });
  }

  function noteXml(n, { chord, staff, voice, annotate, naturals }) {
    const sp = n.spelled;
    const acc = Theory.ACC[sp.acc];
    const lines = ['<note>'];
    if (chord) lines.push('<chord/>');
    lines.push(`<pitch><step>${Theory.LETTERS[sp.letter]}</step>${sp.alter ? `<alter>${sp.alter}</alter>` : ''}<octave>${sp.octave}</octave></pitch>`);
    lines.push('<duration>4</duration>');
    lines.push(`<voice>${voice}</voice>`);
    lines.push('<type>whole</type>');
    if (sp.acc !== 'natural' || naturals) lines.push(`<accidental>${acc.xml}</accidental>`);
    if (staff) lines.push(`<staff>${staff}</staff>`);
    const ct = annotate ? centsText(n) : '';
    if (ct) lines.push(`<notations><technical><fingering>${xmlEsc(ct)}</fingering></technical></notations>`);
    lines.push('</note>');
    return lines.join('');
  }

  function restXml(staff, voice) {
    return `<note><rest measure="yes"/><duration>4</duration><voice>${voice}</voice><type>whole</type>${staff ? `<staff>${staff}</staff>` : ''}</note>`;
  }

  function header(title) {
    const date = new Date().toISOString().slice(0, 10);
    return [
      '<?xml version="1.0" encoding="UTF-8" standalone="no"?>',
      '<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 3.1 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">',
      '<score-partwise version="3.1">',
      `<work><work-title>${xmlEsc(title)}</work-title></work>`,
      '<identification>',
      '<encoding>',
      '<software>Pythagora — spectral harmony workbench</software>',
      `<encoding-date>${date}</encoding-date>`,
      '<supports element="accidental" type="yes"/>',
      '</encoding>',
      '</identification>',
    ].join('\n');
  }

  const ATTR_HEAD = '<divisions>1</divisions><key><fifths>0</fifths></key><time print-object="no"><beats>4</beats><beat-type>4</beat-type></time>';

  function musicXML(state, chord, opts = state.exportOpts) {
    const notes = chord.active;
    const title = describe(state);
    const naturals = state.view.showNaturals;
    const annotate = !!opts.annotate;
    const parts = [];

    if (opts.layout === 'staves') {
      // one staff per note, highest first (score order)
      [...notes].sort((a, b) => b.target - a.target).forEach((n, i) => {
        const id = `P${i + 1}`;
        const name = n.kind === 'extra' ? 'Added note' : `Partial ${n.n}`;
        const abbr = n.kind === 'extra' ? '+' : `${n.n}`;
        const ct = annotate ? centsText(n) : '';
        const dir = ct ? `<direction placement="above"><direction-type><words font-size="9">${xmlEsc(ct + '¢')}</words></direction-type></direction>` : '';
        parts.push({
          id, name, abbr,
          body: `<measure number="1"><attributes>${ATTR_HEAD}<clef>${CLEFS[Theory.staffFor(n.staffMidi)]}</clef></attributes>${dir}${noteXml(n, { voice: 1, annotate: false, naturals })}<barline location="right"><bar-style>light-heavy</bar-style></barline></measure>`,
        });
      });
    } else {
      const groups = { s15: [], treble: [], bass: [], b15: [] };
      for (const n of notes) groups[Theory.staffFor(n.staffMidi)].push(n);
      const single = (key, id, name, abbr) => {
        const list = groups[key];
        const body = list.map((n, i) => noteXml(n, { chord: i > 0, voice: 1, annotate, naturals })).join('');
        parts.push({
          id, name, abbr,
          body: `<measure number="1"><attributes>${ATTR_HEAD}<clef>${CLEFS[key]}</clef></attributes>${body}<barline location="right"><bar-style>light-heavy</bar-style></barline></measure>`,
        });
      };
      if (groups.s15.length) single('s15', 'P0', 'Spectrum (15ma)', '15ma');
      const t = groups.treble;
      const b = groups.bass;
      const tXml = t.length ? t.map((n, i) => noteXml(n, { chord: i > 0, staff: 1, voice: 1, annotate, naturals })).join('') : restXml(1, 1);
      const bXml = b.length ? b.map((n, i) => noteXml(n, { chord: i > 0, staff: 2, voice: 5, annotate, naturals })).join('') : restXml(2, 5);
      parts.push({
        id: 'P1', name: 'Spectrum', abbr: 'Spec.',
        body: `<measure number="1"><attributes>${ATTR_HEAD}<staves>2</staves><clef number="1">${CLEFS.treble}</clef><clef number="2">${CLEFS.bass}</clef></attributes>${tXml}<backup><duration>4</duration></backup>${bXml}<barline location="right"><bar-style>light-heavy</bar-style></barline></measure>`,
      });
      if (groups.b15.length) single('b15', 'P2', 'Spectrum (15mb)', '15mb');
    }

    const partList = ['<part-list>'];
    if (parts.length > 1) partList.push('<part-group type="start" number="1"><group-symbol>bracket</group-symbol><group-barline>yes</group-barline></part-group>');
    for (const p of parts) partList.push(`<score-part id="${p.id}"><part-name>${xmlEsc(p.name)}</part-name><part-abbreviation>${xmlEsc(p.abbr)}</part-abbreviation></score-part>`);
    if (parts.length > 1) partList.push('<part-group type="stop" number="1"/>');
    partList.push('</part-list>');

    const body = parts.map((p) => `<part id="${p.id}">${p.body}</part>`).join('\n');
    return `${header(title)}\n${partList.join('\n')}\n${body}\n</score-partwise>\n`;
  }

  /* ---------- MIDI (SMF type 0, pitch bend per channel, ±2 semitone bend range) ---------- */

  const GM_PROGRAM = {
    sine: 73, glass: 92, organ: 19, bowed: 48, reed: 71, flute: 73, brass: 61, choir: 52, bell: 14,
    acoustic_grand_piano: 0, celesta: 8, glockenspiel: 9, vibraphone: 11, marimba: 12, tubular_bells: 14,
    church_organ: 19, violin: 40, viola: 41, cello: 42, contrabass: 43, pizzicato_strings: 45, orchestral_harp: 46,
    string_ensemble_1: 48, choir_aahs: 52, trumpet: 56, trombone: 57, tuba: 58, french_horn: 60,
    oboe: 68, bassoon: 70, clarinet: 71,
  };

  function vlq(n) {
    const bytes = [n & 0x7f];
    while ((n >>= 7)) bytes.unshift((n & 0x7f) | 0x80);
    return bytes;
  }

  function midiFile(state, chord) {
    const pure = state.sound.tuning === 'pure';
    const inst = Engine.instrument;
    const program = GM_PROGRAM[inst.sf || inst.id] ?? 0;
    const notes = chord.active.map((n) => {
      const m = Theory.freqToMidi(pure ? n.freqPure : n.freqNotated, 440); // MIDI players assume A4 = 440 Hz
      const key = Math.max(0, Math.min(127, Math.round(m)));
      const bend = Math.max(0, Math.min(16383, Math.round(8192 + ((m - key) / 2) * 8192)));
      return { key, bend, gain: n.gain };
    });
    const maxGain = Math.max(1e-6, ...notes.map((n) => n.gain));
    const channels = [0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 15];
    const groups = [];
    for (const n of notes) {
      let g = groups.find((q) => Math.abs(q.bend - n.bend) <= 2);
      if (!g && groups.length < channels.length) groups.push((g = { bend: n.bend, ch: channels[groups.length], notes: [] }));
      if (!g) g = groups.reduce((a, b) => (Math.abs(a.bend - n.bend) < Math.abs(b.bend - n.bend) ? a : b));
      g.notes.push(n);
    }

    const ev = [];
    const push = (...b) => ev.push(0, ...b); // delta 0
    // tempo 60 bpm, 4/4
    ev.push(0, 0xff, 0x51, 0x03, 0x0f, 0x42, 0x40);
    ev.push(0, 0xff, 0x58, 0x04, 4, 2, 24, 8);
    const title = new TextEncoder().encode(describe(state));
    ev.push(0, 0xff, 0x03, ...vlq(title.length), ...title);
    for (const g of groups) {
      const c = g.ch;
      push(0xb0 | c, 101, 0); push(0xb0 | c, 100, 0); push(0xb0 | c, 6, 2); push(0xb0 | c, 38, 0);
      push(0xb0 | c, 101, 127); push(0xb0 | c, 100, 127);
      push(0xc0 | c, program);
      push(0xe0 | c, g.bend & 0x7f, (g.bend >> 7) & 0x7f);
    }
    for (const g of groups) {
      for (const n of g.notes) push(0x90 | g.ch, n.key, Math.max(20, Math.min(127, Math.round(36 + 91 * Math.sqrt(n.gain / maxGain)))));
    }
    const len = 1920; // a whole note at 480 ticks per quarter
    let first = true;
    for (const g of groups) {
      for (const n of g.notes) {
        ev.push(...(first ? vlq(len) : [0]), 0x80 | g.ch, n.key, 0);
        first = false;
      }
    }
    ev.push(0, 0xff, 0x2f, 0x00);

    const head = [0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 0x01, 0xe0];
    const trk = [0x4d, 0x54, 0x72, 0x6b, (ev.length >>> 24) & 255, (ev.length >>> 16) & 255, (ev.length >>> 8) & 255, ev.length & 255];
    return new Uint8Array([...head, ...trk, ...ev]);
  }

  /* ---------- WAV ---------- */

  function wavFromBuffer(buf) {
    const chs = buf.numberOfChannels;
    const len = buf.length;
    const data = new DataView(new ArrayBuffer(44 + len * chs * 2));
    const str = (o, s) => [...s].forEach((c, i) => data.setUint8(o + i, c.charCodeAt(0)));
    str(0, 'RIFF');
    data.setUint32(4, 36 + len * chs * 2, true);
    str(8, 'WAVE');
    str(12, 'fmt ');
    data.setUint32(16, 16, true);
    data.setUint16(20, 1, true);
    data.setUint16(22, chs, true);
    data.setUint32(24, buf.sampleRate, true);
    data.setUint32(28, buf.sampleRate * chs * 2, true);
    data.setUint16(32, chs * 2, true);
    data.setUint16(34, 16, true);
    str(36, 'data');
    data.setUint32(40, len * chs * 2, true);
    const chans = Array.from({ length: chs }, (_, c) => buf.getChannelData(c));
    let peak = 0;
    for (const c of chans) for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(c[i]));
    const norm = peak > 0.98 ? 0.98 / peak : 1;
    let o = 44;
    for (let i = 0; i < len; i++) {
      for (let c = 0; c < chs; c++) {
        const v = Math.max(-1, Math.min(1, chans[c][i] * norm));
        data.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true);
        o += 2;
      }
    }
    return new Blob([data.buffer], { type: 'audio/wav' });
  }

  /* ---------- tab-separated text (paste into Excel / Google Sheets) ---------- */

  function tsv(state, chord) {
    const p = state.params;
    const ctx = Theory.spellingContext(p);
    const rows = [['Partial no.', 'Ratio', 'Frequency (Hz)', 'Note name', 'Octave', '¢ dev.', 'Notated', 'Pure vs notated (¢)', 'Muted'].join('\t')];
    for (const n of chord.notes) {
      const et = Theory.spell(Math.round(n.exactMidi), ctx);
      const ratio = n.kind === 'extra' ? '' : p.series === 'subharmonic' ? `1/${Theory.trimNum(n.mult, 4)}` : Theory.trimNum(n.mult, 4);
      rows.push([
        n.kind === 'extra' ? '+' : n.n,
        ratio,
        n.exactFreq.toFixed(2),
        Theory.noteText(et, { ascii: true, withOctave: false }),
        et.octave,
        Theory.formatCents(n.etCents, { unit: false }).replace('−', '-').replace('±', ''),
        Theory.noteText(n.spelled, { ascii: true }) + (chord.centsMode ? ` ${Theory.formatCents(n.writtenCents, { unit: false }).replace('−', '-').replace('±0', '')}` : ''),
        Math.round(n.pureDev),
        n.muted ? 'yes' : '',
      ].join('\t'));
    }
    for (const s of chord.outOfRange) rows.push([s.n, '', s.freq > 0 ? s.freq.toFixed(2) : '—', 'out of range', '', '', '', '', ''].join('\t'));
    return rows.join('\n');
  }

  return { describe, fileStem, download, musicXML, midiFile, wavFromBuffer, tsv };
})();
