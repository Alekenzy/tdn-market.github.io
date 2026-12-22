/* Разборка сервера NLS R2: прокрутка двигает детали по шагам, камера ведёт по узлам.
   На широком экране с мышью шаги идут от прокрутки, на телефоне и при «меньше движения» — кнопками. */
(() => {
  'use strict';
  const sec = document.getElementById('teardown');
  const stage = document.getElementById('tdStage');
  const track = document.getElementById('tdTrack');
  const viewEl = document.getElementById('tdView') || stage;
  if (!sec || !stage || !track || !window.K || !window.D) return;
  const UI = window.UI || {}, D = window.D;
  const RG = [[0.06, 0.18], [0.18, 0.26], [0.26, 0.36], [0.36, 0.45], [0.45, 0.53], [0.53, 0.65], [0.65, 0.75], [0.75, 0.82], [0.82, 0.92]];
  const mq = matchMedia('(min-width: 1000px) and (pointer: fine)');
  let pinned = false;
  const setPinned = () => { pinned = !!(K.ok && mq.matches && !K.reduced); sec.classList.toggle('pinned', pinned); };
  setPinned();
  if (mq.addEventListener) mq.addEventListener('change', setPinned);

  let step = -2, p = 0, pGoal = 0;
  const stepOf = (v) => { let s = -1; RG.forEach((r, i) => { if (v >= r[0] - 1e-4) s = i; }); return s; };
  const prog = document.querySelector('#tdProg i');
  const setStep = (i) => { if (i === step) return; step = i; if (UI.setStep) UI.setStep(i); };
  const goalFor = (i) => (i < 0 ? 0 : i === RG.length - 1 ? 1 : RG[i][1]);
  const go = (i) => {
    i = K.clamp(i, -1, RG.length - 1);
    if (pinned) {
      const r = track.getBoundingClientRect(), span = track.offsetHeight - innerHeight;
      const target = i < 0 ? 0 : RG[i][0] + (RG[i][1] - RG[i][0]) * 0.92;
      window.scrollTo({ top: window.scrollY + r.top + span * target + 2, behavior: K.reduced ? 'auto' : 'smooth' });
    } else { pGoal = goalFor(i); setStep(i); }
  };
  window.TD = { go, step: (d) => go((step < -1 ? -1 : step) + d), mode: () => {} };
  setStep(-1);

  if (!K.ok) { stage.classList.add('no3d'); return; }
  const canvas = document.getElementById('tdCanvas');
  const C = K.C;
  const renderer = K.renderer(canvas, { alpha: true, shadows: !K.coarse, exposure: 1.0 });
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  // Нейтральная фотостудия: белые софтбоксы в отражениях, без цветных источников (Р-11: мягкий свет без бликов)
  scene.environment = K.studioEnv ? K.studioEnv(renderer) : K.env(renderer, { rim: 2.4, key: 6, fill: 2.4, top: 4 });
  const cam = new THREE.PerspectiveCamera(28, 1, 1, 2000);
  const key = new THREE.DirectionalLight(0xfff6ee, 1.35);
  key.position.set(-60, 120, 80);
  key.castShadow = !K.coarse;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 10, far: 400 });
  key.shadow.bias = -0.0003;
  key.shadow.normalBias = 0.03;
  scene.add(key);
  const rimL = new THREE.DirectionalLight(0xffffff, 0.75); rimL.position.set(40, 30, -90); scene.add(rimL);
  const fillL = new THREE.DirectionalLight(0xe2eaff, 0.3); fillL.position.set(90, 20, 30); scene.add(fillL);
  scene.add(new THREE.HemisphereLight(0x2c2f31, 0x080909, 0.45));

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(500, 500).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.5 }));
  floor.receiveShadow = true;
  floor.position.y = -0.02;
  scene.add(floor);
  // Пятно студийного света на полу и мягкая контактная тень под корпусом
  const radial = (stops) => K.tex(256, 256, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    stops.forEach(([o, c]) => gr.addColorStop(o, c));
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(240, 240).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: radial([[0, 'rgba(255,255,255,.075)'], [0.45, 'rgba(255,255,255,.03)'], [1, 'rgba(255,255,255,0)']]), transparent: true, depthWrite: false, toneMapped: false }));
  pool.position.y = -0.06;
  scene.add(pool);
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(62, 96).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: radial([[0, 'rgba(0,0,0,.55)'], [0.55, 'rgba(0,0,0,.32)'], [1, 'rgba(0,0,0,0)']]), transparent: true, depthWrite: false }));
  contact.position.y = -0.01;
  scene.add(contact);
  const grid = new THREE.GridHelper(260, 52, 0x3a3f41, 0x1e2223);
  grid.material.transparent = true;
  grid.material.opacity = 0.1;
  grid.position.y = -0.04;
  scene.add(grid);
  const setGrid = (blue) => {
    const cols = grid.geometry.attributes.color, a = new THREE.Color(blue ? C.mint : 0x3a3f41), b = new THREE.Color(blue ? 0x1f2a29 : 0x1e2223);
    for (let i = 0; i < cols.count; i++) { const c = Math.floor(i / 4) === 26 ? a : b; cols.setXYZ(i, c.r, c.g, c.b); }
    cols.needsUpdate = true;
    grid.material.opacity = blue ? 0.38 : 0.1;
    pool.visible = contact.visible = !blue;
  };

  const srv = M.server();
  scene.add(srv.group);
  const P = srv.P;

  // магнитный лоток для винтов
  const tray = new THREE.Group();
  const mtl = M.mt || {}, pick = (n, f) => (mtl[n] ? mtl[n]() : f);
  tray.add(M.mesh(K.box(7.4, 0.35, 11.4, 0, 0.17, 0), pick('powder', new THREE.MeshStandardMaterial({ color: 0x1a1b1d, roughness: 0.6 }))));
  tray.add(M.mesh(K.merge([K.box(7.4, 0.5, 0.25, 0, 0.45, 5.6), K.box(7.4, 0.5, 0.25, 0, 0.45, -5.6), K.box(0.25, 0.5, 11.4, 3.6, 0.45, 0), K.box(0.25, 0.5, 11.4, -3.6, 0.45, 0)]), pick('zinc', new THREE.MeshStandardMaterial({ color: 0x9da2a6, roughness: 0.45, metalness: 0.85 }))));
  tray.add(M.mesh(K.box(6.9, 0.04, 10.9, 0, 0.37, 0), pick('rubber', new THREE.MeshStandardMaterial({ color: 0x111213, roughness: 0.9 })), false));
  tray.position.set(31, 0, 6);
  srv.group.add(tray);
  const trayPos = P.screws.map((_, k) => new THREE.Vector3(31 + (k % 2 ? 1.6 : -1.6), 0.95, 6 + (Math.floor(k / 2) - 1.5) * 2.5));

  // исходные положения деталей
  const base = new Map();
  const remember = (o) => base.set(o, o.position.clone());
  [...P.screws, P.lid, ...P.drives, ...P.fans, ...P.psus, ...P.heatsinks, ...P.cpus, ...P.dimms, P.nic, P.board].forEach(remember);
  P.heatsinks.forEach((h) => h.userData.screws.forEach(remember));
  const B = (o) => base.get(o);
  const rot0 = new Map();
  [...P.drives, ...P.fans, ...P.psus, ...P.heatsinks, ...P.cpus, ...P.dimms, P.nic, P.board].forEach((o) => rot0.set(o, o.rotation.clone()));
  // Наклон детали по дуге: в начале и в конце хода ноль, в середине — лёгкий крен, как при снятии руками
  const tilt = (o, x, y, z) => { const r = rot0.get(o); o.rotation.set(r.x + x, r.y + y, r.z + z); };
  const arc = (t) => Math.sin(t * Math.PI);
  const E = K.ease.inOut;
  const mintC = new THREE.Color(C.mint), offC = new THREE.Color(0x0c1414);
  const shroudO = P.shroud ? P.shroud.material.opacity : 0;

  const pose = (v) => {
    const s = (i) => K.seg(v, RG[i][0], RG[i][1]);
    const t0 = s(0);
    P.screws.forEach((sc, k) => {
      const b = B(sc), ti = K.seg(t0, k * 0.06, k * 0.06 + 0.52), un = K.seg(ti, 0, 0.5), mv = E(K.seg(ti, 0.5, 1)), tp = trayPos[k];
      sc.rotation.set((Math.PI / 2) * mv, -un * Math.PI * 10, 0);
      sc.position.set(K.lerp(b.x, tp.x, mv), K.lerp(b.y + un * 1.1, tp.y, mv) + Math.sin(mv * Math.PI) * 7, K.lerp(b.z, tp.z, mv));
    });
    const t1 = s(1), sl = E(K.seg(t1, 0, 0.3)), up = E(K.seg(t1, 0.3, 1)), lb = B(P.lid);
    P.lid.position.set(lb.x, lb.y + up * 34, lb.z - sl * 1.5);
    const lo = 1 - K.seg(t1, 0.45, 1);
    P.lidMats.forEach((m) => { m.opacity = lo; m.depthWrite = lo > 0.98; });
    P.lid.visible = lo > 0.02;
    if (P.shroud) {
      const su = E(K.seg(t1, 0.55, 1)), so = 1 - K.seg(t1, 0.72, 1);
      P.shroud.position.y = su * 22;
      if (!bp) P.shroud.material.opacity = shroudO * so;
      P.shroud.visible = !bp && so > 0.02;
    }
    const t2 = s(2);
    P.drives.forEach((d, k) => { const b = B(d), e = E(K.seg(t2, k * 0.07, k * 0.07 + 0.5)); d.position.set(b.x, b.y + arc(e) * 1.1, b.z + 24 * e); tilt(d, -arc(e) * 0.05, 0, 0); });
    const t3 = s(3);
    P.fans.forEach((f, k) => { const b = B(f), e = E(K.seg(t3, k * 0.1, k * 0.1 + 0.5)); f.position.set(b.x, b.y + 15 * e, b.z + arc(e) * 1.5); tilt(f, arc(e) * 0.14, 0, (k % 2 ? 1 : -1) * arc(e) * 0.05); });
    const t4 = s(4);
    P.psus.forEach((q, k) => { const b = B(q), e = E(K.seg(t4, k * 0.3, k * 0.3 + 0.7)); q.position.set(b.x, b.y + arc(e) * 1.4, b.z - 32 * e); tilt(q, arc(e) * 0.04, 0, 0); });
    const t5 = s(5);
    P.heatsinks.forEach((h, k) => {
      h.userData.screws.forEach((sc, j) => { const b = B(sc), ti = K.seg(t5, (k * 4 + j) * 0.04, (k * 4 + j) * 0.04 + 0.16); sc.rotation.y = -ti * Math.PI * 6; sc.position.y = b.y + ti * 0.8; });
      const b = B(h), e = E(K.seg(t5, 0.38 + k * 0.08, 0.7 + k * 0.08)); h.position.set(b.x, b.y + 18 * e, b.z); tilt(h, -arc(e) * 0.06, 0, (k ? 1 : -1) * arc(e) * 0.07);
    });
    P.cpus.forEach((c, k) => { const b = B(c), e = E(K.seg(t5, 0.7 + k * 0.08, 1)); c.position.set(b.x, b.y + 9 * e, b.z); tilt(c, -arc(e) * 0.18, 0, 0); });
    const t6 = s(6);
    P.dimms.forEach((d, k) => { const b = B(d), e = E(K.seg(t6, k * 0.04, k * 0.04 + 0.4)); d.position.set(b.x, b.y + 13 * e, b.z); tilt(d, 0, 0, (k % 2 ? 1 : -1) * arc(e) * 0.08); });
    const t7 = E(s(7)), nb = B(P.nic);
    P.nic.position.set(nb.x - 3 * t7, nb.y + 12 * t7, nb.z - 8 * t7);
    tilt(P.nic, 0, 0, arc(t7) * 0.12);
    const t8 = E(s(8)), bb = B(P.board);
    P.board.position.set(bb.x, bb.y + 3.6 * t8, bb.z);
    P.ledMat.color.copy(mintC).lerp(offC, K.seg(v, 0.02, 0.06));
  };

  // ---------- камера по ключевым кадрам ----------
  const KF = [
    { p: 0.0, az: 35, el: 20, d: 153, t: [0, 4, 4] },
    { p: 0.12, az: 24, el: 52, d: 150, t: [8, 6, 4] },
    { p: 0.22, az: 32, el: 38, d: 146, t: [0, 11, 0] },
    { p: 0.31, az: 42, el: 22, d: 130, t: [0, 4, 30] },
    { p: 0.4, az: 18, el: 36, d: 122, t: [0, 11, 15] },
    { p: 0.49, az: 140, el: 28, d: 138, t: [12, 4, -44] },
    { p: 0.59, az: 62, el: 52, d: 112, t: [-5, 13, -8] },
    { p: 0.7, az: 86, el: 44, d: 109, t: [-5, 10, -8] },
    { p: 0.78, az: 158, el: 34, d: 109, t: [-15, 12, -38] },
    { p: 0.87, az: 48, el: 46, d: 161, t: [-3, 6, -6] },
    { p: 1.0, az: 40, el: 30, d: 231, t: [0, 12, -2] },
  ];
  const view = { az: 35, el: 20, d: 118, t: new THREE.Vector3(0, 4, 4) };
  // Камера идёт по сплайну Катмулла — Рома через ключевые кадры: без остановки на каждом кадре, как операторский кран
  const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  const sample = (v) => {
    let i = 0;
    while (i < KF.length - 2 && v > KF[i + 1].p) i++;
    const a = KF[Math.max(0, i - 1)], b = KF[i], c = KF[i + 1], d = KF[Math.min(KF.length - 1, i + 2)];
    const k = K.clamp((v - b.p) / (c.p - b.p), 0, 1);
    view.az = cr(a.az, b.az, c.az, d.az, k); view.el = cr(a.el, b.el, c.el, d.el, k); view.d = cr(a.d, b.d, c.d, d.d, k);
    view.t.set(cr(a.t[0], b.t[0], c.t[0], d.t[0], k), cr(a.t[1], b.t[1], c.t[1], d.t[1], k), cr(a.t[2], b.t[2], c.t[2], d.t[2], k));
  };
  let dAz = 0, dEl = 0, drag = null;
  canvas.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') return; drag = { x: e.clientX, y: e.clientY, az: dAz, el: dEl }; canvas.setPointerCapture(e.pointerId); canvas.classList.add('drag'); });
  canvas.addEventListener('pointermove', (e) => { if (!drag) return; dAz = drag.az - (e.clientX - drag.x) * 0.3; dEl = K.clamp(drag.el + (e.clientY - drag.y) * 0.2, -15, 35); });
  const endDrag = () => { drag = null; canvas.classList.remove('drag'); };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  // ---------- режим «Чертёж» ----------
  const bpFill = new THREE.MeshBasicMaterial({ color: 0x0a1515, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  const bpLine = new THREE.LineBasicMaterial({ color: C.mint, transparent: true, opacity: 0.85, toneMapped: false });
  let bp = false, bpBuilt = false;
  const dimsLayer = document.getElementById('tdDims');
  const dims = new THREE.Group();
  const dimMat = new THREE.LineBasicMaterial({ color: C.copper, toneMapped: false });
  const seg3 = (pts) => new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts.map((q) => new THREE.Vector3(...q))), dimMat);
  dims.add(seg3([[-21.9, 0, 41], [21.9, 0, 41], [-21.9, -0.8, 41], [-21.9, 0.8, 41], [21.9, -0.8, 41], [21.9, 0.8, 41]]));
  dims.add(seg3([[27, 0, 36.5], [27, 8.7, 36.5], [26.2, 0, 36.5], [27.8, 0, 36.5], [26.2, 8.7, 36.5], [27.8, 8.7, 36.5]]));
  dims.add(seg3([[30, 0, 36.5], [30, 0, -36.5], [29.2, 0, 36.5], [30.8, 0, 36.5], [29.2, 0, -36.5], [30.8, 0, -36.5]]));
  dims.visible = false;
  scene.add(dims);
  const dimLabels = dimsLayer ? new K.Labels(dimsLayer, cam) : null;
  const dimItems = dimLabels ? [
    dimLabels.add('438 мм', (q) => q.set(0, 0, 41), 'dim'),
    dimLabels.add('87 мм · 2U', (q) => q.set(27, 4.35, 36.5), 'dim'),
    dimLabels.add('730 мм', (q) => q.set(30, 0, 0), 'dim'),
  ] : [];
  dimItems.forEach((it) => { it.on = false; });
  const setMode = (m) => {
    bp = m === 'blue';
    if (bp && !bpBuilt) {
      const t0 = performance.now(), list = [];
      srv.group.traverse((o) => { if (o.isMesh && !o.userData.edges && !o.userData.mat0) list.push(o); });
      list.forEach((o) => {
        o.userData.mat0 = o.material;
        const g = o.geometry;
        if (!g.boundingSphere) g.computeBoundingSphere();
        if (g.boundingSphere.radius < 0.4) return;
        // Скруглённые детали дают контур из 12 рёбер (userData.ol), остальные — рёбра под углом от 40°
        let geo;
        if (g.userData.olOnly && g.userData.ol) {
          geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(g.userData.ol, 3));
        } else {
          geo = new THREE.EdgesGeometry(g, 40);
          if (g.userData.ol) {
            const a = geo.attributes.position.array, b = g.userData.ol, c = new Float32Array(a.length + b.length);
            c.set(a, 0); c.set(b, a.length);
            geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(c, 3));
          }
        }
        const e = new THREE.LineSegments(geo, bpLine);
        e.raycast = () => {};
        o.add(e);
        o.userData.edges = e;
      });
      bpBuilt = true;
      if (window.TD_DEBUG) console.log('[td] blueprint edges', list.length, 'meshes,', (performance.now() - t0).toFixed(0), 'ms');
    }
    srv.group.traverse((o) => {
      if (!o.isMesh || !o.userData.mat0) return;
      o.material = bp ? bpFill : o.userData.mat0;
      if (o.userData.edges) o.userData.edges.visible = bp;
    });
    dims.visible = bp;
    dimItems.forEach((it) => { it.on = bp; });
    setGrid(bp);
    stage.classList.toggle('bp', bp);
    document.querySelectorAll('[data-td-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tdMode === m)));
  };
  window.TD.mode = setMode;

  // ---------- выноска к детали текущего шага ----------
  const callout = document.getElementById('tdCallout');
  const svg = document.getElementById('tdLines');
  let cB = null, cS = null, path = null, dot = null;
  if (callout && svg) {
    cB = document.createElement('b'); cS = document.createElement('span'); callout.append(cB, cS);
    const ns = 'http://www.w3.org/2000/svg';
    path = document.createElementNS(ns, 'path'); dot = document.createElementNS(ns, 'circle');
    dot.setAttribute('r', '4');
    svg.append(path, dot);
  }
  const anchorOf = (i) => [P.screws[3], P.lid, P.drives[3], P.fans[4], P.psus[0], P.cpus[1], P.dimms[12], P.nic, P.board][i];
  const anchorOff = [[0, 0.5, 0], [0, 0, 20], [0, 0, -4], [0, 0, 0], [0, 0, 12], [0, 0.5, 0], [0, 3, 0], [0, 0, 0], [6, 0, 14]];
  const wp = new THREE.Vector3();
  let calloutStep = -2;
  const updateCallout = (W, H) => {
    if (!callout) return;
    const show = step >= 0 && W >= 700 && !bp;
    callout.hidden = !show;
    svg.style.display = show ? '' : 'none';
    if (!show) return;
    if (calloutStep !== step) {
      calloutStep = step;
      const st = D.steps[step], it = D.byId[st.parts[0][0]], q = st.parts[0][1];
      cB.textContent = it.name;
      cS.textContent = q + ' × ' + K.money(it.price) + (st.parts.length > 1 ? ' · ещё ' + (st.parts.length - 1) + ' поз.' : '');
    }
    const o = anchorOf(step), off = anchorOff[step];
    o.getWorldPosition(wp);
    wp.x += off[0]; wp.y += off[1]; wp.z += off[2];
    const sp = K.toScreen(wp, cam, W, H);
    if (!sp.ok) { callout.hidden = true; return; }
    const right = sp.x < W * 0.72;
    const bx = right ? Math.min(sp.x + 110, W - 250) : Math.max(sp.x - 330, 16), by = K.clamp(sp.y - 110, 70, H - 120);
    callout.style.transform = 'translate(' + bx.toFixed(0) + 'px,' + by.toFixed(0) + 'px)';
    const ex = right ? bx : bx + 230, ey = by + 28;
    path.setAttribute('d', 'M' + sp.x.toFixed(1) + ' ' + sp.y.toFixed(1) + ' L' + ((sp.x + ex) / 2).toFixed(1) + ' ' + ey.toFixed(1) + ' L' + ex.toFixed(1) + ' ' + ey.toFixed(1));
    dot.setAttribute('cx', sp.x.toFixed(1)); dot.setAttribute('cy', sp.y.toFixed(1));
  };

  // ---------- размер и кадр ----------
  let W = 1, H = 1;
  K.watchSize(viewEl, (w, h) => {
    W = w; H = h;
    K.fit(renderer, w, h);
    cam.aspect = w / h;
    if (w >= 1000) cam.setViewOffset(w, h, -w * 0.13, 0, w, h); else cam.clearViewOffset();
    cam.updateProjectionMatrix();
  });
  const sph = new THREE.Vector3();
  let clock = 0;
  const tick = (dt) => {
    if (pinned) {
      const r = track.getBoundingClientRect(), span = track.offsetHeight - innerHeight;
      pGoal = span > 0 ? K.clamp(-r.top / span, 0, 1) : 0;
    }
    p += (pGoal - p) * (K.reduced ? 1 : Math.min(1, dt * (pinned ? 6 : 3.2)));
    if (Math.abs(pGoal - p) < 1e-4) p = pGoal;
    if (pinned) setStep(stepOf(p));
    if (prog) prog.style.transform = 'scaleX(' + p.toFixed(4) + ')';
    pose(p);
    const spin = 40 * (1 - K.seg(p, 0.02, 0.08));
    if (!K.reduced) P.rotors.forEach((r, k) => { r.rotation.z += spin * dt * (k % 2 ? 1 : 1.07); });
    sample(p);
    if (!drag) { const k = Math.exp(-dt * 1.4); dAz *= k; dEl *= k; }
    // Лёгкое «дыхание» камеры и контровой свет, который скользит по металлу по мере разборки
    clock += K.reduced ? 0 : dt;
    const swAz = Math.sin(clock * 0.42) * 1.6, swEl = Math.sin(clock * 0.31 + 1.3) * 0.7, ra = 0.3 + p * 1.5 + Math.sin(clock * 0.2) * 0.12;
    rimL.position.set(Math.sin(ra) * 95, 32, -Math.cos(ra) * 95);
    // Ключевой софтбокс ходит за камерой, как у оператора: свет всегда из-за левого плеча, без засветки в объектив
    const ka = THREE.MathUtils.degToRad((view.az - 35) * 0.85);
    key.position.set(-60 * Math.cos(ka) + 80 * Math.sin(ka), 120, 60 * Math.sin(ka) + 80 * Math.cos(ka));
    const az = THREE.MathUtils.degToRad(view.az + dAz + swAz), el = THREE.MathUtils.degToRad(K.clamp(view.el + dEl + swEl, 4, 80));
    const d = view.d * Math.max(1, 1.45 / cam.aspect);
    sph.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(d).add(view.t);
    cam.position.copy(sph);
    cam.lookAt(view.t);
    renderer.render(scene, cam);
    if (dimLabels) dimLabels.update(W, H);
    updateCallout(W, H);
  };
  K.addScene({ el: viewEl, tick });
})();
