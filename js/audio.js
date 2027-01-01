// Som todo sintetizado: clássicos em domínio público, latido, petisco, batida e sirene.
const Snd = (() => {
  let ac, out, music, noise, step = 0, next = 0, timer, on = true, sirenG, rainG;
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
    const rs = ac.createBufferSource(), rf = ac.createBiquadFilter(); rainG = ac.createGain(); rainG.gain.value = 0; rs.buffer = noise; rs.loop = true; rf.type = 'bandpass'; rf.frequency.value = 2600; rf.Q.value = .4; rs.connect(rf); rf.connect(rainG); rainG.connect(out); rs.start();
    next = ac.currentTime + .1; timer = setInterval(sched, 50);
  };
  const tone = (t, f, d, type, v, to, dest = out) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g); g.connect(dest); o.start(t); o.stop(t + d + .02); };
  const hiss = (t, d, v, freq, type = 'highpass', dest = out) => { const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter(); s.buffer = noise; f.type = type; f.frequency.value = freq; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(f); f.connect(g); g.connect(dest); s.start(t); s.stop(t + d); };
  const hz = n => 440 * Math.pow(2, (n - 69) / 12);
  // Trilha: clássicos em domínio público, com batida. mel: [nota, duração em semicolcheias] (0 = pausa); ch: [baixo, menor?, duração].
  const SONGS = {
    elise: { nome: 'Für Elise, Beethoven', bpm: 66, calm: 1, mel: [[76,1],[75,1],[76,1],[75,1],[76,1],[71,1],[74,1],[72,1],[69,2],[0,1],[60,1],[64,1],[69,1],[71,2],[0,1],[64,1],[68,1],[71,1],[72,2],[0,1],[64,1],[76,1],[75,1],[76,1],[75,1],[76,1],[71,1],[74,1],[72,1],[69,2],[0,1],[60,1],[64,1],[69,1],[71,2],[0,1],[64,1],[72,1],[71,1],[69,4]], ch: [[45,1,14],[40,0,6],[45,1,18],[40,0,6],[45,1,4]] },
    cancan: { nome: 'Can-Can, Offenbach', bpm: 126, mel: [[62,8],[64,2],[67,2],[66,2],[64,2],[69,4],[69,4],[69,2],[71,2],[66,2],[67,2],[64,4],[64,4],[64,2],[67,2],[66,2],[64,2],[62,2],[74,2],[73,2],[71,2],[69,2],[67,2],[66,2],[64,2],[62,8],[64,2],[67,2],[66,2],[64,2],[69,4],[69,4],[69,2],[71,2],[66,2],[67,2],[64,4],[64,4],[64,2],[67,2],[66,2],[64,2],[62,2],[69,2],[64,2],[66,2],[62,8]], up: 12, ch: [[38,0,32],[45,0,16],[38,0,16],[38,0,32],[45,0,16],[38,0,16]] },
    montanha: { nome: 'Na Gruta do Rei da Montanha, Grieg', bpm: 116, mel: [[59,2],[61,2],[62,2],[64,2],[66,2],[62,2],[66,4],[65,2],[61,2],[65,4],[64,2],[60,2],[64,4],[59,2],[61,2],[62,2],[64,2],[66,2],[62,2],[66,2],[71,2],[69,2],[66,2],[62,2],[66,2],[69,8],[66,2],[68,2],[70,2],[71,2],[73,2],[70,2],[73,4],[74,2],[70,2],[74,4],[73,2],[70,2],[73,4],[66,2],[68,2],[70,2],[71,2],[73,2],[70,2],[73,4],[74,2],[70,2],[74,4],[73,8]], up: 12, ch: [[35,1,16],[35,1,16],[35,1,16],[38,0,16],[42,0,64]] },
    tell: { nome: 'Guilherme Tell, Rossini', bpm: 132, mel: [[71,2],[71,1],[71,1],[71,2],[71,1],[71,1],[76,2],[78,2],[80,2],[71,1],[71,1],[71,2],[71,1],[71,1],[76,2],[80,1],[80,1],[78,2],[75,2],[71,2],[71,1],[71,1],[71,2],[71,1],[71,1],[71,2],[71,1],[71,1],[76,2],[78,2],[80,2],[76,1],[80,1],[83,3],[81,1],[80,2],[78,2],[76,2],[80,2],[76,2],[71,1],[71,1]], ch: [[40,0,24],[47,0,8],[40,0,16],[47,0,8],[40,0,8]] },
    quinta: { nome: 'Quinta Sinfonia, Beethoven', bpm: 128, mel: [[0,2],[67,2],[67,2],[67,2],[63,8],[0,2],[65,2],[65,2],[65,2],[62,8],[0,2],[67,2],[67,2],[67,2],[63,8],[0,2],[68,2],[68,2],[68,2],[67,8],[0,2],[75,2],[75,2],[75,2],[72,8],[0,2],[67,2],[67,2],[67,2],[62,8],[0,2],[68,2],[68,2],[68,2],[67,8],[0,2],[77,2],[77,2],[77,2],[74,8]], ch: [[36,1,16],[43,0,16],[36,1,48],[43,0,48]] },
    valquirias: { nome: 'Cavalgada das Valquírias, Wagner', bpm: 138, bar: 6, mel: [[71,3],[66,1],[71,2],[74,6],[71,6],[74,3],[71,1],[74,2],[78,6],[74,6],[78,3],[74,1],[78,2],[81,6],[69,6],[74,3],[69,1],[74,2],[78,12],[71,3],[66,1],[71,2],[74,6],[71,6],[74,3],[71,1],[74,2],[78,6],[74,6],[78,3],[74,1],[78,2],[81,6],[74,6],[78,3],[74,1],[78,2],[82,12]], ch: [[35,1,36],[38,0,36],[35,1,36],[38,0,18],[42,0,18]] },
    alegria: { nome: 'Ode à Alegria, Beethoven', bpm: 104, mel: [[66,4],[66,4],[67,4],[69,4],[69,4],[67,4],[66,4],[64,4],[62,4],[62,4],[64,4],[66,4],[66,6],[64,2],[64,8],[66,4],[66,4],[67,4],[69,4],[69,4],[67,4],[66,4],[64,4],[62,4],[62,4],[64,4],[66,4],[64,6],[62,2],[62,8]], up: 12, ch: [[38,0,16],[45,0,16],[38,0,16],[45,0,16],[38,0,16],[45,0,16],[38,0,16],[45,0,8],[38,0,8]] }
  };
  for (const k in SONGS) { const q = SONGS[k]; let at = 0; q.at = {}; for (const [n, d] of q.mel) { if (n) q.at[at] = [n + (q.up || 0), d]; at += d; } q.len = at; let c = 0; q.cs = []; for (const [b, m, d] of q.ch) for (let i = 0; i < d; i++) q.cs[c++] = [b, m]; if (c !== at) console.warn('trilha com medida errada', k, c, at); }
  let song = SONGS.elise, drive = 0;
  const brass = (t, f, d, v) => { const g = ac.createGain(), l = ac.createBiquadFilter(); l.type = 'lowpass'; l.frequency.setValueAtTime(900, t); l.frequency.linearRampToValueAtTime(3400, t + .04); g.gain.setValueAtTime(.001, t); g.gain.linearRampToValueAtTime(v, t + .015); g.gain.setValueAtTime(v, t + d * .6); g.gain.exponentialRampToValueAtTime(.001, t + d); l.connect(g); g.connect(music); for (const k of [.997, 1.004]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f * k; o.connect(l); o.start(t); o.stop(t + d + .02); } };
  function sched() {
    if (ac.state !== 'running' || !song) return; if (next < ac.currentTime) next = ac.currentTime + .05;
    while (next < ac.currentTime + .15) {
      const q = song, s = step % q.len, t = next, e = 60 / (q.bpm * (1 + drive * .22)) / 4, c = q.cs[s], third = c[1] ? 3 : 4, n = q.at[s];
      if (q.calm) { if (n) tone(t, hz(n[0]), Math.max(.5, n[1] * e * 2), 'triangle', .5, null, music); if (s % 6 === 2) tone(t, hz(c[0]), 1, 'sine', .35, null, music); }
      else {
        const B = q.bar || 8, b = s % B, h = B / 2, bass = B === 6 ? [0, 3, 5] : [0, 2, 3, 4, 6, 7];
        if (b === 0 || (B === 8 && s % 16 === 6)) tone(t, 150, .2, 'sine', .95, 42, music);
        if (b === h) { hiss(t, .15, .5, 1500, 'bandpass', music); tone(t, 210, .09, 'triangle', .3, 120, music); }
        if (s % (B === 6 ? 3 : 2) === 0) hiss(t, .035, .14, 8000, 'highpass', music);
        if (bass.includes(b)) tone(t, hz(c[0] + (b === B - 1 ? 12 : 0)), e * 1.6, 'sawtooth', .26, null, music);
        if (b === h) for (const k of [12, 12 + third, 19]) tone(t, hz(c[0] + k + 12), e * 1.5, 'square', .055, null, music);
        if (n) brass(t, hz(n[0]), Math.max(.09, n[1] * e * .92), .2);
      }
      next += e; step++;
    }
  }
  const ok = f => (...a) => { if (ac && ac.state === 'running') f(ac.currentTime, ...a); };
  return {
    init, song: k => { const q = k ? SONGS[k] : null; if (q !== song) { song = q; step = 0; } drive = 0; }, drive: v => drive = v, songs: SONGS, isOn: () => on,
    set: v => { on = v; if (out) out.gain.value = v ? .8 : 0; },
    pause: p => ac && (p ? ac.suspend() : ac.resume()),
    siren: v => { if (sirenG) sirenG.gain.setTargetAtTime(v * .03, ac.currentTime, .3); },
    rain: v => { if (rainG) rainG.gain.setTargetAtTime(v * .13, ac.currentTime, .5); },
    thunder: ok(t => { for (let i = 0; i < 5; i++) hiss(t + .25 + i * .22, .5, .55 - i * .09, 170, 'lowpass'); }),
    win: ok((t, big) => (big ? [60, 64, 67, 72, 67, 72, 76, 79] : [67, 72, 76, 79]).forEach((n, i) => { tone(t + i * .13, hz(n), .26, 'square', .11); tone(t + i * .13, hz(n - 12), .3, 'triangle', .25); })),
    bark: ok(t => { for (const k of [0, .17]) { tone(t + k, 620, .11, 'sawtooth', .28, 240); tone(t + k, 930, .08, 'square', .1, 380); hiss(t + k, .07, .22, 1100, 'bandpass'); } }),
    treat: ok((t, n) => { const f = 660 * Math.pow(2, Math.min(n, 12) / 12); tone(t, f, .09, 'square', .07); tone(t + .05, f * 1.5, .12, 'square', .07); }),
    jump: ok(t => tone(t, 280, .2, 'sine', .3, 720)), slide: ok(t => hiss(t, .3, .3, 900, 'bandpass')),
    hit: ok(t => { hiss(t, .3, .7, 500, 'lowpass'); tone(t, 170, .25, 'square', .25, 50); }),
    power: ok(t => [0, 4, 7, 12, 16].forEach((n, i) => tone(t + i * .06, hz(69 + n), .2, 'square', .1))),
    star: ok(t => [0, .14].forEach(k => tone(t + k, 880, .12, 'square', .1, 990))),
    over: ok(t => [64, 60, 57, 52].forEach((n, i) => tone(t + i * .19, hz(n), .32, 'triangle', .4)))
  };
})();
