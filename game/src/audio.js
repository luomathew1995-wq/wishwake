// Original festival-river music and stings, synthesized in the browser. Nothing is fetched.
// A quiet pentatonic drone sits under the water; catches, grazes, the spark and a wreck
// each have their own short voice. The context starts on the first gesture.

const BELL = [523.25, 587.33, 659.25, 783.99, 880];

export function createAudio() {
  let context = null;
  let master = null;
  let noise = null;

  function ensure() {
    if (context) return true;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    context = new AudioCtx();
    master = context.createGain();
    master.gain.value = 0.2;
    master.connect(context.destination);
    const length = Math.floor(context.sampleRate * 1.5);
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    let brown = 0;
    for (let index = 0; index < length; index += 1) {
      brown = (brown + (Math.random() * 2 - 1) * 0.04) * 0.98;
      data[index] = brown * 0.6;
    }
    noise = buffer;
    drone(110, 0.018);
    drone(164.81, 0.012);
    water();
    return true;
  }

  function resume() {
    if (!ensure()) return;
    if (context.state === 'suspended') context.resume();
  }

  function drone(frequency, level) {
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = 'sine';
    osc.frequency.value = frequency;
    osc.detune.value = frequency < 140 ? -6 : 7;
    gain.gain.value = level;
    osc.connect(gain);
    gain.connect(master);
    osc.start();
  }

  function water() {
    const source = context.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const gain = context.createGain();
    gain.gain.value = 0.045;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start();
  }

  function tone(frequency, duration, type, level, slide) {
    if (!context) return;
    const now = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, now);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, frequency * slide), now + duration);
    gain.gain.setValueAtTime(level, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function noiseBurst(duration, frequency, level) {
    if (!context || !noise) return;
    const now = context.currentTime;
    const source = context.createBufferSource();
    source.buffer = noise;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(frequency, now);
    filter.frequency.exponentialRampToValueAtTime(frequency * 0.4, now + duration);
    const gain = context.createGain();
    gain.gain.setValueAtTime(level, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(now);
    source.stop(now + duration + 0.02);
  }

  return {
    resume,
    paper() {
      tone(BELL[2], 0.18, 'sine', 0.08, 1);
      tone(BELL[4], 0.22, 'triangle', 0.04, 1);
    },
    gold() {
      tone(BELL[3], 0.16, 'sine', 0.09, 1);
      tone(BELL[4] * 1.25, 0.28, 'triangle', 0.06, 1);
    },
    near() {
      tone(BELL[4] * 1.5, 0.09, 'square', 0.03, 1.4);
    },
    spark() {
      noiseBurst(0.22, 1800, 0.08);
      tone(BELL[4], 0.2, 'sine', 0.06, 0.5);
    },
    hit() {
      tone(98, 0.28, 'sawtooth', 0.07, 0.45);
      noiseBurst(0.18, 240, 0.1);
    },
    wave() {
      tone(BELL[0], 0.2, 'sine', 0.06, 1);
      tone(BELL[2], 0.28, 'sine', 0.05, 1);
    },
    over() {
      tone(BELL[2], 0.3, 'triangle', 0.07, 0.55);
      tone(BELL[0] / 2, 0.5, 'sine', 0.06, 0.7);
    },
  };
}
