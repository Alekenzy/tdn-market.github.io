/* Конструктор района: дома растут этажами, оптика тянется от узла связи, камеры, Wi-Fi и домофоны по параметрам. */
(() => {
  'use strict';
  const stage = document.getElementById('buildStage');
  if (!stage || !window.K || !window.D) return;
  if (!K.ok) { stage.classList.add('no3d'); return; }
  const canvas = document.getElementById('buildCanvas');
  const layer = document.getElementById('buildLabels');
  const UI = window.UI || {}, D = window.D, C = K.C, PL = D.PLOT;
  const rnd = K.rng(77);

  const renderer = K.renderer(canvas, { alpha: true, shadows: true, exposure: 1.05 });
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  scene.environment = K.env(renderer, { rim: 1.6 });
  scene.add(new THREE.HemisphereLight(0x2d403e, 0x050707, 0.95));
  const key = new THREE.DirectionalLight(0xe6f0ff, 0.95);
  key.position.set(-30, 70, 40);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55, near: 1, far: 220 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  scene.add(key);
  const rimL = new THREE.DirectionalLight(C.mint, 0.5);
  rimL.position.set(40, 25, -60);
  scene.add(rimL);
  const cam = new THREE.OrthographicCamera(-50, 50, 30, -30, 1, 1000);
  const DIR = new THREE.Vector3(1, 0.95, 1.2).normalize();
  cam.position.copy(DIR).multiplyScalar(260);
  cam.lookAt(0, 0, 0);

  // ---------- участок ----------
  const GW = 80, GD = 54, s = 25.6;
  const gtex = K.tex(2048, 1382, (g, w, h) => {
    const X = (x) => (x + 40) * s, Z = (z) => (z + 27) * s;
    g.fillStyle = '#0a0e0e'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(7,208,178,.05)'; g.lineWidth = 1;
    for (let x = -40; x <= 40; x += 2) { g.beginPath(); g.moveTo(X(x), 0); g.lineTo(X(x), h); g.stroke(); }
    for (let z = -27; z <= 27; z += 2) { g.beginPath(); g.moveTo(0, Z(z)); g.lineTo(w, Z(z)); g.stroke(); }
    g.fillStyle = 'rgba(14,24,21,.95)'; g.fillRect(X(PL.x0), Z(PL.z0), (PL.x1 - PL.x0) * s, (15.2 - PL.z0) * s);
    g.setLineDash([0.8 * s, 0.6 * s]); g.strokeStyle = 'rgba(7,208,178,.55)'; g.lineWidth = 0.12 * s;
    g.strokeRect(X(PL.x0), Z(PL.z0), (PL.x1 - PL.x0) * s, (15.2 - PL.z0) * s);
    g.setLineDash([]);
    g.fillStyle = '#141a1a'; g.fillRect(0, Z(15.2), w, 0.35 * s); g.fillRect(0, Z(19.5), w, 0.45 * s);
    g.fillStyle = '#070909'; g.fillRect(0, Z(15.55), w, 3.95 * s);
    g.strokeStyle = 'rgba(220,230,226,.2)'; g.lineWidth = 0.12 * s; g.setLineDash([1.4 * s, 1.4 * s]);
    g.beginPath(); g.moveTo(0, Z(17.5)); g.lineTo(w, Z(17.5)); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#121818'; g.fillRect(X(-39.5), Z(20.2), 11 * s, 6.3 * s);
    g.fillStyle = 'rgba(7,208,178,.75)'; g.font = '600 ' + Math.round(0.95 * s) + 'px "JetBrains Mono", ui-monospace, monospace';
    g.fillText('Участок 144 × 78 м', X(PL.x0) + 0.4 * s, Z(PL.z0) - 0.5 * s);
    g.fillText('Подъездная дорога', X(10), Z(19.2) - 0.25 * s);
  }, { aniso: 8 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(GW, GD).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: gtex, roughness: 0.95 }));
  ground.receiveShadow = true;
  scene.add(ground);
  scene.add(new THREE.Mesh(K.box(GW, 2.4, GD, 0, -1.22, 0), new THREE.MeshStandardMaterial({ color: 0x0a0e0e, roughness: 0.5, metalness: 0.4 })));
  const rimMat = K.tubeMat({ core: 0.55, opacity: 0.8, pow: 0.6, pulse: 1.2, speed: 7, gap: 40 });
  scene.add(K.tube([[-40, 0.04, -27], [40, 0.04, -27], [40, 0.04, 27], [-40, 0.04, 27], [-40, 0.04, -27]], 0.12, rimMat));
  const tubeMats = [rimMat];

  // ---------- этажи: полоса окон 4 × 4, разный рисунок по этажам ----------
  const lit = [];
  for (let i = 0; i < 16; i++) lit.push(rnd() < 0.34 ? (rnd() < 0.3 ? 'm' : 'w') : '');
  const drawFloors = (emi) => (g) => {
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      const x0 = c * 128, y0 = r * 64, L = lit[r * 4 + c];
      if (emi) {
        g.fillStyle = '#000'; g.fillRect(x0, y0, 128, 64);
        if (L) { g.fillStyle = L === 'm' ? 'rgba(7,208,178,.95)' : 'rgba(255,196,130,.85)'; g.fillRect(x0 + 22, y0 + 16, 84, 34); }
      } else {
        g.fillStyle = '#1d2424'; g.fillRect(x0, y0, 128, 64);
        g.fillStyle = '#0b1112'; g.fillRect(x0 + 22, y0 + 16, 84, 34);
        g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(x0 + 22, y0 + 16, 84, 3);
        g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(x0, y0 + 59, 128, 5);
      }
    }
  };
  const floorMap = K.tex(512, 256, drawFloors(false), { repeat: true });
  const floorEmi = K.tex(512, 256, drawFloors(true), { repeat: true });
  const slabMat = new THREE.MeshStandardMaterial({ map: floorMap, emissiveMap: floorEmi, emissive: 0xffffff, emissiveIntensity: 1, roughness: 0.7, metalness: 0.2 });
  slabMat.onBeforeCompile = (sh) => { sh.vertexShader = 'attribute float aSeed;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_UV\nvUv.y += aSeed;\n#endif'); };
  slabMat.customProgramCacheKey = () => 'seed';
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x182020, roughness: 0.8, metalness: 0.2 });
  const panMat = new THREE.MeshStandardMaterial({ map: K.panelTex(), emissiveMap: K.panelTex(), emissive: 0xffffff, emissiveIntensity: 0.8, roughness: 0.4, metalness: 0.2 });
  const glowMat = new THREE.MeshBasicMaterial({ color: C.mint, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const slabGeo = (w, h, d) => {
    const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
    for (let f = 0; f < 6; f++) { const fw = f < 2 ? d : w; for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, (uv.getX(i) * fw) / 6.4, uv.getY(i) * 0.25); } }
    return g;
  };
  const prismGeo = (w, d) => {
    const g = new THREE.CylinderGeometry(1, 1, w + 0.6, 3, 1).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2);
    g.scale(1, 1.2, (d + 0.6) / 1.732);
    g.translate(0, 0.6, 0);
    const n = g.toNonIndexed();
    n.computeVertexNormals();
    return n;
  };
  const boxUV = (w, h, d, x, y, z, su, sv, rx) => {
    const g = K.box(w, h, d, x, y, z, rx || 0), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
    return g;
  };

  let T = null;
  const makeType = (type) => {
    if (T) [T.slabs, T.roof, T.pan, T.glow].forEach((m) => { scene.remove(m); m.geometry.dispose(); m.dispose && m.dispose(); });
    const t = D.TYPES[type], maxN = t.maxB * t.maxF;
    const g = slabGeo(t.w, t.fh, t.d);
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(maxN), 1));
    const slabs = new THREE.InstancedMesh(g, slabMat, maxN);
    slabs.castShadow = slabs.receiveShadow = true;
    slabs.count = 0;
    const cot = type === 'cot';
    const roof = new THREE.InstancedMesh(cot ? prismGeo(t.w, t.d) : K.box(t.w + 0.3, 0.35, t.d + 0.3, 0, 0.175, 0), roofMat, t.maxB);
    roof.castShadow = true;
    roof.count = 0;
    const half = (t.d + 0.6) / 2, ang = Math.atan(1.8 / half), sl = Math.hypot(half, 1.8);
    const panG = cot
      ? boxUV(t.w * 0.72, 0.08, sl * 0.62, 0, 0.9 + Math.cos(ang) * 0.07, half / 2 + Math.sin(ang) * 0.07, (t.w * 0.72) / 7.2, (sl * 0.62) / 7.2, ang)
      : boxUV(t.w * 0.76, 0.12, t.d * 0.7, 0, 0.42, 0, (t.w * 0.76) / 7.2, (t.d * 0.7) / 7.2);
    const pan = new THREE.InstancedMesh(panG, panMat, t.maxB);
    pan.count = 0;
    const glow = new THREE.InstancedMesh(new THREE.BoxGeometry(t.w + 0.5, 1, t.d + 0.5), glowMat, t.maxB);
    glow.count = 0;
    scene.add(slabs, roof, pan, glow);
    T = { type, t, slabs, roof, pan, glow };
  };

  // ---------- узел связи и серверная ----------
  const steelD = new THREE.MeshStandardMaterial({ color: 0x2a3234, roughness: 0.5, metalness: 0.6 });
  const hut = new THREE.Mesh(K.box(3.4, 2.6, 3, PL.node.x, 1.3, PL.node.z), steelD);
  hut.castShadow = true;
  scene.add(hut);
  scene.add(new THREE.Mesh(K.box(2.4, 0.16, 0.06, PL.node.x, 2.1, PL.node.z + 1.53), new THREE.MeshBasicMaterial({ color: C.mint, toneMapped: false })));
  const rackTex = K.tex(256, 128, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#07d0b2'; for (let x = 18; x < w; x += 36) for (let y = 14; y < h - 10; y += 12) g.fillRect(x, y, 22, 3); });
  const module = new THREE.Mesh(K.box(4.6, 3.6, 4.2, 0, 1.8, 0), new THREE.MeshStandardMaterial({ color: 0x111818, roughness: 0.45, metalness: 0.6, emissive: 0xffffff, emissiveMap: rackTex, emissiveIntensity: 1 }));
  module.position.set(-36.6, 0, 22.8);
  module.castShadow = true;
  module.scale.set(1, 0.001, 1);
  scene.add(module);
  let modK = 0, modGoal = 0;

  // ---------- камеры, Wi-Fi, домофоны (инстансы) ----------
  const coneGeo = new THREE.ConeGeometry(1.5, 3.4, 18, 1, true).translate(0, -1.7, 0);
  const coneMat = new THREE.MeshBasicMaterial({ color: C.copper, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const cones = new THREE.InstancedMesh(coneGeo, coneMat, 80);
  cones.count = 0;
  const camPts = new Float32Array(80 * 3);
  const camGeo = new THREE.BufferGeometry();
  camGeo.setAttribute('position', new THREE.BufferAttribute(camPts, 3));
  const camDotMat = new THREE.PointsMaterial({ map: K.glowTex(), color: C.copper, size: 12, sizeAttenuation: false, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const camDots = new THREE.Points(camGeo, camDotMat);
  camDots.frustumCulled = false;
  const poles = new THREE.Mesh(K.merge([-30, -18, -6, 6, 18, 30].map((x) => new THREE.CylinderGeometry(0.12, 0.12, 4.6, 6).translate(x, 2.3, 15)), ), steelD);
  const domeMat = new THREE.MeshBasicMaterial({ color: C.mint, wireframe: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const domes = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 18, 6, 0, Math.PI * 2, 0, Math.PI / 2), domeMat, 30);
  domes.count = 0;
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const rings = new THREE.InstancedMesh(new THREE.RingGeometry(0.9, 1, 40).rotateX(-Math.PI / 2), ringMat, 30);
  rings.count = 0;
  const icMat = new THREE.MeshBasicMaterial({ color: C.mint, transparent: true, opacity: 0, toneMapped: false });
  const icoms = new THREE.InstancedMesh(new THREE.BoxGeometry(0.7, 1.1, 0.08), icMat, 80);
  icoms.count = 0;
  scene.add(cones, camDots, poles, domes, rings, icoms);
  const fade = { cams: 0, wifi: 0, ic: 0 }, fadeGoal = { cams: 0, wifi: 0, ic: 0 };
  let wifiPos = [];

  // ---------- подписи ----------
  const labels = layer ? new K.Labels(layer, cam) : null;
  const lblNode = labels && labels.add('<b>Узел связи</b><small>OLT, кросс, ИБП</small>', (v) => v.set(PL.node.x, 3.4, PL.node.z));
  const lblSrv = labels && labels.add('<b>Серверная</b><small>2 × NLS R2</small>', (v) => v.set(-36.6, 4.4, 22.8));

  // ---------- оптика ----------
  let fib = null;
  const mergedFiber = (paths, o) => {
    const grp = new THREE.Group();
    grp.userData.mats = [];
    if (!paths.length) return grp;
    const parts = paths.map((pts) => {
      const path = new THREE.CurvePath();
      for (let i = 0; i < pts.length - 1; i++) path.add(new THREE.LineCurve3(new THREE.Vector3(...pts[i]), new THREE.Vector3(...pts[i + 1])));
      return { path, len: path.getLength() };
    });
    const len = parts.reduce((a, p) => a + p.len, 0) / parts.length;
    const mk = (r, mo) => {
      const mat = K.tubeMat(Object.assign({ speed: o.speed || 9, gap: o.gap || 12, progress: 0 }, mo));
      mat.uniforms.uLen.value = len;
      const m = new THREE.Mesh(K.merge(parts.map((p) => new THREE.TubeGeometry(p.path, Math.max(4, Math.ceil(p.len * 1.4)), r, 6, false))), mat);
      m.renderOrder = 3;
      grp.userData.mats.push(mat);
      return m;
    };
    grp.add(mk(o.r * 5, { core: 0.15, opacity: 0.9, pow: 1.6, pulse: 2 }), mk(o.r, { core: 0.95, pow: 0.4, pulse: 1.2 }));
    return grp;
  };
  const disposeG = (g) => { if (!g) return; scene.remove(g); g.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); };
  const setP = (g, v) => { if (g) for (const m of g.userData.mats) m.uniforms.uProgress.value = v; };

  // ---------- состояние ----------
  let bs = [], layoutKey = '', clock = 0, fiberT = 99, fiberWait = false, panelsOn = false, ghost = null, ghostA = 0, hMax = 10;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), down = new THREE.Vector3(0, -1, 0);
  const col = new THREE.Color();

  const placeCam = (i, x, y, z, tx, tz) => {
    v1.set(x, y, z);
    v2.set(tx - x, -y, tz - z).normalize();
    q.setFromUnitVectors(down, v2);
    m4.compose(v1, q, one);
    cones.setMatrixAt(i, m4);
    camPts.set([x, y, z], i * 3);
  };

  function update(p) {
    if (!p || !D.TYPES[p.type]) return;
    const L = D.layout(p), t = D.TYPES[p.type];
    const same = T && T.type === p.type;
    if (!same) makeType(p.type);
    const old = same ? bs : [];
    const keyL = p.type + ':' + L.b;
    bs = L.bs.map((b, i) => ({ x: b.x, z: b.z, f: b.f, row: b.row, cur: K.reduced ? b.f : old[i] ? old[i].cur : 0, delay: old[i] ? 0 : (i - old.length) * 0.08 }));
    clock = 0;
    hMax = Math.max(8, L.f * t.fh + (p.type === 'cot' ? 2 : 1), p.server ? 4 : 0);

    // плановый объём домов — пунктир, пока дома растут
    if (ghost) { scene.remove(ghost); ghost.geometry.dispose(); }
    const pos = [];
    bs.forEach((b) => {
      const e = new THREE.EdgesGeometry(new THREE.BoxGeometry(t.w, b.f * t.fh, t.d)).translate(b.x, (b.f * t.fh) / 2, b.z);
      pos.push(...e.attributes.position.array);
      e.dispose();
    });
    const gg = new THREE.BufferGeometry();
    gg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    ghost = new THREE.LineSegments(gg, new THREE.LineDashedMaterial({ color: C.mint, dashSize: 0.6, gapSize: 0.5, transparent: true, opacity: ghostA, toneMapped: false }));
    ghost.computeLineDistances();
    scene.add(ghost);

    // оптика: магистраль от узла, ветки к домам, стояки по фасадам
    const relaunch = keyL !== layoutKey;
    layoutKey = keyL;
    const keepP = relaunch ? 0 : fib ? fib.userData.prog : 1;
    disposeG(fib);
    const Y = 0.3, P3 = (pts) => pts.map(([x, z]) => [x, Y, z]);
    fib = new THREE.Group();
    const trunk = mergedFiber([P3(L.trunk)], { r: 0.18, speed: 11, gap: 14 });
    const branches = mergedFiber(L.branches.map(P3), { r: 0.13, speed: 8, gap: 10 });
    const risers = p.type === 'cot' ? mergedFiber([], {}) : mergedFiber(bs.map((b) => [[b.x + t.w * 0.3, Y, b.z + t.d / 2 + 0.12], [b.x + t.w * 0.3, b.f * t.fh * 0.96, b.z + t.d / 2 + 0.12]]), { r: 0.09, speed: 7, gap: 9 });
    fib.add(trunk, branches, risers);
    fib.userData = { trunk, branches, risers, prog: keepP };
    [trunk, branches, risers].forEach((g) => g.userData.mats.forEach((m) => tubeMats.push(m)));
    scene.add(fib);
    if (relaunch) { fiberT = 0; fiberWait = true; panelsOn = false; }
    applyFiber();

    // камеры
    let n = 0;
    if (p.video) {
      bs.forEach((b) => {
        const hx = t.w / 2 + 0.2, hz = t.d / 2 + 0.2, y = p.type === 'cot' ? 2.4 : 3.4;
        const corners = p.type === 'cot' ? [[1, 1]] : [[1, 1], [-1, 1], [1, -1], [-1, -1]];
        corners.forEach(([sx, sz]) => { if (n < 74) placeCam(n++, b.x + sx * hx, y, b.z + sz * hz, b.x + sx * (hx + 3.4), b.z + sz * (hz + 3.4)); });
      });
      [-30, -18, -6, 6, 18, 30].forEach((x) => placeCam(n++, x, 4.5, 15.1, x + 1.5, 18.5));
    }
    cones.count = n;
    cones.instanceMatrix.needsUpdate = true;
    camGeo.setDrawRange(0, n);
    camGeo.attributes.position.needsUpdate = true;
    poles.visible = !!p.video;

    // Wi-Fi
    wifiPos = [];
    if (p.wifi) {
      const r = p.type === 'cot' ? 2.8 : 3.6;
      bs.forEach((b, i) => { if (p.type !== 'cot' || i % 3 === 0) wifiPos.push([b.x, b.z + t.d / 2 + 2.6, r]); });
      wifiPos.push([-20, 17.5, 3.2], [20, 17.5, 3.2]);
    }
    domes.count = wifiPos.length;
    wifiPos.forEach(([x, z, r], i) => { m4.makeScale(r, r * 0.6, r).setPosition(x, 0.1, z); domes.setMatrixAt(i, m4); });
    domes.instanceMatrix.needsUpdate = true;
    rings.count = wifiPos.length;

    // домофоны у подъездов
    let k = 0;
    if (p.intercom) bs.forEach((b) => {
      const ne = p.type === 'cot' ? 1 : Math.max(1, Math.round((p.a || 1) / 4));
      for (let e = 0; e < ne && k < 80; e++) {
        const x = b.x + (e - (ne - 1) / 2) * (t.w / (ne + 0.5));
        m4.makeTranslation(x, 0.75, b.z + t.d / 2 + 0.06);
        icoms.setMatrixAt(k++, m4);
      }
    });
    icoms.count = k;
    icoms.instanceMatrix.needsUpdate = true;
    fadeGoal.cams = p.video ? 1 : 0; fadeGoal.wifi = p.wifi ? 1 : 0; fadeGoal.ic = p.intercom ? 1 : 0;
    if (!p.video) fade.cams = 0;
    modGoal = p.server ? 1 : 0;
    // серверная стоит в узле связи: одна подпись вместо двух наложенных
    if (lblSrv) lblSrv.on = false;
    if (lblNode) lblNode.w = 0;
    if (lblNode) lblNode.el.firstChild.innerHTML = p.server ? '<b>Узел связи и серверная</b><small>OLT, кросс, ИБП · 2 × NLS R2</small>' : '<b>Узел связи</b><small>OLT, кросс, ИБП</small>';
    writeB();
  }

  function applyFiber() {
    if (!fib) return;
    const u = fib.userData;
    const pt = K.reduced ? 1 : K.seg(fiberT, 0, 0.6), pb = K.reduced ? 1 : K.seg(fiberT, 0.45, 1.3), pr = K.reduced ? 1 : K.seg(fiberT, 1.1, 1.8);
    setP(u.trunk, pt); setP(u.branches, pb); setP(u.risers, pr);
    u.prog = pr;
  }

  function writeB() {
    if (!T) return;
    const { t, slabs, roof, pan, glow } = T;
    const seed = slabs.geometry.attributes.aSeed;
    let n = 0, gN = 0;
    bs.forEach((b, i) => {
      const full = Math.floor(b.cur + 1e-4), frac = b.cur - full;
      for (let k = 0; k < full; k++) {
        m4.makeTranslation(b.x, k * t.fh + t.fh / 2, b.z);
        slabs.setMatrixAt(n, m4);
        seed.setX(n, ((i * 7 + k * 3) % 4) * 0.25);
        n++;
      }
      const top = full * t.fh, rh = t.fh * frac;
      m4.makeTranslation(b.x, top + rh, b.z);
      roof.setMatrixAt(i, m4);
      pan.setMatrixAt(i, m4);
      if (frac > 0.02) { m4.makeScale(1, rh, 1).setPosition(b.x, top + rh / 2, b.z); glow.setMatrixAt(gN++, m4); }
    });
    slabs.count = n; slabs.instanceMatrix.needsUpdate = true; seed.needsUpdate = true;
    roof.count = bs.length; roof.instanceMatrix.needsUpdate = true;
    pan.count = panelsOn ? bs.length : 0; pan.instanceMatrix.needsUpdate = true;
    glow.count = gN; glow.instanceMatrix.needsUpdate = true;
  }

  // ---------- кадр под размер сцены ----------
  let W = 1, H = 1;
  const corners = [];
  for (let i = 0; i < 8; i++) corners.push(new THREE.Vector3());
  const fitGoal = () => {
    cam.updateMatrixWorld();
    const inv = cam.matrixWorldInverse;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, i = 0;
    for (const x of [-40, 40]) for (const y of [-2.4, hMax]) for (const z of [-27, 27]) {
      const v = corners[i++].set(x, y, z).applyMatrix4(inv);
      x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
    }
    let w = (x1 - x0) * 1.04, h = (y1 - y0) * 1.08;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, a = W / H;
    if (w / h < a) w = h * a; else h = w / a;
    return [cx - w / 2, cx + w / 2, cy + h / 2, cy - h / 2];
  };
  let fitted = false;
  K.watchSize(stage, (w, h) => { W = w; H = h; K.fit(renderer, w, h); fitted = false; });

  let controls = null;
  if (!K.coarse && THREE.OrbitControls) {
    controls = new THREE.OrbitControls(cam, canvas);
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.rotateSpeed = 0.45;
    const az = Math.atan2(DIR.x, DIR.z), po = Math.acos(DIR.y);
    controls.minAzimuthAngle = az - 0.6; controls.maxAzimuthAngle = az + 0.6;
    controls.minPolarAngle = po - 0.3; controls.maxPolarAngle = Math.min(po + 0.2, 1.3);
    controls.update();
  }

  const tick = (dt, t) => {
    clock += dt;
    const rate = T && T.type === 'cot' ? 3.2 : 11;
    let moving = false;
    for (const b of bs) {
      if (clock < b.delay) { moving = true; continue; }
      if (b.cur < b.f) { b.cur = K.reduced ? b.f : Math.min(b.f, b.cur + dt * rate); moving = true; }
      else if (b.cur > b.f) { b.cur = K.reduced ? b.f : Math.max(b.f, b.cur - dt * 20); moving = true; }
    }
    if (moving) writeB();
    if (!moving && fiberWait) fiberWait = false;
    if (!fiberWait && fiberT < 2) {
      fiberT += dt;
      applyFiber();
      if (fiberT >= 1.8 && !panelsOn) { panelsOn = true; writeB(); }
    } else if (K.reduced && !panelsOn) { panelsOn = true; writeB(); }
    ghostA += ((moving ? 0.5 : 0.1) - ghostA) * Math.min(1, dt * 4);
    if (ghost) ghost.material.opacity = ghostA;
    glowMat.opacity = 0.35 + 0.2 * Math.sin(t * 8);

    for (const k of ['cams', 'wifi', 'ic']) fade[k] += (fadeGoal[k] - fade[k]) * Math.min(1, dt * 3);
    const fCam = fade.cams * (panelsOn ? 1 : 0.4);
    coneMat.opacity = 0.14 * fCam; camDotMat.opacity = fCam;
    domeMat.opacity = 0.16 * fade.wifi; icMat.opacity = fade.ic;
    wifiPos.forEach(([x, z, r], i) => {
      const ph = K.reduced ? 0.5 : (t * 0.45 + i * 0.23) % 1;
      m4.makeScale(r * ph + 0.01, 1, r * ph + 0.01).setPosition(x, 0.12, z);
      rings.setMatrixAt(i, m4);
      rings.setColorAt(i, col.set(C.mint).multiplyScalar((1 - ph) * 0.7 * fade.wifi));
    });
    if (wifiPos.length) { rings.instanceMatrix.needsUpdate = true; if (rings.instanceColor) rings.instanceColor.needsUpdate = true; }

    modK += (modGoal - modK) * Math.min(1, dt * (K.reduced ? 60 : 3));
    module.scale.y = Math.max(0.001, modK);
    module.visible = modK > 0.01;

    const tt = K.reduced ? 0 : t;
    for (let i = tubeMats.length - 1; i >= 0; i--) {
      const m = tubeMats[i];
      if (!m.uniforms) { tubeMats.splice(i, 1); continue; }
      m.uniforms.uTime.value = tt;
    }

    if (controls) controls.update();
    const g = fitGoal(), k = fitted ? Math.min(1, dt * 4) : 1;
    cam.left += (g[0] - cam.left) * k; cam.right += (g[1] - cam.right) * k; cam.top += (g[2] - cam.top) * k; cam.bottom += (g[3] - cam.bottom) * k;
    cam.updateProjectionMatrix();
    fitted = true;
    renderer.render(scene, cam);
    if (labels) labels.update(W, H);
  };
  K.addScene({ el: stage, tick });

  // список материалов трасс чистим от удалённых
  const prune = () => { const live = new Set(); scene.traverse((o) => { if (o.material && o.material.uniforms && o.material.uniforms.uTime) live.add(o.material); }); for (let i = tubeMats.length - 1; i >= 0; i--) if (!live.has(tubeMats[i])) tubeMats.splice(i, 1); };
  const run = (p) => { update(p); prune(); };
  window.DIST = { update: run };
  if (UI.on) UI.on('district', run);
  run((UI.state && UI.state.district) || { type: 'res', b: 6, f: 12, a: 6, video: true, intercom: true, wifi: false, server: false });
})();
