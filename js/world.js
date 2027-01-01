// Cidade, veículos, obstáculos, itens e perseguidores. Frente = -z.
const signTex = (txt, fg, bg, w = 512, h = 160) => canvasTex(w, h, c => {
  c.fillStyle = bg; c.fillRect(0, 0, w, h); const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,255,255,.16)'); g.addColorStop(1, 'rgba(0,0,0,.22)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  let s = h * .6; c.textAlign = 'center'; c.textBaseline = 'middle'; do { c.font = `700 ${s}px "Barlow Semi Condensed", Arial, sans-serif`; s -= 4; } while (c.measureText(txt).width > w * .88);
  c.fillStyle = fg; c.fillText(txt, w / 2, h / 2 + 3);
});
const plane = (w, h, mat) => mesh(new T.PlaneGeometry(w, h), mat, false);
const panel = (tex, em = 0) => std({ map: tex, roughness: .5, side: T.DoubleSide, ...(em ? { emissiveMap: tex, emissive: new T.Color(em, em, em) } : {}) });

// ---------- veículos ----------
const WHEEL = (() => {
  const pts = [[.0, -.09], [.19, -.09], [.215, -.105], [.27, -.11], [.315, -.1], [.33, -.075], [.33, .075], [.315, .1], [.27, .11], [.0, .11]].map(a => new T.Vector2(a[0], a[1])), tire = new T.LatheGeometry(pts, 30), rim = [];
  for (const s of [-1, 1]) { rim.push([new T.TorusGeometry(.205, .014, 6, 26), '#b9bcc2', { p: [0, s * .108, 0], r: [Math.PI / 2, 0, 0] }], [cyl(.045, .045, .02), '#8e9198', { p: [0, s * .1, 0] }]); for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; rim.push([box(.17, .018, .032), '#a9acb3', { p: [Math.cos(a) * .115, s * .1, Math.sin(a) * .115], r: [0, -a, 0] }]); } }
  const t = build([[tire, '#121214']]), r = build(rim); t.rotateZ(Math.PI / 2); r.rotateZ(Math.PI / 2); return [t, r];
})();
const SPEC = { sedan: [4.55, .185, .79, .33, .905], suv: [4.5, .19, .795, .38, .94], sport: [4.45, .19, .79, .345, .94] };
const carMats = {};
// A cor do carro pinta só a lataria: vidro, farol, placa e pneu ficam com a cor deles.
const carStd = o => bend(new T.MeshStandardMaterial(o), 'car', s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `
  vec3 tint = diffuseColor.rgb; diffuseColor.rgb = vec3(1.0);
  #include <map_fragment>
  diffuseColor.rgb *= mix(vec3(1.0), tint, smoothstep(0.02, 0.12, texture2D(metalnessMap, vUv).b));`); });
function carMat(kind, color, skin) {
  const k = kind + color; if (carMats[k]) return carMats[k]; const c = col(color), s = skin || kind;
  const face = (n) => carStd({ envMapIntensity: .8, map: TEX[n + '_c'], emissiveMap: TEX[n + '_e'], emissive: new T.Color(1.6, 1.6, 1.6), roughnessMap: TEX[n + '_r'], metalnessMap: TEX[n + '_r'], roughness: 1, metalness: 1, color: c });
  return carMats[k] = [carStd({ map: TEX[s + '_c'], roughnessMap: TEX[kind + '_r'], metalnessMap: TEX[kind + '_r'], roughness: 1.15, metalness: .8, color: c, envMapIntensity: .8 }), face(kind + '_frente'), face(s + '_tras')];
}
// Origem no para-choque traseiro (z = 0).
function makeCar(kind = pick(['sedan', 'sedan', 'suv', 'suv', 'sport']), color = pick(kind === 'sport' ? ['#b3121b', '#e08a12', '#1b4fa8', '#16171a'] : ['#d9dadc', '#8b9097', '#1a1c20', '#7d1518', '#23406b', '#e9e7e2', '#4b5a4f']), skin) {
  const g = new T.Group(), b = new T.Group(), [L, zf, zr, r, w] = SPEC[kind], m = carMat(kind, color, skin); g.add(b); b.position.z = -L / 2 - .08;
  b.add(mesh(model(kind), m[0]), mesh(model(kind + 'F'), m[1], false), mesh(model(kind + 'R'), m[2], false));
  for (const f of [zf, zr]) for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const q = mesh(WHEEL[i], i ? M.metal : M.lit, !i); q.scale.set(1, r / .33, r / .33); q.position.set(s * (w - .1), r, (f - .5) * L); b.add(q); }
  const mir = mesh(build([-1, 1].map(s => [ball(1, 12, 8), '#17181b', { p: [s * (w + .06), kind === 'sport' ? .9 : kind === 'suv' ? 1.2 : 1.04, -.17 * L], s: [.11, .07, .06] }])), M.gloss); b.add(mir);
  g.add(blob(2.35, 5.2, -L / 2)); g.userData.body = b; return g;
}
function makePolice() {
  const g = makeCar('sedan', '#e9ebee', 'policia'), b = g.userData.body;
  b.add(mesh(build([[box(1.15, .05, .26), '#141518', { p: [0, 1.5, -.05] }], [box(.2, .1, .22), '#1c1d20', { p: [0, 1.56, -.05] }]]), M.gloss));
  const r = mesh(box(.44, .1, .22), M.red, false), l = mesh(box(.44, .1, .22), M.blue, false); r.position.set(-.34, 1.565, -.05); l.position.set(.34, 1.565, -.05); b.add(r, l); Object.assign(g.userData, { r, b: l }); return g;
}
const wheelRow = zs => { const g = new T.Group(); for (const z of zs) for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const q = mesh(WHEEL[i], i ? M.metal : M.lit, !i); q.scale.set(1.25, 1.42, 1.42); q.position.set(s * .93, .47, z); g.add(q); } return g; };
const wallM = c => std({ map: TEX.concrete_c, color: col(c), roughness: .45, metalness: .25 });
const ADS = [['PET SHOP DO ZÉ', '#b8322e'], ['RAÇÃO EXPRESS', '#1f6a58'], ['BANHO & TOSA', '#1f4c86']].map(([t, c]) => [panel(signTex(t, '#f4efe4', c, 512, 150)), wallM('#e6e4df')]);
const lamps = y => build([-.88, .88].map(x => [box(.24, .11, .04), '#ff1a1a', { p: [x, y, .03] }]));
function makeTruck() {
  const g = new T.Group(), [ad, side] = pick(ADS), b = mesh(box(2.24, 2.55, 8.6), side); b.position.set(0, 2.0, -4.32); const back = plane(2.24, 2.55, M.bau); back.position.set(0, 2.0, .0); const s = plane(1.9, .56, ad); s.position.set(0, 2.55, .025); g.add(b, back, s);
  for (const x of [-1, 1]) { const a = plane(6, 1.3, ad); a.rotation.y = x * Math.PI / 2; a.position.set(x * 1.135, 2.1, -4.3); g.add(a); }
  g.add(mesh(TRUCKB[0], M.lit), mesh(TRUCKB[1], M.metal), mesh(TRUCKB[2], M.glow, false), wheelRow([-1.3, -2.3, -9.6]), blob(3, 12.5, -5.4)); return g;
}
M.bau = std({ map: TEX.bau_c, roughness: .42, metalness: .35 });
const TRUCKB = [build([[box(1.0, .3, 9.6), '#1b1b1d', { p: [0, .6, -5] }], [box(2.15, 1.9, 1.7), '#d8d6d0', { p: [0, 1.55, -9.75] }], [box(1.95, .75, .05), '#101418', { p: [0, 2.0, -10.62] }], [box(.7, .5, .03), '#141415', { p: [-.93, .42, -.15] }], [box(.7, .5, .03), '#141415', { p: [.93, .42, -.15] }]]),
  build([[box(2.3, .12, .12), '#8f9296', { p: [0, .42, -.02] }], [box(.08, .4, .1), '#77797d', { p: [-.5, .6, -.05] }], [box(.08, .4, .1), '#77797d', { p: [.5, .6, -.05] }]]), lamps(.62)];
