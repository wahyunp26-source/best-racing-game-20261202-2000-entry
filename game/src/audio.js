// audio: every sound is synthesized live with WebAudio — engine hum, drift
// hiss, collision thuds, countdown beeps and the boost whoosh. No audio files.
export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineOsc2 = null;
  let engineGain = null;
  let engineFilter = null;
  let skidSource = null;
  let skidGain = null;
  let started = false;

  function ensure() {
    if (ctx) return;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      ctx = new AudioContext();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc2 = ctx.createOscillator();
      engineOsc2.type = 'square';
      engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 900;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(engineFilter);
      engineOsc2.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();
      engineOsc2.start();
      // Looping noise buffer for skids.
      const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      skidSource = ctx.createBufferSource();
      skidSource.buffer = buffer;
      skidSource.loop = true;
      const skidFilter = ctx.createBiquadFilter();
      skidFilter.type = 'bandpass';
      skidFilter.frequency.value = 900;
      skidGain = ctx.createGain();
      skidGain.gain.value = 0;
      skidSource.connect(skidFilter);
      skidFilter.connect(skidGain);
      skidGain.connect(ctx.destination);
      skidSource.start();
      started = true;
    } catch (err) {
      started = false;
    }
  }

  function unlock() {
    ensure();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function setEngine(speed, boosting) {
    if (!started || !ctx) return;
    const t = ctx.currentTime;
    const rpm = 50 + Math.abs(speed) * 4.2 + (boosting ? 40 : 0);
    engineOsc.frequency.setTargetAtTime(rpm, t, 0.05);
    engineOsc2.frequency.setTargetAtTime(rpm * 0.5 + 3, t, 0.05);
    engineFilter.frequency.setTargetAtTime(500 + Math.abs(speed) * 22, t, 0.1);
    engineGain.gain.setTargetAtTime(0.045 + Math.min(0.05, Math.abs(speed) * 0.001), t, 0.1);
  }

  function setSkid(drifting, scraping) {
    if (!started || !ctx) return;
    const target = drifting ? 0.11 : scraping ? 0.07 : 0;
    skidGain.gain.setTargetAtTime(target, ctx.currentTime, 0.05);
  }

  function beep(freq, duration = 0.18, when = 0) {
    if (!started || !ctx) return;
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  function countdownBeep(step) {
    beep(step < 3 ? 440 : 880, step < 3 ? 0.16 : 0.5);
  }

  function thud() {
    if (!started || !ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.18);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.35, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.25);
  }

  function whoosh() {
    if (!started || !ctx) return;
    const t = ctx.currentTime;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 0.6, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(400, t);
    filter.frequency.exponentialRampToValueAtTime(3200, t + 0.5);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(t);
  }

  function fanfare() {
    beep(523, 0.2, 0);
    beep(659, 0.2, 0.18);
    beep(784, 0.35, 0.36);
    beep(1046, 0.5, 0.55);
  }

  return { ensure, unlock, setEngine, setSkid, countdownBeep, thud, whoosh, fanfare };
}
