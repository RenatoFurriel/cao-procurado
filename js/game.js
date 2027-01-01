// Regras, controles e laço do jogo.
{
  const $ = id => document.getElementById(id);
  const store = { get(k, d) { try { const v = localStorage.getItem('caoprocurado.' + k); return v === null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem('caoprocurado.' + k, JSON.stringify(v)); } catch { } } };
  const touch = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const cfg = { gfx: store.get('gfx', 'alto'), best: store.get('best', 0), total: store.get('total', 0) };
  Snd.set(store.get('som', true));

  // ---------- cena ----------
  const renderer = new T.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' });
  renderer.outputEncoding = T.sRGBEncoding; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  let dpr = Math.min(devicePixelRatio || 1, 2); renderer.setPixelRatio(dpr);
  const scene = new T.Scene(); scene.background = new T.Color('#f0c0ad'); scene.fog = new T.Fog(new T.Color('#efbfac'), 40, 185);
  { const p = new T.PMREMGenerator(renderer); scene.environment = p.fromEquirectangular(TEX.env).texture; }
  const cam = new T.PerspectiveCamera(60, 1, .1, 400);
  scene.add(new T.HemisphereLight(0xc4d2ee, 0x6b5a50, .38));
  const sun = new T.DirectionalLight(0xffc590, 2.5); sun.position.set(22, 27, -34); sun.target.position.set(0, 0, -20); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; sun.shadow.radius = 2.5;
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 32, bottom: -26, near: 1, far: 100 }); scene.add(sun, sun.target);
  const fill = new T.DirectionalLight(0xe6ecff, .55); fill.position.set(-3, 7, 9); scene.add(fill);
  const street = makeStreet(scene), city = makeScenery(scene, street), gate = makeGate(), home = makeHome(), rain = makeRain(); scene.add(gate, home, rain);
  const hemi = scene.children.find(c => c.isHemisphereLight);
  const dog = makeDog(); scene.add(dog.root);
  const catcher = makeCatcher(); scene.add(catcher);
  const cop = makePolice(); cop.visible = false; scene.add(cop);
  const heli = makeHeli(), spot = makeSpot(); heli.visible = spot.visible = false; scene.add(heli, spot);
  const dizzy = new T.Group(); for (let i = 0; i < 5; i++) { const m = new T.Mesh(new T.OctahedronGeometry(.09), bend(new T.MeshBasicMaterial({ color: 0xffd35a }))); m.position.set(Math.cos(i * 1.257) * .5, 0, Math.sin(i * 1.257) * .5); dizzy.add(m); } scene.add(dizzy);

  const parts = []; { const g = box(.13, .13, .13); for (let i = 0; i < 46; i++) { const m = new T.Mesh(g, bend(new T.MeshBasicMaterial({ color: 0xffffff }))); m.visible = false; m.userData = { life: 0, v: new T.Vector3() }; scene.add(m); parts.push(m); } }
  let pi = 0;
  const burst = (x, y, z, c, n, pow = 4) => { for (let i = 0; i < n; i++) { const m = parts[pi++ % parts.length]; m.visible = true; m.material.color.copy(col(c)); m.position.set(x, y, z); m.userData.life = rnd(.35, .8); m.userData.v.set(rnd(-1, 1) * pow, rnd(.4, 1.3) * pow, rnd(-1, .6) * pow); } };

  const size = () => {
    const w = innerWidth, h = innerHeight, a = w / h; renderer.setSize(w, h, false); cam.aspect = a;
    cam.fov = a < 1 ? clamp(2 * Math.atan(.34 / a) * 57.3, 54, 72) : 50; cam.updateProjectionMatrix();
  };
  addEventListener('resize', size); size();

  // Gráficos leves: sem sombra projetada e com menos pixels.
  function gfx() { const hi = cfg.gfx === 'alto'; sun.castShadow = hi; M.shadow.opacity = hi ? .5 : .75; dpr = Math.min(devicePixelRatio || 1, hi ? 2 : 1.25); renderer.setPixelRatio(dpr); size(); }
  gfx();

  // ---------- clima e lugar ----------
  let place = null, W = CLIMA.vila;
  const dress = o => o.traverse(x => { for (const m of [].concat(x.material || [])) { const u = m.userData; if (m.envMapIntensity !== undefined) { if (u.e0 === undefined) u.e0 = m.envMapIntensity; m.envMapIntensity = u.e0 * W.env; } if (m.emissiveMap) m.emissiveIntensity = W.glow; } });
  function setPlace(name) {
    if (name === place) return; place = name; W = CLIMA[name]; city.set(name);
    street.sky.material.color = col(W.sky); scene.background = new T.Color(W.fog); scene.fog.color = new T.Color(W.fog); scene.fog.near = W.near; scene.fog.far = W.far;
    sun.color = new T.Color(W.sun); sun.intensity = W.si; hemi.intensity = W.hemi; fill.intensity = W.fill; renderer.toneMappingExposure = W.exp; M.pool.opacity = W.lamp; rain.visible = !!W.wet;
    dress(scene); const a = street.part.asphalt[0].material; a.userData.c0 = a.userData.c0 || a.color.clone(); a.color.copy(a.userData.c0).multiplyScalar(W.wet ? .5 : 1); a.roughness = W.wet ? .42 : .92; a.normalScale.setScalar(W.wet ? .5 : 1.3); if (W.wet) a.envMapIntensity = .9;
    const k = street.part.walk[0].material; k.roughness = W.wet ? .5 : 1;
  }

  // ---------- estado ----------
  const S = { mode: 'menu', t: 0, ph: 0, F: FASES[0] }; // menu | map | story | run | pause | dizzy | over | win | fim
  const prog = store.get('fases', FASES.map(() => 0)), open_ = () => { const i = prog.findIndex(m => !(m & 1)); return i < 0 ? FASES.length - 1 : i; }, done = () => prog.every(m => m & 1);
  const free = () => S.F === LIVRE;
  const obs = [], treats = [], pool = {}, pickups = [];
  const take = k => { const a = pool[k] || (pool[k] = []); let g = a.length > 3 ? a.splice(Math.floor(Math.random() * a.length), 1)[0] : null; if (!g) { g = KIND[k].make(); dress(g); scene.add(g); } g.visible = true; g.rotation.set(0, 0, 0); return g; };
  const drop = o => { o.g.visible = false; pool[o.k].push(o.g); };
  function put(k, l, z, x = LANES[l]) { const d = KIND[k], g = take(k); g.position.set(x, 0, z); obs.push({ k, g, x, l, len: d.len, hw: d.hw, top: d.top, bot: d.bot || 0, ramp: d.ramp || 0, knock: d.knock, vz: d.vz || 0 }); return d.len; }
  const treatPool = [];
  function treat(x, y, z) { const m = treatPool.pop() || new T.Mesh(G.treat, M.treat); scene.add(m); m.visible = true; m.position.set(x, y, z); m.rotation.y = z * .3; m.castShadow = true; treats.push(m); }
  const PICK = {
    cape: () => { const g = new T.Group(); g.add(new T.Mesh(build([[box(.75, .1, .55), '#2f78cf'], [box(.73, .1, .54), '#3a84d8', { p: [.01, .11, 0] }], [box(.74, .1, .53), '#2f78cf', { p: [-.01, .22, 0] }]]), M.lit)); return g; },
    magnet: () => { const g = new T.Group(); g.add(group(build([[new T.TorusGeometry(.3, .11, 8, 16, Math.PI), '#ff2f55', { p: [0, 0, 0] }], [box(.22, .3, .22), '#ff2f55', { p: [-.3, -.12, 0] }], [box(.22, .3, .22), '#ff2f55', { p: [.3, -.12, 0] }], [box(.23, .16, .23), '#fff', { p: [-.3, -.33, 0] }], [box(.23, .16, .23), '#fff', { p: [.3, -.33, 0] }]]))); return g; }
  };
  const halo = bend(new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .35, depthWrite: false, side: T.DoubleSide }));
  function pickup(kind, x, z) { const g = PICK[kind](); g.add(new T.Mesh(new T.RingGeometry(.62, .72, 28), halo)); g.position.set(x, .95, z); g.userData.kind = kind; scene.add(g); pickups.push(g); }

  // Cada fileira deixa sempre uma faixa (S.path) com passagem.
  function row(z) {
    const F = S.F, d = S.dist - z, fr = free(), at = fr ? clamp(d / 1600, 0, 1) : d / F.goal, n = S.rows++;
    const pol = fr ? (S.stars >= 3 ? .2 : 0) : F.pol, calmN = fr ? 4 : F.calm, on = fr ? (S.stars >= 2 ? .22 : 0) : F.on, shut = fr ? .5 + at * .42 : F.fill[0] + (F.fill[1] - F.fill[0]) * at;
    if (n > 0 && Math.random() < .75) S.path = clamp(S.path + pick([-1, 1]), 0, 2);
    const p = S.path, X = LANES[p]; let len = .4, pk;
    if (n > 3 && Math.random() < pol) { // bloqueio policial
      for (let l = 0; l < 3; l++) if (l !== p) put('police', l, z);
      if (Math.random() < .5) put(pk = 'cone', p, z); len = 2.4;
    } else {
      const calm = n < calmN;
      pk = Math.random() < (calm ? .45 : .32) ? null : pick(calm ? ['cone', 'barrier'] : fr ? ['cone', 'barrier', 'bar', 'bar', 'hydrant', 'ramp'] : F.own);
      if (pk) len = Math.max(len, put(pk, p, pk === 'ramp' ? z - 3.6 : z));
      let came = false;
      for (let l = 0; l < 3; l++) {
        if (l === p || Math.random() > shut) continue;
        let k = pick(calm ? ['car', 'cone', 'barrier'] : fr ? ['car', 'car', 'truck', 'truck', 'barrier', 'bar', 'hydrant'] : F.side);
        if (!came && !calm && Math.random() < on) { k = 'oncoming'; came = true; }
        len = Math.max(len, put(k, l, z));
      }
      if (came) S.extra = 13;
    }
    if (n && n % 13 === 9 && pk !== 'ramp') pickup(S.nextPick = S.nextPick === 'cape' ? 'magnet' : 'cape', X, z - len - 5);
    else if (pk === 'ramp') for (let i = 0; i < 6; i++) treat(X, 2.75, z - 4.4 - i * 1.6);
    else if (Math.random() < .8) {
      const arc = pk && pk !== 'bar', c = z, m = 7;
      for (let i = 0; i < m; i++) { const dz = (i - 3) * 1.5; treat(X, arc ? .6 + Math.max(0, 1.75 - dz * dz * .11) : pk === 'bar' && Math.abs(dz) < 2 ? .42 : .6, c + dz); }
    }
    return len + (pk === 'ramp' ? 3.6 : 0);
  }
  const DIST = 150;
  function fill_() { while (S.next > -DIST && S.dist - S.next < S.F.goal - 42) { S.extra = 0; const z = S.next, len = row(z); S.next = z - len - Math.max(14, S.speed * .92) - S.extra; if (S.extra) S.extra = 0; } }

  function reset(from = 0, empty) {
    obs.splice(0).forEach(drop); treats.splice(0).forEach(m => { m.visible = false; treatPool.push(m); }); pickups.splice(0).forEach(g => scene.remove(g));
    Object.assign(S, { dist: from, coins: 0, falls: 0, cp: false, runT: 0, shot: null, cpData: null, coin0: 0, bonus: 0, speed: 13, stars: 1, lane: 1, want: 1, safe: 1, x: 0, y: 0, vy: 0, ground: 0, air: false, slide: 0, heat: 0, gap: 1, cape: 0, magnet: 0, combo: 0, comboT: 0, blocked: null, rows: 0, path: 1, next: -38, shake: 0, tl: 0, queue: 0, extra: 0, nextPick: null, turn: Math.PI });
    S.v0 = free() ? 13 : S.F.v[0]; S.speed = S.v0; dizzy.visible = palito.visible = false; catcher.userData.net.visible = true; catcher.rotation.y = 0; cop.visible = heli.visible = spot.visible = false; if (!empty) fill_(); if (S.F.placa) gate.userData.say(S.F.placa); finish(); hud(true);
  }

  const palito = mesh(G.treat, M.treat); palito.scale.setScalar(.42); scene.add(palito);
  const finish = () => { const z = S.dist - S.F.goal, last = S.ph === FASES.length - 1; gate.visible = !free() && !last && z > -175; home.visible = !free() && last && z > -190; gate.position.z = z; home.position.z = z - 19; };

  // ---------- interface ----------
  const STAR = '<svg viewBox="0 0 24 24"><path d="M12 1.6l3.1 6.9 7.5.8-5.6 5 1.6 7.4L12 17.9l-6.6 3.8L7 14.3l-5.6-5 7.5-.8z"/></svg>';
  $('stars').innerHTML = STAR.repeat(5);
  const last = {};
  const txt = (id, v) => { if (last[id] !== v) { last[id] = v; $(id).textContent = v; } };
  const fmt = n => Math.floor(n).toLocaleString('pt-BR');
  const score = () => Math.floor(S.dist + S.coins * 5 + S.bonus);
  function hud(force) {
    const fr = free(); $('score').hidden = !fr; $('prog').hidden = fr; if (fr) txt('score', fmt(score())); else { const k = clamp(S.dist / S.F.goal, 0, 1); txt('plab', `Fase ${S.ph + 1}`); $('pfill').style.transform = `scaleX(${k})`; $('pdog').style.left = k * 100 + '%'; $('prog').classList.toggle('half', S.dist >= S.F.goal / 2); }
    txt('coins', fr ? fmt(S.coins) : `${S.coins}/${S.F.petiscos}`);
    if (force || last.st !== S.stars) { last.st = S.stars; [...$('stars').children].forEach((e, i) => e.classList.toggle('on', i < S.stars)); $('stars').setAttribute('aria-label', S.stars + ' de 5 estrelas de procurado'); }
    const pw = S.cape > 0 ? ['Supertoalha', S.cape / 8] : S.magnet > 0 ? ['Ímã de petisco', S.magnet / 10] : null;
    $('power').hidden = !pw; if (pw) { txt('pname', pw[0]); $('pbar').style.transform = `scaleX(${pw[1]})`; $('power').classList.toggle('ending', Math.max(S.cape, S.magnet) < 1.8); }
  }
  let toastT;
  const toast = (m, ms = 1700) => { const e = $('toast'); e.textContent = m; e.classList.remove('in'); void e.offsetWidth; e.classList.add('in'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('in'), ms); };
  const show = id => { for (const p of ['menu', 'pause', 'over', 'map', 'story', 'win', 'fim']) $(p).hidden = p !== id; $('hud').hidden = id !== ''; };
  function paintCfg() {
    document.querySelectorAll('[data-gfx]').forEach(b => b.setAttribute('aria-pressed', b.dataset.gfx === cfg.gfx));
    $('som').setAttribute('aria-pressed', Snd.isOn()); $('som').textContent = Snd.isOn() ? 'Ligado' : 'Desligado';
    $('how1').textContent = touch ? 'Toque ou deslize para a esquerda ou direita para mudar de faixa' : 'Setas para os lados trocam de faixa';
    $('how2').textContent = touch ? 'Deslize para cima para pular' : 'Seta para cima ou espaço para pular';
    $('how3').textContent = touch ? 'Deslize para baixo para abaixar' : 'Seta para baixo para abaixar';
    $('best').textContent = done() ? 'Você zerou o jogo. Ele está em casa.' : prog[0] & 1 ? `Fase ${open_() + 1} de ${FASES.length}: ${FASES[open_()].lugar}` : 'Ele fugiu do banho. Agora a cidade toda está atrás.'; $('play').textContent = prog[0] & 1 && !done() ? 'Continuar' : 'Jogar';
  }

  // ---------- comandos ----------
  function go(l) { l = clamp(l, 0, 2); if (l === S.want) return; S.want = l; S.lane = l; S.blocked = null; }
  function jump() { if (S.mode !== 'run') return; if (S.air) { S.queue = .16; return; } S.vy = 9.7; S.air = true; S.slide = 0; Snd.jump(); }
  function slide() { if (S.mode !== 'run') return; if (S.air) S.vy = -17; else Snd.slide(); S.slide = .68; }

  let locking = false;
  // from: metro onde começa (0 ou o marco do meio da fase)
  async function start(ph = S.ph, from = 0, keep) {
    if (locking) return; locking = true; Snd.init(); locking = false;
    S.ph = ph; S.F = ph < 0 ? LIVRE : FASES[ph]; setPlace(S.F.clima); reset(from); if (keep) Object.assign(S, keep); S.mode = 'run'; S.gap = 0; show(''); Snd.song(free() ? 'cancan' : MUS[ph]); Snd.rain(W.wet); Snd.bark();
    try { navigator.wakeLock && navigator.wakeLock.request('screen').catch(() => { }); } catch { }
    toast(from ? 'De volta do marco!' : 'Pega esse cachorro!');
  }
  const MUS = ['cancan', 'montanha', 'tell', 'quinta', 'valquirias'];

  // ---------- mapa ----------
  const OSSO = '<svg viewBox="0 0 32 20"><path d="M7 2a4 4 0 0 1 4 5h10a4 4 0 1 1 6 3 4 4 0 1 1-6 3H11a4 4 0 1 1-6-3 4 4 0 0 1 2-8z"/></svg>', META = F => ['Chegar ao fim', `Pegar ${F.petiscos} petiscos`, 'Sem tropeçar nem bater'];
  const ossos = m => [1, 2, 4].map(b => `<i class="${m & b ? 'on' : ''}">${OSSO}</i>`).join('');
  let sel = 0;
  function pickNode(i) {
    sel = i; const F = FASES[i], lock = i > open_(); document.querySelectorAll('.node').forEach((b, k) => b.setAttribute('aria-pressed', k === i));
    $('mname').textContent = F.nome; $('mplace').textContent = `Fase ${i + 1}, ${F.lugar}`; $('mtext').textContent = lock ? 'Vença a fase anterior para abrir o caminho.' : F.resumo;
    $('mgoals').innerHTML = META(F).map((t, k) => `<li class="${prog[i] & (1 << k) ? 'on' : ''}">${OSSO}<span>${t}</span></li>`).join(''); $('mgo').disabled = lock; $('mgo').textContent = lock ? 'Fechada' : 'Correr';
  }
  function openMap(i = open_()) {
    S.mode = 'map'; Snd.song('elise'); Snd.siren(0); Snd.rain(0); show('map'); const o = open_();
    document.querySelectorAll('.node').forEach((b, k) => { b.classList.toggle('won', !!(prog[k] & 1)); b.classList.toggle('lock', k > o); b.querySelector('.bn').innerHTML = k > o ? '' : ossos(prog[k]); b.setAttribute('aria-label', `Fase ${k + 1}, ${FASES[k].lugar}${k > o ? ', fechada' : ''}`); });
    const at = done() ? 5 : o, N = [[17, 87], [60, 82], [66, 54], [27, 34], [57, 17], [86, 11]][at]; $('mdog').style.left = N[0] + '%'; $('mdog').style.top = N[1] + '%';
    $('mfree').hidden = !done(); $('mtot').textContent = `${prog.reduce((a, m) => a + (m & 1) + (m >> 1 & 1) + (m >> 2 & 1), 0)} de 15 ossos`; pickNode(i);
  }
  document.querySelectorAll('.node').forEach((b, k) => b.onclick = () => pickNode(k));

  // ---------- cenas ----------
  let tale = null;
  function story(lines, ph, then, keep) {
    S.ph = ph; S.F = FASES[ph]; if (!keep) { setPlace(S.F.clima); reset(0, true); } S.mode = 'story'; S.speed = 13; S.gap = 1; tale = { lines, i: -1, then }; show('story'); Snd.rain(W.wet * .6); nextLine();
  }
  function nextLine() { if (!tale) return; if (++tale.i >= tale.lines.length) return endTale(); const [shot, t] = tale.lines[tale.i]; S.shot = shot; S.cut = true; S.shotT = 0; $('sline').textContent = t; $('sline').classList.remove('in'); void $('sline').offsetWidth; $('sline').classList.add('in'); $('sdots').textContent = `${tale.i + 1} de ${tale.lines.length}`; if (shot === 'rosto' || shot === 'palito') Snd.bark(); }
  function endTale() { const f = tale.then; tale = null; S.shot = null; f(); }
  $('story').onclick = () => { if (S.shotT > .25) nextLine(); }; $('sskip').onclick = e => { e.stopPropagation(); if (tale) endTale(); };

  async function play() { Snd.init(); if (!store.get('viu', false)) { Snd.song('elise'); story(ABERTURA, 0, () => { store.set('viu', true); openMap(0); }); } else openMap(); }
  async function run_() { const i = sel; Snd.init(); if (i > open_()) return; Snd.song(MUS[i]); story(FASES[i].cena, i, () => start(i)); }

  function win() {
    const last = S.ph === FASES.length - 1, got = 1 | (S.coins >= S.F.petiscos ? 2 : 0) | (S.falls ? 0 : 4), before = prog[S.ph]; prog[S.ph] |= got; store.set('fases', prog); cfg.total += S.coins - S.coin0; store.set('total', cfg.total);
    S.mode = 'win'; S.endT = 0; S.cape = S.magnet = 0; S.dec = S.speed * S.speed / (2 * (last ? 11 : 24)); $('toast').classList.remove('in'); Snd.siren(0); Snd.song(null); Snd.win(last); $('hud').hidden = true; for (let i = 0; i < 5; i++) burst(rnd(-3, 3), rnd(2, 5), rnd(-5, 1), pick(['#ffd23c', '#ff4f6d', '#6db6ff', '#fff4e2']), 9, 5);
    $('wt').textContent = `Fase ${S.ph + 1} vencida`; $('ws').textContent = `${fmt(S.coins)} petiscos em ${Math.round(S.runT)} segundos`; $('wg').innerHTML = META(S.F).map((t, k) => `<li class="${got & (1 << k) ? 'on' : ''}">${OSSO}<span>${t}</span>${got & (1 << k) && !(before & (1 << k)) ? '<b>novo</b>' : ''}</li>`).join('');
  }
  function theEnd() { S.mode = 'fim'; const n = prog.reduce((a, m) => a + (m & 1) + (m >> 1 & 1) + (m >> 2 & 1), 0); $('fs').textContent = n === 15 ? 'Cinco fases, 15 ossos de 15. Não sobrou nada para provar.' : `Cinco fases vencidas e ${n} ossos de 15. Os que faltam continuam no mapa.`; $('ftot').textContent = fmt(cfg.total); show('fim'); }
  function pause() { if (S.mode !== 'run') return; S.mode = 'pause'; show('pause'); $('ptitle').textContent = 'Pausa'; $('resume').textContent = 'Continuar'; $('tomenu').hidden = false; $('hud').hidden = true; paintCfg(); Snd.pause(true); }
  async function resume() { if (S.mode === 'menu') { show('menu'); paintCfg(); return; } Snd.pause(false); S.want = S.lane = 1; S.blocked = null; show(''); S.mode = 'run'; }

  $('play').onclick = play; $('again').onclick = () => S.cpData ? start(S.ph, S.F.goal / 2, { ...S.cpData }) : start(S.ph); $('mgo').onclick = run_; $('mback').onclick = () => toMenu(); $('mfree').onclick = () => start(-1); $('ovmap').onclick = () => openMap(Math.max(0, S.ph)); $('wgo').onclick = () => openMap(); $('fmap').onclick = () => openMap(); $('ffree').onclick = () => start(-1); $('resume').onclick = resume; $('pausebtn').onclick = pause;
  $('gear').onclick = () => { show('pause'); $('ptitle').textContent = 'Ajustes'; $('resume').textContent = 'Pronto'; $('tomenu').hidden = true; $('hud').hidden = true; paintCfg(); };
  function toMenu() { S.ph = 0; S.F = FASES[0]; setPlace('vila'); reset(0, true); S.mode = 'menu'; Snd.pause(false); Snd.song('elise'); Snd.siren(0); Snd.rain(0); show('menu'); paintCfg(); }
  $('tomenu').onclick = () => { Snd.pause(false); openMap(Math.max(0, S.ph)); };
  document.querySelectorAll('[data-gfx]').forEach(b => b.onclick = () => { cfg.gfx = b.dataset.gfx; store.set('gfx', cfg.gfx); gfx(); paintCfg(); });
  $('som').onclick = () => { Snd.set(!Snd.isOn()); store.set('som', Snd.isOn()); paintCfg(); };
  addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

  // Toque curto: metade esquerda ou direita da tela. Arrasto: lados movem, cima pula, baixo abaixa.
  const ptrs = new Map(), cv = $('c'), side = d => { if (S.mode === 'run') go(S.want + d); };
  cv.addEventListener('pointerdown', e => { ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, done: false }); });
  addEventListener('pointermove', e => {
    const p = ptrs.get(e.pointerId); if (!p || p.done) return; const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 26) return; p.done = true;
    if (Math.abs(dy) > Math.abs(dx)) dy < 0 ? jump() : slide(); else side(Math.sign(dx));
  });
  addEventListener('pointerup', e => { const p = ptrs.get(e.pointerId); if (!p) return; ptrs.delete(e.pointerId); if (!p.done) side(p.x < innerWidth / 2 ? -1 : 1); });
  addEventListener('pointercancel', e => ptrs.delete(e.pointerId));
  addEventListener('keydown', e => {
    const k = e.key; if (S.mode === 'run') {
      const f = { ArrowLeft: () => go(S.want - 1), a: () => go(S.want - 1), ArrowRight: () => go(S.want + 1), d: () => go(S.want + 1), ArrowUp: jump, w: jump, ' ': jump, ArrowDown: slide, s: slide, Escape: pause, p: pause }[k];
      if (f) { e.preventDefault(); if (!e.repeat) f(); }
    } else if (k === 'Escape' && S.mode === 'pause') resume();
    else if (S.mode === 'story' && (k === 'Enter' || k === ' ' || k === 'ArrowRight') && !e.repeat) { if (document.activeElement !== $('sskip')) { e.preventDefault(); nextLine(); } }
    else if (k === 'Enter' && document.activeElement === document.body && $('pause').hidden) { const b = { menu: 'play', map: 'mgo', over: 'again', win: 'wgo', fim: 'fmap' }[S.mode]; if (b && !$(b).closest('.scr').hidden) $(b).click(); }
  });

  // ---------- colisões ----------
  function fling(o) { o.fly = { x: (o.g.position.x - S.x) * 3 + rnd(-3, 3), y: rnd(7, 11), z: -S.speed * .9 - 6, r: rnd(3, 7) * pick([-1, 1]) }; burst(o.g.position.x, .8, -.6, pick(['#ffc21a', '#ff5a1f', '#fff3e0']), 10, 5); S.shake = .3; Snd.hit(); }
  function stumble(msg) { S.falls++; S.shake = .45; Snd.hit(); if (S.heat > 0) return end('caught'); S.heat = 6; toast(msg); }
  function end(why) {
    if (S.mode !== 'run') return; S.mode = 'dizzy'; $('toast').classList.remove('in'); S.why = why; S.endT = 0; S.shake = .8; S.cape = S.magnet = 0; dizzy.visible = true; Snd.song(null); Snd.siren(0); Snd.over(); burst(S.x, .9, -.7, '#ffe14d', 16, 5);
    const fr = free(), sc = score(), rec = fr && sc > cfg.best; S.falls++; cfg.total += S.coins - (S.coin0 || 0); store.set('total', cfg.total); if (S.cpData) S.cpData.falls = S.falls; if (rec) { cfg.best = sc; store.set('best', sc); }
    $('ovt').textContent = why === 'caught' ? 'Foi pro banho' : 'Deu ruim';
    $('ovs').textContent = why === 'caught' ? 'A carrocinha alcançou. E ele odeia banho.' : 'Bateu de focinho. Já já ele levanta.';
    $('ovscore').textContent = fr ? fmt(sc) : Math.floor(S.dist / S.F.goal * 100) + '%'; $('ovrec').textContent = !fr ? (S.cpData ? 'Você volta do marco, no meio da fase.' : 'da fase percorrida') : rec ? 'Novo recorde!' : `Recorde: ${fmt(cfg.best)}`; $('again').textContent = S.cpData ? 'Do marco' : 'De novo';
    $('ovd').textContent = fmt(S.dist) + ' m'; $('ovc').textContent = fmt(S.coins); $('ovtot').textContent = fmt(cfg.total);
  }
  const laneBlocked = l => obs.some(o => !o.fly && !o.knock && Math.abs(o.x - LANES[l]) < 1 && S.y < o.top - .4 && o.g.position.z > -2.2 && o.g.position.z < o.len + .8);

  function sim(dt) {
    const dz = S.speed * dt; S.dist += dz; S.next += dz; S.tl += dt;
    S.runT += dt; const fr = free(), F = S.F, part_ = S.dist / F.goal;
    const stars = fr ? 1 + [250, 650, 1200, 2000].filter(d => S.dist > d).length : F.star.reduce((a, [f, n]) => part_ >= f ? n : a, 1);
    if (stars > S.stars) { const first = S.tl < .1; S.stars = stars; if (!first) { Snd.star(); toast(['', '', 'A polícia entrou na perseguição', 'Mais viaturas na rua', 'Lá vem o helicóptero', 'Procurado pela cidade inteira'][stars], 2200); } }
    Snd.drive(fr ? clamp(S.dist / 2500, 0, 1) : part_);
    S.speed = (fr ? Math.min(29, 13 + S.dist * .0065) : F.v[0] + (F.v[1] - F.v[0]) * part_) + (S.cape > 0 ? 3 : 0);
    if (!fr && !S.cp && part_ >= .5) { S.cp = true; S.cpData = { coins: S.coins, falls: S.falls, runT: S.runT, cp: true, coin0: S.coins }; S.cpData.cpData = S.cpData; if (S.tl > 1) { toast('Marco! Metade do caminho', 2000); Snd.power(); } }
    if (S.dist >= F.goal) return win();
    for (const k of ['heat', 'cape', 'magnet', 'slide', 'queue', 'comboT']) S[k] = Math.max(0, S[k] - dt);
    if (!S.comboT) S.combo = 0;

    if (S.blocked !== null && !laneBlocked(S.blocked)) { S.lane = S.blocked; S.blocked = null; }
    const tx = LANES[S.lane], mv = clamp(tx - S.x, -14.5 * dt, 14.5 * dt); S.x += mv; S.lean = (S.lean || 0) + (clamp(tx - S.x, -1, 1) - (S.lean || 0)) * Math.min(1, dt * 12);
    if (S.air || S.y > S.ground + .02) { S.air = true; S.vy -= 26 * dt; S.y += S.vy * dt; }

    let ground = 0, h = S.slide > 0 ? .7 : 1.3, hitO = null;
    for (const o of obs) {
      o.g.position.z += dz + (o.vz && o.g.position.z > -48 ? o.vz * dt : 0); if (o.fly) continue;
      const rel = o.g.position.z, ddx = Math.abs(S.x - o.x); if (ddx > o.hw + .28) continue;
      if (o.ramp && rel >= -o.ramp && rel < 0) { ground = Math.max(ground, o.top * (rel + o.ramp) / o.ramp); continue; }
      if (rel < -.55 || rel > o.len + .15) continue;
      if (o.bot) { if (S.y + h > o.bot) hitO = o; continue; }
      if (S.y >= o.top - (o.knock ? .3 : .45)) { if (!o.knock) ground = Math.max(ground, o.top); continue; }
      hitO = o;
    }
    S.ground = ground;
    if (S.y <= ground && S.vy <= 0) { if (S.air && S.vy < -6) burst(S.x, ground + .1, .1, '#e8cfc4', 4, 1.6); S.y = ground; S.vy = 0; S.air = false; if (S.queue > 0) { S.queue = 0; jump(); } }
    else if (S.y < ground) { S.y = ground; S.air = false; S.vy = 0; }

    if (hitO) {
      const o = hitO, rel = o.g.position.z;
      if (S.cape > 0) { fling(o); S.bonus += 25; }
      else if (o.knock) { fling(o); stumble(o.bot ? 'Abaixa a cabeça!' : 'Olha a bagunça!'); }
      else if ((rel > .9 || Math.abs(S.x - o.x) > o.hw - .1) && Math.abs(S.x - o.x) > .55) { // raspou na lateral
        const back = clamp(o.l + Math.sign(S.x - o.x), 0, 2); S.blocked = S.lane === back ? null : S.lane; S.lane = back; S.x = o.x + Math.sign(S.x - o.x) * (o.hw + .32); burst(S.x, .7, -.2, '#ffe14d', 7, 3);
        if (!(S.scrape > S.t)) { S.scrape = S.t + .5; stumble('Raspou na lataria!'); }
      } else end('crash');
    }
    if (Math.abs(S.x - tx) < .2) S.safe = S.lane;

    for (let i = treats.length - 1; i >= 0; i--) {
      const m = treats[i], p = m.position; p.z += dz; m.rotation.y += dt * 3;
      if (S.magnet > 0 && p.z > -13 && p.z < 1) { const k = Math.min(1, dt * 9); p.x += (S.x - p.x) * k; p.y += (S.y + .6 - p.y) * k; p.z += (0 - p.z) * k * .5; }
      const got = p.z > -1.1 && p.z < .8 && Math.abs(p.x - S.x) < .85 && Math.abs(p.y - S.y - .6) < 1;
      if (got) { S.coins++; S.combo++; S.comboT = 1; Snd.treat(S.combo % 13); burst(p.x, p.y, p.z, '#ffc46a', 3, 2.2); }
      if (got || p.z > 8) { m.visible = false; treats.splice(i, 1); treatPool.push(m); }
    }
    for (let i = pickups.length - 1; i >= 0; i--) {
      const g = pickups[i], p = g.position; p.z += dz; g.rotation.y += dt * 2.2; p.y = .95 + Math.sin(S.t * 4) * .12;
      const got = Math.abs(p.z) < .9 && Math.abs(p.x - S.x) < 1 && S.y < 1.6;
      if (got) { if (g.userData.kind === 'cape') { S.cape = 8; toast('Supertoalha: atropela tudo!'); Snd.bark(); } else { S.magnet = 10; toast('Ímã de petisco!'); } Snd.power(); burst(p.x, p.y, 0, '#8cc4ff', 14, 4); }
      if (got || p.z > 8) { scene.remove(g); pickups.splice(i, 1); }
    }
    for (let i = obs.length - 1; i >= 0; i--) {
      const o = obs[i], p = o.g.position;
      if (o.fly) { p.x += o.fly.x * dt; p.y += o.fly.y * dt; p.z += o.fly.z * dt; o.fly.y -= 20 * dt; o.g.rotation.x += o.fly.r * dt; o.g.rotation.z += o.fly.r * .6 * dt; }
      if (p.z - o.len > 9 || p.y < -6) { drop(o); obs.splice(i, 1); }
    }
    fill_(); finish(); city.step(dz); street.roll(dz);
  }

  const V = (x, y, z) => new T.Vector3(x, y, z), camP = V(0, 1.2, 2.8), camL = V(0, 1, 0);
  function visuals(dt) {
    const t = S.t, run = S.mode === 'run', menu = S.mode === 'menu' || S.mode === 'map', tale_ = S.mode === 'story' || S.mode === 'fim', shot = S.mode === 'fim' ? 'casa' : S.shot, ended = tale_ && S.ph === 4 && S.dist > 10, tall = cam.aspect < 1;
    TIME.value = t; CURVE.value.x += ((menu ? 0 : Math.sin(S.dist * .0042) * .0009) - CURVE.value.x) * dt;
    S.turn += ((menu ? Math.PI + Math.sin(t * .5) * .42 : S.mode === 'dizzy' || S.mode === 'over' ? Math.PI + .4 : shot === 'rosto' ? Math.PI - .25 : shot === 'homem' ? 2.2 : 0) - S.turn) * Math.min(1, dt * 7);
    dog.root.position.set(S.x, S.y, 0); dog.root.rotation.y = S.turn;
    const go_ = (tale_ && !ended && shot !== 'rosto') || (S.mode === 'win' && S.speed > 1.5); dog.animate(dt, { mode: run || go_ ? 'run' : tale_ || S.mode === 'win' ? 'menu' : S.mode, power: S.cape > 0, speed: S.speed, y: S.y, vy: S.vy, ground: S.ground, air: S.air, slide: S.slide > 0, lean: S.lean || 0, t });
    dizzy.position.set(S.x, S.y + 1.62, -.55); dizzy.rotation.y = t * 4;

    // carrocinha: perto depois de um tropeço, some se ele correr limpo
    if (run) S.gap = clamp(S.gap + dt * (S.heat > 0 ? -2.2 : S.tl < 2.4 ? -.5 : .4), 0, 1);
    else if (S.mode === 'dizzy') S.gap = Math.max(-.45, S.gap - dt * 1.5);
    const cz = 2.3 + S.gap * 5; catcher.visible = !menu && !tale_ && S.mode !== 'win' && S.gap < .95;
    catcher.position.x += (S.x + (S.x > 1.2 ? -1 : 1) * (S.mode === 'dizzy' ? .75 : 1.3) - catcher.position.x) * Math.min(1, dt * 6); catcher.position.z = cz; catcher.position.y = 0;
    catcher.userData.pose(S.mode === 'dizzy' && S.gap <= -.4 ? 0 : t, S.gap < .2 ? 1 : 0);

    if (tale_) { // a câmera das cenas: o homem corre atrás ou, no final, entrega o palitinho
      const near = ended && shot !== 'casa' || ended && tale && tale.i > 0 || S.mode === 'fim'; catcher.visible = shot === 'fuga' || near; palito.visible = ended && (shot === 'palito' || near && shot === 'casa');
      if (near) { catcher.position.set(S.x + 1.15, 0, -.5); catcher.rotation.y = 1.25; catcher.userData.stand(t); palito.position.set(S.x + .02, .2, -1.35); palito.rotation.set(1.35, t * .6, 0); }
      else if (shot === 'fuga') { catcher.position.set(1.1, 0, 3.1); catcher.rotation.y = 0; }
      if (go_) { const dz = S.speed * dt; city.step(dz); street.roll(dz); }
    } else palito.visible = false;
    rain.material.uniforms.t.value = t; rain.material.uniforms.v.value = run ? S.speed * .05 : .2;
    if (W.wet) { S.bolt = (S.bolt ?? 5) - dt; if (S.bolt < 0) { S.bolt = rnd(7, 13); Snd.thunder(); } hemi.intensity = W.hemi + (still ? 0 : Math.max(0, (S.flashT = Math.max(0, (S.bolt > 6.9 && !S.lit ? 1 : S.flashT || 0) - dt * 3))) * 1.1); S.lit = S.bolt > 6.9; }
    const chase = tale_ ? shot === 'viatura' : S.stars >= 2 && !menu && S.mode !== 'win'; if (chase && !cop.visible) { cop.visible = true; cop.position.set(-5.7, 0, 12); }
    if (cop.visible) { const z = -10 + Math.sin(t * .45) * 4; cop.position.z += (z - cop.position.z) * dt; cop.position.x = -5.75 + Math.sin(t * 1.3) * .22; cop.rotation.y = Math.cos(t * 1.3) * -.05; cop.position.y = .15 + Math.abs(Math.sin(t * 11)) * .03; }
    const fl = Math.sin(t * 13) > 0, pol = g => { g.userData.r.visible = fl; g.userData.b.visible = !fl; }; pol(cop); obs.forEach(o => o.g.userData.pol && pol(o.g.userData.pol));
    $('flash').style.opacity = chase && run && !still ? .5 : 0;
    if (!chase && (tale_ || S.mode === 'win')) cop.visible = false; else if (tale_) cop.position.z = -8;
    const air = (S.stars >= 4 && !menu && !tale_ && S.mode !== 'win') || shot === 'heli'; if (!air) heli.visible = spot.visible = false; if (air && !heli.visible) { heli.visible = spot.visible = true; heli.position.set(9, 22, -30); }
    if (heli.visible) { heli.position.lerp(V(Math.sin(t * .6) * 3.2, 8.6 + Math.sin(t) * .5, -19), dt * .8); heli.rotation.set(.12, Math.PI + Math.sin(t * .6) * .2, Math.cos(t * .6) * .16); heli.userData.rot.rotation.y = t * 30; spot.position.x += (S.x + Math.sin(t * 1.7) * 1.3 - spot.position.x) * dt * 3; spot.position.z = -3 + Math.sin(t * 1.1) * 2; }
    if (run) Snd.siren(chase ? .5 + S.stars * .12 : 0);

    for (const m of parts) if (m.visible) { const u = m.userData; u.life -= dt; if (u.life <= 0) { m.visible = false; continue; } u.v.y -= 13 * dt; m.position.addScaledVector(u.v, dt); m.position.z += run ? S.speed * dt * .5 : 0; m.rotation.x += dt * 9; m.rotation.y += dt * 7; m.scale.setScalar(Math.min(1, u.life * 3)); }

    let P, L;
    const SH = { rosto: [.5, .95, 2.5, 0, .72, 0], fuga: [-2.5, 1.0, -3.3, .35, .75, .9], rua: [-1.5, 5.2, 7.2, .2, -1.6, -11], viatura: [-.9, 1.5, -2.2, -5.2, .7, -9], heli: [.6, 1.5, 4.6, 0, 6, -18], casa: [1.5, 1.7, tall ? 6.4 : 5.2, .1, tall ? 1.5 : 1.7, -6], homem: [-1.9, 1.35, -3.7, .55, .85, -.1], palito: [-.75, .85, -2.9, .15, .42, -.5] }[tale_ && shot];
    if (SH) { const q = S.shotT = (S.shotT || 0) + dt, d = still ? 0 : Math.min(q, 8) * .05; P = V(SH[0] + d * .6, SH[1], SH[2] - d); L = V(SH[3], SH[4], SH[5]); if (S.cut) { camP.copy(P); camL.copy(L); S.cut = false; } }
    else if (S.mode === 'win') { P = V(S.x - 1.2, 1.6, 4.3); L = V(S.x * .6 + .1, S.ph === 4 ? 1.35 : tall ? -1.5 : .6, -7); }
    else if (menu) { P = V(tall ? .15 : .3, 1.12, tall ? 2.95 : 2.7); L = V(tall ? 0 : -.6, tall ? .38 : .72, 0); }
    else if (S.mode === 'dizzy' || S.mode === 'over') { P = V(S.x + 2.1, 2.2, -3.6 + (tall ? -.6 : 0)); L = V(S.x, tall ? .1 : .6, .6); P.set(S.x + 1.9, 2.6, tall ? 5.4 : 4.6); }
    else { P = V(S.x * .82, 3.45 + S.y * .55, tall ? 5.7 : 5.4); L = V(S.x * .9, 1.0 + S.y * .5, -7); }
    const k = Math.min(1, dt * (menu ? 4 : 6)); camP.lerp(P, k); if (run) camP.x += (P.x - camP.x) * Math.min(1, dt * 8); camL.lerp(L, k);
    S.shake = Math.max(0, S.shake - dt * 1.6); const sh = still ? 0 : S.shake * .28;
    cam.position.set(camP.x + rnd(-sh, sh), camP.y + rnd(-sh, sh), camP.z); cam.up.set(still ? 0 : (S.lean || 0) * .035, 1, 0); cam.lookAt(camL);
    street.sky.position.set(cam.position.x, cam.position.y, cam.position.z); dog.detail(!run);
  }

  function step(dt) {
    S.t += dt;
    if (S.mode === 'run') { const n = Math.max(1, Math.ceil(dt / .012)); for (let i = 0; i < n && S.mode === 'run'; i++) sim(dt / n); hud(); }
    else if (S.mode === 'dizzy') { S.endT += dt; if (S.y > S.ground) S.y = Math.max(S.ground, S.y - 7 * dt); if (S.endT > 1.7) { S.mode = 'over'; show('over'); $('again').focus({ preventScroll: true }); } }
    else if (S.mode === 'win') { S.endT += dt; S.speed = Math.max(0, S.speed - S.dec * dt); const dz = S.speed * dt; S.dist += dz; finish(); city.step(dz); street.roll(dz); S.y = Math.max(0, S.y - 5 * dt); S.x += (0 - S.x) * Math.min(1, dt * 3); S.lean = 0;
      for (let i = obs.length - 1; i >= 0; i--) { obs[i].g.position.z += dz; if (obs[i].g.position.z > 1) { drop(obs[i]); obs.splice(i, 1); } } for (const m of treats) m.position.z += dz;
      if (S.endT > 2.4 && $('win').hidden && !tale) { if (S.ph === FASES.length - 1) { treats.forEach(m => m.visible = false); Snd.song('alegria'); S.y = 0; S.stars = 1; story(FINAL, 4, theEnd, true); } else { show('win'); $('wgo').focus({ preventScroll: true }); } } }
    visuals(dt);
  }
  let prev = 0, slow = 0;
  function frame(now) {
    requestAnimationFrame(frame); const raw = (now - prev) / 1000; prev = now; if (S.mode === 'pause' || S.mode === 'map') return;
    step(Math.min(.05, raw)); renderer.render(scene, cam);
    slow = raw > .024 && raw < .2 ? slow + 1 : Math.max(0, slow - 1); // aparelho lento: baixa a resolução
    if (slow > 50) { slow = 0; if (dpr > 1.3) { dpr = Math.max(1.25, dpr - .35); renderer.setPixelRatio(dpr); size(); } else if (sun.castShadow) { sun.castShadow = false; M.shadow.opacity = .75; } }
  }
  // Monta e envia tudo à placa de vídeo antes de abrir, para a corrida não engasgar.
  for (const k in KIND) { pool[k] = []; for (let i = 0; i < 4; i++) { const g = KIND[k].make(); g.visible = false; scene.add(g); pool[k].push(g); } }
  for (const n in TEX) renderer.initTexture(TEX[n]);
  for (const k of Object.keys(CLIMA).reverse()) { setPlace(k); renderer.compile(scene, cam); }
  reset(0, true); S.mode = 'menu'; paintCfg(); show('menu'); $('load').remove(); requestAnimationFrame(frame);
  window.jogo = { S, obs, treats, step, cfg, start, end, go, jump, slide, draw: () => renderer.render(scene, cam), info: renderer.info, scene, cam, prog, story, openMap, nextLine, setPlace, FASES };
}