// cegonha com rampa: dá para subir correndo
function makeRamp() {
  const g = new T.Group(), dk = new T.PlaneGeometry(2.05, 11, 1, 6); dk.rotateX(-Math.PI / 2); const d = mesh(dk, M.chapa); d.position.set(0, 2.115, -5.5); const len = Math.hypot(3.6, 2.1), rp = new T.PlaneGeometry(1.9, len, 1, 3); rp.rotateX(-Math.PI / 2 + Math.atan2(2.1, 3.6)); const r = mesh(rp, M.chapa); r.position.set(0, 1.065, 1.8);
  g.add(d, r, mesh(RAMPB[0], M.lit), mesh(RAMPB[1], M.metal), mesh(RAMPB[2], M.glow, false), wheelRow([-1.6, -2.65, -8.8, -9.8]), blob(3, 13, -5)); return g;
}
M.chapa = std({ color: col('#9a9da1'), normalMap: TEX.chapa_n, normalScale: new T.Vector2(.9, .9), roughness: .42, metalness: .75, side: T.DoubleSide }); TEX.chapa_n.repeat.set(2, 6);
const RAMPB = (() => {
  const a = [], b = [], ang = Math.atan2(2.1, 3.6), len = Math.hypot(3.6, 2.1); a.push([box(2.0, .22, 10.9), '#7c1d1b', { p: [0, 1.96, -5.5] }], [box(1.1, .3, 10.4), '#1c1c1e', { p: [0, .95, -5.4] }]);
  for (const s of [-1, 1]) { a.push([box(.09, .3, 11), '#8f2320', { p: [s * 1.04, 2.08, -5.5] }], [box(.09, .2, len), '#c99b1d', { p: [s * .98, 1.06, 1.8], r: [ang, 0, 0] }]); for (let i = 0; i < 6; i++) a.push([box(.1, 1.05, .12), '#8f2320', { p: [s * 1.0, 1.45, -.2 - i * 2.1] }]); for (let i = 0; i < 5; i++) b.push([box(.06, .06, 2.3), '#8b8e93', { p: [s * 1.0, 1.45, -1.25 - i * 2.1], r: [(i % 2 ? 1 : -1) * .43, 0, 0] }]); }
  for (let i = 0; i < 9; i++) b.push([box(1.88, .035, .06), '#a5a8ad', { p: [0, .2 + i * .22, 3.27 - i * .377] }]); return [build(a), build(b), lamps(1.3)];
})();

