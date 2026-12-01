/* Pythagora — interactive tutorial: a guided, hands-on tour of every control and of the theory behind it. */
'use strict';

const Tour = (() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const KEY = 'pythagora.tour';
  const SAVED_KEY = 'pythagora.tour.saved';
  const MOD = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl+';
  const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- figures (inline SVG, drawn from the theory itself) ---------- */

  const cents = (ratio) => 1200 * Math.log2(ratio);

  function figString() {
    const W = 320, x0 = 74, x1 = 314, A = 10, rowH = 36;
    const names = [['C2', 'f₀'], ['C3', '2 · f₀'], ['G3', '3 · f₀'], ['C4', '4 · f₀']];
    let g = '';
    for (let n = 1; n <= 4; n++) {
      const y = 20 + (n - 1) * rowH;
      const wave = (sgn) => {
        let d = '';
        for (let k = 0; k <= 96; k++) {
          const t = k / 96;
          d += (k ? 'L' : 'M') + (x0 + t * (x1 - x0)).toFixed(1) + ' ' + (y - sgn * A * Math.sin(n * Math.PI * t)).toFixed(1);
        }
        return d;
      };
      g += `<line x1="${x0}" y1="${y}" x2="${x1}" y2="${y}" class="axis"/>`;
      g += `<path d="${wave(1)}" class="w"/><path d="${wave(-1)}" class="w2"/>`;
      for (let k = 0; k <= n; k++) g += `<circle cx="${(x0 + (k / n) * (x1 - x0)).toFixed(1)}" cy="${y}" r="2.3" class="node"/>`;
      g += `<text x="0" y="${y - 1}" class="lbl">partial ${n}</text><text x="0" y="${y + 12}">${names[n - 1][1]} · ${names[n - 1][0]}</text>`;
    }
    return `<svg class="fig" viewBox="0 0 ${W} ${20 + 3 * rowH + 18}" role="img" aria-label="A string vibrating in one, two, three and four segments">${g}</svg>`;
  }

  function figLadder() {
    const names = ['octave', 'fifth', 'fourth', 'major third', 'minor third', 'septimal minor third', 'septimal whole tone', 'whole tone', 'small whole tone'];
    const rowH = 13, barX = 36, maxBar = 132, rows = 16;
    const semi = barX + (maxBar * 100) / 1200;
    let g = '';
    for (let n = 1; n <= rows; n++) {
      const c = cents((n + 1) / n);
      const y = 4 + (n - 1) * rowH;
      const w = (c / 1200) * maxBar;
      const cls = c < 100 ? 'bar sub' : c < 200 ? 'bar mid' : 'bar';
      g += `<text x="0" y="${y + 8}">${n}:${n + 1}</text>`;
      g += `<rect x="${barX}" y="${y + 1}" width="${w.toFixed(1)}" height="8" rx="2" class="${cls}"/>`;
      g += `<text x="${(barX + w + 5).toFixed(1)}" y="${y + 8}"><tspan class="lbl">${Math.round(c)}¢</tspan> ${names[n - 1] || ''}</text>`;
    }
    const H = 4 + rows * rowH;
    g += `<line x1="${semi}" y1="0" x2="${semi}" y2="${H}" class="grid"/><text x="${semi + 3}" y="${H + 11}" class="note">← semitone</text>`;
    return `<svg class="fig" viewBox="0 0 320 ${H + 14}" role="img" aria-label="Intervals between neighbouring partials, from the octave down to less than a semitone">${g}</svg>`;
  }

  function figDeviation() {
    const W = 320, x0 = 34, colW = 17.5, y0 = 62, scale = 44 / 50;
    let g = `<line x1="${x0 - 4}" y1="${y0}" x2="${W}" y2="${y0}" class="axis"/>`;
    for (const v of [50, -50]) {
      const y = y0 - v * scale;
      g += `<line x1="${x0 - 4}" y1="${y}" x2="${W}" y2="${y}" class="grid"/><text x="0" y="${y + 3.5}">${v > 0 ? '+' : '−'}50¢</text>`;
    }
    g += `<text x="0" y="${y0 + 3.5}">0</text>`;
    for (let n = 1; n <= 16; n++) {
      const e = cents(n);
      const d = e - 100 * Math.round(e / 100);
      const x = x0 + (n - 1) * colW;
      const h = Math.abs(d) * scale;
      if (h > 0.4) g += `<rect x="${x.toFixed(1)}" y="${(d > 0 ? y0 - h : y0).toFixed(1)}" width="11" height="${h.toFixed(1)}" rx="1.5" class="bar${d < 0 ? ' neg' : ''}"/>`;
      else g += `<circle cx="${(x + 5.5).toFixed(1)}" cy="${y0}" r="2.2" class="node"/>`;
      if (Math.abs(d) >= 5) {
        const ty = d > 0 ? y0 - h - 4 : y0 + h + 10;
        g += `<text x="${(x + 5.5).toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="middle" class="val">${d > 0 ? '+' : '−'}${Math.round(Math.abs(d))}</text>`;
      }
      g += `<text x="${(x + 5.5).toFixed(1)}" y="${y0 + 64}" text-anchor="middle" class="${n === 1 || n === 2 || n === 4 || n === 8 || n === 16 ? 'lbl' : ''}">${n}</text>`;
    }
    return `<svg class="fig" viewBox="0 0 ${W} ${y0 + 68}" role="img" aria-label="Deviation of partials 1 to 16 from equal temperament, in cents">${g}</svg>`;
  }

  function legend() {
    const src = $('#guide .acc-legend');
    return src ? `<div class="acc-legend tc-legend">${src.innerHTML}</div>` : '';
  }

  /* ---------- chapters & steps ---------- */

  const CHAPTERS = ['Welcome', 'The harmonic series', 'Building a series', 'Distortion', 'Notation', 'Listening', 'Shaping the chord', 'Views, saving & export', 'Next steps'];
  const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'];

  const base = () => ({});
  const play = async () => { if (!Engine.playing) await UI.play(); };
  // always (re)starts the sustained chord, even after an arpeggio
  const playChord = async () => { if (Engine.playing) Engine.stopChord(true); await UI.play(); };
  const playDemo = { label: '▶ Play the chord', run: () => playChord() };
  const arpDemo = { label: '↗ Arpeggio', run: () => UI.play('up') };

  const STEPS = [
    {
      ch: 0, title: 'Welcome to Pythagora', scene: base(),
      body: () => `
        <p>This tutorial walks you through every control and the theory behind it: what a harmonic spectrum is, how to bend it, how to write it down, and how to turn it into a chord you can hear, reshape and export to Sibelius.</p>
        <p>It is hands-on. Each step highlights part of the screen, and you can click, drag and listen while the tutorial is open. Some steps load an example. <b>Your own chord is put aside and comes back when you finish or close the tutorial.</b></p>
        <p class="tc-keys">Use <b>Next</b> and <b>Back</b> (or <kbd>←</kbd> <kbd>→</kbd> while this card has focus). <b>☰</b> jumps to any chapter, <kbd>Esc</kbd> closes.</p>`,
    },

    /* --- I · theory --- */
    {
      ch: 1, title: 'Every note is a chord', scene: base(),
      body: () => `
        <p>A string vibrates as a whole and, at the same time, in halves, thirds, quarters… Each of these modes is a <b>partial</b>. Partial <i>n</i> vibrates <i>n</i> times faster than the whole string, the <b>fundamental</b> f₀.</p>
        ${figString()}
        <p>The ear fuses the partials into one note, and their balance is what we hear as timbre. Spread out on a staff, the partials of a single low note form a chord: the <b>harmonic series</b>.</p>`,
      demos: [{ label: '↗ Hear it partial by partial', run: () => UI.play('up') }, { label: '▶ Hear it as one sound', run: () => playChord() }],
    },
    {
      ch: 1, title: 'Spectral music', target: '.score-card .paper',
      scene: { params: { fundId: 'E', octave: 1, last: 24 } },
      body: `
        <p>In the 1970s, Gérard Grisey and Tristan Murail, around the Ensemble l’Itinéraire in Paris, began to compose <i>from the inside of sound</i>. They analysed spectra and gave each partial to an instrument, so the ensemble rebuilds a sound like a giant synthesiser. This is often called <b>instrumental synthesis</b>.</p>
        <p>The classic example is the opening of Grisey’s <i>Partiels</i> (1975): the spectrum of a trombone’s low E, orchestrated partial by partial. That spectrum is on the staff now (E1, partials 1–24).</p>
        <p>Pythagora does the arithmetic: the notes, the microtones and the sound. That leaves you free to choose.</p>`,
      demos: [{ label: '▶ Hear the trombone spectrum', run: () => playChord() }, arpDemo],
    },
    {
      ch: 1, title: 'The intervals shrink', target: '.score-card .paper', scene: base(),
      body: () => `
        <p>Back to C2, partials 1–16. Going up the series, each step between neighbouring partials is smaller than the last: octave, fifth, fourth, major third, minor third…</p>
        ${figLadder()}
        <p>From the 9th partial on, the steps are smaller than a whole tone; from the 17th on, smaller than a semitone. That is why spectral harmony is microtonal by nature.</p>`,
      demos: [arpDemo],
    },
    {
      ch: 1, title: 'Why the microtones?', target: '.score-card .paper', scene: base(),
      body: () => `
        <p>Only the octaves of the fundamental (partials 1, 2, 4, 8, 16) fall exactly on piano keys. All the others lie in between. Here is how far each one is from equal temperament (100 cents = one semitone):</p>
        ${figDeviation()}
        <p>The 5th partial is a major third 14¢ flatter than the piano’s, the 7th is 31¢ flat, the 11th is almost exactly a quarter tone off (−49¢) and the 13th is 41¢ sharp.</p>
        <p>Even partials are octaves of lower ones (6 is 3 an octave up), so they add no new pitch class. On the staff, partials an octave apart share a <b>colour</b>, which makes these families easy to spot.</p>`,
    },

    /* --- II · building --- */
    {
      ch: 2, title: 'The fundamental', target: '#row-fund-note', scene: base(),
      body: `
        <p>Everything grows from partial 1. Choose its <b>note name</b> and <b>octave</b> (C4 is middle C), and the whole series follows.</p>
        <p>Low fundamentals (octaves 1–2) give the richest chords, because many partials then fall in the range instruments can play. The fundamental doesn’t have to be playable itself: it can stay silent as a “virtual” root under the chord.</p>
        <p class="try">Try it: set the octave to 1, then to 3, and watch the chord move.</p>`,
      demos: [{ label: '▶ Hear the fundamental', run: () => Engine.audition({ freq: Store.state.params.fundamentalHz }, 1.6) }],
    },
    {
      ch: 2, title: 'Frequency and reference pitch', target: '#row-fund-hz',
      body: `
        <p><b>Frequency</b> shows f₀ in hertz. Type any value to start between the keys, for example a pitch measured from a recording. A small blue badge then shows how far it is from the nearest note.</p>
        <p><b>A4</b> is the reference pitch for all note names and frequencies. 440 Hz is standard, many orchestras tune to 442–443 Hz, and baroque ensembles often play at 415. Changing it retunes everything.</p>
        <p>The <b>▶</b> button plays the fundamental on its own.</p>
        <p class="try">Try it: type 50 in the frequency box and press Enter.</p>`,
    },
    {
      ch: 2, title: 'Harmonic or subharmonic', target: '[data-bind="params.series"]',
      scene: { params: { series: 'subharmonic', octave: 7 } },
      body: `
        <p><b>Harmonic</b> multiplies the fundamental: f₀ × 1, 2, 3…, and the series grows upwards.</p>
        <p><b>Subharmonic</b> divides it: f₀ ÷ 1, 2, 3… It is the mirror image. The fundamental becomes the <i>top</i> note, and the intervals shrink as the series goes down.</p>
        <p>Undertones are rare in natural sounds, but theorists have long been drawn to them: Hugo Riemann used them to explain the minor triad, and Harry Partch built his “utonalities” on them.</p>
        <p>Because the series grows downwards, start high. This example is the undertone series of C7.</p>`,
      demos: [playDemo, { label: '↘ Arpeggio down', run: () => UI.play('down') }],
    },
    {
      ch: 2, title: 'Which partials', target: '#row-partials',
      scene: { params: { first: 7, last: 19 } },
      body: `
        <p><b>First</b> and <b>last partial</b> set the range of <i>n</i>. You can generate up to 64 notes at a time.</p>
        <p>Starting above 1 leaves out the bottom of the spectrum. Here partials 7–19 of C2 form a dense microtonal cluster. With a few low partials in place (say 2–10), you would still sense the absent fundamental: the ear reconstructs it, an effect known as the <i>missing fundamental</i>.</p>
        <p class="try">Try it: set the first partial back to 1, or the last one to 32.</p>`,
      demos: [playDemo],
    },
    {
      ch: 2, title: 'Keep partials', target: '#field-filter', scene: base(),
      body: `
        <p>Quick ways to thin out the spectrum:</p>
        <ul>
          <li><b>Odd</b>: 1, 3, 5, 7… A hollow sound, like a clarinet in its low register, where the odd partials dominate.</li>
          <li><b>Even</b>: the fundamental plus 2, 4, 6…, which is simply the series of the octave above.</li>
          <li><b>Primes</b>: 1, 2, 3, 5, 7, 11, 13… Each prime brings a new interval colour: 3 the fifth, 5 the major third, 7 the low “natural” seventh, 11 a fourth raised by a quarter tone.</li>
          <li><b>Octaves</b>: 1, 2, 4, 8… Pure octaves only.</li>
        </ul>
        <p>Filtered partials become faint ghost notes, so you can still bring single ones back.</p>
        <p class="try">Try it: click Odd and play, then All.</p>`,
      demos: [playDemo],
    },

    /* --- III · distortion --- */
    {
      ch: 3, title: 'The formula', target: ['#g-distortion h2', '#formula'], scene: base(),
      body: `
        <p>Every partial is computed with this formula:</p>
        <p class="f">f<sub>n</sub> = f₀ · (s(n−1)+1)<sup>x</sup> + <span class="greek">α</span></p>
        <p>With <i>s</i> = 1, <i>x</i> = 1 and <span class="greek">α</span> = 0 it becomes f<sub>n</sub> = n · f₀, the natural series. The three parameters bend it into <b>inharmonic</b> spectra, like those of bells, stiff piano strings or electronically processed sounds. Spectral composers used such distortions to move gradually between harmonic and inharmonic sound.</p>
        <p>For subharmonics the formula divides instead: f<sub>n</sub> = f₀ / (s(n−1)+1)<sup>x</sup> − <span class="greek">α</span>. The line here always shows your current values, and <b>reset</b> (appears when something is distorted) brings back the natural series.</p>`,
    },
    {
      ch: 3, title: 'Stretch factor s', target: '#sf-stretch', scene: base(),
      body: `
        <p><i>s</i> sets the spacing between partials. Partial 1 stays on f₀, and each further partial adds <i>s</i> × f₀ hertz.</p>
        <ul>
          <li><i>s</i> = 2: ratios 1, 3, 5, 7…, the odd partials.</li>
          <li><i>s</i> = 0.5: 1, 1.5, 2, 2.5…, with new partials between the harmonics.</li>
          <li><i>s</i> = 1.1: still evenly spaced in hertz, but no longer multiples of f₀, so the spectrum is inharmonic.</li>
        </ul>
        <p class="try">Press <b>Animate</b> to hear the chord slide from s = 1 to 1.12, or drag the slider yourself.</p>`,
      demos: [
        { label: '◠ Animate s → 1.12', run: () => animate('params.stretch', 1.12), primary: true },
        { label: 's = 2', run: () => set('params.stretch', 2) },
        { label: 's = 0.5', run: () => set('params.stretch', 0.5) },
        { label: 'Reset', run: () => set('params.stretch', 1) },
      ],
    },
    {
      ch: 3, title: 'Exponent x', target: '#sf-exponent', scene: base(),
      body: `
        <p><i>x</i> curves the whole series: it multiplies every interval measured from the fundamental.</p>
        <ul>
          <li><i>x</i> = 1.02: the octave becomes 1224¢ instead of 1200¢, the double octave 2448¢. This is a <b>stretched</b> spectrum, close to a piano, whose stiff strings make the upper partials progressively sharp.</li>
          <li><i>x</i> = 0.97: every interval narrows, giving a <b>compressed</b> spectrum.</li>
        </ul>
        <p>Even 1–2% is clearly audible: the octaves are no longer pure.</p>`,
      demos: [
        { label: '◠ Animate x → 1.05', run: () => animate('params.exponent', 1.05), primary: true },
        { label: 'x = 0.95', run: () => set('params.exponent', 0.95) },
        { label: 'Reset', run: () => set('params.exponent', 1) },
      ],
    },
    {
      ch: 3, title: 'Frequency addition α', target: '#sf-add', scene: base(),
      body: `
        <p><span class="greek">α</span> adds the same number of hertz to every partial (and subtracts it in a subharmonic series), as an electronic frequency shifter does.</p>
        <p>A fixed number of hertz is a large interval low down and a tiny one high up. With <span class="greek">α</span> = +40 Hz on C2, the fundamental (65.4 Hz) rises by almost a minor sixth, while partial 16 (1046.5 Hz) rises by only about a third of a tone. The partials stay evenly spaced but lose their common fundamental, and the sound turns metallic.</p>
        <p>Negative values pull everything down. Partials pushed out of the writable range are listed in the table.</p>`,
      demos: [
        { label: '◠ Animate α → +40 Hz', run: () => animate('params.addHz', 40), primary: true },
        { label: 'α = −30', run: () => set('params.addHz', -30) },
        { label: 'Reset', run: () => set('params.addHz', 0) },
      ],
    },

    /* --- IV · notation --- */
    {
      ch: 4, title: 'Quantize microtones', target: '#field-quantize', scene: base(),
      body: `
        <p>Partials rarely land on a written pitch, so you choose the grid Pythagora writes and plays:</p>
        <ul>
          <li><b>Semitone</b>: ordinary notation, off by up to ±50¢.</li>
          <li><b>¼-tone</b>: adds quarter-tone accidentals, off by at most ±25¢. This is the usual choice in spectral scores and is readable by most professional players.</li>
          <li><b>⅛-tone</b>: adds arrows (±25¢), off by at most ±12.5¢.</li>
          <li><b>Cents</b>: writes the nearest semitone and shows the exact deviation in cents. This suits electronics, or players who tune with a tuner.</li>
        </ul>
        <p class="try">Click through the four options and watch the accidentals change.</p>`,
    },
    {
      ch: 4, title: 'Accidentals and labels', target: '.score-card .paper', scene: base(),
      body: () => `
        <p>The microtonal accidentals Pythagora uses:</p>
        ${legend()}
        <p>Each note has a label beside the chord: the <b>partial number</b> and, in grid modes, how many cents the <i>pure</i> partial lies from what is written. Partial 7 of C2 is written A quarter-sharp and labelled +19: the real partial is 19¢ higher still.</p>
        <p>Very high or low notes go on an extra <b>15ma</b> or <b>15mb</b> staff, which sounds two octaves higher or lower than written.</p>`,
    },
    {
      ch: 4, title: 'Spelling', target: '#field-spelling',
      body: `
        <p><b>Auto</b> names each note by its interval above the fundamental, the way you would spell a chord. In semitones, the 7th partial of C is a B♭ (a minor seventh) rather than an A♯. With quarter tones, it also picks the simplest accidental.</p>
        <p><b>♯ Sharps</b> and <b>♭ Flats</b> force one direction, for example to match the context of a piece or a player’s preference.</p>`,
    },
    {
      ch: 4, title: 'What the staff shows', target: '#field-display',
      body: `
        <ul>
          <li><b>Partial numbers</b> and <b>Cents</b>: the labels beside the chord.</li>
          <li><b>Ghost notes</b>: muted partials, drawn faintly so you can bring them back.</li>
          <li><b>Natural signs</b>: writes ♮ on natural notes too, as many contemporary scores do so that every note carries an accidental.</li>
          <li><b>Colour families</b>: partials an octave apart (3, 6, 12, 24…) share a colour.</li>
        </ul>
        <p>These options only change the display; MusicXML export follows them too.</p>`,
    },

    /* --- V · listening --- */
    {
      ch: 5, title: 'Play the chord', target: ['#play', '.arp'], scene: base(),
      body: `
        <p><b>Play chord</b> (or <kbd>Space</kbd>) sustains the whole chord until you stop it. Anything you change while it sounds is heard at once, and moved notes glide to their new pitch.</p>
        <p><b>Arpeggio ↗ / ↘</b> (<kbd>A</kbd> / <kbd>⇧A</kbd>) plays the notes one after the other, which helps you hear each partial before hearing them fuse.</p>
        <p class="try">Try both. The ▶ button at the bottom of this card also plays and stops the chord from any step.</p>`,
    },
    {
      ch: 5, title: 'Timbre', target: ['#tf-timbre', '#picker.show'],
      body: `
        <p>Click the instrument button to choose a sound.</p>
        <ul>
          <li><b>Synthesis</b> timbres (sine, glass, organ, strings, reed, flute, brass, choir, bell) are generated in your browser, tuned to the exact cent, and work offline. <b>Sine</b> is the purest model of a spectrum: one note, one partial.</li>
          <li><b>Sampled</b> instruments (violin, cello, flute, horn, piano, harp…) are real recordings. Each downloads once (≈2–3 MB) and is re-pitched for every microtone.</li>
        </ul>
        <p>With a real instrument, every note brings its <i>own</i> partials, so the chord becomes a spectrum of spectra, just as in an orchestra. Notes outside the instrument’s practical range are circled in red.</p>`,
    },
    {
      ch: 5, title: 'Written or pure', target: '#tf-tuning',
      body: `
        <p><b>Written</b> plays what is notated, rounded to your grid. <b>Pure</b> plays the exact partial frequencies, keeping your edits and octave moves.</p>
        <p>Switch while the chord sounds (or press <kbd>P</kbd>) to hear what the rounding costs. With quarter tones the difference is at most 25¢, but in a sustained chord you can hear it as roughness or beating.</p>`,
      demos: [{ label: '▶ Play and compare', run: () => compareTuning(), primary: true }],
    },
    {
      ch: 5, title: 'Balance', target: '#tf-balance',
      body: `
        <p>How loud each partial is:</p>
        <ul>
          <li><b>1/n</b>: each partial is softer than the one below; partial 16 is 24 dB under the fundamental. Most acoustic sounds behave like this, and it is the easiest balance to hear as <i>one</i> timbre.</li>
          <li><b>1/√n</b>: brighter (partial 16 is 12 dB down).</li>
          <li><b>Equal</b>: every note at the same level, like an ensemble playing the chord at one dynamic. The notes separate, and you hear a chord rather than a timbre.</li>
        </ul>
        <p>In instrumental synthesis this is the job of dynamics: upper partials are usually marked softer. You can also set single levels by hand in the spectrum view.</p>`,
      demos: [playDemo],
    },
    {
      ch: 5, title: 'Volume and hall', target: '#tf-mix',
      body: `
        <p><b>Volume</b> is the master level.</p>
        <p><b>Hall</b> adds concert-hall reverberation. Turn it down to judge the tuning precisely, and up to hear how the chord blends in a room.</p>`,
    },

    /* --- VI · shaping --- */
    {
      ch: 6, title: 'Drag notes to retune them', target: '.score-card .paper', scene: base(), marker: 'p7',
      body: `
        <p>Every note on the staff can be moved. <b>Drag</b> it up or down and it snaps to the current grid (quarter tones here). Hold <b>Shift</b> for finer steps. Press and hold a note to hear it alone.</p>
        <p>A moved note turns blue, and its label shows how far it now is from the partial. If the chord is playing, you hear the note glide.</p>
        <p class="try">Try it: drag the pulsing note (partial 7) down a quarter tone, to A natural.</p>`,
      demos: [playDemo],
    },
    {
      ch: 6, title: 'Select a note', target: ['.score-card .paper', '#note-toolbar'],
      enter: () => {
        if (Store.ui.selected) return;
        const c = Store.getChord();
        const n = c.notes.find((q) => q.id === 'p7') || c.byPitch[0];
        if (n) UI.select(n.id, { silent: true });
      },
      body: `
        <p><b>Click</b> a note to hear and select it. The bar under the staff shows its partial number, written pitch and frequency, with buttons to:</p>
        <ul>
          <li><b>− / +</b>: move it one grid step (<kbd>↓</kbd> <kbd>↑</kbd>; add <kbd>⌥</kbd> for single cents).</li>
          <li><b>8vb / 8va</b>: move it an octave (<kbd>⇧↓</kbd> <kbd>⇧↑</kbd>). This is the usual way to make a spectral chord playable: a partial keeps its pitch class but moves into an instrument’s range.</li>
          <li><b>Mute</b> (<kbd>M</kbd>) and <b>Reset</b> to the pure partial (<kbd>R</kbd>).</li>
        </ul>
        <p>With the staff in focus, <kbd>←</kbd> <kbd>→</kbd> select neighbouring notes and <kbd>Esc</kbd> deselects.</p>`,
    },
    {
      ch: 6, title: 'Mute, add, undo', target: '.score-card',
      body: `
        <ul>
          <li><b>Double-click</b> a note to mute it. It stays as a faint ghost; double-click again to bring it back.</li>
          <li><b>Double-click an empty spot</b> on a staff to add a note from outside the series, such as a doubling or a foreign pitch. Delete it with <kbd>⌫</kbd>.</li>
          <li><b>Reset edits</b> (above the staff, once something is edited) undoes every manual change at once.</li>
          <li><kbd>${MOD}Z</kbd> undoes step by step, <kbd>⇧${MOD}Z</kbd> redoes.</li>
        </ul>`,
    },

    /* --- VII · views & export --- */
    {
      ch: 7, title: 'The spectrum view', target: '.spectrum-card',
      body: `
        <p>The same chord drawn as frequencies. The axis is logarithmic like a keyboard, so every octave has the same width, and the height of each line is its level.</p>
        <ul>
          <li>Drag a partial <b>sideways</b> to retune it, or <b>up and down</b> to change its loudness.</li>
          <li>A thin line marks where the pure partial would be.</li>
          <li>While the chord plays, the glow behind it is a live analysis of what you actually hear, including each instrument’s own overtones.</li>
        </ul>`,
      demos: [playDemo],
    },
    {
      ch: 7, title: 'The partials table', target: '.table-card',
      body: `
        <ul>
          <li><b>Ratio</b>: the multiplier of f₀ (the divisor, for subharmonics).</li>
          <li><b>Hz</b>: the pure frequency, followed by → the sounding one when you have moved the note.</li>
          <li><b>Notated</b>: the written pitch.</li>
          <li><b>Pure vs written</b>: how far the real partial lies from what is written.</li>
          <li><b>12-TET · ¢ dev.</b>: the nearest equal-tempered note and the deviation from it in cents.</li>
          <li><b>Level</b>: loudness relative to the loudest note.</li>
        </ul>
        <p>Click a row to select its note, or its switch to mute it. <b>Copy table</b> puts everything on the clipboard for Excel or Google Sheets.</p>`,
    },
    {
      ch: 7, title: 'Starting points', target: '#g-presets',
      body: `
        <p>Classic spectra to start from: the natural series, Grisey’s trombone E, the microtonal upper partials, odd partials, a subharmonic series, stretched and compressed spectra, and a frequency-shifted one.</p>
        <p>Loading one replaces the series settings and clears your note edits. <kbd>${MOD}Z</kbd> brings them back.</p>`,
    },
    {
      ch: 7, title: 'Saving and sharing', target: ['#undo', '#redo', '#share'],
      body: `
        <p>Pythagora saves your work in this browser automatically, so the chord is still there next time you open it.</p>
        <p><b>Share link</b> copies a web address that contains the whole chord, edits included. Nothing is uploaded: the chord lives in the link itself. When Pythagora runs from a file on your computer, the link only works on that computer; once the app is on a website, it works anywhere.</p>`,
    },
    {
      ch: 7, title: 'Export to Sibelius and more', target: '.score-card .open-export',
      body: `
        <ul>
          <li><b>MusicXML</b>: the chord as notation with quarter- or eighth-tone accidentals, for Sibelius (<i>File › Open</i>), Dorico, MuseScore and Finale. Choose <i>chord on grand staff</i> for a harmonic sketch, or <i>one staff per note</i> to start orchestrating, then assign each staff to an instrument.</li>
          <li><b>MIDI</b>: each note on its own channel with pitch bend, so microtones play back exactly in a DAW.</li>
          <li><b>WAV</b>: a recording of the chord with the current timbre.</li>
          <li><b>Table</b>: the numbers, for a spreadsheet.</li>
        </ul>`,
    },

    /* --- VIII · end --- */
    {
      ch: 8, title: 'You’re ready',
      body: `
        <p>A few things to try next:</p>
        <ol>
          <li>Load <b>Trombone low E</b>, set balance to <b>Equal</b> and arpeggiate: the raw material of <i>Partiels</i>.</li>
          <li>Take partials 8–24 of a low fundamental, move notes by octaves into a string quartet’s range, and export one staff per note.</li>
          <li>Play a chord and slowly drag the exponent from 1 to 1.05: listen to the harmonicity dissolve.</li>
        </ol>
        <p>The <b>Guide</b> sums everything up on one page, and every <b>i</b> button explains its control.</p>
        <p><b>Finish</b> brings back your own chord; <b>Keep this chord</b> keeps the tutorial’s.</p>`,
      demos: [
        { label: 'Keep this chord', run: () => stop({ keep: true }) },
        { label: 'Open the Guide', run: () => { stop(); UI.openGuide(); } },
      ],
    },
  ];

  /* ---------- state ---------- */

  let i = 0;
  let isOpen = false;
  let saved = null;
  let pendingHistory = false;
  let raf = 0;
  let anim = 0;
  let timers = [];
  let lastKey = '';
  let side = null;
  let root, spot, card, pulse, invite;

  const clone = (o) => JSON.parse(JSON.stringify(o));
  function store(obj) { try { localStorage.setItem(KEY, JSON.stringify(obj)); } catch (e) { /* ignore */ } }
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } }

  function snapshotState() {
    const s = Store.state;
    return clone({ params: s.params, edits: s.edits, extras: s.extras, view: s.view, sound: { tuning: s.sound.tuning, balance: s.sound.balance } });
  }

  function restoreState(snap, history) {
    Store.update((s) => {
      s.params = snap.params;
      s.edits = snap.edits;
      s.extras = snap.extras;
      s.view = snap.view;
      Object.assign(s.sound, snap.sound);
    }, { history });
    Store.setUi({ selected: null, hover: null });
  }

  /* Each scene is the default chord plus a few overrides, so steps look the same however you reach them. */
  function applyScene(sc) {
    Store.update((s) => {
      const p = Object.assign({}, Store.DEFAULTS.params, sc.params);
      p.fundSource = 'note';
      p.fundamentalHz = Theory.midiToFreq(Theory.fundamentalMidi(p.fundId, p.octave), p.a4);
      s.params = p;
      s.edits = {};
      s.extras = [];
      s.view = Object.assign({}, Store.DEFAULTS.view);
      s.sound.tuning = 'notated';
      s.sound.balance = 'natural';
    }, { history: pendingHistory });
    pendingHistory = false;
    Store.setUi({ selected: null, hover: null });
  }

  /* ---------- demos ---------- */

  function cancelDemos() {
    cancelAnimationFrame(anim);
    timers.forEach(clearTimeout);
    timers = [];
  }

  function set(path, v) {
    cancelDemos();
    const [g, k] = path.split('.');
    Store.update((s) => { s[g][k] = v; }, { history: false });
  }

  async function animate(path, to, ms = 2800) {
    cancelDemos();
    await play();
    const [g, k] = path.split('.');
    const from = Store.state[g][k];
    const t0 = performance.now();
    const tick = (now) => {
      const u = Math.min(1, (now - t0) / ms);
      const e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      const v = Math.round((from + (to - from) * e) * 1000) / 1000;
      Store.update((s) => { s[g][k] = v; }, { history: false });
      if (u < 1) anim = requestAnimationFrame(tick);
    };
    anim = requestAnimationFrame(tick);
  }

  async function compareTuning() {
    cancelDemos();
    Store.update((s) => { s.sound.tuning = 'notated'; }, { history: false });
    await play();
    UI.toast('Playing <b>written</b> pitches');
    let k = 0;
    const flip = () => {
      const pure = k % 2 === 0;
      Store.update((s) => { s.sound.tuning = pure ? 'pure' : 'notated'; }, { history: false });
      UI.toast(pure ? 'Playing <b>pure</b> partials' : 'Playing <b>written</b> pitches');
      if (++k < 4) timers.push(setTimeout(flip, 2600));
    };
    timers.push(setTimeout(flip, 2600));
  }

  /* ---------- geometry ---------- */

  function targets(st) {
    if (!st.target) return [];
    const sels = Array.isArray(st.target) ? st.target : [st.target];
    const out = [];
    for (const s of sels) {
      for (const el of $$(s)) {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) out.push(el);
      }
    }
    return out;
  }

  function unionRect(els) {
    let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
    for (const el of els) {
      const q = el.getBoundingClientRect();
      l = Math.min(l, q.left); t = Math.min(t, q.top); r = Math.max(r, q.right); b = Math.max(b, q.bottom);
    }
    return { left: l, top: t, right: r, bottom: b, width: r - l, height: b - t };
  }

  const docked = () => window.innerWidth <= 720;
  function topInset() {
    const tb = $('.topbar');
    return tb && getComputedStyle(tb).position === 'sticky' ? tb.getBoundingClientRect().bottom : 0;
  }

  function ensureVisible(el) {
    const r = el.getBoundingClientRect();
    const top = (docked() ? 0 : topInset()) + 10;
    const bottom = docked() ? window.innerHeight - card.offsetHeight - 22 : window.innerHeight - 10;
    if (r.top >= top && r.bottom <= bottom) return;
    const tall = r.height > (bottom - top) * 0.8;
    el.style.scrollMarginTop = top + 'px';
    el.style.scrollMarginBottom = (window.innerHeight - bottom) + 'px';
    el.scrollIntoView({ block: docked() || tall ? 'start' : 'center', behavior: reduceMotion() ? 'auto' : 'smooth' });
  }

  function placeSpot(r) {
    const pad = 7;
    if (!r) {
      spot.classList.add('none');
      Object.assign(spot.style, { left: window.innerWidth / 2 + 'px', top: window.innerHeight / 2 + 'px', width: '0px', height: '0px' });
      return;
    }
    spot.classList.remove('none');
    Object.assign(spot.style, { left: r.left - pad + 'px', top: r.top - pad + 'px', width: r.width + 2 * pad + 'px', height: r.height + 2 * pad + 'px' });
  }

  function placeCard(r) {
    const dock = docked();
    card.classList.toggle('docked', dock);
    if (dock) { card.style.left = ''; card.style.top = ''; return; }
    const vw = window.innerWidth, vh = window.innerHeight, M = 14, G = 18;
    const cw = card.offsetWidth, chh = card.offsetHeight;
    const minY = Math.max(M, topInset() + 8);
    const clampX = (x) => Math.max(M, Math.min(vw - cw - M, x));
    const clampY = (y) => Math.max(minY, Math.min(vh - chh - M, y));
    let pos;
    if (!r) pos = { x: (vw - cw) / 2, y: Math.max(M, (vh - chh) / 2) };
    else {
      const c = {
        right: { x: r.right + G, y: clampY(r.top), ok: r.right + G + cw <= vw - M },
        left: { x: r.left - G - cw, y: clampY(r.top), ok: r.left - G - cw >= M },
        below: { x: clampX(r.left), y: r.bottom + G, ok: r.bottom + G + chh <= vh - M },
        above: { x: clampX(r.left), y: r.top - G - chh, ok: r.top - G - chh >= minY },
      };
      const order = [side, 'right', 'left', 'below', 'above'].filter(Boolean);
      const hit = order.find((k) => c[k].ok);
      if (hit) { side = hit; pos = c[hit]; } else {
        // nothing fits beside the target: use the corner that covers it least
        const corners = [
          { x: vw - cw - M, y: vh - chh - M }, { x: M, y: vh - chh - M },
          { x: vw - cw - M, y: minY }, { x: M, y: minY },
        ];
        const overlap = (p) => Math.max(0, Math.min(p.x + cw, r.right) - Math.max(p.x, r.left)) * Math.max(0, Math.min(p.y + chh, r.bottom) - Math.max(p.y, r.top));
        pos = corners.reduce((a, b) => (overlap(b) < overlap(a) ? b : a));
        side = null;
      }
    }
    card.style.left = Math.round(pos.x) + 'px';
    card.style.top = Math.round(pos.y) + 'px';
  }

  function placePulse(st) {
    if (!st.marker) { pulse.hidden = true; return; }
    const n = Store.getChord().notes.find((q) => q.id === st.marker);
    const p = n && !n.edited && !UI.dragging ? Notation.locate(st.marker) : null;
    if (!p) { pulse.hidden = true; return; }
    pulse.hidden = false;
    pulse.style.left = p.x + 'px';
    pulse.style.top = p.y + 'px';
  }

  function frame() {
    raf = requestAnimationFrame(frame);
    const st = STEPS[i];
    const els = targets(st);
    const r = els.length ? unionRect(els) : null;
    const key = [r ? [r.left, r.top, r.width, r.height].map(Math.round).join(',') : '-', window.innerWidth, window.innerHeight, card.offsetHeight].join('|');
    if (key !== lastKey) {
      lastKey = key;
      placeSpot(r);
      placeCard(r);
    }
    placePulse(st);
  }

  /* ---------- rendering ---------- */

  function chapterStart(ch) { return STEPS.findIndex((s) => s.ch === ch); }

  function render() {
    const st = STEPS[i];
    const N = STEPS.length;
    const last = i === N - 1;
    const body = typeof st.body === 'function' ? st.body() : st.body;
    const progress = load();
    const resume = i === 0 && progress && !progress.done && progress.step > 0 && progress.step < N ? progress.step : 0;
    const demos = [...(st.demos || [])];
    if (resume) demos.unshift({ label: `Continue from step ${resume + 1}: ${STEPS[resume].title}`, run: () => go(resume), primary: true });
    card.innerHTML = `
      <div class="tc-head">
        <span class="tc-chapter">${ROMAN[st.ch]} · ${CHAPTERS[st.ch]}</span>
        <span class="tc-count">${i + 1} / ${N}</span>
        <button class="tc-x" data-t="close" title="Close the tutorial (Esc)" aria-label="Close the tutorial">✕</button>
      </div>
      <h3 class="tc-title" id="tc-title">${st.title}</h3>
      <div class="tc-body">${body}</div>
      ${demos.length ? `<div class="tc-demos">${demos.map((d, k) => `<button class="${d.primary ? 'tc-demo primary' : 'tc-demo'}" data-demo="${k}">${d.label}</button>`).join('')}</div>` : ''}
      <div class="tc-progress" aria-hidden="true"><i style="width:${(i / (N - 1)) * 100}%"></i></div>
      <div class="tc-foot">
        <button class="tc-round" data-t="menu" title="Chapters" aria-label="Chapters" aria-expanded="false">☰</button>
        <button class="tc-round tc-play" data-t="play" title="Play / stop the chord" aria-label="Play or stop the chord" aria-pressed="${Engine.playing}">${Engine.playing ? '◼' : '▶'}</button>
        <span class="tc-spacer"></span>
        <button class="ghost-btn" data-t="back"${i === 0 ? ' disabled' : ''}>Back</button>
        <button class="primary-btn" data-t="next">${i === 0 ? 'Start' : last ? 'Finish' : 'Next'}</button>
      </div>
      <nav class="tc-chapters" hidden>${CHAPTERS.map((c, k) => `<button data-ch="${k}" class="${k === st.ch ? 'on' : ''}"><span>${ROMAN[k]}</span>${c}</button>`).join('')}</nav>`;
    card._demos = demos;
    card.classList.remove('enter');
    void card.offsetWidth;
    card.classList.add('enter');
  }

  function go(k) {
    k = Math.max(0, Math.min(STEPS.length - 1, k));
    cancelDemos();
    i = k;
    side = null;
    lastKey = '';
    const st = STEPS[i];
    if (st.scene) applyScene(st.scene);
    if (st.enter) requestAnimationFrame(() => requestAnimationFrame(st.enter));
    render();
    if (i > 0) store({ seen: true, step: i, done: false });
    // wait for the scene to render before scrolling the target into view
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const els = targets(st);
      if (els.length) ensureVisible(els[0]);
      const next = card.querySelector('[data-t="next"]');
      if (next && !card.contains(document.activeElement)) next.focus({ preventScroll: true });
    }));
  }

  function start(at = 0) {
    hideInvite();
    $$('dialog[open]').forEach((d) => d.close());
    if (!isOpen) {
      saved = snapshotState();
      try { localStorage.setItem(SAVED_KEY, JSON.stringify(saved)); } catch (e) { /* ignore */ }
      pendingHistory = true; // the first scene is undoable, so the user's chord is one ⌘Z away
      if (Engine.playing) Engine.stopChord();
      isOpen = true;
      root.hidden = false;
      document.body.classList.add('touring');
      requestAnimationFrame(() => root.classList.add('open'));
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(frame);
    }
    go(at);
  }

  function stop({ keep = false } = {}) {
    if (!isOpen) return;
    isOpen = false;
    cancelDemos();
    cancelAnimationFrame(raf);
    if (Engine.playing) Engine.stopChord();
    if (!keep && saved) restoreState(saved, true);
    saved = null;
    try { localStorage.removeItem(SAVED_KEY); } catch (e) { /* ignore */ }
    if (i === STEPS.length - 1) store({ seen: true, step: 0, done: true });
    root.classList.remove('open');
    document.body.classList.remove('touring');
    pulse.hidden = true;
    setTimeout(() => { if (!isOpen) root.hidden = true; }, 260);
    UI.toast(keep ? 'Kept the tutorial chord.' : 'Tutorial closed. Your chord is back.');
  }

  /* ---------- first-visit invitation ---------- */

  function showInvite() {
    invite = document.createElement('div');
    invite.className = 'tour-invite';
    invite.setAttribute('role', 'dialog');
    invite.setAttribute('aria-label', 'Tutorial');
    invite.innerHTML = `
      <span class="ti-ico" aria-hidden="true">✦</span>
      <div><b>New to spectral harmony?</b>
      <p>A hands-on tutorial walks you through every control and the theory of spectra (about 15 minutes).</p>
      <div class="ti-actions"><button class="primary-btn" data-i="start">Start the tutorial</button><button class="ghost-btn" data-i="later">Later</button></div></div>`;
    document.body.appendChild(invite);
    requestAnimationFrame(() => invite.classList.add('show'));
    invite.addEventListener('click', (e) => {
      const b = e.target.closest('[data-i]');
      if (!b) return;
      store({ seen: true, step: 0 });
      if (b.dataset.i === 'start') start(0); else hideInvite();
    });
  }

  function hideInvite() {
    if (!invite) return;
    const el = invite;
    invite = null;
    el.classList.remove('show');
    setTimeout(() => el.remove(), 250);
  }

  /* ---------- init ---------- */

  function init() {
    root = document.createElement('div');
    root.className = 'tour';
    root.hidden = true;
    root.innerHTML = `<div class="tour-spot none"></div><div class="tour-pulse" hidden></div>
      <section class="tour-card" role="dialog" aria-modal="false" aria-labelledby="tc-title" tabindex="-1"></section>`;
    document.body.appendChild(root);
    spot = $('.tour-spot', root);
    pulse = $('.tour-pulse', root);
    card = $('.tour-card', root);

    card.addEventListener('click', (e) => {
      const t = e.target.closest('[data-t]');
      const d = e.target.closest('[data-demo]');
      const c = e.target.closest('[data-ch]');
      if (d) { card._demos[Number(d.dataset.demo)].run(); return; }
      if (c) { go(chapterStart(Number(c.dataset.ch))); return; }
      if (!t) return;
      const act = t.dataset.t;
      if (act === 'next') { if (i === STEPS.length - 1) stop(); else go(i + 1); }
      else if (act === 'back') go(i - 1);
      else if (act === 'close') stop();
      else if (act === 'play') UI.play();
      else if (act === 'menu') {
        const nav = $('.tc-chapters', card);
        nav.hidden = !nav.hidden;
        t.setAttribute('aria-expanded', String(!nav.hidden));
      }
    });
    card.addEventListener('keydown', (e) => {
      if (e.target.closest('input, select, textarea')) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); if (i < STEPS.length - 1) go(i + 1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); go(i - 1); }
      else if (e.key === 'Escape') { e.stopPropagation(); stop(); }
    });

    Engine.on((ev) => {
      if (ev.type !== 'playing' || !isOpen) return;
      const b = $('.tc-play', card);
      if (b) { b.textContent = ev.on ? '◼' : '▶'; b.setAttribute('aria-pressed', String(ev.on)); }
    });

    $('#tour-btn').addEventListener('click', () => (isOpen ? stop() : start(0)));
    for (const b of $$('[data-start-tour]')) b.addEventListener('click', () => start(0));

    // a tutorial left open when the page was closed: give the user their chord back
    let left = null;
    try { left = JSON.parse(localStorage.getItem(SAVED_KEY) || 'null'); localStorage.removeItem(SAVED_KEY); } catch (e) { /* ignore */ }
    if (left && !/[#&]s=/.test(location.hash)) restoreState(left, false);

    if (!load()) setTimeout(() => { if (!isOpen && !load()) showInvite(); }, 1400);
  }

  return {
    init, start, stop, go,
    get open() { return isOpen; },
    get step() { return i; },
    get count() { return STEPS.length; },
  };
})();
