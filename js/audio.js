/* Pythagora — sound engine.
 *
 * Two families of timbres:
 *   • synthesis: additive / subtractive / FM voices built with the Web Audio API.
 *     Every partial is tuned exactly to the cent and works offline.
 *   • sampled orchestra: General-MIDI soundfont samples (FluidR3, via the public
 *     midi-js-soundfonts repository) re-pitched by playback rate. Needs internet the
 *     first time an instrument is chosen. Sustained instruments get a baked crossfade
 *     loop so chords can be held indefinitely.
 */
'use strict';

const Instruments = (() => {
  const SOUNDFONT_URL = 'https://gleitz.github.io/midi-js-soundfonts/FluidR3_GM/';

  const GROUPS = [
    { id: 'synth', label: 'Synthesis', note: 'exact tuning · works offline' },
    { id: 'strings', label: 'Strings', note: 'sampled' },
    { id: 'winds', label: 'Woodwinds', note: 'sampled' },
    { id: 'brass', label: 'Brass', note: 'sampled' },
    { id: 'keys', label: 'Keyboards & percussion', note: 'sampled' },
    { id: 'voices', label: 'Voices & organ', note: 'sampled' },
  ];

  const sf = (id, name, group, range, sustain, icon) => ({ id: 'sf:' + id, sf: id, name, group, range, sustain, icon });

  const LIST = [
    { id: 'sine', name: 'Pure sine', group: 'synth', icon: '∿', blurb: 'The partials alone, as pure sine tones. Best for hearing beating and roughness.' },
    { id: 'glass', name: 'Glass harmonica', group: 'synth', icon: '◌', blurb: 'Soft, almost pure tone with a slow shimmer.' },
    { id: 'organ', name: 'Flue organ', group: 'synth', icon: '▥', blurb: 'Steady, rich harmonic tone. Very good at fusing a spectrum into one sound.' },
    { id: 'bowed', name: 'Bowed strings', group: 'synth', icon: '𝄢', blurb: 'Synthetic string section with vibrato and chorus.' },
    { id: 'reed', name: 'Reed (clarinet-like)', group: 'synth', icon: '◍', blurb: 'Odd harmonics dominate, as in a clarinet’s low register.' },
    { id: 'flute', name: 'Breath flute', group: 'synth', icon: '〰', blurb: 'Near-sine tone with breath noise and delayed vibrato.' },
    { id: 'brass', name: 'Brass', group: 'synth', icon: '◠', blurb: 'Bright attack that opens up like a brass instrument.' },
    { id: 'choir', name: 'Vowel choir', group: 'synth', icon: '◯', blurb: 'Voices singing “ah”, shaped by vocal formants.' },
    { id: 'bell', name: 'FM bell', group: 'synth', icon: '🔔︎', blurb: 'Struck, decaying metallic tone. Nods to Chowning’s FM bells.' },

    sf('violin', 'Violin', 'strings', [55, 100], true, '𝄞'),
    sf('viola', 'Viola', 'strings', [48, 88], true, '𝄡'),
    sf('cello', 'Cello', 'strings', [36, 81], true, '𝄢'),
    sf('contrabass', 'Double bass', 'strings', [28, 67], true, '𝄢'),
    sf('string_ensemble_1', 'String section', 'strings', [28, 100], true, '≋'),
    sf('pizzicato_strings', 'Pizzicato', 'strings', [28, 100], false, '·'),
    sf('flute', 'Flute', 'winds', [60, 98], true, '〰'),
    sf('oboe', 'Oboe', 'winds', [58, 93], true, '◍'),
    sf('clarinet', 'Clarinet', 'winds', [50, 94], true, '◍'),
    sf('bassoon', 'Bassoon', 'winds', [34, 76], true, '◍'),
    sf('french_horn', 'Horn', 'brass', [35, 77], true, '◠'),
    sf('trumpet', 'Trumpet', 'brass', [54, 86], true, '◠'),
    sf('trombone', 'Trombone', 'brass', [40, 77], true, '◠'),
    sf('tuba', 'Tuba', 'brass', [26, 65], true, '◠'),
    sf('acoustic_grand_piano', 'Grand piano', 'keys', [21, 108], false, '▦'),
    sf('orchestral_harp', 'Harp', 'keys', [23, 104], false, '♯'),
    sf('celesta', 'Celesta', 'keys', [60, 108], false, '✦'),
    sf('vibraphone', 'Vibraphone', 'keys', [53, 89], false, '▤'),
    sf('marimba', 'Marimba', 'keys', [36, 96], false, '▤'),
    sf('glockenspiel', 'Glockenspiel', 'keys', [79, 108], false, '✧'),
    sf('tubular_bells', 'Tubular bells', 'keys', [60, 77], false, '🔔︎'),
    sf('choir_aahs', 'Choir', 'voices', [40, 84], true, '◯'),
    sf('church_organ', 'Pipe organ', 'voices', [24, 108], true, '▥'),
  ];

  const byId = (id) => LIST.find((x) => x.id === id) || LIST.find((x) => x.id === 'bowed');

  return { LIST, GROUPS, byId, SOUNDFONT_URL };
})();