// ---------- obstáculos pequenos ----------
const PM = {}; const prop = (n, s = [1, 1, 1], ry = 0, p = [0, 0, 0], o) => { const m = mesh(model(n), PM[n] || (PM[n] = pbr(n, { metalness: n === 'lata' ? .7 : 0, ...o }))); m.scale.set(...s); m.rotation.y = ry; m.position.set(...p); return m; };
const G = {
  cone: build([[box(.5, .045, .5), '#1a1a1b', { p: [0, .023, 0] }], [new T.LatheGeometry([[.205, .04], [.185, .09], [.045, .78], [.03, .8], [0, .8]].map(a => new T.Vector2(...a)), 22), '#e2480d'], [cyl(.092, .125, .17, 22), '#ececea', { p: [0, .5, 0] }], [cyl(.135, .158, .1, 22), '#ececea', { p: [0, .28, 0] }]]),
  bar: build([[box(.12, 2.8, .12), '#6d7176', { p: [-1.08, 1.4, 0] }], [box(.12, 2.8, .12), '#6d7176', { p: [1.08, 1.4, 0] }], [box(.36, .05, .5), '#54575b', { p: [-1.08, .03, 0] }], [box(.36, .05, .5), '#54575b', { p: [1.08, .03, 0] }], [box(2.2, .08, .1), '#6d7176', { p: [0, 2.72, 0] }]]),
  treat: (() => { // o palitinho da foto: perfil em estrela
    const s = new T.Shape(); for (let i = 0; i <= 32; i++) { const a = i / 32 * Math.PI * 2, r = .082 + .04 * Math.cos(a * 4); s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
    const g = new T.ExtrudeGeometry(s, { depth: .5, bevelEnabled: true, bevelSize: .012, bevelThickness: .02, bevelSegments: 2 }); g.translate(0, 0, -.25); g.rotateX(Math.PI / 2); g.rotateZ(.5); return g;
  })()
};
M.treat = std({ color: col('#b5651d'), emissive: col('#8a3c06'), emissiveIntensity: .7, roughness: .3 });
const BARTEX = ['OBRAS', 'ALTURA 1 m', 'CÃO BRAVO'].map(t => panel(canvasTex(512, 384, (c, w, h) => {
  c.fillStyle = '#e8b21a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#17171a'; c.lineWidth = 12; c.strokeRect(16, 16, w - 32, 236); let s = 150; c.textAlign = 'center'; c.textBaseline = 'middle'; do { c.font = `700 ${s}px "Barlow Semi Condensed", Arial, sans-serif`; s -= 4; } while (c.measureText(t).width > w * .8); c.fillStyle = '#17171a'; c.fillText(t, w / 2, 138);
  c.fillStyle = '#e9e7e0'; c.fillRect(0, 276, w, 108); c.fillStyle = '#c01f1b'; for (let i = -1; i < 7; i++) { c.beginPath(); c.moveTo(i * 92, 384); c.lineTo(i * 92 + 46, 384); c.lineTo(i * 92 + 108, 276); c.lineTo(i * 92 + 62, 276); c.fill(); }
})));
const wrap = (...a) => { const g = new T.Group(); g.add(...a); return g; };
const KIND = {
  car: { len: 4.3, hw: .92, top: 1.4, make: () => Math.random() < .2 ? wrap(prop('lona', [1, 1, 1], Math.PI, [0, 0, -2.25]), blob(2.4, 5, -2.25)) : makeCar() },
  oncoming: { len: 4.3, hw: .92, top: 1.4, vz: 6, make: () => { const g = new T.Group(), c = makeCar(); c.rotation.y = Math.PI; c.position.z = -4.6; g.add(c); return g; } },
  police: { len: 2.2, hw: 1.15, top: 1.4, make: () => { const g = new T.Group(), c = makePolice(); c.rotation.y = Math.PI / 2; c.position.set(2.27, 0, -1.0); g.add(c); g.userData.pol = c; return g; } },
  truck: { len: 10.9, hw: 1.08, top: 3.3, make: makeTruck },
  ramp: { len: 11, hw: 1.08, top: 2.12, ramp: 3.6, make: makeRamp },
  barrier: { len: .3, hw: 1, top: .95, knock: 1, make: () => wrap(prop('mureta', [1.3, .84, 1]), blob(2.5, 1.1)) },
  cone: { len: .4, hw: .8, top: .8, knock: 1, make: () => wrap(...[-.72, 0, .72].map(x => { const m = mesh(G.cone, M.lit); m.position.x = x; m.rotation.y = rnd(-.3, .3); return m; }), blob(2.3, .9)) },
  hydrant: { len: .4, hw: .5, top: .85, knock: 1, make: () => Math.random() < .5 ? wrap(prop('hidrante', [1.25, 1.12, 1.25], Math.PI), blob(.9, .9)) : wrap(prop('lata', [1, .95, 1], rnd(-.4, .4), [.3, 0, 0]), prop('saco', [1.15, 1.1, 1.15], rnd(0, 6), [-.42, 0, .1]), prop('saco', [.95, .9, .95], rnd(0, 6), [-.2, 0, -.35]), blob(2, 1.3)) },
  bar: { len: .3, hw: 1.05, top: 2.7, bot: 1.02, knock: 1, make: () => { const g = wrap(mesh(G.bar, M.metal), blob(2.6, .7)), s = plane(2.05, 1.6, pick(BARTEX)); s.position.set(0, 1.86, .07); s.castShadow = true; g.add(s); return g; } }
};

// ---------- rua e céu ----------
function makeStreet(scene) {
  const part = { asphalt: [], walk: [] };
  const strip = (w, x, y, tw, tl, n, o) => { const g = new T.PlaneGeometry(w, 190, 1, 95), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / tw, uv.getY(i) * 190 / tl); const m = mesh(g, pbr(n, o), false); part[n].push(m); m.rotation.x = -Math.PI / 2; m.position.set(x, y, -78); m.frustumCulled = false; scene.add(m); return [[TEX[n + '_c'], tl], [TEX[n + '_n'], tl], [TEX[n + '_r'], tl]]; };
  const roll = [...strip(8.7, 0, 0, 4, 4, 'asphalt', { color: col('#c9c4c2'), roughness: .92, normalScale: new T.Vector2(1.3, 1.3) }), ...strip(5.2, -6.95, .15, 4, 4, 'walk', { normalScale: new T.Vector2(1.4, 1.4) })]; strip(5.2, 6.95, .15, 4, 4, 'walk', { normalScale: new T.Vector2(1.4, 1.4) });
  const far = part.far = mesh(new T.PlaneGeometry(400, 190, 1, 60), std({ color: col('#7c7672'), roughness: 1 }), false); far.rotation.x = -Math.PI / 2; far.position.set(0, -.3, -78); scene.add(far);
  const curb = new T.BoxGeometry(.2, .17, 190, 1, 1, 95); for (const s of [-1, 1]) { const m = mesh(curb, std({ map: TEX.concrete_c, color: col('#d8d4cc'), roughness: .9 }), false); m.position.set(s * 4.4, .075, -78); m.frustumCulled = false; scene.add(m); }
  // pintura gasta das faixas
  const mark = canvasTex(512, 512, (c, w, h) => { const u = w / 8.7, X = x => (x + 4.35) * u; c.clearRect(0, 0, w, h); c.fillStyle = 'rgba(232,228,218,.9)'; for (const x of [-1.2, 1.2]) c.fillRect(X(x - .065), h * .1, .13 * u, h * .42); c.fillStyle = 'rgba(214,158,38,.88)'; for (const x of [-3.95, 3.83]) c.fillRect(X(x), 0, .12 * u, h); wear(c, w, h, 2600); }); mark.wrapT = T.RepeatWrapping; mark.repeat.set(1, 190 / 8);
  const mm = mesh(new T.PlaneGeometry(8.7, 190, 1, 95), std({ map: mark, transparent: true, roughness: .7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }), false); mm.rotation.x = -Math.PI / 2; mm.position.set(0, .004, -78); mm.frustumCulled = false; scene.add(mm); roll.push([mark, 8]);
  const dome = new T.SphereGeometry(330, 48, 30, 0, Math.PI * 2, 0, Math.PI * 1280 / 2048); dome.scale(-1, 1, 1);
  const sky = new T.Mesh(dome, new T.MeshBasicMaterial({ map: TEX.sky, fog: false, toneMapped: false, depthWrite: false })); sky.renderOrder = -10; sky.rotation.y = Math.PI; sky.frustumCulled = false; scene.add(sky);
  return { sky, part, roll: dz => { for (const [t, l] of roll) t.offset.y = (t.offset.y + dz / l) % 1; } };
}
function wear(c, w, h, n) { c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < n; i++) { c.fillStyle = `rgba(0,0,0,${rnd(.1, .7)})`; c.beginPath(); c.arc(Math.random() * w, Math.random() * h, rnd(.4, 2), 0, 7); c.fill(); } c.globalCompositeOperation = 'source-over'; }

