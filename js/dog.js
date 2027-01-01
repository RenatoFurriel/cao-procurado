// O shih tzu: corpo esculpido em ferramentas/preparar.py, com fios de pelo em camadas.
const furMats = [];
function furMesh(name, shells, density, comb) {
  const src = model(name), g = new T.InstancedBufferGeometry();
  g.setIndex(src.index); for (const k of ['position', 'normal', 'color', 'aLen']) g.setAttribute(k, src.attributes[k]);
  g.setAttribute('aShell', new T.InstancedBufferAttribute(Float32Array.from({ length: shells }, (_, i) => i / (shells - 1)), 1)); g.instanceCount = shells;
  const wind = { value: new T.Vector3() };
  const mat = bend(new T.MeshLambertMaterial({ vertexColors: true, alphaToCoverage: true }), 'fur', s => {
    Object.assign(s.uniforms, { uWind: wind, uDens: { value: density }, uComb: { value: new T.Vector3(...comb) } });
    s.vertexShader = `attribute float aLen; attribute float aShell; uniform vec3 uWind; uniform vec3 uComb;
      varying vec3 vBase; varying float vShell; varying float vRim; varying float vLen;\n` + s.vertexShader.replace('#include <begin_vertex>', `
      vec3 transformed = position; vBase = position; vShell = aShell; vLen = aLen;
      float k = aLen * aShell;
      vec3 flow = uComb + uWind; flow -= normal * dot(flow, normal) * 0.6;
      transformed += normal * k * (1.0 - 0.3 * aShell) + flow * k * aShell;
      vec3 vn = normalize(normalMatrix * normal), vv = normalize(-(modelViewMatrix * vec4(position, 1.0)).xyz);
      vRim = pow(1.0 - clamp(dot(vn, vv), 0.0, 1.0), 2.5) * (0.45 + 0.55 * clamp(vn.y + vn.x * 0.6, 0.0, 1.0));`);
    s.fragmentShader = `uniform float uDens; varying vec3 vBase; varying float vShell; varying float vRim; varying float vLen;
      float h3(vec3 p){ p = fract(p * 0.3183099 + vec3(.1,.2,.3)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }\n` +
      s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec3 q = vBase * uDens; q += 0.6 * sin(q.yzx * 0.71) + 0.4 * sin(q.zxy * 1.37);
      vec3 cell = floor(q); float r = h3(cell);
      vec3 ctr = 0.5 + 0.4 * (vec3(r, h3(cell + 7.0), h3(cell + 13.0)) - 0.5);
      float d = length(fract(q) - ctr), clump = h3(floor(vBase * uDens * 0.17 + 0.5 * sin(vBase.yzx * uDens * 0.11)));
      if (vShell > 0.01) {
        float t = 1.0 - vShell / (0.45 + 0.55 * r), rad = t * 0.5 + 0.17;
        diffuseColor.a = t <= 0.0 ? 0.0 : 1.0 - smoothstep(rad - 0.09, rad + 0.05, d);
        if (diffuseColor.a < 0.12) discard;
      }
      diffuseColor.rgb *= mix(mix(1.0, 0.42, smoothstep(0.004, 0.03, vLen)), 1.06, pow(vShell, 0.65)) * (0.84 + 0.2 * r + 0.14 * clump);`)
        .replace('#include <envmap_fragment>', `outgoingLight += diffuseColor.rgb * vec3(1.0, 0.74, 0.5) * vRim * (0.35 + vShell) * 1.15;\n#include <envmap_fragment>`);
  });
  const m = new T.Mesh(g, mat); m.frustumCulled = false; m.userData = { wind, shells, geo: g }; furMats.push(m);
  // sombra: só a pele projeta, os fios não precisam
  const sh = new T.Mesh(src, new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); sh.castShadow = true; m.add(sh);
  return m;
}

