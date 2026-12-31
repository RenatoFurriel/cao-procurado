// Regras, controles e laço do jogo.
{
  const $ = id => document.getElementById(id);
  const store = { get(k, d) { try { const v = localStorage.getItem('caoprocurado.' + k); return v === null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem('caoprocurado.' + k, JSON.stringify(v)); } catch { } } };
  const touch = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const cfg = { ctrl: store.get('ctrl', touch ? 'tilt' : 'swipe'), sens: store.get('sens', 1), gfx: store.get('gfx', 'alto'), best: store.get('best', 0), total: store.get('total', 0) };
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
  const street = makeStreet(scene), moveCity = makeScenery(scene);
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

  // ---------- estado ----------
  const S = { mode: 'menu', t: 0 }; // menu | run | pause | dizzy | over
  const obs = [], treats = [], pool = {}, pickups = [];
  const take = k => { const a = pool[k] || (pool[k] = []); let g = a.length > 3 ? a.splice(Math.floor(Math.random() * a.length), 1)[0] : null; if (!g) { g = KIND[k].make(); scene.add(g); } g.visible = true; g.rotation.set(0, 0, 0); return g; };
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
    const d = S.dist - z, hard = clamp(d / 1600, 0, 1), n = S.rows++;
    if (n > 0 && Math.random() < .75) S.path = clamp(S.path + pick([-1, 1]), 0, 2);
    const p = S.path, X = LANES[p]; let len = .4, pk;
    if (n > 5 && S.stars >= 3 && Math.random() < .2) { // bloqueio policial
      for (let l = 0; l < 3; l++) if (l !== p) put('police', l, z);
      if (Math.random() < .5) put(pk = 'cone', p, z); len = 2.4;
    } else {
      const calm = n < 4;
      pk = Math.random() < (calm ? .45 : .32) ? null : pick(calm ? ['cone', 'barrier'] : ['cone', 'barrier', 'bar', 'bar', 'hydrant', 'ramp']);
      if (pk) len = Math.max(len, put(pk, p, pk === 'ramp' ? z - 3.6 : z));
      let came = false;
      for (let l = 0; l < 3; l++) {
        if (l === p || Math.random() > .5 + hard * .42) continue;
        let k = pick(calm ? ['car', 'cone', 'barrier'] : ['car', 'car', 'truck', 'truck', 'barrier', 'bar', 'hydrant']);
        if (!came && !calm && S.stars >= 2 && Math.random() < .22) { k = 'oncoming'; came = true; }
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
  function fill_() { while (S.next > -DIST) { S.extra = 0; const z = S.next, len = row(z); S.next = z - len - Math.max(14, S.speed * .92) - S.extra; if (S.extra) S.extra = 0; } }

  function reset() {
    obs.splice(0).forEach(drop); treats.splice(0).forEach(m => { m.visible = false; treatPool.push(m); }); pickups.splice(0).forEach(g => scene.remove(g));
    Object.assign(S, { dist: 0, coins: 0, bonus: 0, speed: 13, stars: 1, lane: 1, want: 1, safe: 1, x: 0, y: 0, vy: 0, ground: 0, air: false, slide: 0, heat: 0, gap: 1, cape: 0, magnet: 0, combo: 0, comboT: 0, blocked: null, rows: 0, path: 1, next: -38, shake: 0, tl: 0, queue: 0, extra: 0, nextPick: null, turn: Math.PI });
    dog.cape.visible = false; dizzy.visible = false; cop.visible = heli.visible = spot.visible = false; fill_(); hud(true);
  }

  // ---------- interface ----------
  const STAR = '<svg viewBox="0 0 24 24"><path d="M12 1.6l3.1 6.9 7.5.8-5.6 5 1.6 7.4L12 17.9l-6.6 3.8L7 14.3l-5.6-5 7.5-.8z"/></svg>';
  $('stars').innerHTML = STAR.repeat(5);
  const last = {};
  const txt = (id, v) => { if (last[id] !== v) { last[id] = v; $(id).textContent = v; } };
  const fmt = n => Math.floor(n).toLocaleString('pt-BR');
  const score = () => Math.floor(S.dist + S.coins * 5 + S.bonus);
  function hud(force) {
    txt('score', fmt(score())); txt('coins', fmt(S.coins));
    if (force || last.st !== S.stars) { last.st = S.stars; [...$('stars').children].forEach((e, i) => e.classList.toggle('on', i < S.stars)); $('stars').setAttribute('aria-label', S.stars + ' de 5 estrelas de procurado'); }
    const pw = S.cape > 0 ? ['Supertoalha', S.cape / 8] : S.magnet > 0 ? ['Ímã de petisco', S.magnet / 10] : null;
    $('power').hidden = !pw; if (pw) { txt('pname', pw[0]); $('pbar').style.transform = `scaleX(${pw[1]})`; }
  }
  let toastT;
  const toast = (m, ms = 1700) => { const e = $('toast'); e.textContent = m; e.classList.remove('in'); void e.offsetWidth; e.classList.add('in'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('in'), ms); };
  const show = id => { for (const p of ['menu', 'pause', 'over']) $(p).hidden = p !== id; $('hud').hidden = id === 'menu' || id === 'over'; };
  function paintCfg() {
    document.querySelectorAll('[data-ctrl]').forEach(b => b.setAttribute('aria-pressed', b.dataset.ctrl === cfg.ctrl));
    document.querySelectorAll('[data-sens]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.sens === cfg.sens));
    document.querySelectorAll('[data-gfx]').forEach(b => b.setAttribute('aria-pressed', b.dataset.gfx === cfg.gfx));
    $('sensrow').hidden = cfg.ctrl !== 'tilt'; $('som').setAttribute('aria-pressed', Snd.isOn()); $('som').textContent = Snd.isOn() ? 'Ligado' : 'Desligado';
    const tilt = cfg.ctrl === 'tilt';
    $('how1').textContent = !touch ? 'Setas para os lados trocam de faixa' : tilt ? 'Incline o celular para trocar de faixa' : 'Arraste para os lados para trocar de faixa';
    $('how2').textContent = touch ? 'Toque na tela para pular' : 'Seta para cima ou espaço para pular';
    $('how3').textContent = touch ? 'Arraste para baixo para deslizar' : 'Seta para baixo para deslizar';
    $('best').textContent = cfg.best ? `Recorde: ${fmt(cfg.best)}` : 'Ele roubou um petisco. Agora a cidade toda está atrás.';
  }

  // ---------- inclinação ----------
  // Usa a direção "para cima" no sistema da tela: vale com o celular deitado ou em pé.
  const tilt = { alive: false, roll: 0, zero: 0, lane: 1, perms: null, state: null };
  addEventListener('deviceorientation', e => {
    if (e.beta === null || e.gamma === null) return;
    const b = e.beta * Math.PI / 180, g = e.gamma * Math.PI / 180, ux = -Math.cos(b) * Math.sin(g), uy = Math.sin(b);
    const a = (screen.orientation && screen.orientation.angle) ?? window.orientation ?? 0;
    const r = a === 90 ? uy : a === 270 || a === -90 ? -uy : a === 180 ? ux : -ux;
    const deg = Math.asin(clamp(r, -1, 1)) * 57.3;
    if (!tilt.alive) tilt.roll = deg;
    tilt.alive = true; tilt.roll += (deg - tilt.roll) * .55;
    if (cfg.ctrl !== 'tilt') return;
    const on = [15, 10, 6.5][cfg.sens], off = on * .55, v = tilt.roll - tilt.zero;
    let l = tilt.lane;
    if (v > on) l = 2; else if (v < -on) l = 0; else if (Math.abs(v) < off || (l === 2 && v < 0) || (l === 0 && v > 0)) l = 1;
    if (l !== tilt.lane) { tilt.lane = l; if (S.mode === 'run') go(l); }
  });
  if (window.claude && claude.use) claude.use('permissions').then(async p => { tilt.perms = p; if (p) tilt.state = await p.state('motion'); }).catch(() => { });
  async function askMotion() {
    try { if (tilt.perms && tilt.state && !['granted', 'unavailable', 'denied'].includes(tilt.state)) { await tilt.perms.request(['motion']); tilt.state = await tilt.perms.state('motion'); } } catch { }
    for (const E of [window.DeviceOrientationEvent, window.DeviceMotionEvent]) try { if (E && E.requestPermission) await E.requestPermission(); } catch { }
  }
  const zero = () => { tilt.zero = clamp(tilt.roll, -12, 12); tilt.lane = 1; };
  const usingTilt = () => cfg.ctrl === 'tilt' && tilt.alive;

  // ---------- comandos ----------
  function go(l) { l = clamp(l, 0, 2); if (l === S.want) return; S.want = l; S.lane = l; S.blocked = null; }
  function jump() { if (S.mode !== 'run') return; if (S.air) { S.queue = .16; return; } S.vy = 9.7; S.air = true; S.slide = 0; Snd.jump(); }
  function slide() { if (S.mode !== 'run') return; if (S.air) S.vy = -17; else Snd.slide(); S.slide = .68; }

  let locking = false;
  async function start() {
    if (locking) return; locking = true; Snd.init();
    if (cfg.ctrl === 'tilt' && !tilt.alive) { await askMotion(); await new Promise(r => setTimeout(r, 350)); }
    locking = false; reset(); zero(); S.mode = 'run'; S.gap = 0; show(''); Snd.energy(1); Snd.bark();
    try { navigator.wakeLock && navigator.wakeLock.request('screen').catch(() => { }); } catch { }
    if (cfg.ctrl === 'tilt' && !tilt.alive) setTimeout(() => { if (!tilt.alive && S.mode === 'run') toast(touch ? 'Sem sensor aqui: arraste para os lados' : 'Use as setas do teclado', 3200); }, 700);
    else toast('Pega esse cachorro!');
  }
  function pause() { if (S.mode !== 'run') return; S.mode = 'pause'; show('pause'); $('ptitle').textContent = 'Pausa'; $('resume').textContent = 'Continuar'; $('tomenu').hidden = false; $('hud').hidden = true; paintCfg(); Snd.pause(true); }
  async function resume() { if (S.mode === 'menu') { show('menu'); paintCfg(); return; } Snd.pause(false); if (cfg.ctrl === 'tilt' && !tilt.alive) await askMotion(); zero(); S.want = S.lane = 1; S.blocked = null; show(''); S.mode = 'run'; }

  $('play').onclick = $('again').onclick = start; $('resume').onclick = resume; $('pausebtn').onclick = pause;
  $('gear').onclick = () => { show('pause'); $('ptitle').textContent = 'Ajustes'; $('resume').textContent = 'Pronto'; $('tomenu').hidden = true; $('hud').hidden = true; paintCfg(); };
  $('tomenu').onclick = () => { reset(); S.mode = 'menu'; Snd.pause(false); Snd.energy(0); Snd.siren(0); show('menu'); paintCfg(); };
  document.querySelectorAll('[data-ctrl]').forEach(b => b.onclick = () => { cfg.ctrl = b.dataset.ctrl; store.set('ctrl', cfg.ctrl); paintCfg(); });
  document.querySelectorAll('[data-sens]').forEach(b => b.onclick = () => { cfg.sens = +b.dataset.sens; store.set('sens', cfg.sens); paintCfg(); });
  document.querySelectorAll('[data-gfx]').forEach(b => b.onclick = () => { cfg.gfx = b.dataset.gfx; store.set('gfx', cfg.gfx); gfx(); paintCfg(); });
  $('som').onclick = () => { Snd.set(!Snd.isOn()); store.set('som', Snd.isOn()); paintCfg(); };
  addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

  let ptr = null; const cv = $('c');
  cv.addEventListener('pointerdown', e => { ptr = { id: e.pointerId, x: e.clientX, y: e.clientY, done: false }; });
  addEventListener('pointermove', e => {
    if (!ptr || ptr.done || e.pointerId !== ptr.id) return; const dx = e.clientX - ptr.x, dy = e.clientY - ptr.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 26) return; ptr.done = true;
    if (Math.abs(dy) > Math.abs(dx)) dy < 0 ? jump() : slide(); else if (!usingTilt() && S.mode === 'run') go(S.want + Math.sign(dx));
  });
  addEventListener('pointerup', e => { if (ptr && e.pointerId === ptr.id) { if (!ptr.done) jump(); ptr = null; } });
  addEventListener('pointercancel', () => ptr = null);
  addEventListener('keydown', e => {
    const k = e.key; if (S.mode === 'run') {
      const f = { ArrowLeft: () => go(S.want - 1), a: () => go(S.want - 1), ArrowRight: () => go(S.want + 1), d: () => go(S.want + 1), ArrowUp: jump, w: jump, ' ': jump, ArrowDown: slide, s: slide, Escape: pause, p: pause }[k];
      if (f) { e.preventDefault(); if (!e.repeat) f(); }
    } else if (k === 'Escape' && S.mode === 'pause') resume();
    else if (k === 'Enter' && document.activeElement === document.body && (S.mode === 'menu' || S.mode === 'over') && $('pause').hidden) start();
  });

  // ---------- colisões ----------
  function fling(o) { o.fly = { x: (o.g.position.x - S.x) * 3 + rnd(-3, 3), y: rnd(7, 11), z: -S.speed * .9 - 6, r: rnd(3, 7) * pick([-1, 1]) }; burst(o.g.position.x, .8, -.6, pick(['#ffc21a', '#ff5a1f', '#fff3e0']), 10, 5); S.shake = .3; Snd.hit(); }
  function stumble(msg) { S.shake = .45; Snd.hit(); if (S.heat > 0) return end('caught'); S.heat = 6; toast(msg); }
  function end(why) {
    if (S.mode !== 'run') return; S.mode = 'dizzy'; $('toast').classList.remove('in'); S.why = why; S.endT = 0; S.shake = .8; S.cape = S.magnet = 0; dog.cape.visible = false; dizzy.visible = true; Snd.energy(0); Snd.siren(0); Snd.over(); burst(S.x, .9, -.7, '#ffe14d', 16, 5);
    const sc = score(), rec = sc > cfg.best; cfg.total += S.coins; store.set('total', cfg.total); if (rec) { cfg.best = sc; store.set('best', sc); }
    $('ovt').textContent = why === 'caught' ? 'Foi pro banho' : 'Deu ruim';
    $('ovs').textContent = why === 'caught' ? 'A carrocinha alcançou. E ele odeia banho.' : 'Bateu de focinho. Já já ele levanta.';
    $('ovscore').textContent = fmt(sc); $('ovrec').textContent = rec ? 'Novo recorde!' : `Recorde: ${fmt(cfg.best)}`;
    $('ovd').textContent = fmt(S.dist) + ' m'; $('ovc').textContent = fmt(S.coins); $('ovtot').textContent = fmt(cfg.total);
  }
  const laneBlocked = l => obs.some(o => !o.fly && !o.knock && Math.abs(o.x - LANES[l]) < 1 && S.y < o.top - .4 && o.g.position.z > -2.2 && o.g.position.z < o.len + .8);

  function sim(dt) {
    const dz = S.speed * dt; S.dist += dz; S.next += dz; S.tl += dt;
    const stars = 1 + [250, 650, 1200, 2000].filter(d => S.dist > d).length;
    if (stars > S.stars) { S.stars = stars; Snd.star(); Snd.energy(1 + stars * .4); toast(['', '', 'A polícia entrou na perseguição', 'Bloqueios na avenida', 'Lá vem o helicóptero', 'Procurado pela cidade inteira'][stars], 2200); }
    S.speed = Math.min(29, 13 + S.dist * .0065) + (S.cape > 0 ? 3 : 0);
    for (const k of ['heat', 'cape', 'magnet', 'slide', 'queue', 'comboT']) S[k] = Math.max(0, S[k] - dt);
    if (!S.comboT) S.combo = 0; dog.cape.visible = S.cape > 0;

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
    fill_(); moveCity(dz); street.roll(dz);
  }

  const V = (x, y, z) => new T.Vector3(x, y, z), camP = V(0, 1.2, 2.8), camL = V(0, 1, 0);
  function visuals(dt) {
    const t = S.t, run = S.mode === 'run', menu = S.mode === 'menu', tall = cam.aspect < 1;
    TIME.value = t; CURVE.value.x += ((menu ? 0 : Math.sin(S.dist * .0042) * .0009) - CURVE.value.x) * dt;
    S.turn += ((menu ? Math.PI + Math.sin(t * .5) * .42 : S.mode === 'dizzy' || S.mode === 'over' ? Math.PI + .4 : 0) - S.turn) * Math.min(1, dt * 7);
    dog.root.position.set(S.x, S.y, 0); dog.root.rotation.y = S.turn;
    dog.animate(dt, { mode: S.mode, speed: S.speed, y: S.y, vy: S.vy, ground: S.ground, air: S.air, slide: S.slide > 0, lean: S.lean || 0, t });
    if (S.cape > 0 && S.cape < 1.6) dog.cape.visible = Math.sin(t * 24) > -.2;
    dizzy.position.set(S.x, S.y + 1.62, -.55); dizzy.rotation.y = t * 4;

    // carrocinha: perto depois de um tropeço, some se ele correr limpo
    if (run) S.gap = clamp(S.gap + dt * (S.heat > 0 ? -2.2 : S.tl < 2.4 ? -.5 : .4), 0, 1);
    else if (S.mode === 'dizzy') S.gap = Math.max(-.45, S.gap - dt * 1.5);
    const cz = 2.3 + S.gap * 5; catcher.visible = !menu && S.gap < .95;
    catcher.position.x += (S.x + (S.x > 1.2 ? -1 : 1) * (S.mode === 'dizzy' ? .75 : 1.3) - catcher.position.x) * Math.min(1, dt * 6); catcher.position.z = cz; catcher.position.y = 0;
    catcher.userData.pose(S.mode === 'dizzy' && S.gap <= -.4 ? 0 : t, S.gap < .2 ? 1 : 0);

    const chase = S.stars >= 2 && !menu; if (chase && !cop.visible) { cop.visible = true; cop.position.set(-5.7, 0, 12); }
    if (cop.visible) { const z = -10 + Math.sin(t * .45) * 4; cop.position.z += (z - cop.position.z) * dt; cop.position.x = -5.75 + Math.sin(t * 1.3) * .22; cop.rotation.y = Math.cos(t * 1.3) * -.05; cop.position.y = .15 + Math.abs(Math.sin(t * 11)) * .03; }
    const fl = Math.sin(t * 13) > 0, pol = g => { g.userData.r.visible = fl; g.userData.b.visible = !fl; }; pol(cop); obs.forEach(o => o.g.userData.pol && pol(o.g.userData.pol));
    $('flash').style.opacity = chase && run && !still ? .5 : 0;
    const air = S.stars >= 4 && !menu; if (air && !heli.visible) { heli.visible = spot.visible = true; heli.position.set(9, 22, -30); }
    if (heli.visible) { heli.position.lerp(V(Math.sin(t * .6) * 3.2, 8.6 + Math.sin(t) * .5, -19), dt * .8); heli.rotation.set(.12, Math.PI + Math.sin(t * .6) * .2, Math.cos(t * .6) * .16); heli.userData.rot.rotation.y = t * 30; spot.position.x += (S.x + Math.sin(t * 1.7) * 1.3 - spot.position.x) * dt * 3; spot.position.z = -3 + Math.sin(t * 1.1) * 2; }
    if (run) Snd.siren(chase ? .5 + S.stars * .12 : 0);

    for (const m of parts) if (m.visible) { const u = m.userData; u.life -= dt; if (u.life <= 0) { m.visible = false; continue; } u.v.y -= 13 * dt; m.position.addScaledVector(u.v, dt); m.position.z += run ? S.speed * dt * .5 : 0; m.rotation.x += dt * 9; m.rotation.y += dt * 7; m.scale.setScalar(Math.min(1, u.life * 3)); }

    let P, L;
    if (menu) { P = V(tall ? .15 : .3, 1.12, tall ? 2.95 : 2.7); L = V(tall ? 0 : -.6, tall ? .38 : .72, 0); }
    else if (S.mode === 'dizzy' || S.mode === 'over') { P = V(S.x + 2.1, 2.2, -3.6 + (tall ? -.6 : 0)); L = V(S.x, tall ? .1 : .6, .6); P.set(S.x + 1.9, 2.6, tall ? 5.4 : 4.6); }
    else { P = V(S.x * .82, 3.45 + S.y * .55, tall ? 5.7 : 5.4); L = V(S.x * .9, 1.0 + S.y * .5, -7); }
    const k = Math.min(1, dt * (menu ? 4 : 6)); camP.lerp(P, k); if (run) camP.x += (P.x - camP.x) * Math.min(1, dt * 8); camL.lerp(L, k);
    S.shake = Math.max(0, S.shake - dt * 1.6); const sh = still ? 0 : S.shake * .28;
    cam.position.set(camP.x + rnd(-sh, sh), camP.y + rnd(-sh, sh), camP.z); cam.up.set(still ? 0 : (S.lean || 0) * .035, 1, 0); cam.lookAt(camL);
    street.sky.position.set(cam.position.x, cam.position.y, cam.position.z); dog.detail(S.mode !== 'run');
  }

  function step(dt) {
    S.t += dt;
    if (S.mode === 'run') { const n = Math.max(1, Math.ceil(dt / .012)); for (let i = 0; i < n && S.mode === 'run'; i++) sim(dt / n); hud(); }
    else if (S.mode === 'dizzy') { S.endT += dt; if (S.y > S.ground) S.y = Math.max(S.ground, S.y - 7 * dt); if (S.endT > 1.7) { S.mode = 'over'; show('over'); $('again').focus({ preventScroll: true }); } }
    visuals(dt);
  }
  let prev = 0, slow = 0;
  function frame(now) {
    requestAnimationFrame(frame); const raw = (now - prev) / 1000; prev = now; if (S.mode === 'pause') return;
    step(Math.min(.05, raw)); renderer.render(scene, cam);
    slow = raw > .024 && raw < .2 ? slow + 1 : Math.max(0, slow - 1); // aparelho lento: baixa a resolução
    if (slow > 50) { slow = 0; if (dpr > 1.3) { dpr = Math.max(1.25, dpr - .35); renderer.setPixelRatio(dpr); size(); } else if (sun.castShadow) { sun.castShadow = false; M.shadow.opacity = .75; } }
  }
  // Monta e envia tudo à placa de vídeo antes de abrir, para a corrida não engasgar.
  for (const k in KIND) { pool[k] = []; for (let i = 0; i < 4; i++) { const g = KIND[k].make(); g.visible = false; scene.add(g); pool[k].push(g); } }
  for (const n in TEX) renderer.initTexture(TEX[n]);
  renderer.compile(scene, cam);
  reset(); S.mode = 'menu'; paintCfg(); show('menu'); $('load').remove(); requestAnimationFrame(frame);
  window.jogo = { S, obs, treats, step, tilt, cfg, start, end, go, jump, slide, draw: () => renderer.render(scene, cam), info: renderer.info, scene, cam };
}
