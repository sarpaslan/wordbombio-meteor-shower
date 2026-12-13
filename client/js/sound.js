"use strict";

const Sound = (() => {
  const VOLUME = 0.5;
  let ac = null;
  let master = null;
  let out = null;
  let noise = null;
  let level = wb.volume;
  let muted = false;

  function unlock() {
    if (!ac) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      ac = new Ctx();
      const squeeze = ac.createDynamicsCompressor();
      squeeze.threshold.value = -16;
      squeeze.ratio.value = 5;
      master = ac.createGain();
      master.gain.value = VOLUME;
      out = ac.createGain();
      out.gain.value = level;
      master.connect(squeeze).connect(out).connect(ac.destination);
      noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (ac.state === "suspended") ac.resume();
  }

  const live = () => !!ac && level > 0 && ac.state === "running";

  function output(pan) {
    const gain = ac.createGain();
    if (ac.createStereoPanner && pan) {
      const panner = ac.createStereoPanner();
      panner.pan.value = clamp(pan, -1, 1);
      gain.connect(panner).connect(master);
    } else {
      gain.connect(master);
    }
    return gain;
  }

  function envelope(gain, at, peak, attack, dur) {
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(peak, at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  }

  function tone({ type = "sine", from, to = from, dur, peak, pan = 0, delay = 0, attack = 0.005 }) {
    const at = ac.currentTime + delay;
    const osc = ac.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, at);
    if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, at + dur);
    const gain = output(pan);
    envelope(gain, at, peak, attack, dur);
    osc.connect(gain);
    osc.start(at);
    osc.stop(at + dur + 0.05);
  }

  function hiss({ dur, peak, from, to = from, filter = "lowpass", q = 0.8, pan = 0, delay = 0, attack = 0.004 }) {
    const at = ac.currentTime + delay;
    const src = ac.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    const shape = ac.createBiquadFilter();
    shape.type = filter;
    shape.Q.value = q;
    shape.frequency.setValueAtTime(from, at);
    if (to !== from) shape.frequency.exponentialRampToValueAtTime(to, at + dur);
    const gain = output(pan);
    envelope(gain, at, peak, attack, dur);
    src.connect(shape).connect(gain);
    src.start(at, Math.random() * 0.5);
    src.stop(at + dur + 0.05);
  }

  const play = (fn) => (...args) => {
    if (live()) fn(...args);
  };

  function setLevel() {
    level = muted ? 0 : wb.volume;
    if (out) out.gain.setTargetAtTime(level, ac.currentTime, 0.02);
  }

  wb.on("volume", setLevel);

  return {
    unlock,
    mute(on) {
      muted = on;
      setLevel();
    },
    key: play(() => {
      hiss({ dur: 0.025, peak: 0.04, from: 5000, filter: "highpass", q: 0.4 });
    }),
    tick: play((last) => {
      tone({ from: last ? 1320 : 880, dur: 0.07, peak: 0.06 });
    }),
    laser: play((pan) => {
      tone({ type: "sawtooth", from: 1900, to: 230, dur: 0.17, peak: 0.08, pan });
      tone({ type: "square", from: 3400, to: 1300, dur: 0.05, peak: 0.025, pan });
    }),
    chip: play((pan) => {
      tone({ type: "triangle", from: 950, to: 520, dur: 0.1, peak: 0.12, pan });
      hiss({ dur: 0.08, peak: 0.07, from: 3200, filter: "bandpass", q: 2, pan });
    }),
    blast: play((kind, pan) => {
      const s = 1 + kind * 0.45;
      hiss({ dur: 0.45 * s, peak: 0.3, from: 2800, to: 110, pan });
      tone({ from: 150 / s, to: 36, dur: 0.32 * s, peak: 0.34, pan });
      if (kind >= 2) hiss({ dur: 0.9 * s, peak: 0.12, from: 500, to: 60, delay: 0.08, pan });
    }),
    impact: play((kind, pan) => {
      hiss({ dur: 0.8 + kind * 0.2, peak: 0.42, from: 900, to: 55, pan });
      tone({ from: 95, to: 26, dur: 0.7, peak: 0.5, pan });
      tone({ type: "square", from: 340, to: 120, dur: 0.22, peak: 0.045, pan });
    }),
    wave: play((boss) => {
      if (boss) {
        tone({ type: "sawtooth", from: 110, to: 170, dur: 0.55, peak: 0.12, attack: 0.08 });
        tone({ type: "sawtooth", from: 170, to: 110, dur: 0.55, peak: 0.12, attack: 0.05, delay: 0.55 });
        tone({ type: "sawtooth", from: 110, to: 170, dur: 0.55, peak: 0.1, attack: 0.08, delay: 1.1 });
        hiss({ dur: 1.6, peak: 0.06, from: 300, to: 120 });
        return;
      }
      tone({ type: "triangle", from: 523.25, dur: 0.22, peak: 0.1 });
      tone({ type: "triangle", from: 783.99, dur: 0.4, peak: 0.1, delay: 0.11 });
    }),
    clear: play(() => {
      [659.25, 783.99, 1046.5, 1318.5].forEach((from, i) => tone({ from, dur: 0.4, peak: 0.07, delay: i * 0.07 }));
    }),
    nope: play(() => {
      tone({ type: "square", from: 210, to: 140, dur: 0.15, peak: 0.05 });
    }),
    join: play(() => {
      tone({ type: "triangle", from: 660, to: 990, dur: 0.14, peak: 0.06 });
    }),
    fall: play(() => {
      hiss({ dur: 2.6, peak: 0.5, from: 1400, to: 40 });
      tone({ from: 72, to: 22, dur: 2.4, peak: 0.55 });
      for (let i = 0; i < 7; i++) tone({ type: "triangle", from: 1800 + Math.random() * 1600, dur: 0.25, peak: 0.04, delay: 0.05 + i * 0.09, pan: Math.random() * 1.4 - 0.7 });
    }),
  };
})();