function makeDog() {
  const root = new T.Group(), rig = new T.Group(); root.add(rig); rig.scale.setScalar(1.22);
  const body = furMesh('dBody', 24, 92, [0, -.35, .75]); rig.add(body);
  const legs = [[-.125, -.27], [.125, -.27], [-.135, .33], [.135, .33]].map(([x, z]) => {
    const up = new T.Group(), low = new T.Group(); up.position.set(x, .385, z); low.position.y = -.17;
    up.add(furMesh('dUp', 11, 92, [0, -.7, .15]), low); low.add(furMesh('dLow', 11, 96, [0, -.6, 0])); rig.add(up); up.userData.low = low; return up;
  });
  const head = new T.Group(); head.position.set(0, .93, -.47); head.scale.setScalar(1.13); rig.add(head);
  head.add(furMesh('dHead', 30, 104, [0, -.75, .1]));
  const eyeM = std({ color: col('#1d0f08'), roughness: .03, envMapIntensity: 1.5 }), noseM = std({ color: col('#0d0a0a'), roughness: .34 }), spark = bend(new T.MeshBasicMaterial({ color: 0xfff4e6 }));
  const add = (geo, mat, p, s) => { const m = mesh(geo, mat, false); m.position.set(...p); m.scale.set(...s); head.add(m); return m; };
  const eyes = [-1, 1].map(s => add(ball(), eyeM, [s * .092, .006, -.168], [.038, .036, .034])), glints = [-1, 1].map(s => add(ball(), spark, [s * .092 + .011, .019, -.1985], [.0055, .0055, .003]));
  add(model('dNose'), noseM, [0, -.03, -.276], [1.05, 1.05, 1.05]);
  const tongue = add(ball(), std({ color: col('#d5707c'), roughness: .3 }), [0, -.128, -.24], [.026, .05, .012]); tongue.rotation.x = -.35;
  const ears = [-1, 1].map((s, i) => { const g = new T.Group(); g.position.set(s * .172, .095, .0); g.add(furMesh(i ? 'dEarR' : 'dEarL', 30, 84, [s * .1, -.9, .1])); head.add(g); return g; });
  const tail = new T.Group(); tail.position.set(0, .66, .42); const plume = furMesh('dTail', 24, 78, [0, -.95, .15]); tail.add(plume); rig.add(tail);

  const cg = new T.PlaneGeometry(.46, .82, 8, 14); cg.translate(0, -.41, 0); // a toalha azul da foto vira capa
  const cape = mesh(cg, std({ color: col('#1d5aa8'), emissive: col('#3f9bff'), emissiveIntensity: 0, roughness: 1, side: T.DoubleSide, normalMap: TEX.walk_n })); cape.position.set(0, .865, -.3); rig.add(cape); cape.userData.k = 0; const cape0 = cg.attributes.position.array.slice(0);
  const shadow = blob(.85, 1.35); root.add(shadow);
  const furs = [body, plume], D = { root, rig, head, tail, legs, ears, cape, shadow, phase: 0 };
  // cabeça e corpo perto da câmera pedem mais camadas do que na corrida
  D.detail = near => { for (const m of furMats) { const n = near ? m.userData.shells : Math.ceil(m.userData.shells * .5); if (m.userData.n !== n) { m.userData.n = n; const a = m.userData.geo.attributes.aShell; for (let i = 0; i < n; i++) a.array[i] = i / (n - 1); a.needsUpdate = true; m.userData.geo.instanceCount = n; } } };

  D.animate = (dt, s) => { // s: {mode, speed, y, ground, air, slide, lean, t}
    const t = s.t, run = s.mode === 'run', k = s.slide ? 1 : 0; D.phase += dt * (run ? 11 + s.speed * .28 : 0); const p = D.phase;
    const L = (o, key, v, r = 14) => { o[key] += (v - o[key]) * Math.min(1, dt * r); };
    if (run && !s.air && !k) { // galope: dianteiras juntas, traseiras juntas, coluna flexionando
      [[0, .0], [1, .45], [2, 2.8], [3, 3.2]].forEach(([i, f]) => { const a = Math.sin(p + f), c = Math.cos(p + f); legs[i].rotation.x = a * .85 + (i < 2 ? .1 : -.1); legs[i].userData.low.rotation.x = i < 2 ? -Math.max(0, c) * 1.15 : Math.max(0, c) * .55 - Math.max(0, -a) * .7; });
      rig.position.y = Math.abs(Math.sin(p * .5 + .6)) * .1; L(rig.rotation, 'x', Math.sin(p + .4) * .085, 30); body.rotation.x = Math.sin(p) * .03;
    } else {
      const f = s.air || k ? 1 : 0;
      legs.forEach((l, i) => { L(l.rotation, 'x', i < 2 ? f * 1.05 : -f * .95); L(l.userData.low.rotation, 'x', f ? (i < 2 ? (s.air && s.vy > 0 ? -.9 : -.1) : -.25) : 0); });
      L(rig.position, 'y', k ? -.34 : 0); L(rig.rotation, 'x', s.air ? clamp(s.vy * .035, -.3, .3) : 0);
    }
    L(rig.scale, 'y', k ? .95 : 1.22, 20);
    L(rig.rotation, 'z', -s.lean * .2); L(head.rotation, 'y', -s.lean * .35);
    const flap = run ? Math.sin(p) * .2 + .22 : Math.sin(t * 1.6) * .03; ears.forEach((e, i) => { const sd = i ? 1 : -1; L(e.rotation, 'z', sd * (flap + (s.air ? .75 - s.vy * .06 : 0)), 18); });
    tail.rotation.z = Math.sin(run ? p * .5 : t * 8) * (run ? .22 : .3); tail.rotation.x = run ? .12 : -.05;
    if (s.mode === 'menu') { head.rotation.z = Math.sin(t * .9) * .15; head.rotation.x = .1 + Math.sin(t * 1.7) * .025; body.scale.setScalar(1 + Math.sin(t * 5) * .006); }
    else { L(head.rotation, 'z', s.mode === 'dizzy' ? Math.sin(t * 9) * .3 : 0); L(head.rotation, 'x', k ? .2 : run ? -Math.sin(p + .4) * .06 : .08); }
    const blink = s.mode === 'dizzy' ? .2 : (t % 3.7 < .1 ? .08 : 1); eyes.forEach(e => e.scale.y = .036 * blink); glints.forEach(g => g.visible = blink === 1);
    tongue.scale.y = .05 + Math.sin(t * 12) * .006;
    const w = run ? .35 + s.speed * .012 : .03; furs.forEach(f => f.userData.wind.value.set(Math.sin(t * 7) * .12, run ? .25 : 0, w));
    if (cape.visible) { const a = cg.attributes.position.array; const u = cape.userData; u.k += ((s.power ? 1 : 0) - u.k) * Math.min(1, dt * 8); const amp = (run ? .07 : .012) + u.k * .03; for (let i = 0; i < a.length; i += 3) { const d = -cape0[i + 1], x = cape0[i]; a[i + 2] = Math.sin(d * 9 - t * (run ? 16 : 3) + x * 3) * amp * d - x * x * (1.1 - d * .5); a[i] = x * (1 + d * (.2 + u.k * .5)); a[i + 1] = -d * (.72 + u.k * .5); }
      cape.material.emissiveIntensity = u.k * .22; cg.attributes.position.needsUpdate = true; cg.computeVertexNormals(); cape.rotation.x = -(Math.PI / 2 - .1) + (run ? .04 : 0); }
    shadow.position.y = .014 + s.ground - s.y; const sh = clamp(1 - (s.y - s.ground) * .22, .4, 1); shadow.scale.set(sh, sh, 1);
  };
  return D;
}
