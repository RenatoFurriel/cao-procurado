// Base: carga das texturas, materiais com curvatura da rua, leitura dos modelos.
const T = THREE;
const CURVE = { value: new T.Vector2(0, 0.0004) };
const TIME = { value: 0 };
const LANES = [-2.4, 0, 2.4];
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const col = h => new T.Color(h).convertSRGBToLinear();

const TEX = {};
async function loadTextures(progress) {
  const sets = { asphalt: 'cnr', bark: 'cn', concrete: 'cnr', walk: 'cnr', shop: 'cnre', lona: 'cnr', hidrante: 'cnr', lata: 'cnr', saco: 'cnr', mureta: 'cnr', sedan: 'cr', suv: 'cr', sport: 'cr', policia: 'c', bau: 'c', chapa: 'n' };
  for (let i = 0; i < 5; i++) sets['fac' + i] = 'cnre';
  for (const c of ['sedan', 'suv', 'sport', 'policia']) { sets[c + '_tras'] = 'cer'; if (c !== 'policia') sets[c + '_frente'] = 'cer'; }
  const names = ['env', 'sky', 'frond', ...Object.entries(sets).flatMap(([n, s]) => [...s].map(x => n + '_' + x))]; let done = 0; const total = names.length;
  const get = async (n, tries = 4) => { // rede de celular falha: tenta de novo antes de desistir
    for (let k = 1; ; k++) try { const r = await fetch(`assets/${n}.webp`); if (!r.ok) throw new Error(`${n}: ${r.status}`); return await r.blob(); }
      catch (e) { if (k >= tries) throw e; await new Promise(f => setTimeout(f, 300 * k)); }
  };
  const one = async n => {
    const b = await get(n), im = new Image(), u = URL.createObjectURL(b);
    await new Promise((ok, no) => { im.onload = ok; im.onerror = () => no(new Error('imagem ' + n)); im.src = u; });
    const t = new T.Texture(im); t.needsUpdate = true; t.anisotropy = 4;
    if (!/_[nr]$/.test(n)) t.encoding = T.sRGBEncoding;
    if (/^(fac|asphalt|walk|bark|concrete|shop|chapa)/.test(n)) t.wrapS = t.wrapT = T.RepeatWrapping;
    TEX[n] = t; progress(++done / total);
  };
  const queue = names.slice(); // seis por vez, para não derrubar conexões
  await Promise.all(Array.from({ length: 6 }, async () => { while (queue.length) await one(queue.shift()); }));
}

// Toda a cena passa por aqui: o chão cai de leve no horizonte e a rua faz curva.
function bend(mat, key = 'bend', extra) {
  mat.onBeforeCompile = s => {
    s.uniforms.uCurve = CURVE;
    s.vertexShader = 'uniform vec2 uCurve;\n' + s.vertexShader.replace('#include <project_vertex>', `
      vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
      float bd = max(0.0, -mvPosition.z - 8.0);
      mvPosition.xy += vec2(uCurve.x, -uCurve.y) * bd * bd;
      gl_Position = projectionMatrix * mvPosition;`);
    if (extra) extra(s);
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}
const std = o => bend(new T.MeshStandardMaterial(o));
const pbr = (n, o = {}) => std({ map: TEX[n + '_c'], normalMap: TEX[n + '_n'], roughnessMap: TEX[n + '_r'], roughness: 1, ...o });

const cache = {};
function model(name) { // descompacta um modelo de assets/modelos.js
  if (cache[name]) return cache[name];
  const m = MODELOS[name], raw = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
  const q = new Uint16Array(raw(m.p)), n = q.length / 3, P = new Float32Array(q.length), g = new T.BufferGeometry();
  for (let i = 0; i < q.length; i++) P[i] = m.lo[i % 3] + q[i] / 65535 * m.sc[i % 3];
  g.setAttribute('position', new T.BufferAttribute(P, 3));
  g.setAttribute('normal', new T.BufferAttribute(Float32Array.from(new Int8Array(raw(m.n)), v => v / 127), 3));
  if (m.u) g.setAttribute('uv', new T.BufferAttribute(new Float32Array(raw(m.u)), 2));
  if (m.c) {
    const c = new Uint8Array(raw(m.c)), C = new Float32Array(n * 3), L = new Float32Array(n), lin = [...Array(256)].map((_, i) => { const v = i / 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); });
    for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) C[i * 3 + k] = lin[c[i * 4 + k]]; L[i] = c[i * 4 + 3] / 255 * .3; }
    g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setAttribute('aLen', new T.BufferAttribute(L, 1));
  }
  const ix = raw(m.i); g.setIndex(new T.BufferAttribute(n > 65535 ? new Uint32Array(ix) : new Uint16Array(ix), 1));
  return cache[name] = g;
}

// parts: [geometria, cor, {p, r, s}] -> uma geometria só, com cor por vértice (e uv)
function build(parts) {
  const P = [], N = [], C = [], U = [], m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler();
  for (const [geo, color, o = {}] of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    m.compose(new T.Vector3(...(o.p || [0, 0, 0])), q.setFromEuler(e.set(...(o.r || [0, 0, 0]))), new T.Vector3(...(o.s || [1, 1, 1]))); g.applyMatrix4(m);
    const c = col(color), a = g.attributes, n = a.position.count;
    for (let i = 0; i < n * 3; i++) { P.push(a.position.array[i]); N.push(a.normal.array[i]); }
    for (let i = 0; i < n; i++) { C.push(c.r, c.g, c.b); U.push(a.uv ? a.uv.getX(i) : 0, a.uv ? a.uv.getY(i) : 0); }
  }
  const out = new T.BufferGeometry(), f = (k, a, s) => out.setAttribute(k, new T.Float32BufferAttribute(a, s));
  f('position', P, 3); f('normal', N, 3); f('color', C, 3); f('uv', U, 2); return out;
}
const M = {
  lit: std({ vertexColors: true, roughness: .7 }), cloth: std({ vertexColors: true, roughness: .92 }),
  metal: std({ vertexColors: true, roughness: .38, metalness: .8 }), gloss: std({ vertexColors: true, roughness: .22, metalness: .1 }),
  glow: bend(new T.MeshBasicMaterial({ vertexColors: true })),
  red: bend(new T.MeshBasicMaterial({ color: 0xff0a18 })), blue: bend(new T.MeshBasicMaterial({ color: 0x0a48ff }))
};
const box = (x, y, z) => new T.BoxGeometry(x, y, z);
const cyl = (a, b, h, n = 14) => new T.CylinderGeometry(a, b, h, n);
const ball = (r = 1, a = 20, b = 14) => new T.SphereGeometry(r, a, b);
const mesh = (g, m, cast = true) => { const o = new T.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; return o; };

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; return t;
}
function group(lit, glow, mat = M.lit) { const g = new T.Group(); if (lit) g.add(mesh(lit, mat)); if (glow) g.add(mesh(glow, M.glow, false)); return g; }
M.shadow = bend(new T.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: .62, polygonOffset: true, polygonOffsetFactor: -2, map: canvasTex(64, 64, c => {
  const g = c.createRadialGradient(32, 32, 4, 32, 32, 32); g.addColorStop(0, 'rgba(8,8,12,1)'); g.addColorStop(.6, 'rgba(8,8,12,.7)'); g.addColorStop(1, 'rgba(8,8,12,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64);
}) }));
function blob(w, d, z = 0) { const m = new T.Mesh(new T.PlaneGeometry(w, d, 1, 4), M.shadow); m.rotation.x = -Math.PI / 2; m.position.set(0, .012, z); return m; }
