/* Synthesized sound effects and a gentle generative score. No audio files. */
const Sound = (() => {
  let ctx = null,
    master = null,
    sfxBus = null,
    musicBus = null,
    surf = null,
    musicTimer = 0,
    step = 0;
  const settings = { sfx: true, music: true };
  let blocked = true; // portal mute, pause, hidden tab or title screen
  try {
    Object.assign(
      settings,
      JSON.parse(localStorage.getItem("islandkingdoms.audio") || "{}"),
    );
  } catch {}
  function persist() {
    try {
      localStorage.setItem("islandkingdoms.audio", JSON.stringify(settings));
    } catch {}
  }
  function context() {
    if (ctx || !window.AudioContext) return ctx;
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);
    sfxBus = ctx.createGain();
    sfxBus.connect(master);
    musicBus = ctx.createGain();
    musicBus.gain.value = 0;
    musicBus.connect(master);
    apply();
    return ctx;
  }
  function apply() {
    if (!ctx) return;
    const now = ctx.currentTime;
    sfxBus.gain.setTargetAtTime(settings.sfx ? 1 : 0, now, 0.02);
    musicBus.gain.setTargetAtTime(settings.music ? 0.55 : 0, now, 0.6);
    if (blocked) ctx.suspend?.().catch(() => {});
    else ctx.resume?.().catch(() => {});
  }
  // A single enveloped oscillator; every effect is a short phrase of these.
  function tone(freq, start, length, opts = {}) {
    const t = ctx.currentTime + start;
    const osc = ctx.createOscillator(),
      gain = ctx.createGain();
    osc.type = opts.type || "sine";
    osc.frequency.setValueAtTime(freq, t);
    if (opts.to) osc.frequency.exponentialRampToValueAtTime(opts.to, t + length);
    const peak = opts.volume ?? 0.08;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(peak, t + (opts.attack ?? 0.008));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
    let node = osc;
    if (opts.filter) {
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = opts.filter;
      osc.connect(filter);
      node = filter;
    }
    node.connect(gain).connect(opts.bus || sfxBus);
    osc.start(t);
    osc.stop(t + length + 0.05);
  }
  let noiseBuffer;
  function noise(start, length, opts = {}) {
    noiseBuffer ??= (() => {
      const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      return buffer;
    })();
    const t = ctx.currentTime + start;
    const source = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      gain = ctx.createGain();
    source.buffer = noiseBuffer;
    source.loop = true;
    filter.type = opts.type || "bandpass";
    filter.frequency.value = opts.freq || 900;
    filter.Q.value = opts.q || 0.8;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(opts.volume ?? 0.06, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
    source.connect(filter).connect(gain).connect(opts.bus || sfxBus);
    source.start(t);
    source.stop(t + length + 0.05);
  }
  const effects = {
    click: () => tone(880, 0, 0.06, { volume: 0.035, type: "triangle" }),
    select: () => {
      tone(660, 0, 0.08, { volume: 0.04, type: "triangle" });
      tone(990, 0.05, 0.1, { volume: 0.035, type: "triangle" });
    },
    build: () => {
      tone(150, 0, 0.22, { volume: 0.16, to: 70 });
      noise(0, 0.18, { freq: 500, volume: 0.07 });
      tone(523, 0.08, 0.15, { volume: 0.05, type: "triangle" });
      tone(784, 0.15, 0.22, { volume: 0.05, type: "triangle" });
    },
    upgrade: () =>
      [523, 659, 784, 1047, 1319].forEach((f, i) =>
        tone(f, i * 0.06, 0.25, { volume: 0.05, type: "triangle" }),
      ),
    coin: () => {
      tone(1319, 0, 0.08, { volume: 0.05, type: "square", filter: 3200 });
      tone(1760, 0.07, 0.22, { volume: 0.05, type: "square", filter: 3200 });
    },
    ship: () => {
      tone(110, 0, 0.9, { volume: 0.09, type: "sawtooth", filter: 420, attack: 0.12 });
      tone(165, 0.05, 0.85, { volume: 0.05, type: "sawtooth", filter: 420, attack: 0.12 });
    },
    error: () => {
      tone(220, 0, 0.12, { volume: 0.05, type: "square", filter: 900, to: 180 });
      tone(165, 0.1, 0.16, { volume: 0.05, type: "square", filter: 900 });
    },
    alarm: () =>
      [0, 0.28].forEach((d) => {
        tone(740, d, 0.22, { volume: 0.06, type: "triangle" });
        tone(587, d + 0.11, 0.22, { volume: 0.06, type: "triangle" });
      }),
    decree: () =>
      [523, 659, 784].forEach((f, i) => {
        tone(f, i * 0.08, 0.5, { volume: 0.05, type: "triangle" });
        tone(f * 2, i * 0.08 + 0.02, 0.3, { volume: 0.015 });
      }),
    victory: () =>
      [392, 523, 659, 784, 659, 784, 1047].forEach((f, i) => {
        tone(f, i * 0.13, 0.6, { volume: 0.06, type: "triangle" });
        tone(f / 2, i * 0.13, 0.6, { volume: 0.035, type: "sine" });
      }),
    demolish: () => {
      noise(0, 0.35, { freq: 300, volume: 0.1, type: "lowpass" });
      tone(120, 0, 0.3, { volume: 0.1, to: 50 });
    },
  };
  function play(name) {
    if (blocked || !settings.sfx || !context() || !effects[name]) return;
    if (ctx.state !== "running") ctx.resume?.().catch(() => {});
    effects[name]();
  }
  // Pentatonic lute phrases over a slow bass, with surf noise underneath.
  const scale = [0, 2, 4, 7, 9, 12, 14, 16];
  const chords = [0, -5, -3, -7];
  function music() {
    if (!ctx || blocked || !settings.music) return;
    const root = 261.63 * Math.pow(2, chords[Math.floor(step / 16) % 4] / 12);
    const beat = 0.42;
    for (let i = 0; i < 4; i++) {
      const n = step + i;
      if (n % 16 === 0) {
        tone(root / 2, i * beat, beat * 14, { volume: 0.05, bus: musicBus, attack: 0.4, filter: 600, type: "triangle" });
        tone((root / 2) * 1.5, i * beat, beat * 14, { volume: 0.025, bus: musicBus, attack: 0.6, filter: 600, type: "triangle" });
      }
      const pattern = (n * 7 + Math.floor(n / 16) * 3) % 11;
      if (pattern < 5 && n % 2 === 0) {
        const note = scale[(pattern + Math.floor(n / 8)) % scale.length];
        tone(root * Math.pow(2, note / 12), i * beat, 1.2, { volume: 0.03, bus: musicBus, type: "triangle", filter: 2200 });
      }
    }
    step += 4;
  }
  function startScore() {
    if (musicTimer || !context()) return;
    musicTimer = setInterval(music, 4 * 420);
    surf = ctx.createBufferSource();
    noise(0, 0.01, { volume: 0.0002 }); // builds the shared buffer
    surf.buffer = noiseBuffer;
    surf.loop = true;
    const filter = ctx.createBiquadFilter(),
      gain = ctx.createGain(),
      lfo = ctx.createOscillator(),
      depth = ctx.createGain();
    filter.type = "lowpass";
    filter.frequency.value = 520;
    gain.gain.value = 0.035;
    lfo.frequency.value = 0.11;
    depth.gain.value = 0.025;
    lfo.connect(depth).connect(gain.gain);
    surf.connect(filter).connect(gain).connect(musicBus);
    surf.start();
    lfo.start();
  }
  return {
    settings,
    play,
    // Browsers only allow audio after a user gesture.
    unlock() {
      if (!context()) return;
      ctx.resume?.().catch(() => {});
      startScore();
    },
    toggle(key) {
      settings[key] = !settings[key];
      persist();
      apply();
      return settings[key];
    },
    block(value) {
      blocked = value;
      apply();
    },
  };
})();
