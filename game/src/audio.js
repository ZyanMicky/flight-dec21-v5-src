// Synthesised storm choir: engine hum, wingbeat whoosh, thunder crack,
// ring chime and rescue bell — no audio files, all WebAudio oscillators.
export function createAudio() {
  let ctx = null, master = null, engine = null, engineGain = null;
  let muted = false;
  function ensure() {
    if (ctx) return true;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);
      engine = ctx.createOscillator();
      engine.type = 'sawtooth';
      engine.frequency.value = 62;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass'; filter.frequency.value = 420;
      engineGain = ctx.createGain(); engineGain.gain.value = 0.05;
      engine.connect(filter); filter.connect(engineGain);
      engineGain.connect(master);
      engine.start();
    } catch { return false; }
    return true;
  }
  function tone(freq, dur, type = 'sine', gain = 0.16, slideTo = null) {
    if (!ensure()) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(g); g.connect(master);
    osc.start(); osc.stop(ctx.currentTime + dur);
  }
  return {
    unlock: ensure,
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    engine(throttle, speed) {
      if (!ctx || !engine) return;
      engine.frequency.value = 52 + throttle * 74 + speed * 0.12;
      engineGain.gain.value = 0.03 + throttle * 0.05;
    },
    flap() { tone(180, 0.32, 'sine', 0.12, 70); },
    ring(combo) { tone(660 + combo * 60, 0.28, 'triangle', 0.18); },
    bolt() {
      tone(1400, 0.5, 'square', 0.1, 90);
      tone(90, 0.9, 'sine', 0.3, 38);
    },
    grew() { [392, 523, 659, 784].forEach((f, i) =>
      setTimeout(() => tone(f, 0.5, 'triangle', 0.2), i * 110)); },
    rescue() { tone(880, 0.6, 'sine', 0.2); tone(1320, 0.8, 'sine', 0.12); },
    land() { tone(262, 0.5, 'triangle', 0.18); tone(392, 0.7, 'triangle', 0.16); },
    warn() { tone(220, 0.22, 'square', 0.08); },
  };
}