// ---------- prédios ----------
const FAC = [0, 1, 2, 3, 4].map(i => std({ map: TEX[`fac${i}_c`], normalMap: TEX[`fac${i}_n`], roughnessMap: TEX[`fac${i}_r`], roughness: 1, emissiveMap: TEX[`fac${i}_e`], emissive: new T.Color(1.3, 1.2, 1.05), envMapIntensity: 1.2 }));
const SHOP = std({ map: TEX.shop_c, normalMap: TEX.shop_n, roughnessMap: TEX.shop_r, roughness: 1, emissiveMap: TEX.shop_e, emissive: new T.Color(1.5, 1.4, 1.3) });
const SIGNS = [['PET SHOP 24H', '#fff', '#b3252b'], ["OSSO'S BAR", '#f3d9a0', '#26231f'], ['HOTEL PULGA', '#fff', '#22456e'], ['MIAU CLUB', '#f6d5e6', '#5c1f45'], ['RAÇÃO CAPITAL', '#fff', '#22643f'], ['BANHO & TOSA', '#17406b', '#e9eef0'], ['PASTEL DO AU', '#7c1a12', '#eab63a'], ['AUTO LATAS', '#fff', '#35383c']].map(a => panel(signTex(...a), .75));
const AWN = ['#7c2320', '#1f4f47', '#8a6a24', '#2b3c5c'];
function makeBuilding(side, sts = [0, 1, 2, 3, 4], fls = [3, 4, 5, 6, 8, 10]) {
  const st = pick(sts), d = pick([10.5, 14, 17.5]), fl = pick(fls), h = fl * 3.2, w = 14, g = new T.Group(), f = -side * w / 2;
  const b = box(w, h, d), uv = b.attributes.uv, off = Math.floor(rnd(0, 4)) / 4; b.translate(0, 4 + h / 2, 0); for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * ((i < 8 ? d : w) / 14) + off, uv.getY(i) * fl / 4); g.add(mesh(b, FAC[st], false));
  const s = box(w - .3, 4, d - .1), u2 = s.attributes.uv; s.translate(0, 2, 0); for (let i = 0; i < u2.count; i++) u2.setX(i, u2.getX(i) * ((i < 8 ? d : w) / 16) + off); g.add(mesh(s, SHOP, false));
  const tr = ['#cdb896', '#a86450', '#b5b4ae', '#8fa39e', '#474d54'][st], P = [[box(w + .35, .28, d + .1), tr, { p: [0, 4.05, 0] }], [box(w + .4, .7, d + .1), tr, { p: [0, 4 + h + .3, 0] }]], R = [];
  if (st === 1 || st === 0) for (let i = 0; i < fl; i++) for (let k = 0; k < Math.round(d / 3.5); k++) if (st === 1 || (k + i * 0) % 3 === 1) { const z = -d / 2 + 1.75 + k * 3.5, y = 4 + i * 3.2 + (st === 1 ? .05 : .55); P.push([box(1.0, .12, 2.7), tr, { p: [f - side * .5, y, z] }]); R.push([box(.04, .05, 2.7), '#2b2c2e', { p: [f - side * .97, y + .95, z] }], [box(.04, .04, 2.7), '#2b2c2e', { p: [f - side * .97, y + .5, z] }]); for (let q = 0; q < 5; q++) R.push([box(.03, .9, .03), '#2b2c2e', { p: [f - side * .97, y + .5, z - 1.33 + q * .665] }]); for (const e of [-1.34, 1.34]) R.push([box(1, .05, .04), '#2b2c2e', { p: [f - side * .5, y + .95, z + e] }]); }
  P.push([cyl(1.0, .85, 1.5, 18), '#2e5f94', { p: [side * -2, 5.2 + h, d * .2] }], [box(2.4, 1.6, 3), '#a9a59c', { p: [side * 2, 5.1 + h, -d * .15] }]);
  for (let k = 0; k < Math.floor(d / 4); k++) if (Math.random() < .75) P.push([box(1.5, .05, 3.5), pick(AWN), { p: [f - side * .72, 3.05, -d / 2 + 2 + k * 4 + (d % 4) / 2], r: [0, 0, side * .3] }]);
  g.add(mesh(build(P), M.lit, false)); if (R.length) g.add(mesh(build(R), M.metal, false));
  if (Math.random() < .8) { const p = plane(2.3, .74, pick(SIGNS)), y = rnd(4.7, 5.6); p.position.set(f - side * 1.35, y, d / 2 - 1.5); const bk = mesh(box(2.4, .84, .14), M.dark, false); bk.position.set(f - side * 1.35, y, d / 2 - 1.58); g.add(bk, p); }
  g.userData.d = d; return g;
}
M.dark = std({ color: col('#202124'), roughness: .5, metalness: .5 });

const PALMS = [0, 1].map(v => {
  const top = new T.Vector3(.7 + v * .5, 7.2 + v, v ? -.4 : .3), cv = new T.CatmullRomCurve3([new T.Vector3(0, -.1, 0), new T.Vector3(.1, 2.3, 0), new T.Vector3(.35, 5, top.z * .5), top]), tr = new T.TubeGeometry(cv, 16, .15, 10), p = tr.attributes.position, uv = tr.attributes.uv, N = 22 + v * 4, fr = [], c = new T.Vector3();
  for (let i = 0; i < p.count; i++) { const t = uv.getX(i); cv.getPoint(t, c); const k = 1.25 - t * .5 + Math.exp(-t * 14) * .7; p.setXYZ(i, c.x + (p.getX(i) - c.x) * k, p.getY(i), c.z + (p.getZ(i) - c.z) * k); uv.setXY(i, uv.getY(i), t * 7); } tr.computeVertexNormals();
  for (let i = 0; i < N; i++) { const a = i * 2.4, el = 1.15 - i / N * 1.75, L = rnd(2.7, 3.4), g = new T.PlaneGeometry(1.15, L, 2, 9), q = g.attributes.position; for (let j = 0; j < q.count; j++) { const s = q.getY(j) / L + .5, x = q.getX(j), an = el - s * s * 1.5; q.setXYZ(j, x, Math.sin(el) * s * L * .55 + Math.sin(an) * s * L * .45 - Math.abs(x) * .28, Math.cos(el) * s * L * .5 + Math.cos(an) * s * L * .5); } g.computeVertexNormals(); fr.push([g, pick(['#ffffff', '#e4ebcf', '#d5dfc0', i > N - 5 ? '#d9b581' : '#ffffff']), { p: [top.x, top.y, top.z], r: [0, a, 0] }]); }
  return [tr, build(fr)];
});
M.bark = std({ map: TEX.bark_c, normalMap: TEX.bark_n, roughness: 1 });
M.frond = std({ map: TEX.frond, vertexColors: true, alphaTest: .45, side: T.DoubleSide, roughness: .55 });
const frondDepth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: TEX.frond, alphaTest: .45 });
const makePalm = () => { const [a, b] = pick(PALMS), g = new T.Group(), c = mesh(b, M.frond); c.customDepthMaterial = frondDepth; g.add(mesh(a, M.bark), c); return g; };
const LAMP = (() => { const cv = new T.CatmullRomCurve3([[0, 0, 0], [0, 4, 0], [0, 6.2, 0], [-.35, 7, 0], [-1.7, 7.25, 0]].map(a => new T.Vector3(...a))); return [build([[new T.TubeGeometry(cv, 26, .065, 8), '#5b5f64'], [cyl(.13, .16, .7), '#4b4e52', { p: [0, .35, 0] }], [box(.75, .09, .26), '#46494d', { p: [-1.95, 7.26, 0] }]]), build([[box(.55, .02, .2), '#ffe3b0', { p: [-1.95, 7.205, 0] }]])]; })();