const Engine = (() => {
  /* ---------- synthesis recipes ---------- */

  const saw = (count, tilt = 1) => Array.from({ length: count }, (_, i) => 1 / Math.pow(i + 1, tilt));

  const RECIPES = {
    sine: { harmonics: [1], attack: 0.05, release: 0.35 },
    glass: { harmonics: [1, 0, 0.09, 0, 0.035], attack: 0.45, release: 1.8, tremolo: { rate: 3.1, depth: 0.16 } },
    organ: { harmonics: [1, 0.72, 0.5, 0.4, 0.26, 0.2, 0.13, 0.1, 0.07, 0.05, 0.035, 0.025], attack: 0.035, release: 0.18, lowpass: { mult: 9, max: 9000 } },
    bowed: {
      harmonics: saw(30, 0.95).map((a, i) => a * (i > 2 && i < 9 ? 1.35 : 1)),
      attack: 0.3, release: 0.5, detune: [-5, 4], vibrato: { rate: 5.4, depth: 10, delay: 0.35 },
      lowpass: { mult: 8, max: 8500 },
    },
    reed: { harmonics: [1, 0.04, 0.72, 0.03, 0.48, 0.03, 0.33, 0.02, 0.2, 0.01, 0.13, 0.01, 0.08, 0, 0.05], attack: 0.05, release: 0.16, lowpass: { mult: 11, max: 9000 }, noise: { amount: 0.012, q: 6 } },
    flute: { harmonics: [1, 0.3, 0.1, 0.045, 0.02], attack: 0.12, release: 0.28, vibrato: { rate: 5, depth: 13, delay: 0.45 }, noise: { amount: 0.05, q: 14 } },
    brass: { harmonics: saw(26, 0.78), attack: 0.06, release: 0.22, filterEnv: { from: 1.6, to: 7, time: 0.09, max: 9000 }, vibrato: { rate: 5.2, depth: 5, delay: 0.7 } },
    choir: {
      harmonics: saw(40, 1), attack: 0.4, release: 0.75, detune: [-7, 6], vibrato: { rate: 4.9, depth: 15, delay: 0.3 },
      formants: [[730, 1, 8], [1090, 0.55, 9], [2440, 0.28, 11], [3400, 0.12, 12]],
    },
    bell: { fm: { ratio: 3.5, index: 2.4 }, attack: 0.003, decay: 1.6, release: 0.6 },
  };

  /* ---------- state ---------- */

  let ctx = null;
  let bus = null;
  let instrument = Instruments.byId('bowed');
  let volume = 0.8;
  let reverbAmount = 0.3;
  const chordVoices = new Map();
  let chordActive = false;
  let preview = null;
  const banks = new Map();
  const listeners = new Set();
  const waveCache = new WeakMap();
  let noiseBuffer = null;

  function emit(ev) { listeners.forEach((fn) => fn(ev)); }
  function on(fn) { listeners.add(fn); return () => listeners.delete(fn); }

  function context() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
      bus = buildBus(ctx, ctx.destination, true);
      applyMix();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function buildBus(c, destination, withAnalyser) {
    const input = c.createGain();
    const dry = c.createGain();
    const wet = c.createGain();
    const conv = c.createConvolver();
    conv.buffer = makeImpulse(c, 3.4);
    const master = c.createGain();
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 14;
    comp.ratio.value = 3.5;
    comp.attack.value = 0.006;
    comp.release.value = 0.3;
    input.connect(dry).connect(master);
    input.connect(conv).connect(wet).connect(master);
    master.connect(comp);
    let analyser = null;
    if (withAnalyser) {
      analyser = c.createAnalyser();
      analyser.fftSize = 16384;
      analyser.smoothingTimeConstant = 0.82;
      analyser.minDecibels = -110;
      analyser.maxDecibels = -20;
      comp.connect(analyser);
      analyser.connect(destination);
    } else comp.connect(destination);
    return { input, dry, wet, master, analyser };
  }

  function applyMix(target = bus, c = ctx) {
    if (!target || !c) return;
    const t = c.currentTime;
    target.master.gain.setTargetAtTime(volume * volume * 1.2, t, 0.03);
    target.wet.gain.setTargetAtTime(reverbAmount * 0.9, t, 0.03);
    target.dry.gain.setTargetAtTime(1 - reverbAmount * 0.45, t, 0.03);
  }

  /* Procedural hall: decaying stereo noise that darkens over time. */
  function makeImpulse(c, seconds) {
    const sr = c.sampleRate;
    const len = Math.floor(sr * seconds);
    const buf = c.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const env = Math.exp(-t / 0.55) * (t < 0.012 ? t / 0.012 : 1);
        const k = 0.55 - 0.45 * Math.min(1, t / seconds);
        lp += k * ((Math.random() * 2 - 1) - lp);
        d[i] = lp * env;
      }
    }
    return buf;
  }

  function getNoise(c) {
    if (noiseBuffer && noiseBuffer.sampleRate === c.sampleRate) return noiseBuffer;
    const len = c.sampleRate * 2;
    const b = c.createBuffer(1, len, c.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    noiseBuffer = b;
    return b;
  }

  function periodicWave(c, key, recipe) {
    let m = waveCache.get(c);
    if (!m) waveCache.set(c, (m = new Map()));
    if (!m.has(key)) {
      const h = recipe.harmonics;
      const real = new Float32Array(h.length + 1);
      const imag = new Float32Array(h.length + 1);
      h.forEach((a, i) => { imag[i + 1] = a; });
      m.set(key, c.createPeriodicWave(real, imag));
    }
    return m.get(key);
  }

  function holdParam(param, t) {
    if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(t);
    else { const v = param.value; param.cancelScheduledValues(t); param.setValueAtTime(v, t); }
  }

  /* ---------- synth voice ---------- */

  function makeSynthVoice(c, out, key, freq, level, when, onEnd) {
    const r = RECIPES[key];
    const t0 = Math.max(c.currentTime + 0.005, when || 0);
    const env = c.createGain();
    env.gain.value = 0;
    env.connect(out);
    const sources = [];
    const freqParams = [];
    const followers = []; // [AudioParam, multiplier, max]
    let fmGain = null;
    let chainEnd;

    if (r.fm) {
      const car = c.createOscillator();
      const mod = c.createOscillator();
      fmGain = c.createGain();
      car.frequency.value = freq;
      mod.frequency.value = freq * r.fm.ratio;
      const depth = r.fm.index * freq * r.fm.ratio;
      fmGain.gain.setValueAtTime(depth, t0);
      fmGain.gain.setTargetAtTime(depth * 0.12, t0, 0.5);
      mod.connect(fmGain).connect(car.frequency);
      sources.push(car, mod);
      freqParams.push([car.frequency, 1], [mod.frequency, r.fm.ratio]);
      chainEnd = car;
    } else {
      const wave = periodicWave(c, key, r);
      const detunes = r.detune || [0];
      const mix = c.createGain();
      mix.gain.value = 1 / Math.sqrt(detunes.length);
      for (const d of detunes) {
        const o = c.createOscillator();
        o.setPeriodicWave(wave);
        o.frequency.value = freq;
        o.detune.value = d + (Math.random() - 0.5) * 2;
        o.connect(mix);
        sources.push(o);
        freqParams.push([o.frequency, 1]);
      }
      if (r.vibrato) {
        const lfo = c.createOscillator();
        lfo.frequency.value = r.vibrato.rate * (1 + (Math.random() - 0.5) * 0.14);
        const depth = c.createGain();
        depth.gain.setValueAtTime(0, t0);
        depth.gain.setValueAtTime(0, t0 + r.vibrato.delay);
        depth.gain.linearRampToValueAtTime(r.vibrato.depth, t0 + r.vibrato.delay + 0.5);
        lfo.connect(depth);
        sources.forEach((o) => depth.connect(o.detune));
        sources.push(lfo);
      }
      chainEnd = mix;
    }

    if (r.lowpass || r.filterEnv) {
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.Q.value = 0.6;
      if (r.filterEnv) {
        const fe = r.filterEnv;
        lp.frequency.setValueAtTime(Math.min(freq * fe.from, fe.max), t0);
        lp.frequency.setTargetAtTime(Math.min(freq * fe.to, fe.max), t0, fe.time);
        followers.push([lp.frequency, fe.to, fe.max]);
      } else {
        lp.frequency.value = Math.min(freq * r.lowpass.mult, r.lowpass.max);
        followers.push([lp.frequency, r.lowpass.mult, r.lowpass.max]);
      }
      chainEnd.connect(lp);
      chainEnd = lp;
    }

    if (r.formants) {
      const sum = c.createGain();
      for (const [f, g, q] of r.formants) {
        const bp = c.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = f;
        bp.Q.value = q;
        const gg = c.createGain();
        gg.gain.value = g * 5.5;
        chainEnd.connect(bp).connect(gg).connect(sum);
      }
      chainEnd = sum;
    }

    if (r.tremolo) {
      const trem = c.createGain();
      trem.gain.value = 1 - r.tremolo.depth;
      const lfo = c.createOscillator();
      lfo.frequency.value = r.tremolo.rate * (1 + (Math.random() - 0.5) * 0.2);
      const d = c.createGain();
      d.gain.value = r.tremolo.depth;
      lfo.connect(d).connect(trem.gain);
      sources.push(lfo);
      chainEnd.connect(trem);
      chainEnd = trem;
    }

    chainEnd.connect(env);

    if (r.noise) {
      const ns = c.createBufferSource();
      ns.buffer = getNoise(c);
      ns.loop = true;
      ns.loopStart = Math.random();
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = freq;
      bp.Q.value = r.noise.q;
      const ng = c.createGain();
      ng.gain.value = r.noise.amount * 6;
      ns.connect(bp).connect(ng).connect(env);
      sources.push(ns);
      followers.push([bp.frequency, 1, 20000]);
    }

    let lvl = level;
    env.gain.setValueAtTime(0, t0);
    if (r.decay) {
      env.gain.linearRampToValueAtTime(lvl, t0 + r.attack);
      env.gain.setTargetAtTime(0, t0 + r.attack, r.decay);
    } else {
      env.gain.setTargetAtTime(lvl, t0, r.attack / 3);
    }
    sources.forEach((s) => s.start(t0));

    let curFreq = freq;
    let released = false;
    let ended = false;
    const finish = () => {
      if (ended || released) return;
      ended = true;
      if (onEnd) onEnd();
    };
    if (r.decay) {
      // a struck tone is inaudible after ~5 time constants (−43 dB): stop it there
      sources.forEach((s) => s.stop(t0 + r.attack + r.decay * 5));
      sources[0].onended = finish;
    }
    return {
      decaying: !!r.decay,
      get ended() { return ended; },
      setFreq(f, glide = 0.035) {
        if (released || !(f > 0)) return;
        const t = c.currentTime;
        for (const [p, mul] of freqParams) p.setTargetAtTime(f * mul, t, glide);
        for (const [p, mul, max] of followers) p.setTargetAtTime(Math.min(f * mul, max), t, glide);
        if (fmGain) fmGain.gain.setTargetAtTime(fmGain.gain.value * (f / curFreq), t, glide);
        curFreq = f;
      },
      setLevel(l) {
        if (released || r.decay) return;
        lvl = l;
        env.gain.setTargetAtTime(l, c.currentTime, 0.06);
      },
      release(at) {
        if (released) return;
        released = true;
        const t = Math.max(c.currentTime, at || 0);
        holdParam(env.gain, t);
        env.gain.setTargetAtTime(0, t, r.release / 4);
        const end = t + r.release + 0.3;
        sources.forEach((s) => { try { s.stop(end); } catch (e) { /* already stopped */ } });
        setTimeout(() => env.disconnect(), (end - c.currentTime + 0.2) * 1000);
      },
    };
  }

  /* ---------- sampled voices ---------- */

  const NOTE_PC = { C: 0, Db: 1, D: 2, Eb: 3, E: 4, F: 5, Gb: 6, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 };

  function getBank(name) {
    let b = banks.get(name);
    if (!b) {
      b = { name, status: 'idle', progress: 0, samples: null, decoded: new Map(), ready: new Map(), promise: null };
      banks.set(name, b);
    }
    return b;
  }

  function loadBank(b) {
    if (b.status === 'ready') return Promise.resolve(b);
    if (b.promise) return b.promise;
    b.status = 'loading';
    b.progress = 0;
    emit({ type: 'loading', bank: b.name, progress: 0 });
    b.promise = (async () => {
      const res = await fetch(Instruments.SOUNDFONT_URL + b.name + '-mp3.js');
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const total = Number(res.headers.get('content-length')) || 2.8e6;
      let text = '';
      if (res.body && res.body.getReader) {
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        let received = 0;
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          received += value.length;
          text += dec.decode(value, { stream: true });
          b.progress = Math.min(0.97, received / total);
          emit({ type: 'loading', bank: b.name, progress: b.progress });
        }
        text += dec.decode();
      } else text = await res.text();
      const samples = new Map();
      const re = /"([A-G]b?)(-?\d)"\s*:\s*"data:audio\/[a-z0-9]+;base64,([^"]+)"/g;
      let m;
      while ((m = re.exec(text))) samples.set(12 * (Number(m[2]) + 1) + NOTE_PC[m[1]], m[3]);
      if (!samples.size) throw new Error('No samples found');
      b.samples = samples;
      b.keys = [...samples.keys()].sort((x, y) => x - y);
      b.status = 'ready';
      b.progress = 1;
      emit({ type: 'ready', bank: b.name });
      return b;
    })().catch((err) => {
      b.status = 'error';
      b.promise = null;
      emit({ type: 'error', bank: b.name, message: String(err.message || err) });
      throw err;
    });
    return b.promise;
  }

  function nearestKey(b, midi) {
    let best = b.keys[0];
    for (const k of b.keys) if (Math.abs(k - midi) < Math.abs(best - midi)) best = k;
    return best;
  }

  function base64ToBytes(b64) {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  /* Measures loudness and, for sustaining instruments, bakes an equal-power
   * crossfade into the end of the sample so it can loop seamlessly. */
  function prepareSample(buf, sustain) {
    const sr = buf.sampleRate;
    const ch0 = buf.getChannelData(0);
    const from = Math.floor(0.05 * sr);
    const to = Math.min(buf.length, Math.floor((sustain ? 1.5 : 0.6) * sr));
    let sum = 0;
    for (let i = from; i < to; i++) sum += ch0[i] * ch0[i];
    const rms = Math.sqrt(sum / Math.max(1, to - from)) || 1e-3;
    const norm = Math.max(0.5, Math.min(30, 0.44 / rms));
    if (!sustain || buf.duration < 1.2) return { buffer: buf, loop: false, norm };

    const loopEnd = buf.length - Math.floor(0.12 * sr);
    const loopStart = Math.floor(Math.min(0.6, buf.duration * 0.2) * sr);
    const xf = Math.min(Math.floor(0.35 * sr), loopStart, Math.floor((loopEnd - loopStart) / 2));
    const out = new AudioBuffer({ numberOfChannels: buf.numberOfChannels, length: loopEnd, sampleRate: sr });
    for (let ch = 0; ch < buf.numberOfChannels; ch++) {
      const src = buf.getChannelData(ch);
      const dst = out.getChannelData(ch);
      dst.set(src.subarray(0, loopEnd));
      for (let i = 0; i < xf; i++) {
        const t = i / xf;
        dst[loopEnd - xf + i] = src[loopEnd - xf + i] * Math.cos(t * Math.PI / 2) + src[loopStart - xf + i] * Math.sin(t * Math.PI / 2);
      }
    }
    return { buffer: out, loop: true, loopStart: loopStart / sr, loopEnd: loopEnd / sr, norm };
  }

  function sampleFor(b, key, sustain) {
    if (!b.decoded.has(key)) {
      const bytes = base64ToBytes(b.samples.get(key));
      const p = new Promise((resolve, reject) => context().decodeAudioData(bytes.buffer, resolve, reject))
        .then((buf) => {
          const s = prepareSample(buf, sustain);
          b.ready.set(key, s);
          return s;
        });
      b.decoded.set(key, p);
    }
    return b.decoded.get(key);
  }

  const rateFor = (freq, key) => Math.pow(2, (Theory.freqToMidi(freq, 440) - key) / 12);

  function makeSampleVoice(c, out, inst, freq, level, when, onEnd) {
    const b = getBank(inst.sf);
    const env = c.createGain();
    env.gain.value = 0;
    env.connect(out);
    let key = null;
    let src = null;
    let sample = null;
    let curFreq = freq;
    let lvl = level;
    let released = false;
    let ended = false;
    const finish = () => {
      if (ended || released) return;
      ended = true;
      if (onEnd) onEnd();
    };

    const begin = (s) => {
      if (released) return;
      sample = s;
      src = c.createBufferSource();
      src.buffer = s.buffer;
      if (s.loop) {
        src.loop = true;
        src.loopStart = s.loopStart;
        src.loopEnd = s.loopEnd;
      }
      src.playbackRate.value = rateFor(curFreq, key);
      src.onended = finish; // a non-looping sample (piano, harp…) ends by itself
      src.connect(env);
      const t = Math.max(c.currentTime + 0.005, when || 0);
      env.gain.setValueAtTime(0, t);
      env.gain.linearRampToValueAtTime(lvl * s.norm, t + 0.012);
      src.start(t);
    };
    const start = () => {
      key = nearestKey(b, Math.round(Theory.freqToMidi(curFreq, 440)));
      const ready = b.ready.get(key);
      if (ready) begin(ready);
      else sampleFor(b, key, inst.sustain).then(begin).catch(finish);
    };
    // the bank may still be downloading (e.g. an instrument restored from the last session)
    if (b.status === 'ready') start();
    else loadBank(b).then(start).catch(finish);

    return {
      decaying: !inst.sustain,
      get ended() { return ended; },
      setFreq(f, glide = 0.035) {
        if (!(f > 0)) return;
        curFreq = f;
        if (src && !released && key != null) src.playbackRate.setTargetAtTime(rateFor(f, key), c.currentTime, glide);
      },
      setLevel(l) {
        lvl = l;
        if (src && !released && inst.sustain) env.gain.setTargetAtTime(l * sample.norm, c.currentTime, 0.06);
      },
      release(at) {
        if (released) return;
        released = true;
        const t = Math.max(c.currentTime, at || 0);
        const rel = inst.sustain ? 0.35 : 0.9;
        holdParam(env.gain, t);
        env.gain.setTargetAtTime(0, t, rel / 4);
        if (src) { try { src.stop(t + rel + 0.3); } catch (e) { /* not started */ } }
        setTimeout(() => env.disconnect(), (t - c.currentTime + rel + 0.6) * 1000);
      },
    };
  }

  /* ---------- public voice factory ---------- */

  function makeVoice(c, out, inst, freq, level, when, onEnd) {
    if (inst.sf) return makeSampleVoice(c, out, inst, freq, level, when, onEnd);
    return makeSynthVoice(c, out, inst.id, freq, level, when, onEnd);
  }

  /* Keeps the overall loudness roughly constant regardless of how many partials sound. */
  function levelScale(notes) {
    const e = notes.reduce((s, n) => s + n.gain * n.gain, 0);
    return 0.36 / Math.sqrt(Math.max(1, e));
  }

  async function prepare(notes, inst = instrument) {
    if (!inst.sf) return;
    const b = getBank(inst.sf);
    await loadBank(b);
    const keys = new Set(notes.map((n) => nearestKey(b, Math.round(Theory.freqToMidi(n.freq, 440)))));
    await Promise.all([...keys].map((k) => sampleFor(b, k, inst.sustain)));
  }

  /* Downloads a sampled instrument without touching the audio context (no user gesture needed). */
  function preload(inst = instrument) {
    return inst.sf ? loadBank(getBank(inst.sf)) : Promise.resolve();
  }

  function instrumentReady(inst = instrument) {
    return !inst.sf || getBank(inst.sf).status === 'ready';
  }

  /* ---------- chord playback ---------- */

  let lastNotes = [];

  /* Decaying instruments fall silent by themselves: once every voice has, the chord is over. */
  function checkChordEnd() {
    if (chordActive && chordVoices.size && [...chordVoices.values()].every((v) => v.ended)) stopChord();
  }

  function startChord(notes, { arpeggio = null, rate = 6 } = {}) {
    const c = context();
    stopChord(true);
    chordActive = true;
    lastNotes = notes;
    const scale = levelScale(notes);
    const ordered = [...notes].sort((a, b) => a.freq - b.freq);
    if (arpeggio === 'down') ordered.reverse();
    const t0 = c.currentTime + 0.03;
    ordered.forEach((n, i) => {
      const when = arpeggio ? t0 + i / rate : t0;
      chordVoices.set(n.id, makeVoice(c, bus.input, instrument, n.freq, n.gain * scale, when, checkChordEnd));
    });
    emit({ type: 'playing', on: true, arpeggio, duration: arpeggio ? ordered.length / rate : 0 });
  }

  function updateChord(notes) {
    lastNotes = notes;
    if (!chordActive) return;
    const c = context();
    const scale = levelScale(notes);
    const ids = new Set(notes.map((n) => n.id));
    for (const [id, v] of chordVoices) {
      if (!ids.has(id)) { v.release(); chordVoices.delete(id); }
    }
    for (const n of notes) {
      const v = chordVoices.get(n.id);
      if (v) {
        v.setFreq(n.freq);
        v.setLevel(n.gain * scale);
      } else {
        chordVoices.set(n.id, makeVoice(c, bus.input, instrument, n.freq, n.gain * scale, 0, checkChordEnd));
      }
    }
    checkChordEnd(); // the last still-sounding note may just have been removed
  }

  function stopChord(silent) {
    for (const v of chordVoices.values()) v.release();
    chordVoices.clear();
    const was = chordActive;
    chordActive = false;
    if (was && !silent) emit({ type: 'playing', on: false });
  }

  /* Re-voices a sounding chord, e.g. after switching instrument. */
  function restartChord() {
    if (!chordActive) return;
    const notes = lastNotes;
    stopChord(true);
    startChord(notes);
  }

  /* ---------- single-note audition & drag preview ---------- */

  function audition(note, seconds = 1.4) {
    const c = context();
    const v = makeVoice(c, bus.input, instrument, note.freq, 0.3, 0);
    v.release(c.currentTime + (v.decaying ? seconds * 2 : seconds));
  }

  function previewStart(note) {
    previewStop();
    const c = context();
    preview = makeVoice(c, bus.input, instrument, note.freq, 0.28, 0);
  }

  function previewMove(freq) { if (preview) preview.setFreq(freq, 0.02); }

  function previewStop() {
    if (preview) preview.release();
    preview = null;
  }

  /* ---------- offline rendering (WAV export) ---------- */

  async function renderChord(notes, seconds = 7) {
    context();
    await prepare(notes);
    const sr = 48000;
    const oc = new OfflineAudioContext(2, Math.floor(sr * seconds), sr);
    const b = buildBus(oc, oc.destination, false);
    applyMix(b, oc);
    b.master.gain.value = volume * volume * 1.2;
    b.wet.gain.value = reverbAmount * 0.9;
    b.dry.gain.value = 1 - reverbAmount * 0.45;
    const scale = levelScale(notes);
    const releaseAt = seconds - 2.4;
    for (const n of notes) makeVoice(oc, b.input, instrument, n.freq, n.gain * scale, 0).release(releaseAt);
    return oc.startRendering();
  }

  return {
    on,
    context,
    get analyser() { return bus && bus.analyser; },
    get sampleRate() { return ctx ? ctx.sampleRate : 48000; },
    get playing() { return chordActive; },
    get instrument() { return instrument; },
    setInstrument(id) {
      instrument = Instruments.byId(id);
      return instrument;
    },
    setVolume(v) { volume = v; applyMix(); },
    setReverb(v) { reverbAmount = v; applyMix(); },
    prepare,
    preload,
    instrumentReady,
    bankStatus: (inst) => (inst.sf ? getBank(inst.sf).status : 'ready'),
    startChord,
    updateChord,
    stopChord,
    restartChord,
    audition,
    previewStart,
    previewMove,
    previewStop,
    renderChord,
  };
})();
