// All sound is synthesised with WebAudio — no audio files to ship.
// A low rumble follows the running stone, granite clacks on contact,
// the brush swishes while sweeping, and a soft chime marks a score.

let ctx = null;
let master = null;
let rumbleGain = null;
let sweepGain = null;
let muted = false;

function ensure() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return true; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.9;
  master.connect(ctx.destination);

  const noise = makeNoiseBuffer();
  const rumble = loopNoise(noise, 110);
  rumbleGain = rumble.gain;
  const sweep = loopNoise(noise, 2400);
  sweepGain = sweep.gain;
  return true;
}

function makeNoiseBuffer() {
  const len = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {           // pinkish: leaky integrator
    const white = Math.random() * 2 - 1;
    last = last * 0.94 + white * 0.06;
    data[i] = last * 3.2;
  }
  return buf;
}

function loopNoise(buffer, freq) {
  const src = ctx.createBufferSource();
  src.buffer = buffer; src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = freq < 500 ? "lowpass" : "bandpass";
  filter.frequency.value = freq;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  src.connect(filter).connect(gain).connect(master);
  src.start();
  return { gain };
}

export function unlockAudio() { ensure(); }

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.9;
  return muted;
}

// Called every frame with the running stone's speed (0 when still).
export function setSlideLevel(speed, sweeping) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const level = Math.min(0.34, speed / 1400);
  rumbleGain.gain.setTargetAtTime(level, t, 0.08);
  sweepGain.gain.setTargetAtTime(sweeping && speed > 30 ? 0.16 : 0, t, 0.05);
}

export function clack(impact) {
  if (!ensure()) return;
  const t = ctx.currentTime;
  const vol = Math.min(0.85, 0.12 + impact / 420);
  for (const [freq, decay, gain] of [[2100, 0.09, 1], [3400, 0.05, 0.6], [950, 0.14, 0.5]]) {
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq * (0.94 + Math.random() * 0.12), t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol * gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + decay);
    osc.connect(g).connect(master);
    osc.start(t); osc.stop(t + decay + 0.02);
  }
}

export function releaseThump() {
  if (!ensure()) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(150, t);
  osc.frequency.exponentialRampToValueAtTime(62, t + 0.16);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.35, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
  osc.connect(g).connect(master);
  osc.start(t); osc.stop(t + 0.22);
}

export function chime(good) {
  if (!ensure()) return;
  const notes = good ? [659.25, 880, 1318.5] : [392, 329.63, 261.63];
  notes.forEach((freq, i) => {
    const t = ctx.currentTime + i * 0.13;
    const osc = ctx.createOscillator();
    osc.type = "sine"; osc.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.22, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
    osc.connect(g).connect(master);
    osc.start(t); osc.stop(t + 0.6);
  });
}

export function uiClick() {
  if (!ensure()) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = "square"; osc.frequency.value = 1250;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.06, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
  osc.connect(g).connect(master);
  osc.start(t); osc.stop(t + 0.06);
}