// ---------- lugares ----------
M.wall = std({ map: TEX.concrete_c, normalMap: TEX.concrete_n, vertexColors: true, roughness: .9 });
M.pool = bend(new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, color: 0xffb865, polygonOffset: true, polygonOffsetFactor: -3, map: canvasTex(128, 128, c => { const g = c.createRadialGradient(64, 64, 2, 64, 64, 64); g.addColorStop(0, '#fff'); g.addColorStop(.35, '#8a8a8a'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }) }));
const lightPool = (r, x, y, z) => { const m = mesh(new T.PlaneGeometry(r * 2, r * 2, 2, 4), M.pool, false); m.receiveShadow = false; m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); return m; };
const WIN = [['#ffd08a', 1], ['#ffe2b4', 1], ['#1a2230', 0]].map(([c, on]) => panel(canvasTex(128, 128, (x, w, h) => {
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, on ? '#fff3d6' : '#2a3547'); g.addColorStop(1, c); x.fillStyle = g; x.fillRect(0, 0, w, h);
  if (on) { x.fillStyle = 'rgba(120,70,30,.45)'; x.fillRect(0, 0, 26, h); x.fillRect(w - 26, 0, 26, h); x.fillStyle = 'rgba(60,35,20,.5)'; x.fillRect(44, 84, 40, 44); }
  x.strokeStyle = '#e8e2d6'; x.lineWidth = 9; x.strokeRect(4, 4, w - 8, h - 8); x.lineWidth = 5; x.beginPath(); x.moveTo(w / 2, 0); x.lineTo(w / 2, h); x.moveTo(0, h / 2); x.lineTo(w, h / 2); x.stroke();
}), on ? .8 : .15));
const roofGeo = (w, h, d) => { const q = new T.Shape(); q.moveTo(-w / 2, 0); q.lineTo(w / 2, 0); q.lineTo(0, h); q.closePath(); const g = new T.ExtrudeGeometry(q, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2); return g; };
function makeHouse(side) { // casinha com muro baixo; a frente olha para a rua
  const d = pick([10, 12, 13]), two = Math.random() < .4, h = two ? 6 : 3.3, g = new T.Group(), f = -side * 3.2, w = pick(['#d9b48c', '#c9d2c4', '#d8c9b2', '#c98f78', '#a9bac6']), P = [], R = [];
  P.push([box(7, h, d - 2.5), w, { p: [side * .3, h / 2, 0] }], [roofGeo(d - 1.6, 2, 7.8), '#8a4630', { p: [side * .3, h, 0], r: [0, Math.PI / 2, 0] }], [box(.3, 1.1, d * .62), '#cfc6b6', { p: [f - side * 3.4, .55, -d * .19] }], [box(.4, .12, d * .62), '#9b9284', { p: [f - side * 3.4, 1.14, -d * .19] }], [box(.08, 2.1, 1), pick(['#5a2f1e', '#274a46', '#6e1f22']), { p: [f - side * .03, 1.05, d * .22] }], [box(1.3, .1, 1.9), '#8f8678', { p: [f - side * .6, 2.5, d * .22] }]);
  for (let i = 0; i < 6; i++) R.push([box(.05, 1, .05), '#26282b', { p: [f - side * 3.4, .55, d * .14 + i * .26] }]);
  g.add(mesh(build(P), M.wall), mesh(build(R), M.metal, false));
  for (let fy = 0; fy < (two ? 2 : 1); fy++) for (const z of [-d * .24, fy ? d * .22 : -d * .02]) { const q = plane(1.25, 1.25, pick(WIN)); q.rotation.y = -side * Math.PI / 2; q.position.set(f - side * .05, 1.75 + fy * 2.9, z); g.add(q); }
  g.userData.d = d; return g;
}
function makeFrame(side) { // prédio ainda no esqueleto, com tela de obra
  const d = pick([14, 17.5]), fl = pick([3, 4, 5, 6]), g = new T.Group(), P = [], f = -side * 6.5; for (let i = 0; i <= fl; i++) P.push([box(13, .35, d - .6), '#b3ada2', { p: [0, .2 + i * 3.4, 0] }]);
  for (const x of [-6, 0, 6]) for (const z of [-d / 2 + .8, 0, d / 2 - .8]) P.push([box(.55, fl * 3.4 + (x ? 1.1 : 0), .55), '#a39d92', { p: [x, fl * 1.7, z] }]);
  for (let i = 0; i < 3; i++) P.push([box(.06, 3.0, d * .3), pick(['#b9542a', '#3f6f58', '#b9542a']), { p: [f, 1.9 + Math.floor(Math.random() * fl) * 3.4, rnd(-.3, .3) * d] }]);
  P.push([box(.1, 2.1, d - .3), '#d3a53a', { p: [f - side * .6, 1.05, 0] }]); g.add(mesh(build(P), M.wall, false)); g.userData.d = d; return g;
}
const CRANE = (() => { const P = [], y = 24; for (const a of [-.55, .55]) for (const b of [-.55, .55]) P.push([box(.13, y, .13), '#d79a1c', { p: [a, y / 2, b] }], [box(.1, .1, 20), '#d79a1c', { p: [a * .8, y + (b > 0 ? 1 : 0), -5] }]);
  for (let i = 0; i < 16; i++) P.push([box(1.5, .08, .08), '#d79a1c', { p: [0, i * 1.5 + .7, i % 2 ? .55 : -.55], r: [0, 0, i % 2 ? .8 : -.8] }], [box(.08, 1.5, .08), '#d79a1c', { p: [.44, y + .5, -14.5 + i * 1.25], r: [i % 2 ? .8 : -.8, 0, 0] }]);
  P.push([box(1.4, 1.5, 2), '#8a8d90', { p: [0, y - .3, 4.3] }], [box(1.3, 1.5, 1.3), '#e8e4da', { p: [.9, y - .5, -.6] }], [box(.05, 11, .05), '#333', { p: [0, y - 5.5, -12] }], [box(1.6, 1, 1.6), '#9a5a34', { p: [0, y - 11.4, -12] }]); return build(P); })();
