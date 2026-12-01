<div align="center">

<img src="assets/logo.svg" width="104" alt="Pythagora logo">

# Pythagora

### 🎼 A spectral harmony workbench for composers

Build a harmonic or subharmonic series on any note, then **see it, hear it, reshape it** and **export it**
as a single chord.

[![Open the app](https://img.shields.io/badge/%E2%96%B6%20open-the%20app-d9b46c?style=for-the-badge&labelColor=12131a)](https://gabriele-marino.github.io/pythagora/)

[![Deploy](https://img.shields.io/github/actions/workflow/status/gabriele-marino/pythagora/pages.yml?branch=main&style=flat-square&label=deploy&logo=githubactions&logoColor=white&labelColor=12131a)](https://github.com/gabriele-marino/pythagora/actions/workflows/pages.yml)
![Install: none](https://img.shields.io/badge/install-none-2ea44f?style=flat-square&labelColor=12131a)
![Vanilla JavaScript](https://img.shields.io/badge/vanilla-JavaScript-f7df1e?style=flat-square&logo=javascript&logoColor=f7df1e&labelColor=12131a)
![Export: MusicXML · MIDI · WAV](https://img.shields.io/badge/export-MusicXML%20%C2%B7%20MIDI%20%C2%B7%20WAV-8a6fdf?style=flat-square&labelColor=12131a)
![Microtones: ¼ and ⅛ tones](https://img.shields.io/badge/microtones-%C2%BC%20%26%20%E2%85%9B%20tones-c4472f?style=flat-square&labelColor=12131a)

<br>

<picture>
  <source media="(prefers-color-scheme: light)" srcset="assets/screenshot-light.png">
  <img src="assets/screenshot-dark.png" width="900" alt="Pythagora showing the harmonic series on C2 as one chord with quarter-tone accidentals, partial numbers and cents, above a live spectrum">
</picture>

</div>

---

## ✨ Highlights

- 🧮 **Exact spectra**: harmonic and subharmonic series on any note or frequency, with stretch, exponent and frequency
  shift to bend them into inharmonic sounds.
- 🎼 **Real notation**: the whole spectrum as one chord on a grand staff, with quarter- and eighth-tone accidentals,
  partial numbers and cents deviations.
- 🎧 **Live sound**: 9 synthesized timbres tuned to the cent and 23 sampled instruments, from violin to tubular bells.
  Compare the written chord with the pure spectrum while it plays.
- ✋ **Hands-on editing**: drag notes on the staff or in the spectrum, move partials by octaves, mute them or add your
  own.
- 📤 **Export**: MusicXML for Sibelius, Dorico, MuseScore and Finale; microtonal MIDI; WAV audio; a spreadsheet table.
- 🎓 **Built-in tutorial**: 32 hands-on steps through every control and the theory of spectra.
- 🔗 **Share links**: the whole chord, edits included, lives in the URL.
- 📱 **Runs anywhere**: any modern browser on desktop or phone, with nothing to install.

## 🚀 Getting started

**Online**: open **[gabriele-marino.github.io/pythagora](https://gabriele-marino.github.io/pythagora/)**.

**On your computer**: download or clone the repository and double-click `index.html`. There is no build step and nothing to
install. An internet connection is only needed for the web fonts and for the sampled instruments, which download once
each. The synthesized timbres work fully offline.

```bash
git clone https://github.com/gabriele-marino/pythagora.git
cd pythagora
open index.html          # or: python3 -m http.server, then visit http://localhost:8000
```

## 🎓 Learn it

New to spectral harmony, or to Pythagora? Click **✦ Tutorial** in the top bar. It is also offered on your first visit.

<img src="assets/tutorial.png" width="900" alt="The tutorial explaining why partials are microtonal, with a chart of each partial's deviation from equal temperament">

The tutorial takes about 15 minutes, in 9 chapters. It highlights each control in turn and explains what it does and
the theory behind it:
- why every note is a chord;
- how the intervals of the series shrink;
- why spectral harmony is microtonal;
- stretched, compressed and frequency-shifted spectra;
- notation, listening, editing and export.

Some steps load an example chord and have live demos. Your own chord is put aside and comes back when you finish. Every
control also has an ⓘ explanation, and the **Guide** (top bar, or <kbd>?</kbd>) sums everything up on one page.

## 🧮 The maths

Every partial *n* is computed from the fundamental f₀:

```
harmonic:     fₙ = f₀ · (s(n−1)+1)ˣ + α
subharmonic:  fₙ = f₀ / (s(n−1)+1)ˣ − α
```

With *s* = 1, *x* = 1 and α = 0 this is the natural series f₀, 2f₀, 3f₀…

| Parameter | | What it does |
|---|:---:|---|
| **Fundamental** | f₀ | Note name + octave, or any frequency in Hz. A4 sets the reference pitch (440, 442, 415…). |
| **Partials** | *n* | First and last partial number; up to 64 notes at once. |
| **Stretch factor** | *s* | Spacing between partials: *s* = 2 gives 1, 3, 5, 7…; *s* = 0.5 adds partials between the harmonics. |
| **Exponent** | *x* | Multiplies every interval above f₀. Above 1 the spectrum is stretched (piano-like), below 1 compressed. |
| **Frequency addition** | α | Adds the same number of Hz to every partial, as a frequency shifter does, which makes the spectrum inharmonic. |
| **Keep** | | Quick filters: all, odd, even, prime-numbered or octave partials. |

## 🎼 Notation

| Quantize | Accidentals | Largest rounding error |
|---|---|:---:|
| **Semitone** | ♯ ♭ ♮ | ±50¢ |
| **¼-tone** | Stein–Zimmermann quarter-tone signs | ±25¢ |
| **⅛-tone** | arrows added to the accidentals | ±12.5¢ |
| **Cents** | nearest semitone + exact deviation | none |

- Each note is labelled with its **partial number** and how many **cents** the pure partial lies from the written pitch.
- **Auto spelling** names notes by their interval above the fundamental, so the 7th partial of C is a B♭, not an A♯.
- Very high and low partials go on extra **15ma / 15mb** staves.
- Partials an octave apart share a **colour**.

## 🎧 Sound

| | Timbres |
|---|---|
| **Synthesized**<br><sub>offline, exact to the cent</sub> | pure sine · glass harmonica · flue organ · bowed strings · reed · breath flute · brass · vowel choir · FM bell |
| **Sampled**<br><sub>real recordings, downloaded once</sub> | violin · viola · cello · double bass · string section · pizzicato · flute · oboe · clarinet · bassoon · horn · trumpet · trombone · tuba · grand piano · harp · celesta · vibraphone · marimba · glockenspiel · tubular bells · choir · pipe organ |

- **Written / Pure** switches between the notated, rounded chord and the true spectrum while it sounds.
- **Balance**: 1/n (natural), 1/√n (brighter) or equal levels. There is also a hall reverb and a live spectrum analyser.
- Sustained instruments loop seamlessly, so a chord can be held as long as you like.
- Notes outside the chosen instrument's practical range are circled in red.

## ✋ Editing the chord

| Gesture | Effect |
|---|---|
| **Drag** a note ↕ | Retune it along the grid (hold **Shift** for finer steps); it glides while the chord plays |
| **Click** a note | Hear and select it; the bar below the staff offers −/+, 8vb/8va, mute and reset |
| **Double-click** a note | Mute or unmute it |
| **Double-click** an empty staff | Add a note from outside the series |
| **Drag** in the spectrum | Sideways to retune, up and down to change the level |

<details>
<summary>⌨️ <b>Keyboard shortcuts</b></summary>

<br>

| Keys | Action |
|---|---|
| <kbd>Space</kbd> | Play / stop |
| <kbd>A</kbd> · <kbd>⇧</kbd><kbd>A</kbd> | Arpeggio up · down |
| <kbd>P</kbd> | Switch written ↔ pure tuning |
| <kbd>←</kbd> <kbd>→</kbd> | Select the previous / next note |
| <kbd>↑</kbd> <kbd>↓</kbd> | Move the selected note by one grid step |
| <kbd>⇧</kbd><kbd>↑</kbd> <kbd>⇧</kbd><kbd>↓</kbd> | Move it by an octave |
| <kbd>⌥</kbd><kbd>↑</kbd> <kbd>⌥</kbd><kbd>↓</kbd> | Move it by one cent |
| <kbd>M</kbd> · <kbd>R</kbd> · <kbd>⌫</kbd> | Mute · reset · delete an added note |
| <kbd>⌘</kbd><kbd>Z</kbd> · <kbd>⇧</kbd><kbd>⌘</kbd><kbd>Z</kbd> | Undo · redo (<kbd>Ctrl</kbd> on Windows and Linux) |
| <kbd>?</kbd> · <kbd>Esc</kbd> | Open the guide · deselect |

</details>

## 📤 Export

| Format | For | What you get |
|---|---|---|
| 🎼 **MusicXML** | Sibelius · Dorico · MuseScore · Finale | The chord on a grand staff, or one staff per note ready to orchestrate. It has quarter- or eighth-tone accidentals and optional cents annotations, and validates against the MusicXML 3.1 schema. In Sibelius: *File › Open*. |
| 🎹 **MIDI** | DAWs and synths | Each note on its own channel with its own pitch bend (MPE-style), so microtones play back exactly. |
| 🔊 **WAV** | Listening and sharing | The chord rendered with the current timbre, tuning, balance and hall. |
| 📊 **Table** | Excel · Google Sheets | Frequencies, note names, octaves, cents deviations and written pitches, tab-separated. |

## 🗂️ Project structure

```
index.html            page structure, guide and export dialogs
css/style.css         visual design (dark and light themes)
css/glyphs.css        music glyphs (Bravura subset), embedded so file:// works
js/theory.js          series formula, quantization, microtonal spelling
js/state.js           state, undo/redo, autosave, share links, the derived chord
js/audio.js           synthesis voices, soundfont sampler, reverb, offline rendering
js/notation.js        SVG staff engraving and drag interaction
js/spectrum.js        log-frequency spectrum view and live analyser
js/table.js           partials table
js/export.js          MusicXML, MIDI, WAV and TSV
js/ui.js              controls, help popovers, transport, dialogs, shortcuts
js/tour.js            interactive tutorial
js/main.js            wiring
assets/               logo and screenshots for this README
```

Every push to `main` is published to GitHub Pages by [`.github/workflows/pages.yml`](.github/workflows/pages.yml).

## 🙏 Credits

- **Music glyphs**: a subset of [Bravura](https://github.com/steinbergmedia/bravura) by Steinberg Media Technologies,
  under the SIL Open Font License (see [`fonts/Bravura-OFL.txt`](fonts/Bravura-OFL.txt)). The license reserves the
  name “Bravura” for unmodified versions, so the subset is renamed “Pythagora Glyphs”.
- **Sampled instruments**: the FluidR3 General MIDI soundfont, served by the
  [midi-js-soundfonts](https://github.com/gleitz/midi-js-soundfonts) project.
- **Typefaces**: [Cormorant Garamond](https://fonts.google.com/specimen/Cormorant+Garamond) and
  [Inter](https://fonts.google.com/specimen/Inter), via Google Fonts.

<div align="center">
<br>
<sub>Made for composers who want to hear inside a sound. 🎻</sub>
</div>
