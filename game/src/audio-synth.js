// All sound is synthesised with WebAudio: nothing is loaded. Audio starts only after a user gesture, and the silent
// variant used by screenshot mode never touches the audio system at all.

const BELL_NOTES = [392, 440, 523.25, 587.33, 659.25, 783.99, 880];
const FESTIVAL_TUNE = [[523.25, 0.18], [659.25, 0.18], [783.99, 0.18], [1046.5, 0.4], [880, 0.18], [783.99, 0.18], [1046.5, 0.18], [1318.5, 0.55], [1174.7, 0.2], [1046.5, 0.2], [1318.5, 0.2], [1568, 0.7]];

/** A do-nothing audio object with the same interface, used for screenshots. */
export function createSilentAudio() {
  const noop = () => {};
  return { unlock: noop, handleEvents: noop, setScooterLevel: noop, setEnvironment: noop, toggleMute: () => true, isMuted: () => true, isRunning: () => false };
}

export function createAudio() {
  let ctx = null;
  let master = null;
  let noiseBuffer = null;
  let muted = false;
  let seaGain = null;
  let windGain = null;
  let putterGain = null;
  let putterOsc = null;
  let putterLfo = null;

  function makeNoiseBuffer() {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function noiseSource() {
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer;
    source.loop = true;
    return source;
  }

  function startAmbience() {
    // wind: band-passed noise breathing slowly
    const wind = noiseSource();
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 520;
    windFilter.Q.value = 0.6;
    windGain = ctx.createGain();
    windGain.gain.value = 0.05;
    const windLfo = ctx.createOscillator();
    windLfo.frequency.value = 0.11;
    const windDepth = ctx.createGain();
    windDepth.gain.value = 0.025;
    windLfo.connect(windDepth).connect(windGain.gain);
    wind.connect(windFilter).connect(windGain).connect(master);
    wind.start();
    windLfo.start();

    // sea: low-passed noise swelling and receding
    const sea = noiseSource();
    const seaFilter = ctx.createBiquadFilter();
    seaFilter.type = 'lowpass';
    seaFilter.frequency.value = 380;
    seaGain = ctx.createGain();
    seaGain.gain.value = 0.06;
    const seaLfo = ctx.createOscillator();
    seaLfo.frequency.value = 0.09;
    const seaDepth = ctx.createGain();
    seaDepth.gain.value = 0.035;
    seaLfo.connect(seaDepth).connect(seaGain.gain);
    sea.connect(seaFilter).connect(seaGain).connect(master);
    sea.start();
    seaLfo.start();

    // scooter putter: a low saw chopped by a fast square wave
    putterOsc = ctx.createOscillator();
    putterOsc.type = 'sawtooth';
    putterOsc.frequency.value = 60;
    const putterFilter = ctx.createBiquadFilter();
    putterFilter.type = 'lowpass';
    putterFilter.frequency.value = 520;
    putterGain = ctx.createGain();
    putterGain.gain.value = 0;
    const chop = ctx.createGain();
    chop.gain.value = 0.5;
    putterLfo = ctx.createOscillator();
    putterLfo.type = 'square';
    putterLfo.frequency.value = 12;
    const chopDepth = ctx.createGain();
    chopDepth.gain.value = 0.5;
    putterLfo.connect(chopDepth).connect(chop.gain);
    putterOsc.connect(putterFilter).connect(chop).connect(putterGain).connect(master);
    putterOsc.start();
    putterLfo.start();
  }

  function tone(freq, start, length, volume, type = 'sine', slideTo = null) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + length);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    osc.connect(gain).connect(master);
    osc.start(start);
    osc.stop(start + length + 0.05);
  }

  function noiseBurst(start, length, volume, filterType, freq) {
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    source.connect(filter).connect(gain).connect(master);
    source.start(start, Math.random());
    source.stop(start + length + 0.05);
  }

  function bell(index) {
    const now = ctx.currentTime;
    const base = BELL_NOTES[index % BELL_NOTES.length];
    [[1, 0.22, 2.6], [2.76, 0.1, 1.8], [5.4, 0.06, 1.1], [8.93, 0.03, 0.7]].forEach(([ratio, volume, length]) => tone(base * ratio, now, length, volume));
    tone(base / 2, now, 2.8, 0.1);
  }

  function festivalJingle() {
    let t = ctx.currentTime + 0.1;
    for (const [freq, length] of FESTIVAL_TUNE) {
      tone(freq, t, length + 0.2, 0.12, 'triangle');
      tone(freq * 2, t, length, 0.04, 'sine');
      t += length;
    }
    for (let i = 0; i < 7; i++) tone(BELL_NOTES[i] * 2, ctx.currentTime + 0.3 + i * 0.35, 1.6, 0.06);
  }

  function pageSparkle() {
    const now = ctx.currentTime;
    [1318.5, 1568, 1975.5, 2637].forEach((freq, i) => tone(freq, now + i * 0.07, 0.5, 0.07));
  }

  function handleEvent(e) {
    if (!ctx || muted) return;
    const now = ctx.currentTime;
    switch (e.type) {
      case 'step':
        if (e.swimming) noiseBurst(now, 0.16, 0.08, 'lowpass', 600);
        else noiseBurst(now, 0.07, e.sprinting ? 0.11 : 0.07, 'bandpass', 700 + Math.random() * 400);
        break;
      case 'splash': noiseBurst(now, 0.4, 0.14, 'lowpass', 1200); break;
      case 'bump': tone(90, now, 0.18, 0.18, 'triangle', 45); break;
      case 'bell': bell(e.index); break;
      case 'page': pageSparkle(); break;
      case 'festival': festivalJingle(); break;
      case 'click': tone(880, now, 0.06, 0.07, 'square'); break;
      case 'talk': tone(520 + Math.random() * 120, now, 0.08, 0.06, 'triangle'); break;
      case 'mount': tone(180, now, 0.12, 0.12, 'sawtooth', 320); break;
      case 'dismount': tone(320, now, 0.12, 0.1, 'sawtooth', 160); break;
      case 'oar': noiseBurst(now, 0.22, 0.07, 'lowpass', 500); break;
      default: break;
    }
  }

  return {
    /** Call from a key press or click: creates and resumes the audio context. */
    unlock() {
      if (!ctx) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) return;
        ctx = new AudioContextClass();
        master = ctx.createGain();
        master.gain.value = muted ? 0 : 0.55;
        master.connect(ctx.destination);
        noiseBuffer = makeNoiseBuffer();
        startAmbience();
      }
      if (ctx.state === 'suspended') ctx.resume();
    },
    handleEvents(events) {
      for (const e of events) handleEvent(e);
    },
    /** level 0..1 of scooter speed while riding; 0 when off the scooter. */
    setScooterLevel(level) {
      if (!ctx) return;
      const t = ctx.currentTime;
      putterGain.gain.setTargetAtTime(level > 0 ? 0.05 + level * 0.07 : 0, t, 0.12);
      putterOsc.frequency.setTargetAtTime(52 + level * 55, t, 0.15);
      putterLfo.frequency.setTargetAtTime(9 + level * 20, t, 0.15);
    },
    /** sea 0..1 (how close the shore is), wind 0..1. */
    setEnvironment(env) {
      if (!ctx) return;
      const t = ctx.currentTime;
      seaGain.gain.setTargetAtTime(0.02 + env.sea * 0.1, t, 0.6);
      windGain.gain.setTargetAtTime(0.03 + env.wind * 0.05, t, 0.6);
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.setTargetAtTime(muted ? 0 : 0.55, ctx.currentTime, 0.05);
      return muted;
    },
    isMuted: () => muted,
    isRunning: () => ctx !== null && ctx.state === 'running',
  };
}