const TOWER = (() => { // torre da ponte com os cabos
  const P = [], C = []; for (const s of [-1, 1]) { P.push([box(1.3, 44, 1.7), '#a8402c', { p: [s * 8.3, 11, 0] }]); for (let i = 1; i < 9; i++) for (const k of [-1, 1]) { const a = new T.Vector3(s * 8.3, 31.5 - i * .5, 0), b = new T.Vector3(s * 7.75, 1.2, k * i * 5.1), l = a.distanceTo(b), q = cyl(.055, .055, l, 5), m = new T.Mesh(q); q.applyMatrix4(new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).normalize()))); q.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); C.push([q, '#c9b6aa']); } }
  for (const y of [13, 31.5]) P.push([box(17.6, 1.5, 1.3), '#a8402c', { p: [0, y, 0] }]); return [build(P), build(C)]; })();
const RAIL = (() => { const P = []; for (const s of [-1, 1]) { for (const y of [.55, 1.0]) P.push([box(.09, .09, 12), '#a8402c', { p: [s * 7.55, y, 0] }]); for (let i = 0; i < 6; i++) P.push([box(.14, 1.05, .14), '#8f3524', { p: [s * 7.55, .5, -5 + i * 2] }]); } return build(P); })();

function makeScenery(scene, street) {
  const root = new T.Group(); scene.add(root); let items = [], built = []; const END = -175;
  const ring = (gap, make, len = 190) => { const n = Math.ceil(len / gap), list = []; for (let i = 0; i < n; i++) { const o = make(i); o.position.z = 12 - i * gap; root.add(o); list.push(o); } items.push({ step(dz) { for (const o of list) { o.position.z += dz; if (o.position.z > 14) o.position.z -= n * gap; } } }); };
  const blocks = make => { for (const sd of [-1, 1]) {
    let z = 16; const list = []; while (z > END) { const b = make(sd); z -= b.userData.d / 2; b.position.set(sd * 16.5, .1, z); z -= b.userData.d / 2 + pick([0, 0, 0, 2.5]); root.add(b); list.push(b); built.push(b); }
    items.push({ step(dz) { let far = Infinity, fd = 0; for (const b of list) { b.position.z += dz; if (b.position.z < far) { far = b.position.z; fd = b.userData.d; } } for (const b of list) if (b.position.z > 24) { b.position.z = far - fd / 2 - b.userData.d / 2; far = b.position.z; fd = b.userData.d; } } });
  } };
  const palms = gap => { for (const sd of [-1, 1]) ring(gap, () => { const g = makePalm(); g.position.set(sd * 7.6, .15, 0); g.rotation.y = rnd(0, 6.3); g.scale.setScalar(rnd(.9, 1.15)); return g; }); };
  const posts = gap => { for (const sd of [-1, 1]) ring(gap, () => { const g = group(...LAMP, M.metal); g.add(lightPool(4.6, -1.95, -.11, 0)); g.position.set(sd * 4.62, .15, 0); if (sd < 0) g.rotation.y = Math.PI; return g; }); };
  const stuff = () => { for (const sd of [-1, 1]) ring(21, i => { const k = (i + (sd > 0)) % 3, g = k === 0 ? wrap(prop('lata', [1, 1, 1], rnd(0, 6)), prop('saco', [1.2, 1.2, 1.2], rnd(0, 6), [.1, 0, .7])) : k === 1 ? wrap(prop('hidrante', [1.1, 1.1, 1.1], -sd * Math.PI / 2)) : wrap(mesh(BENCH[0], M.lit), mesh(BENCH[1], M.metal)); g.position.set(sd * (k === 1 ? 7.2 : 8.3), .15, 0); if (sd < 0) g.rotation.y = Math.PI; return g; }); };
  const zebra = canvasTex(512, 256, (c, w, h) => { c.fillStyle = 'rgba(234,230,220,.92)'; for (let i = 0; i < 9; i++) c.fillRect(8 + i * 56, 0, 32, h * .8); c.fillRect(0, h * .9, w, h * .1); wear(c, w, h, 3000); }), zm = std({ map: zebra, transparent: true, roughness: .7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const zg = new T.PlaneGeometry(8.2, 3.6, 1, 2); zg.rotateX(-Math.PI / 2); const cross = () => ring(95, () => { const m = mesh(zg, zm, false), o = new T.Group(); m.position.y = .006; o.add(m); return o; });

  // mar da ponte: reflete o céu, com ondinhas que andam
  const wave = canvasTex(256, 256, (c, w, h) => { const im = c.createImageData(w, h), H = (x, y) => { let v = 0; for (const [a, b, k] of [[3, 2, 1], [-2, 5, .7], [7, 3, .45], [5, -8, .35], [11, 9, .2], [-13, 6, .16]]) v += Math.sin((x * a + y * b) / w * 6.2832 + a) * k; return v; };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; im.data[i] = 128 + (H(x - 1, y) - H(x + 1, y)) * 130; im.data[i + 1] = 128 + (H(x, y + 1) - H(x, y - 1)) * 130; im.data[i + 2] = 240; im.data[i + 3] = 255; } c.putImageData(im, 0, 0); }); wave.encoding = T.LinearEncoding; wave.wrapS = wave.wrapT = T.RepeatWrapping; wave.repeat.set(42, 18);
  const sea = mesh(new T.PlaneGeometry(520, 220, 20, 60), std({ color: col('#1d4a5c'), roughness: .12, metalness: .25, normalMap: wave, normalScale: new T.Vector2(.5, .5), envMapIntensity: 1.3 }), false); sea.rotation.x = -Math.PI / 2; sea.position.set(0, -9, -85); sea.receiveShadow = false; sea.frustumCulled = false; scene.add(sea);
  const deck = mesh(new T.BoxGeometry(15.6, 1.1, 190, 1, 1, 95), std({ map: TEX.concrete_c, color: col('#c4bbb0'), roughness: .9 }), false); deck.position.set(0, -.56 + .14 - .15, -78); deck.frustumCulled = false; scene.add(deck);
  const side = mesh(build([-1, 1].map(s => [new T.BoxGeometry(3.3, .15, 190, 1, 1, 95), '#b8afa4', { p: [s * 6.05, .07, -78] }])), M.wall, false); side.frustumCulled = false; scene.add(side);

  const PLACE = {
    vila: () => { blocks(s => makeBuilding(s, [0, 1, 3], [2, 3, 3, 4, 5])); palms(17); posts(34); stuff(); cross(); },
    obra: () => {
      blocks(s => Math.random() < .55 ? makeFrame(s) : makeBuilding(s, [2, 2, 0], [3, 4, 5])); posts(34); cross();
      for (const sd of [-1, 1]) { ring(52, i => { const g = new T.Group(), c = mesh(CRANE, M.lit, false); c.rotation.y = sd * rnd(.3, 1); g.add(c); g.position.set(sd * 11.2, 0, 0); g.visible = (i + (sd > 0)) % 2 === 0; return g; }, 200);
        ring(13, i => { const g = i % 3 === 2 ? wrap(prop('saco', [1.5, 1.5, 1.5], rnd(0, 6)), prop('lata', [1, 1, 1], 1, [.2, 0, 1])) : wrap(prop('mureta', [1.2, .9, 1], Math.PI / 2)); if (i % 3 === 0) { const m = mesh(G.cone, M.lit); m.position.set(0, 0, 1.6); g.add(m); } g.position.set(sd * 7.4, .15, 0); return g; }); }
    },
    ponte: () => { ring(84, () => { const g = wrap(mesh(TOWER[0], M.wall, false), mesh(TOWER[1], M.lit, false)); return g; }, 252); ring(12, () => wrap(mesh(RAIL, M.lit, false)), 192); posts(42); },
    chuva: () => { blocks(s => makeBuilding(s, [4, 2, 4, 4], [8, 10, 12, 15, 18])); posts(24); stuff(); cross(); },
    noite: () => { blocks(makeHouse); palms(38); posts(24); cross(); }
  };
  return {
    step: dz => { for (const i of items) i.step(dz); if (sea.visible) { wave.offset.y += dz / 12.2; wave.offset.x += dz * .0006; } },
    set(name) {
      for (const b of built) b.traverse(o => o.geometry && o.geometry.dispose()); built = []; items = []; root.clear(); PLACE[name]();
      const br = name === 'ponte'; sea.visible = deck.visible = side.visible = br; street.part.far.visible = !br; street.part.walk.forEach(m => m.visible = !br);
    }
  };
}

// ---------- chegada de cada fase ----------
const greenSign = t => panel(canvasTex(1024, 240, (c, w, h) => { c.fillStyle = '#17533a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#eef2ea'; c.lineWidth = 9; c.strokeRect(16, 16, w - 32, h - 32); let s = 130; c.fillStyle = '#f4f6ef'; c.textBaseline = 'middle'; c.textAlign = 'center'; do { c.font = `700 ${s}px "Barlow Semi Condensed", Arial, sans-serif`; s -= 4; } while (c.measureText(t).width > w * .72); c.fillText(t, w / 2 - 50, h / 2 + 4); c.lineWidth = 15; c.beginPath(); const x = w - 105; c.moveTo(x, 180); c.lineTo(x, 66); c.moveTo(x - 38, 104); c.lineTo(x, 62); c.lineTo(x + 38, 104); c.stroke(); }), .35);
function makeGate() {
  const g = wrap(mesh(build([-5.1, 5.1].flatMap(x => [[cyl(.14, .16, 7.6), '#70757a', { p: [x, 3.8, 0] }], [box(.7, .12, .7), '#5a5e62', { p: [x, .2, 0] }]]).concat([0, 1].map(i => [box(10.4, .1, .1), '#70757a', { p: [0, 6 + i * 1.35, -.1] }]))), M.metal)), s = plane(6.8, 1.6, M.dark); s.position.set(0, 6.68, .02); g.add(s);
  const chk = canvasTex(512, 96, (c, w, h) => { for (let y = 0; y < 3; y++) for (let x = 0; x < 16; x++) { c.fillStyle = (x + y) % 2 ? '#16161a' : '#eeeae0'; c.fillRect(x * 32, y * 32, 32, 32); } }), lg = new T.PlaneGeometry(8.4, 1.5, 1, 1); lg.rotateX(-Math.PI / 2); const ln = mesh(lg, std({ map: chk, roughness: .8, polygonOffset: true, polygonOffsetFactor: -3 }), false); ln.position.y = .012; g.add(ln);
  const mats = {}; g.userData.say = t => s.material = mats[t] || (mats[t] = greenSign(t)); return g;
}
function makeHome() { // a casa dele: fecha a rua, com a porta aberta e a luz acesa
  const g = new T.Group(), P = [[box(10.5, 4.2, 7), '#e0b98f', { p: [0, 2.1, -3.5] }], [roofGeo(12, 3, 8.4), '#8d4630', { p: [0, 4.2, -3.5] }], [box(3.4, .16, 1.9), '#8f8678', { p: [0, .08, .95] }], [box(3.6, .16, 2), '#8d4630', { p: [0, 3.02, .9] }]], W = [];
  for (const s of [-1, 1]) { P.push([box(.16, 2.9, .16), '#efe8da', { p: [s * 1.6, 1.5, 1.7] }], [box(7.2, 1.25, .3), '#cfc6b6', { p: [s * 9.3, .62, -.2] }], [box(7.3, .12, .42), '#9b9284', { p: [s * 9.3, 1.3, -.2] }], [box(.14, 2.5, .1), '#f1eadc', { p: [s * .72, 1.3, .03] }]); const w = plane(1.9, 1.6, WIN[0]); w.position.set(s * 3.3, 1.9, .03); W.push(w); const b = makePalm(); b.position.set(s * 7.4, 0, -4); W.push(b); }
  P.push([box(1.6, .16, .1), '#f1eadc', { p: [0, 2.6, .03] }]);
  const door = plane(1.3, 2.4, panel(canvasTex(256, 472, (c, w, h) => { // alguém esperando na porta
    const a = c.createRadialGradient(w / 2, h * .4, 10, w / 2, h * .5, h * .6); a.addColorStop(0, '#fff6dc'); a.addColorStop(.5, '#ffd28a'); a.addColorStop(1, '#c97b34'); c.fillStyle = a; c.fillRect(0, 0, w, h); c.fillStyle = '#3a2030'; c.beginPath(); c.arc(128, 150, 34, 0, 7); c.fill(); c.beginPath(); c.arc(128, 136, 39, Math.PI, 0); c.fill();
    c.beginPath(); c.moveTo(112, 180); c.quadraticCurveTo(74, 196, 74, 240); c.lineTo(84, 330); c.lineTo(92, 472); c.lineTo(122, 472); c.lineTo(128, 350); c.lineTo(134, 472); c.lineTo(164, 472); c.lineTo(172, 330); c.lineTo(182, 240); c.quadraticCurveTo(182, 196, 144, 180); c.fill(); c.lineWidth = 21; c.lineCap = 'round'; c.strokeStyle = '#3a2030'; c.beginPath(); c.moveTo(84, 222); c.lineTo(66, 288); c.lineTo(76, 344); c.moveTo(172, 218); c.lineTo(212, 186); c.lineTo(222, 124); c.stroke(); }), .9)); door.position.set(0, 1.35, .04);
  const n = plane(.5, .36, panel(signTex('12', '#fff', '#1f4c86', 180, 130), .5)); n.position.set(1.15, 1.95, .05); g.add(mesh(build(P), M.wall), ...W, door, n, lightPool(6, 0, .03, 3.4)); return g;
}
function makeRain() {
  const n = 620, P = [], E = []; for (let i = 0; i < n; i++) { const x = rnd(-9, 9), y = rnd(0, 10), z = rnd(-26, 5); P.push(x, y, z, x, y, z); E.push(0, 1); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('e', new T.Float32BufferAttribute(E, 1));
  const m = new T.LineSegments(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, v: { value: 0 } }, vertexShader: 'attribute float e; uniform float t; uniform float v; varying float a; void main(){ vec3 p = position; p.y = mod(p.y - t * 21.0, 10.0); p.y += e * .55; p.z += -e * .55 * v; a = e; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }', fragmentShader: 'varying float a; void main(){ gl_FragColor = vec4(.82, .88, 1.0, .1 + .26 * a); }' })); m.frustumCulled = false; m.visible = false; return m;
}
const BENCH = [build([...[0, 1, 2, 3].map(i => [box(.11, .04, 1.9), i % 2 ? '#7a5334' : '#855c3a', { p: [-.2 + i * .13, .46, 0] }]), ...[0, 1, 2].map(i => [box(.03, .1, 1.9), '#7f5736', { p: [.27 + i * .03, .6 + i * .14, 0] }])]), build([-.75, .75].flatMap(z => [[box(.5, .05, .05), '#3a3c3f', { p: [0, .42, z] }], [box(.05, .45, .05), '#3a3c3f', { p: [-.2, .22, z] }], [box(.05, .95, .05), '#3a3c3f', { p: [.27, .48, z], r: [0, 0, -.12] }]]))];

