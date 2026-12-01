/* Pythagora — pitch, spectrum and spelling mathematics.
 *
 * Pitches are handled as floating-point MIDI numbers ("midi"): 60 = middle C,
 * 69 = A4 (the reference pitch, 440 Hz by default), 1 unit = 1 equal-tempered semitone.
 */
'use strict';

const Theory = (() => {
  const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  const LETTER_PC = [0, 2, 4, 5, 7, 9, 11];

  /* Notation range (C0 – C9). Partials outside it are listed but not written. */
  const MIN_MIDI = 12;
  const MAX_MIDI = 120;

  /* Fundamental pitch names offered in the UI (spelled, so "auto" spelling can follow them). */
  const FUNDAMENTALS = [
    ['C', 0, 0], ['C#', 0, 1], ['Db', 1, -1], ['D', 1, 0], ['D#', 1, 1], ['Eb', 2, -1], ['E', 2, 0],
    ['F', 3, 0], ['F#', 3, 1], ['Gb', 4, -1], ['G', 4, 0], ['G#', 4, 1], ['Ab', 5, -1], ['A', 5, 0],
    ['A#', 5, 1], ['Bb', 6, -1], ['B', 6, 0],
  ].map(([id, letter, alter]) => ({
    id, letter, alter,
    pc: mod(LETTER_PC[letter] + alter, 12),
    label: LETTERS[letter] + (alter > 0 ? '♯' : alter < 0 ? '♭' : ''),
  }));

  /* Accidentals: SMuFL glyph (Bravura), MusicXML name, alteration in semitones, text forms. */
  const ACC = {
    natural:   { glyph: '', xml: 'natural',              alter: 0,     base: '',  micro: '',   ascii: '',   asciiMicro: '' },
    sharp:     { glyph: '', xml: 'sharp',                alter: 1,     base: '♯', micro: '',   ascii: '#',  asciiMicro: '' },
    flat:      { glyph: '', xml: 'flat',                 alter: -1,    base: '♭', micro: '',   ascii: 'b',  asciiMicro: '' },
    qsharp:    { glyph: '', xml: 'quarter-sharp',        alter: 0.5,   base: '',  micro: '+¼', ascii: '',   asciiMicro: '+1/4' },
    tqsharp:   { glyph: '', xml: 'three-quarters-sharp', alter: 1.5,   base: '♯', micro: '+¼', ascii: '#',  asciiMicro: '+1/4' },
    qflat:     { glyph: '', xml: 'quarter-flat',         alter: -0.5,  base: '',  micro: '−¼', ascii: '',   asciiMicro: '-1/4' },
    tqflat:    { glyph: '', xml: 'three-quarters-flat',  alter: -1.5,  base: '♭', micro: '−¼', ascii: 'b',  asciiMicro: '-1/4' },
    natUp:     { glyph: '', xml: 'natural-up',           alter: 0.25,  base: '',  micro: '+⅛', ascii: '',   asciiMicro: '+1/8' },
    natDown:   { glyph: '', xml: 'natural-down',         alter: -0.25, base: '',  micro: '−⅛', ascii: '',   asciiMicro: '-1/8' },
    sharpUp:   { glyph: '', xml: 'sharp-up',             alter: 1.25,  base: '♯', micro: '+⅛', ascii: '#',  asciiMicro: '+1/8' },
    sharpDown: { glyph: '', xml: 'sharp-down',           alter: 0.75,  base: '♯', micro: '−⅛', ascii: '#',  asciiMicro: '-1/8' },
    flatUp:    { glyph: '', xml: 'flat-up',              alter: -0.75, base: '♭', micro: '+⅛', ascii: 'b',  asciiMicro: '+1/8' },
    flatDown:  { glyph: '', xml: 'flat-down',            alter: -1.25, base: '♭', micro: '−⅛', ascii: 'b',  asciiMicro: '-1/8' },
  };

  const QUANTIZE = {
    semitone: { step: 1, label: 'Semitone' },
    quarter: { step: 0.5, label: '¼-tone' },
    eighth: { step: 0.25, label: '⅛-tone' },
    cents: { step: 1, label: 'Cents' }, // written to the nearest semitone, exact pitch kept in cents
  };

  function mod(a, n) { return ((a % n) + n) % n; }

  function freqToMidi(f, a4 = 440) { return 69 + 12 * Math.log2(f / a4); }
  function midiToFreq(m, a4 = 440) { return a4 * Math.pow(2, (m - 69) / 12); }

  function fundamentalMidi(fundId, octave) {
    const f = FUNDAMENTALS.find((x) => x.id === fundId) || FUNDAMENTALS[0];
    return 12 * (octave + 1) + LETTER_PC[f.letter] + f.alter;
  }

  /* fₙ = f₀·(s(n−1)+1)ˣ + α   (harmonic)
   * fₙ = f₀ / (s(n−1)+1)ˣ − α  (subharmonic) */
  function partialMultiplier(n, stretch, exponent) {
    const base = stretch * (n - 1) + 1;
    if (base <= 0) return NaN;
    return Math.pow(base, exponent);
  }

  function computeSeries(p) {
    const out = [];
    const sub = p.series === 'subharmonic';
    for (let n = p.first; n <= p.last; n++) {
      const mult = partialMultiplier(n, p.stretch, p.exponent);
      let freq = sub ? p.fundamentalHz / mult - p.addHz : p.fundamentalHz * mult + p.addHz;
      let midi = freq > 0 && isFinite(freq) ? freqToMidi(freq, p.a4) : NaN;
      const valid = isFinite(midi) && midi >= MIN_MIDI - 0.5 && midi <= MAX_MIDI + 0.5;
      out.push({ n, mult, freq, midi: isFinite(midi) ? midi : null, valid });
    }
    return out;
  }

  function gridStep(mode) { return (QUANTIZE[mode] || QUANTIZE.quarter).step; }

  function snap(m, step) { return Math.round(m / step + 1e-9) * step; }

  /* ---------- spelling ---------- */

  const SHARP_SPELL = [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0], [3, 0], [3, 1], [4, 0], [4, 1], [5, 0], [5, 1], [6, 0]];
  const FLAT_SPELL = [[0, 0], [1, -1], [1, 0], [2, -1], [2, 0], [3, 0], [4, -1], [4, 0], [5, -1], [5, 0], [6, -1], [6, 0]];
  // Diatonic steps for each chromatic interval above the fundamental (m2, M2, m3, M3, P4, A4, P5, m6, M6, m7, M7).
  const INTERVAL_STEPS = [0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6];

  function spellingContext(params) {
    const f = FUNDAMENTALS.find((x) => x.id === params.fundId) || FUNDAMENTALS[0];
    return { pref: params.spelling, fundLetter: f.letter, fundPc: f.pc, fundFlat: f.alter < 0 || f.id === 'F' };
  }

  /* Spell an integer semitone as [letterIndex, alteration ∈ {-1,0,1}]. */
  function spellSemitone(N, ctx) {
    const pc = mod(N, 12);
    let la;
    if (ctx.pref === 'sharps') la = SHARP_SPELL[pc];
    else if (ctx.pref === 'flats') la = FLAT_SPELL[pc];
    else {
      const letter = (ctx.fundLetter + INTERVAL_STEPS[mod(pc - ctx.fundPc, 12)]) % 7;
      const alter = mod(pc - LETTER_PC[letter] + 6, 12) - 6;
      la = Math.abs(alter) > 1 ? (ctx.fundFlat ? FLAT_SPELL : SHARP_SPELL)[pc] : [letter, alter];
    }
    let [letter, alter] = la;
    // E♯ B♯ F♭ C♭ read badly in microtonal contexts: use the plain natural instead.
    if (alter === 1 && (letter === 2 || letter === 6)) { letter = (letter + 1) % 7; alter = 0; }
    else if (alter === -1 && (letter === 3 || letter === 0)) { letter = (letter + 6) % 7; alter = 0; }
    return [letter, alter];
  }

  function accidentalFor(alter, r) {
    const base = alter > 0 ? 'sharp' : alter < 0 ? 'flat' : 'natural';
    if (Math.abs(r) < 1e-6) return base;
    if (Math.abs(Math.abs(r) - 0.25) < 1e-6) {
      const stem = base === 'natural' ? 'nat' : base;
      return stem + (r > 0 ? 'Up' : 'Down');
    }
    const total = alter + r;
    if (Math.abs(total - 0.5) < 1e-6) return 'qsharp';
    if (Math.abs(total - 1.5) < 1e-6) return 'tqsharp';
    if (Math.abs(total + 0.5) < 1e-6) return 'qflat';
    return 'tqflat';
  }

  /* Spell a pitch that lies on the ⅛-tone grid. Returns letter, octave, accidental key,
   * total alteration and the diatonic index (octave*7 + letter) used for staff placement. */
  function spell(m, ctx) {
    const q = snap(m, 0.25);
    const N0 = Math.floor(q + 1e-9);
    const frac = Math.round((q - N0) * 4) / 4;
    let cands;
    if (frac === 0) cands = [[N0, 0]];
    else if (frac === 0.25) cands = [[N0, 0.25]];
    else if (frac === 0.75) cands = [[N0 + 1, -0.25]];
    else cands = [[N0, 0.5], [N0 + 1, -0.5]];

    const upPreferred = ctx.pref === 'sharps' || (ctx.pref !== 'flats' && !ctx.fundFlat);
    let best = null;
    for (const [N, r] of cands) {
      const [letter, alter] = spellSemitone(N, ctx);
      const acc = accidentalFor(alter, r);
      let score = Math.abs(ACC[acc].alter) > 1 ? 1 : 0; // ¾-tone accidentals are harder to read
      if (r !== 0 && (r > 0) !== upPreferred) score += 0.1;
      if (!best || score < best.score) best = { N, r, letter, alter, acc, score };
    }
    const total = ACC[best.acc].alter;
    const naturalMidi = Math.round(q - total);
    const octave = Math.round((naturalMidi - LETTER_PC[best.letter]) / 12) - 1;
    return {
      letter: best.letter,
      octave,
      acc: best.acc,
      alter: total,
      dia: octave * 7 + best.letter,
      midi: q,
    };
  }

  function noteText(sp, { ascii = false, withOctave = true } = {}) {
    const a = ACC[sp.acc];
    const name = LETTERS[sp.letter] + (ascii ? a.ascii : a.base) + (withOctave ? sp.octave : '');
    const micro = ascii ? a.asciiMicro : a.micro;
    return micro ? `${name} ${micro}` : name;
  }

  function formatCents(c, { sign = true, unit = true } = {}) {
    const r = Math.round(c);
    const s = r > 0 ? (sign ? '+' : '') + r : r < 0 ? '−' + Math.abs(r) : '±0';
    return unit ? s + '¢' : s;
  }

  /* Colour families: partials an octave apart (n, 2n, 4n…) share the same odd "root". */
  function oddRoot(n) { while (n > 0 && n % 2 === 0) n /= 2; return n; }
  function familyHue(n) {
    if (!n) return 210;
    const idx = (oddRoot(n) - 1) / 2;
    return (42 + idx * 137.508) % 360; // golden-angle spacing keeps neighbouring families distinct
  }

  /* Which staff a pitch belongs on: treble 15ma / treble / bass / bass 15mb. */
  function staffFor(m) { return m >= 91 ? 's15' : m >= 60 ? 'treble' : m >= 31 ? 'bass' : 'b15'; }

  function isPrime(n) {
    if (n < 2) return false;
    for (let i = 2; i * i <= n; i++) if (n % i === 0) return false;
    return true;
  }

  const FILTERS = {
    all: () => true,
    odd: (n) => n % 2 === 1,
    even: (n) => n % 2 === 0 || n === 1,
    primes: (n) => n === 1 || isPrime(n),
    octaves: (n) => (n & (n - 1)) === 0,
  };

  function trimNum(x, digits = 3) {
    return String(Number(x.toFixed(digits)));
  }

  return {
    LETTERS, LETTER_PC, FUNDAMENTALS, ACC, QUANTIZE, FILTERS, MIN_MIDI, MAX_MIDI,
    mod, freqToMidi, midiToFreq, fundamentalMidi, partialMultiplier, computeSeries,
    gridStep, snap, spellingContext, spell, noteText, formatCents, oddRoot, familyHue, isPrime, trimNum, staffFor,
  };
})();
