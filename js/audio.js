// Som todo sintetizado: base dançante, latido, petisco, batida e sirene.
const Snd = (() => {
  let ac, out, music, noise, step = 0, next = 0, timer, on = true, sirenG, energy = 0;
  const init = () => {
    if (ac) { ac.resume && ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ac = new AC(); out = ac.createGain(); out.gain.value = on ? .8 : 0;
    const comp = ac.createDynamicsCompressor(); out.connect(comp); comp.connect(ac.destination);
    music = ac.createGain(); music.gain.value = .32; music.connect(out);
    const b = ac.createBuffer(1, ac.sampleRate * .5, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; noise = b;
    const so = ac.createOscillator(), lfo = ac.createOscillator(), lg = ac.createGain(), f = ac.createBiquadFilter(); sirenG = ac.createGain(); sirenG.gain.value = 0;
    so.type = 'square'; so.frequency.value = 760; lfo.frequency.value = .55; lg.gain.value = 260; f.type = 'lowpass'; f.frequency.value = 1300;
    lfo.connect(lg); lg.connect(so.frequency); so.connect(f); f.connect(sirenG); sirenG.connect(out); so.start(); lfo.start();
    next = ac.currentTime + .1; timer = setInterval(sched, 50);
  };
  const tone = (t, f, d, type, v, to, dest = out) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g); g.connect(dest); o.start(t); o.stop(t + d + .02); };
  const hiss = (t, d, v, freq, type = 'highpass', dest = out) => { const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter(); s.buffer = noise; f.type = type; f.frequency.value = freq; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(f); f.connect(g); g.connect(dest); s.start(t); s.stop(t + d); };
  const CH = [[45, 57, 60, 64], [41, 57, 60, 65], [48, 55, 60, 64], [43, 55, 59, 62]], hz = n => 440 * Math.pow(2, (n - 69) / 12);
  function sched() {
    if (ac.state !== 'running') return; if (next < ac.currentTime) next = ac.currentTime + .05;
    while (next < ac.currentTime + .15) {
      const s = step % 16, c = CH[(step >> 4) % 4], t = next;
      if (energy) {
        if ([0, 6, 10].includes(s)) tone(t, 150, .22, 'sine', .9, 42, music);
        if (s === 4 || s === 12) hiss(t, .16, .5, 1500, 'bandpass', music);
        if (s % 2 === 0) hiss(t, .04, .16, 8000, 'highpass', music);
        if ([0, 3, 6, 8, 11, 14].includes(s)) tone(t, hz(c[0]), .17, 'sawtooth', .3, hz(c[0]) * .98, music);
      }
      if (energy ? [0, 2, 3, 5, 7, 8, 10, 13].includes(s) : s % 4 === 0) tone(t, hz(c[1 + (step * 2 + (s >> 2)) % 3] + 12), energy ? .16 : .7, 'triangle', .28, null, music);
      next += 60 / (energy ? 112 + energy * 8 : 84) / 4; step++;
    }
  }
  const ok = f => (...a) => { if (ac && ac.state === 'running') f(ac.currentTime, ...a); };
  return {
    init, energy: e => energy = e, isOn: () => on,
    set: v => { on = v; if (out) out.gain.value = v ? .8 : 0; },
    pause: p => ac && (p ? ac.suspend() : ac.resume()),
    siren: v => { if (sirenG) sirenG.gain.setTargetAtTime(v * .03, ac.currentTime, .3); },
    bark: ok(t => { for (const k of [0, .17]) { tone(t + k, 620, .11, 'sawtooth', .28, 240); tone(t + k, 930, .08, 'square', .1, 380); hiss(t + k, .07, .22, 1100, 'bandpass'); } }),
    treat: ok((t, n) => { const f = 660 * Math.pow(2, Math.min(n, 12) / 12); tone(t, f, .09, 'square', .07); tone(t + .05, f * 1.5, .12, 'square', .07); }),
    jump: ok(t => tone(t, 280, .2, 'sine', .3, 720)), slide: ok(t => hiss(t, .3, .3, 900, 'bandpass')),
    hit: ok(t => { hiss(t, .3, .7, 500, 'lowpass'); tone(t, 170, .25, 'square', .25, 50); }),
    power: ok(t => [0, 4, 7, 12, 16].forEach((n, i) => tone(t + i * .06, hz(69 + n), .2, 'square', .1))),
    star: ok(t => [0, .14].forEach(k => tone(t + k, 880, .12, 'square', .1, 990))),
    over: ok(t => [64, 60, 57, 52].forEach((n, i) => tone(t + i * .19, hz(n), .32, 'triangle', .4)))
  };
})();