// ---------- perseguidores ----------
function makeCatcher() {
  const g = new T.Group(), hip = new T.Group(); g.add(hip); hip.position.y = .93; const part = (n, p, x, y, z = 0) => { const o = new T.Group(); o.position.set(x, y, z); o.add(mesh(model(n), M.cloth)); p.add(o); return o; };
  const torso = part('hTorso', hip, 0, .02), head = part('hHead', torso, 0, .645), th = [-1, 1].map(s => part('hThigh', hip, s * .098, -.02)), sh = th.map(t => part('hShin', t, 0, -.42)), ar = [-1, 1].map(s => part('hArm', torso, s * .235, .5)), fo = ar.map(a => part('hFore', a, 0, -.27));
  const tag = plane(.27, .07, bend(new T.MeshStandardMaterial({ transparent: true, roughness: .9, map: canvasTex(512, 128, (c, w, h) => { c.font = '700 92px "Barlow Semi Condensed", Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#efe9d8'; c.fillText('CARROCINHA', w / 2, h / 2); }) }))); tag.position.set(0, .43, .158); torso.add(tag);
  const net = new T.Group(); net.add(mesh(build([[cyl(.016, .018, 1.6, 8), '#8a6238', { p: [0, .45, 0] }], [new T.TorusGeometry(.27, .012, 8, 28), '#9b9ea3', { p: [0, 1.52, 0] }]]), M.lit));
  const bag = new T.ConeGeometry(.27, .6, 18, 6, true), bm = mesh(bag, bend(new T.MeshBasicMaterial({ color: 0xd9d4c6, wireframe: true, transparent: true, opacity: .5 })), false); bm.rotation.x = Math.PI / 2; bm.position.set(0, 1.52, .3); net.add(bm); net.position.set(0, -.29, -.02); net.rotation.x = -1.3; fo[1].add(net); g.add(blob(.9, .9));
  g.userData.pose = (t, grab) => { const p = t * 12, s = Math.sin(p); [s, -s].forEach((v, i) => { const c = Math.cos(p) * (i ? -1 : 1); th[i].rotation.x = v * .8 + .2; sh[i].rotation.x = -.25 - Math.max(0, c) * 1.2; }); ar[0].rotation.x = -s * .8; fo[0].rotation.x = 1.4; ar[1].rotation.x = .7 + s * .12 - grab * .3; fo[1].rotation.x = .9 + grab * .2; torso.rotation.x = -.16; torso.rotation.y = s * .1; head.rotation.x = .12; hip.position.y = .93 + Math.abs(Math.cos(p)) * .05; };
  g.userData.stand = t => { [...th, ...sh].forEach(o => o.rotation.x = 0); ar[0].rotation.x = .1; fo[0].rotation.x = .25; ar[1].rotation.x = .1; fo[1].rotation.x = 1.25; net.visible = false; torso.rotation.set(-.1 + Math.sin(t * 5) * .025, 0, 0); head.rotation.x = -.12; hip.position.y = .93; }; g.userData.net = net;
  head.scale.setScalar(1.17); g.scale.setScalar(1.12); return g;
}
function makeHeli() {
  const g = new T.Group(); g.add(mesh(model('heli'), M.gloss)); g.add(mesh(build([-.72, .72].flatMap(x => [[cyl(.045, .045, 2.7), '#6b6f75', { p: [x, -1.12, 0], r: [Math.PI / 2, 0, 0] }], [cyl(.03, .03, .55), '#6b6f75', { p: [x * .85, -.85, -.6], r: [0, 0, x * .5] }], [cyl(.03, .03, .55), '#6b6f75', { p: [x * .85, -.85, .6], r: [0, 0, x * .5] }]]).concat([[cyl(.07, .1, .4), '#55585d', { p: [0, .95, .3] }]])), M.metal));
  const rot = new T.Group(); rot.add(mesh(build([[box(7, .03, .2), '#1b1c1f'], [box(.2, .03, 7), '#1b1c1f']]), M.lit, false)); const disc = mesh(new T.CircleGeometry(3.5, 32), bend(new T.MeshBasicMaterial({ color: 0x2a2a2e, transparent: true, opacity: .16, side: T.DoubleSide, depthWrite: false })), false); disc.rotation.x = -Math.PI / 2; rot.add(disc); rot.position.set(0, 1.18, .3); g.add(rot);
  const lamp = mesh(ball(.13), bend(new T.MeshBasicMaterial({ color: 0xfff6dc })), false); lamp.position.set(0, -.86, -.7); g.add(lamp); g.userData.rot = rot; return g;
}
function makeSpot() { const m = mesh(new T.CircleGeometry(2.1, 32), bend(new T.MeshBasicMaterial({ transparent: true, opacity: .5, depthWrite: false, blending: T.AdditiveBlending, map: canvasTex(128, 128, c => { const g = c.createRadialGradient(64, 64, 10, 64, 64, 64); g.addColorStop(0, '#fff2cc'); g.addColorStop(.75, '#b9a87c'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }) })), false); m.rotation.x = -Math.PI / 2; m.position.y = .03; return m; }
