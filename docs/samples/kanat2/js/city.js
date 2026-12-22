/* Первый экран: история стройки района по прокрутке колеса мыши.
   Пока пользователь листает страницу, макет строится сам: проект, трубы и колодцы, кольцо оптики и узел связи,
   радиорелейная линия, каркас ЖК, бизнес-центр, коттеджи, оптика в квартиры, дворы и сдача района ночью.
   Обратная прокрутка разбирает стройку назад. Позицию истории T (0 — вступление, 1…10 — этапы) даёт app.js: UI.storyT().
   Стройку застройщика ведёт месяц D.monthAt(T), работы NLS — этап истории. Сроки и месяцы демонстрационные. */
(() => {
  'use strict';
  const stage = document.getElementById('cityStage');
  if (!stage || !window.K || !window.D) return;
  if (!K.ok) { stage.classList.add('no3d'); return; }
  const section = document.getElementById('city');
  const canvas = document.getElementById('cityCanvas');
  const layer = document.getElementById('cityLabels');
  const tip = document.getElementById('cityTip');
  const UI = window.UI || {};
  const TOUR = D.tour, SID = TOUR.map((s) => s.id), NCH = TOUR.length - 1;
  const CH = {};
  SID.forEach((id, i) => { CH[id] = i; });
  const C = K.C, coarse = K.coarse, rnd = K.rng(2027);
  const V3 = THREE.Vector3;
  const tm = new THREE.Matrix4(), tq = new THREE.Quaternion(), tv = new V3(), ts = new V3(), tc = new THREE.Color();
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  const smoother = (x) => x * x * x * (x * (x * 6 - 15) + 10);
  const getT = () => (UI.storyT ? K.clamp(UI.storyT() || 0, 0, NCH) : 0);

  // ---------- позиция истории ----------
  let Ts = getT(), M = D.monthAt(Ts), night = 0;
  const lit = (a, b) => K.smooth(K.seg(Ts, a, b));
  const ph = (id, a, b) => lit(CH[id] - 1 + a, CH[id] - 1 + b); // доля перехода к этапу id
  const mo = (a, b) => K.smooth(K.seg(M, a, b)); // доля по месяцам стройки
  const foc = (c) => 1 - K.smooth(K.seg(Math.abs(Ts - c), 0.45, 1.1)); // этап c сейчас на экране
  const dim = (c, lo) => K.lerp(lo != null ? lo : 0.42, 1, Math.max(foc(c), night));

  // ---------- рендер, солнце с тенями, отражения ----------
  const renderer = K.renderer(canvas, { alpha: true, exposure: 1, shadows: true });
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene();
  scene.environment = K.studioEnv
    ? K.studioEnv(renderer, { room: 0x1d2022, floor: 0x0c0d0e, top: 2.3, key: 3.4, fill: 1.3, rim: 1.8 })
    : K.env(renderer, { rim: 0.001, key: 2.6, top: 2.4, fill: 1.4 });
  const FOV = 28, RAD = Math.PI / 180, TAN = Math.tan((FOV / 2) * RAD), BASE_AZ = 45;
  const cam = new THREE.PerspectiveCamera(FOV, 1, 2, 2000);
  const root = new THREE.Group();
  scene.add(root);
  const hemi = new THREE.HemisphereLight(0xe2eaff, 0x15120d, 0.5);
  const sun = new THREE.DirectionalLight(0xfff0dc, 2.1);
  sun.position.set(-90, 160, 70);
  sun.castShadow = true;
  sun.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -138, right: 138, top: 138, bottom: -138, near: 20, far: 440 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.14;
  const fillL = new THREE.DirectionalLight(0xa8c6ff, 0.34);
  fillL.position.set(140, 70, -90);
  scene.add(hemi, sun, fillL);
  const SUN_DAY = new THREE.Color(0xfff0dc), SUN_NIGHT = new THREE.Color(0x8fb0ff);

  // ---------- материалы макета ----------
  const STD = [];
  const std = (p) => { const m = new THREE.MeshStandardMaterial(p); m.userData.env = m.envMapIntensity; STD.push(m); return m; };
  const mPlaster = std({ color: 0xe2e5e1, roughness: 0.86, envMapIntensity: 0.55 });
  const mConc = std({ color: 0xb9bdb8, roughness: 0.92, envMapIntensity: 0.5 });
  const mGlass = std({ color: 0xffffff, roughness: 0.07, metalness: 0.55, transparent: true, opacity: 0.52, depthWrite: false, envMapIntensity: 1.8 });
  const mYellow = std({ color: 0xd8a24c, roughness: 0.5, metalness: 0.3, envMapIntensity: 0.8 });
  const mSteel = std({ color: 0xa3abaa, roughness: 0.42, metalness: 0.75 });
  const mDark = std({ color: 0x1c2224, roughness: 0.55, metalness: 0.45 });
  const mRoof = std({ color: 0x3e4548, roughness: 0.6, metalness: 0.4 });
  const mDirt = std({ color: 0x4a3f33, roughness: 1, envMapIntensity: 0.3 });
  const mIron = std({ color: 0x2b3134, roughness: 0.5, metalness: 0.6 });
  const mWhite = std({ color: 0xeef1ee, roughness: 0.45, metalness: 0.05 });
  const mFence = std({ color: 0xc3c8c5, roughness: 0.7, metalness: 0.2 });
  const mTree = std({ color: 0x566b4f, roughness: 1, envMapIntensity: 0.35 });
  const mTrunk = std({ color: 0x5a4a3c, roughness: 1, envMapIntensity: 0.3 });
  const mCounter = std({ color: 0x8f938f, roughness: 0.9 });
  const mCab = std({ color: 0x24303a, roughness: 0.15, metalness: 0.5, envMapIntensity: 1.4 });
  const mLed = new THREE.MeshBasicMaterial({ color: C.mint, toneMapped: false });
  // свет в квартирах и офисах: мягкое свечение, сквозь которое видно стояки и отводы сети
  const mInt = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const add = (m, cast, recv, parent) => { m.castShadow = cast !== false; m.receiveShadow = recv !== false; (parent || root).add(m); return m; };
  const im = (geo, mat, n, shadow, parent) => {
    const m = new THREE.InstancedMesh(geo, mat, Math.max(1, n));
    m.frustumCulled = false;
    m.castShadow = m.receiveShadow = !!shadow;
    for (let i = 0; i < Math.max(1, n); i++) m.setMatrixAt(i, ZERO);
    (parent || root).add(m);
    return m;
  };

  // Коробка без дна: на стенах окна по плитке фасада (u — вдоль стены, v — по высоте), крыша ровным тоном
  const mass = (x, z, w, d, h, y0, fhT, bayT) => {
    const b = new THREE.BoxGeometry(w, h, d).toNonIndexed();
    b.translate(x, y0 + h / 2, z);
    const P = b.attributes.position.array, N = b.attributes.normal.array, pos = [], nor = [], uv = [];
    for (let f = 0; f < 6; f++) {
      if (f === 3) continue;
      for (let k = 0; k < 6; k++) {
        const i = (f * 6 + k) * 3;
        pos.push(P[i], P[i + 1], P[i + 2]);
        nor.push(N[i], N[i + 1], N[i + 2]);
        if (f === 2) uv.push(0.02, 0.02);
        else uv.push((f < 2 ? P[i + 2] : P[i]) / bayT, (P[i + 1] - y0) / fhT);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    return g;
  };

  // Плитка фасада: 8 пролётов × 4 этажа, карта цвета и карта окон, горящих ночью
  const facade = (kind) => {
    const cols = 8, rows = 4, cw = 64, ch = 64, r = K.rng(kind.length * 31 + 7), wide = kind === 'school';
    const on = [];
    for (let i = 0; i < cols * rows; i++) on.push(r() < (wide ? 0.5 : 0.74) ? 0.55 + r() * 0.45 : 0);
    const draw = (emi) => (g, w, h) => {
      g.fillStyle = emi ? '#000' : kind === 'shed' ? '#b3b9b8' : '#dfe2de';
      g.fillRect(0, 0, w, h);
      if (kind === 'shed') {
        if (emi) return;
        for (let x = 0; x < w; x += 8) { g.fillStyle = 'rgba(0,0,0,.1)'; g.fillRect(x, 0, 3, h); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x + 4, 0, 2, h); }
        g.fillStyle = '#7d8483'; g.fillRect(0, h - 10, w, 10);
        return;
      }
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
        const wx = x * cw + (wide ? 5 : 17), wy = y * ch + (wide ? 16 : 12), ww = cw - (wide ? 10 : 34), wh = ch - (wide ? 30 : 26);
        if (emi) { const k = on[y * cols + x]; if (k) { g.fillStyle = 'rgba(255,214,160,' + k.toFixed(2) + ')'; g.fillRect(wx, wy, ww, wh); } continue; }
        g.fillStyle = '#f3f4f1'; g.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);
        g.fillStyle = '#34413f'; g.fillRect(wx, wy, ww, wh);
        g.fillStyle = 'rgba(190,215,220,.22)'; g.fillRect(wx, wy, ww, Math.max(2, wh * 0.18));
        if (!wide) { g.fillStyle = '#e9ebe7'; g.fillRect(wx + ww / 2 - 1, wy, 2, wh); }
        g.fillStyle = '#bfc3bf'; g.fillRect(wx - 4, wy + wh + 3, ww + 8, 3);
      }
      g.fillStyle = 'rgba(0,0,0,.05)';
      for (let y = 1; y <= rows; y++) g.fillRect(0, y * ch - 2, w, 2);
    };
    return { map: K.tex(cols * cw, rows * ch, draw(false), { repeat: true }), emi: K.tex(cols * cw, rows * ch, draw(true), { repeat: true }) };
  };
  const fRes = facade('res'), fSchool = facade('school'), fShed = facade('shed');
  const mHouse = std({ map: fRes.map, emissiveMap: fRes.emi, emissive: 0xffc58a, emissiveIntensity: 0, roughness: 0.85, envMapIntensity: 0.6 });
  const mSchool = std({ map: fSchool.map, emissiveMap: fSchool.emi, emissive: 0xfff0d8, emissiveIntensity: 0, roughness: 0.85, envMapIntensity: 0.6 });
  const mShed = std({ map: fShed.map, roughness: 0.6, metalness: 0.3, envMapIntensity: 0.8 });

  // ---------- план района ----------
  const HALF = 92, DEPTH = 8, FY = -2.4, PZ = 58, PY = 7.2, FH = 1.8;
  const BL = [[-HALF, -35], [-25, 25], [35, HALF]];
  const COT_X = [-82, -68, -54, -42, -16, -2, 12], COT_Z = [50, 72];
  const POLES = [-82, -68, -54, -42, -30, -16, -2, 12], SPL = [-54, -2];
  const RC = [HALF, -HALF]; // центр дуги реки
  const MAST1 = new V3(6.5, 19.6, -7.2), MAST2 = new V3(72, 17.2, -74);
  // Трассы канализации на плане: из них строятся траншеи, трубы ПНД и кабель
  const R2 = {
    ringA: [[30, 30], [30, -30], [-30, -30]],
    ringB: [[30, 30], [-30, 30], [-30, -30]],
    feeder: [[30, HALF], [30, 30]],
    nodeN: [[0, -30], [0, -5.4]],
    nodeW: [[-30, 0], [-7.4, 0]],
    res: [[0, -30], [0, -37.5], [12, -37.5], [12, -41.6]],
    bizA: [[-30, -30], [-30, -50], [-45.4, -50]],
    bizB: [[-30, -30], [-50, -30], [-50, -45.4]],
    school: [[-30, 0], [-40, 0], [-40, -12], [-45.8, -12]],
    cot: [[-30, 30], [-30, PZ]],
    phase2: [[30, -12], [46, -12], [46, -4]],
  };
  const R2ALL = Object.values(R2);
  const at3 = (pts2, y) => pts2.map(([x, z]) => [x, y, z]);
  const plen = (pts) => { let s = 0; for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return s; };
  const LMAX = Math.max(...R2ALL.map(plen));
  const along = (pts, d) => {
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (d <= l || i === pts.length - 1) { const u = K.clamp(d / l, 0, 1); return { x: a[0] + (b[0] - a[0]) * u, z: a[1] + (b[1] - a[1]) * u, dx: (b[0] - a[0]) / l, dz: (b[1] - a[1]) / l }; }
      d -= l;
    }
    return { x: pts[0][0], z: pts[0][1], dx: 1, dz: 0 };
  };

  // ---------- основание: грунт, асфальт и газоны слоями, которые проявляются по ходу стройки ----------
  const S = coarse ? 1024 : 2048, sc = S / (2 * HALF), X = (v) => (v + HALF) * sc;
  const pen = (g) => ({
    rect: (x0, z0, x1, z1) => g.fillRect(X(x0), X(z0), (x1 - x0) * sc, (z1 - z0) * sc),
    line: (x0, z0, x1, z1) => { g.beginPath(); g.moveTo(X(x0), X(z0)); g.lineTo(X(x1), X(z1)); g.stroke(); },
    ring: (x, z, r0, r1) => { g.beginPath(); g.arc(X(x), X(z), r1 * sc, 0, Math.PI * 2); if (r0) g.arc(X(x), X(z), r0 * sc, 0, Math.PI * 2, true); g.fill(); },
  });
  const soilTex = K.tex(S, S, (g) => {
    const p = pen(g), r = K.rng(5);
    g.fillStyle = '#3a332b'; g.fillRect(0, 0, S, S);
    for (let i = 0, n = coarse ? 1400 : 4200; i < n; i++) {
      const x = r() * S, y = r() * S, rad = (1.5 + r() * r() * 22) * (S / 2048);
      g.fillStyle = r() < 0.45 ? 'rgba(214,196,170,' + (0.02 + r() * 0.04).toFixed(3) + ')' : 'rgba(12,9,6,' + (0.04 + r() * 0.07).toFixed(3) + ')';
      g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill();
    }
    // колеи техники
    g.lineCap = 'round';
    for (let i = 0; i < 18; i++) {
      const x0 = r() * S, y0 = r() * S, a = r() * Math.PI * 2, L = (40 + r() * 70) * sc;
      const cx = x0 + Math.cos(a) * L * 0.5 + (r() - 0.5) * L * 0.6, cy = y0 + Math.sin(a) * L * 0.5 + (r() - 0.5) * L * 0.6;
      g.strokeStyle = 'rgba(20,15,10,.28)'; g.lineWidth = 0.55 * sc;
      for (const o of [-0.9, 0.9]) { g.beginPath(); g.moveTo(x0 + o * sc, y0); g.quadraticCurveTo(cx + o * sc, cy, x0 + Math.cos(a) * L + o * sc, y0 + Math.sin(a) * L); g.stroke(); }
    }
    // берега и русло реки, гравий под складом
    g.fillStyle = '#2f3a2c'; p.ring(RC[0], RC[1], 32, 50);
    const rg = g.createRadialGradient(X(RC[0]), X(RC[1]), 36 * sc, X(RC[0]), X(RC[1]), 46 * sc);
    rg.addColorStop(0, '#1b2f33'); rg.addColorStop(0.5, '#173038'); rg.addColorStop(1, '#1a2e31');
    g.fillStyle = rg; p.ring(RC[0], RC[1], 36, 46);
    g.fillStyle = '#4a463f'; p.rect(66, -88, 88, -66);
  }, { aniso: 8 });
  const roadTex = K.tex(S, S, (g) => {
    const p = pen(g), r = K.rng(9);
    g.fillStyle = '#5b5f5d';
    for (const c of [-30, 30]) { p.rect(c - 7.6, -HALF, c + 7.6, HALF); p.rect(-HALF, c - 7.6, HALF, c + 7.6); }
    p.rect(-HALF, 56.2, 25, 65.8);
    g.fillStyle = '#2b2e30';
    for (const c of [-30, 30]) { p.rect(c - 5, -HALF, c + 5, HALF); p.rect(-HALF, c - 5, HALF, c + 5); }
    p.rect(-HALF, 58.6, 25, 63.4);
    for (let i = 0, n = coarse ? 9000 : 30000; i < n; i++) {
      const v = r() * 2 * HALF - HALF, w = (r() - 0.5) * 10, k = r();
      const x = k < 0.25 ? -30 + w : k < 0.5 ? 30 + w : v, z = k < 0.25 || k < 0.5 ? v : (k < 0.75 ? -30 : 30) + w;
      g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.12)';
      g.fillRect(X(x), X(z), 1.4 * (S / 2048), 1.4 * (S / 2048));
    }
    g.strokeStyle = 'rgba(214,218,214,.55)'; g.lineWidth = 0.22 * sc;
    for (const c of [-30, 30]) for (const e of [-5, 5]) { p.line(c + e, -HALF, c + e, HALF); p.line(-HALF, c + e, HALF, c + e); }
    g.strokeStyle = 'rgba(236,238,232,.72)'; g.lineWidth = 0.2 * sc; g.setLineDash([2.4 * sc, 2.4 * sc]);
    for (const c of [-30, 30]) { p.line(c, -HALF, c, HALF); p.line(-HALF, c, HALF, c); }
    p.line(-HALF, 61, 25, 61);
    g.setLineDash([]);
    g.fillStyle = '#2b2e30';
    for (const cx of [-30, 30]) for (const cz of [-30, 30]) p.rect(cx - 5, cz - 5, cx + 5, cz + 5);
    // пешеходные переходы у перекрёстков
    g.fillStyle = 'rgba(236,238,232,.8)';
    for (const cx of [-30, 30]) for (const cz of [-30, 30]) for (const s of [-1, 1]) for (let k = -4; k <= 4.01; k += 1.2) {
      p.rect(cx + k - 0.35, cz + s * 6.3 - 0.9, cx + k + 0.35, cz + s * 6.3 + 0.9);
      p.rect(cx + s * 6.3 - 0.9, cz + k - 0.35, cx + s * 6.3 + 0.9, cz + k + 0.35);
    }
  }, { srgb: false, aniso: 8 });
  const lawnTex = K.tex(S, S, (g) => {
    const p = pen(g);
    g.fillStyle = '#34452f';
    for (const [x0, x1] of BL) for (const [z0, z1] of BL) p.rect(x0 + 2.6, z0 + 2.6, x1 - 2.6, z1 - 2.6);
    g.globalAlpha = 0.08; g.fillStyle = '#a7c58f';
    for (let x = -HALF; x < HALF; x += 3.2) p.rect(x, -HALF, x + 1.6, HALF);
    g.globalAlpha = 1;
    g.save(); g.globalCompositeOperation = 'destination-out';
    p.ring(RC[0], RC[1], 34, 48); p.rect(66, -88, 88, -66);
    g.restore();
    // площадь у узла связи и дорожки
    g.fillStyle = '#707370';
    p.ring(0, 0, 10.5, 14); p.rect(-1.6, -23, 1.6, 23); p.rect(-23, -1.6, 23, 1.6);
    // двор ЖК: дорожки и площадки у подъездов
    p.rect(-1.6, -88, 1.6, -38); p.rect(-22, -62.4, 22, -59.6);
    for (const [x, z] of [[12, -47], [-12, -47], [12, -75], [-12, -75]]) p.rect(x - 4, z + 6, x + 4, z + 9.5);
    // площадка и парковка бизнес-центра
    p.rect(-86, -86, -40, -42.5);
    g.fillStyle = '#2e3133'; p.rect(-88, -42.5, -46, -37.6);
    g.strokeStyle = 'rgba(236,238,232,.6)'; g.lineWidth = 0.15 * sc;
    for (let x = -87; x <= -47; x += 2.6) p.line(x, -42.5, x, -39.8);
    // школьный стадион: беговая дорожка и поле
    g.fillStyle = '#7b3d2e';
    if (g.roundRect) { g.beginPath(); g.roundRect(X(-80), X(12), 32 * sc, 12 * sc, 6 * sc); g.fill(); } else p.rect(-80, 12, -48, 24);
    g.fillStyle = '#3f6c3b'; p.rect(-75, 14.4, -53, 21.6);
    g.strokeStyle = 'rgba(240,242,236,.7)'; g.lineWidth = 0.14 * sc;
    g.strokeRect(X(-75), X(14.4), 22 * sc, 7.2 * sc); p.line(-64, 14.4, -64, 21.6);
    // парк: дорожки и пруд
    g.strokeStyle = '#8b8c84'; g.lineWidth = 1.5 * sc; g.lineCap = 'round';
    g.beginPath(); g.moveTo(X(38), X(40)); g.bezierCurveTo(X(58), X(48), X(52), X(70), X(88), X(84)); g.stroke();
    g.beginPath(); g.moveTo(X(40), X(86)); g.bezierCurveTo(X(52), X(66), X(70), X(58), X(86), X(40)); g.stroke();
    g.fillStyle = '#1d3a40'; g.beginPath(); g.ellipse(X(72), X(70), 7 * sc, 4.2 * sc, 0.5, 0, Math.PI * 2); g.fill();
    // подъезды к коттеджам
    g.fillStyle = '#707370';
    for (const hx of COT_X) { p.rect(hx - 1.3, 54, hx + 1.3, 56.2); p.rect(hx - 1.3, 65.8, hx + 1.3, 68); }
  }, { srgb: false, aniso: 8 });
  const GU = { tRoad: { value: roadTex }, tLawn: { value: lawnTex }, uRoad: { value: 0 }, uLawn: { value: 0 }, uScan: { value: -999 }, uScanC: { value: new THREE.Color(C.mint) } };
  const groundMat = std({ map: soilTex, roughness: 0.97, transparent: true, opacity: 0.96, depthWrite: false, envMapIntensity: 0.5 });
  groundMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, GU);
    sh.vertexShader = 'varying vec3 vGW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = 'uniform sampler2D tRoad, tLawn;\nuniform float uRoad, uLawn, uScan;\nuniform vec3 uScanC;\nvarying vec3 vGW;\nfloat gHash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }\n'
      + sh.fragmentShader
        .replace('#include <map_fragment>', [
          '#include <map_fragment>',
          'float gR = length(vGW.xz) + gHash(floor(vGW.xz * 1.5)) * 7.0;',
          'vec4 gL = texture2D(tLawn, vUv); gL.rgb = pow(gL.rgb, vec3(2.2));',
          'diffuseColor.rgb = mix(diffuseColor.rgb, gL.rgb, gL.a * step(gR, uLawn * 152.0));',
          'vec4 gD = texture2D(tRoad, vUv); gD.rgb = pow(gD.rgb, vec3(2.2));',
          'diffuseColor.rgb = mix(diffuseColor.rgb, gD.rgb, gD.a * step(gR, uRoad * 152.0));',
        ].join('\n'))
        .replace('#include <emissivemap_fragment>', [
          '#include <emissivemap_fragment>',
          'float gS = (vGW.x - vGW.z) * 0.7071 - uScan;',
          'totalEmissiveRadiance += uScanC * ((1.0 - smoothstep(0.0, 2.4, abs(gS))) * 0.9 + smoothstep(-30.0, 0.0, gS) * step(gS, 0.0) * 0.05);',
        ].join('\n'));
  };
  groundMat.customProgramCacheKey = () => 'nls-story-ground';
  const ground = add(new THREE.Mesh(new THREE.PlaneGeometry(2 * HALF, 2 * HALF).rotateX(-Math.PI / 2), groundMat), false, true);
  ground.renderOrder = 1;
  const water = add(new THREE.Mesh(new THREE.RingGeometry(36.5, 45.5, 72, 1, Math.PI, Math.PI / 2).rotateX(-Math.PI / 2), std({ color: 0x1b3a44, roughness: 0.1, metalness: 0.1, envMapIntensity: 1.5 })), false, true);
  water.position.set(RC[0], 0.06, RC[1]);
  // борта макета, подсветка по краю и под основанием
  add(new THREE.Mesh(K.merge([
    K.box(2 * HALF + 1.2, DEPTH, 0.6, 0, -DEPTH / 2 - 0.02, HALF + 0.3), K.box(2 * HALF + 1.2, DEPTH, 0.6, 0, -DEPTH / 2 - 0.02, -HALF - 0.3),
    K.box(0.6, DEPTH, 2 * HALF, HALF + 0.3, -DEPTH / 2 - 0.02, 0), K.box(0.6, DEPTH, 2 * HALF, -HALF - 0.3, -DEPTH / 2 - 0.02, 0),
    K.box(2 * HALF + 1.2, 0.4, 2 * HALF + 1.2, 0, -DEPTH - 0.2, 0),
  ]), std({ color: 0x101515, roughness: 0.7, metalness: 0.25 })), false, true);
  const rimMat = K.tubeMat({ core: 0.5, opacity: 0.5, pow: 0.6, pulse: 1.2, speed: 9, gap: 60 });
  rimMat.uniforms.uLen.value = 8 * HALF;
  root.add(K.tube([[-HALF - 0.6, 0.02, -HALF - 0.6], [HALF + 0.6, 0.02, -HALF - 0.6], [HALF + 0.6, 0.02, HALF + 0.6], [-HALF - 0.6, 0.02, HALF + 0.6], [-HALF - 0.6, 0.02, -HALF - 0.6]], 0.16, rimMat));
  const underTex = K.tex(256, 256, (g, w) => {
    const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    gr.addColorStop(0, 'rgba(7,208,178,.24)'); gr.addColorStop(0.45, 'rgba(7,208,178,.06)'); gr.addColorStop(1, 'rgba(7,208,178,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
  }, { srgb: false });
  const under = new THREE.Mesh(new THREE.PlaneGeometry(430, 430).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: underTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  under.position.y = -DEPTH - 2;
  root.add(under);

  // ---------- голограммы проекта: контуры будущих домов, гаснут по мере стройки ----------
  const GE = [], GEg = [], GF = [], GFg = [];
  const ghost = (x, z, w, d, h, y0, g, step) => {
    const e = new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d)).translate(x, y0 + h / 2, z).attributes.position.array;
    for (let i = 0; i < e.length; i++) GE.push(e[i]);
    for (let i = 0; i < e.length / 3; i++) GEg.push(g);
    if (step) for (let y = y0 + step; y < y0 + h - 0.2; y += step) {
      const a0 = x - w / 2, a1 = x + w / 2, b0 = z - d / 2, b1 = z + d / 2;
      GE.push(a0, y, b0, a1, y, b0, a1, y, b0, a1, y, b1, a1, y, b1, a0, y, b1, a0, y, b1, a0, y, b0);
      for (let i = 0; i < 8; i++) GEg.push(g);
    }
    const f = mass(x, z, w, d, h, y0, 1, 1).attributes.position.array;
    for (let i = 0; i < f.length; i++) GF.push(f[i]);
    for (let i = 0; i < f.length / 3; i++) GFg.push(g);
  };
  const ghostU = { uOp: { value: [0, 0, 0, 0, 0, 0, 0, 0] }, uDraw: { value: 0 }, uTime: { value: 0 }, uColor: { value: new THREE.Color(C.mint) } };
  const ghostMat = (k) => new THREE.ShaderMaterial({
    uniforms: ghostU,
    vertexShader: 'attribute float aG; varying float vG; varying vec3 vW; void main(){ vG = aG; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: [
      'uniform float uOp[8]; uniform float uDraw, uTime; uniform vec3 uColor; varying float vG; varying vec3 vW;',
      'void main(){',
      '  float o = 0.0;',
      '  for (int i = 0; i < 8; i++) { if (abs(vG - float(i)) < 0.5) o = uOp[i]; }',
      '  float top = uDraw * 64.0 - 1.0;',
      '  if (o < 0.002 || vW.y > top) discard;',
      '  float scan = 0.72 + 0.28 * sin(vW.y * 1.7 - uTime * 2.4);',
      '  float head = smoothstep(top - 5.0, top, vW.y) * (1.0 - step(0.999, uDraw));',
      '  gl_FragColor = vec4(uColor * (scan + head * 1.6), o * ' + k.toFixed(2) + ');',
      '  #include <encodings_fragment>',
      '}',
    ].join('\n'),
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });

  // ---------- дома с этажами: перекрытия, колонны, стекло, свет в квартирах ----------
  const BLD = [], FLOORS = [];
  const bld = (o) => { o.k0 = FLOORS.length; for (let k = 0; k < o.F; k++) FLOORS.push(o); o.h = o.y0 + o.F * o.fh; BLD.push(o); return o; };
  const TOWERS = [
    bld({ x: 12, z: -47, w: 12, d: 12, F: 18, fh: FH, y0: 0, s: 1.0, rate: 2.6, lag: 1.1, res: true }),
    bld({ x: -12, z: -47, w: 12, d: 12, F: 16, fh: FH, y0: 0, s: 1.5, rate: 2.6, lag: 1.1, res: true }),
    bld({ x: 12, z: -75, w: 12, d: 12, F: 22, fh: FH, y0: 0, s: 2.0, rate: 2.6, lag: 1.1, res: true }),
    bld({ x: -12, z: -75, w: 12, d: 12, F: 20, fh: FH, y0: 0, s: 2.5, rate: 2.6, lag: 1.1, res: true }),
  ];
  const POD = bld({ x: -62, z: -62, w: 34, d: 34, F: 2, fh: 3, y0: 0, s: 3.0, rate: 1.7, lag: 0.6, podium: true });
  const BCT = bld({ x: -64, z: -64, w: 20, d: 20, F: 17, fh: 2.4, y0: 6, s: 4.5, rate: 4.47, lag: 0.7, office: true });
  let nRes = 0;
  TOWERS.forEach((t) => { t.r0 = nRes; nRes += t.F; });
  const NF = FLOORS.length;
  const unitC = new THREE.BoxGeometry(1, 1, 1), unitB = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const colGeo = K.merge([[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]].map(([a, b]) => K.box(0.035, 1, 0.035, a * 0.475, 0.5, b * 0.475)).concat([K.box(0.2, 1, 0.2, 0, 0.5, 0)]));
  const fwGeo = K.merge([K.box(1, 1, 0.02, 0, 0.5, 0.5), K.box(1, 1, 0.02, 0, 0.5, -0.5), K.box(0.02, 1, 1, 0.5, 0.5, 0), K.box(0.02, 1, 1, -0.5, 0.5, 0)]);
  const iSlab = im(unitC, mConc, NF, true), iCol = im(colGeo, mConc, NF, true), iGlass = im(unitB, mGlass, NF, true), iInt = im(unitB, mInt, NF, false);
  const iBalc = im(unitC, mPlaster, nRes, true), iFw = im(fwGeo, mYellow, BLD.length, true), iRoof = im(unitC, mPlaster, BLD.length * 2, true);
  const iSw = im(unitC, mLed, BCT.F, false);
  iGlass.renderOrder = 3;
  iInt.renderOrder = 2;
  const GLASS_RES = new THREE.Color(0xa9bfc2), GLASS_OFF = new THREE.Color(0x5c7a8a), INT_RES = new THREE.Color(0xffd29a), INT_OFF = new THREE.Color(0xe2f0ff);
  for (let i = 0; i < NF; i++) { iGlass.setColorAt(i, FLOORS[i].office || FLOORS[i].podium ? GLASS_OFF : GLASS_RES); iInt.setColorAt(i, FLOORS[i].res ? INT_RES : INT_OFF); }
  const st = BLD.map(() => ({ fr: -1, gl: -1, li: -1 }));
  let instDirty = false;
  const setI = (mesh, i, x, y, z, sx, sy, sz) => { if (sx <= 0 || sy <= 0 || sz <= 0) mesh.setMatrixAt(i, ZERO); else { tm.compose(tv.set(x, y, z), tq.identity(), ts.set(sx, sy, sz)); mesh.setMatrixAt(i, tm); } };
  const frameOf = (b) => K.clamp((M - b.s) * b.rate, 0, b.F);
  const topOf = (b) => b.y0 + frameOf(b) * b.fh;
  const updFloors = (litOf) => {
    BLD.forEach((b, bi) => {
      const fr = frameOf(b), gl = K.clamp((M - b.s - b.lag) * b.rate, 0, b.F), li = litOf(b, bi), s0 = st[bi];
      if (Math.abs(s0.fr - fr) < 1e-4 && Math.abs(s0.gl - gl) < 1e-4 && Math.abs(s0.li - li) < 1e-4) return;
      s0.fr = fr; s0.gl = gl; s0.li = li;
      instDirty = true;
      for (let k = 0; k < b.F; k++) {
        const i = b.k0 + k, y = b.y0 + k * b.fh, cf = K.clamp(fr - k, 0, 1), gf = K.clamp(gl - k, 0, 1);
        setI(iSlab, i, b.x, y + 0.13, b.z, cf > 0 ? b.w + 0.5 : 0, 0.26, b.d + 0.5);
        setI(iCol, i, b.x, y + 0.26, b.z, cf > 0 ? b.w - 0.25 : 0, (b.fh - 0.26) * cf, b.d - 0.25);
        setI(iGlass, i, b.x, y + 0.26, b.z, gf > 0 ? b.w - 0.12 : 0, (b.fh - 0.26) * gf, b.d - 0.12);
        const on = gf >= 1 && (k + 0.5) / b.F <= li;
        setI(iInt, i, b.x, y + 0.45, b.z, on ? b.w - 1.4 : 0, b.fh - 0.85, b.d - 1.4);
        if (b.res) setI(iBalc, b.r0 + k, b.x - b.w * 0.18, y + 0.09, b.z + b.d / 2 + 0.62, gf >= 1 && k > 0 ? b.w * 0.5 : 0, 0.16, 1.25);
        if (b.office) setI(iSw, k, -61.6, y + 1.1, -61.6, cf >= 1 && (k + 0.5) / b.F <= li ? 0.9 : 0, 0.45, 0.9);
      }
      // самоподъёмная опалубка на верхних этажах, пока растёт каркас
      const fwOn = fr > 0.05 && fr < b.F;
      setI(iFw, bi, b.x, b.y0 + Math.max(0, fr - 1.6) * b.fh, b.z, fwOn ? b.w + 1.1 : 0, b.fh * 2.1, b.d + 1.1);
      // кровля и надстройка, когда каркас закончен
      const done = fr >= b.F, top = b.y0 + b.F * b.fh;
      setI(iRoof, bi * 2, b.x, top + 0.25, b.z, done ? b.w + 0.5 : 0, 0.5, b.d + 0.5);
      setI(iRoof, bi * 2 + 1, b.x - b.w * 0.15, top + 1.3, b.z - b.d * 0.12, done && !b.podium ? b.w * 0.32 : 0, 1.6, b.d * 0.3);
    });
    if (instDirty) { for (const m of [iSlab, iCol, iGlass, iInt, iBalc, iFw, iRoof, iSw]) m.instanceMatrix.needsUpdate = true; instDirty = false; }
  };

  // ---------- школа, склад, коттеджи ----------
  const schoolG = new THREE.Group();
  root.add(schoolG);
  add(new THREE.Mesh(K.merge([mass(-64, -12, 36, 8, 8.4, 0, 11.2, 24), mass(-69, 5, 26, 8, 8.4, 0, 11.2, 24), mass(-66, -3.5, 8, 9, 8.4, 0, 11.2, 24)]), mSchool), true, true, schoolG);
  add(new THREE.Mesh(K.merge([K.box(36.4, 0.5, 0.3, -64, 8.6, -16.05), K.box(36.4, 0.5, 0.3, -64, 8.6, -7.95), K.box(5, 1.6, 4, -72, 9.2, -12), K.box(4, 1.2, 3, -62, 9, 5)]), mConc), true, true, schoolG);
  const shedG = new THREE.Group();
  root.add(shedG);
  add(new THREE.Mesh(mass(78, -78, 14, 10, 6, 0, 24, 8), mShed), true, true, shedG);
  add(new THREE.Mesh(K.merge([K.box(14.6, 0.4, 10.6, 78, 6.2, -78), K.box(6, 0.3, 3, 80, 1.2, -71.5)]), mRoof), true, true, shedG);
  const HOUSES = [];
  // дома встают по очереди от перекрёстка к краю посёлка, пока камера подлетает к коттеджам
  for (const hx of COT_X) for (const hz of COT_Z) HOUSES.push({ x: hx, z: hz, front: hz < 60 ? hz + 4 : hz - 4, w: 0.08 + (Math.abs(hx + 30) / 56) * 0.16 + (hz > 60 ? 0.03 : 0) });
  const houseGeo = mass(0, 0, 8, 8, 4, 0, 8, 20.8);
  const roofGeo = (() => {
    const g = new THREE.CylinderGeometry(1, 1, 8.8, 3, 1).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2);
    g.scale(1, 1.5, 8.8 / 1.732);
    g.translate(0, 0.75, 0);
    const n = g.toNonIndexed();
    n.computeVertexNormals();
    return n;
  })();
  const iHouse = im(houseGeo, mHouse, HOUSES.length, true), iHRoof = im(roofGeo, mRoof, HOUSES.length, true);

  // ---------- узел связи: зал в разрезе, шкафы 42U ----------
  const rackFace = (emi) => K.tex(256, 512, (g, w, h) => {
    g.fillStyle = emi ? '#000' : '#15191a'; g.fillRect(0, 0, w, h);
    const unit = h / 42;
    const dev = (col, u0, n, kind) => {
      const x0 = col * 128 + 10, y0 = u0 * unit, ww = 108, hh = n * unit - 2;
      if (!emi) { g.fillStyle = kind === 'odf' ? '#a7b0ae' : kind === 'srv' ? '#7d8786' : kind === 'ups' ? '#202627' : '#1d2223'; g.fillRect(x0, y0, ww, hh); g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(x0, y0, ww, 1.5); }
      if (kind === 'odf') for (let i = 0; i < 12; i++) { g.fillStyle = emi ? '#000' : '#3b7f58'; g.fillRect(x0 + 8 + i * 8, y0 + hh * 0.35, 5, hh * 0.35); }
      if (kind === 'olt' || kind === 'sw') for (let i = 0; i < 16; i++) { g.fillStyle = emi ? (i % 5 === 3 ? '#c98a3a' : '#07d0b2') : '#9aa5a3'; g.fillRect(x0 + 6 + i * 6.4, y0 + hh * 0.3, 4, emi ? 2.5 : hh * 0.45); }
      if (kind === 'nvr') { g.fillStyle = emi ? '#07d0b2' : '#2a3233'; g.fillRect(x0 + 8, y0 + hh * 0.4, 18, 3); }
      if (kind === 'srv') for (let i = 0; i < 6; i++) { g.fillStyle = emi ? (i === 2 ? '#07d0b2' : '#000') : '#55605f'; g.fillRect(x0 + 6 + i * 17, y0 + 3, 14, hh - 6); }
      if (kind === 'ups') { g.fillStyle = emi ? '#5fe8d4' : '#0e2a26'; g.fillRect(x0 + 40, y0 + 8, 30, 14); }
    };
    dev(0, 2, 2, 'odf'); dev(0, 5, 2, 'odf'); dev(0, 9, 1, 'olt'); dev(0, 11, 1, 'olt'); dev(0, 14, 1, 'sw'); dev(0, 16, 1, 'sw'); dev(0, 20, 2, 'odf');
    dev(1, 3, 2, 'nvr'); dev(1, 7, 2, 'srv'); dev(1, 10, 2, 'srv'); dev(1, 30, 4, 'ups'); dev(1, 35, 5, 'ups');
    if (!emi) { g.strokeStyle = '#2b3233'; g.lineWidth = 6; g.strokeRect(3, 3, 122, h - 6); g.strokeRect(131, 3, 122, h - 6); }
  });
  const rackMat = std({ map: rackFace(false), emissiveMap: rackFace(true), emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.55, metalness: 0.3 });
  const rackSet = (list, parent) => {
    const bodies = [], fronts = [];
    for (const [x, z, kind, faceX] of list) {
      bodies.push(K.box(faceX ? 1.6 : 1.5, 4.6, faceX ? 1.5 : 1.6, x, 2.3, z));
      const f = new THREE.PlaneGeometry(1.36, 4.45), uv = f.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 0.5 + (kind === 'net' ? 0 : 0.5));
      if (faceX) f.rotateY(Math.PI / 2);
      f.translate(faceX ? x + 0.81 : x, 2.3, faceX ? z : z + 0.81);
      fronts.push(f);
    }
    add(new THREE.Mesh(K.merge(bodies), mDark), true, true, parent);
    add(new THREE.Mesh(K.merge(fronts), rackMat), false, false, parent);
  };
  const nodeWalls = new THREE.Group(), nodeRacks = new THREE.Group();
  root.add(nodeWalls, nodeRacks);
  add(new THREE.Mesh(K.merge([K.box(16, 5, 0.35, 0, 2.5, -5.83), K.box(0.35, 5, 12, -7.83, 2.5, 0), K.box(16, 1.3, 0.35, 0, 0.65, 5.83), K.box(0.35, 1.3, 12, 7.83, 0.65, 0)]), mPlaster), true, true, nodeWalls);
  add(new THREE.Mesh(K.box(16.6, 0.3, 12.6, 0, 0.15, 0), mConc), false, true, nodeWalls);
  rackSet([[-6.2, -4.6, 'net'], [-4.6, -4.6, 'net'], [-3.0, -4.6, 'pwr'], [-1.4, -4.6, 'pwr']], nodeRacks);
  const bizRacks = new THREE.Group();
  root.add(bizRacks);
  rackSet([[-50.6, -53.2, 'net', true], [-50.6, -51.6, 'net', true]], bizRacks);

  // ---------- траншеи, отвалы грунта, трубы ПНД ----------
  const TU = { uProg: { value: 0 }, uClose: { value: 0 } };
  const ribbon = (paths, wdt, y) => {
    const pos = [], uv = [], nor = [];
    for (const pts of paths) {
      const L = plen(pts);
      let acc = 0;
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (l < 1e-3) continue;
        const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, nx = -dz * wdt / 2, nz = dx * wdt / 2, ex = dx * wdt / 2, ez = dz * wdt / 2;
        const u0 = acc / LMAX, u1 = (acc + l) / LMAX, A = [a[0] - (i ? ex : 0), a[1] - (i ? ez : 0)], B = [b[0] + ex, b[1] + ez];
        const q = [[A[0] - nx, A[1] - nz, u0, 0], [A[0] + nx, A[1] + nz, u0, 1], [B[0] + nx, B[1] + nz, u1, 1], [B[0] - nx, B[1] - nz, u1, 0]];
        for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(q[k][0], y, q[k][1]); uv.push(q[k][2], q[k][3]); nor.push(0, 1, 0); }
        acc += l;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    return g;
  };
  const progMat = (m, u, closeU) => {
    m.defines = Object.assign(m.defines || {}, { USE_UV: '' });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uProg = u;
      if (closeU) sh.uniforms.uClose = closeU;
      sh.fragmentShader = 'uniform float uProg;\n' + (closeU ? 'uniform float uClose;\n' : '') + sh.fragmentShader.replace('void main() {', 'void main() {\n  if (vUv.x > uProg' + (closeU ? ' || abs(vUv.y - 0.5) > 0.5 * (1.0 - uClose)' : '') + ') discard;');
    };
    m.customProgramCacheKey = () => 'prog' + (closeU ? 'c' : '');
    return m;
  };
  const trench = add(new THREE.Mesh(ribbon(R2ALL, 1.9, 0.035), progMat(new THREE.MeshBasicMaterial({ color: 0x17130f }), TU.uProg, TU.uClose)), false, false);
  const PU = { value: 0 };
  const pipeGeo = (() => {
    const geos = R2ALL.map((pts) => {
      const path = new THREE.CurvePath();
      for (let i = 0; i < pts.length - 1; i++) path.add(new THREE.LineCurve3(new V3(pts[i][0], 0.3, pts[i][1]), new V3(pts[i + 1][0], 0.3, pts[i + 1][1])));
      const L = path.getLength(), g = new THREE.TubeGeometry(path, Math.max(4, Math.ceil(L * 0.7)), 0.3, 6, false), uv = g.attributes.uv;
      for (let k = 0; k < uv.count; k++) uv.setX(k, uv.getX(k) * (L / LMAX));
      return g;
    });
    return K.merge(geos);
  })();
  const pipes = add(new THREE.Mesh(pipeGeo, progMat(std({ color: 0xd8661c, roughness: 0.5, envMapIntensity: 0.5 }), PU)), true, true);
  const MOUNDS = [];
  for (const pts of R2ALL) {
    const L = plen(pts);
    for (let d = 1.4; d < L - 0.5; d += 2.7) { const p = along(pts, d); MOUNDS.push({ x: p.x - p.dz * 2.3, z: p.z + p.dx * 2.3, u: d / LMAX, s: 0.75 + rnd() * 0.5 }); }
  }
  const iMound = im(new THREE.SphereGeometry(1, 10, 6), mDirt, MOUNDS.length, true);
  const moundSt = { dg: -1, cl: -1 };

  // ---------- колодцы ККС-2 и муфты МТОК-96 ----------
  const WELLS = [[0, -30, 1], [-30, -30, 1], [-30, 0, 1], [-30, 30, 1], [0, 30, 0], [30, 30, 1], [30, 0, 1], [30, -30, 0], [30, -12, 1], [-30, PZ, 0], [46, -4, 0], [0, -37.5, 0]];
  const wellGeo = K.merge([K.box(3, 3.4, 0.3, 0, -1.9, -1.5), K.box(3, 3.4, 0.3, 0, -1.9, 1.5), K.box(0.3, 3.4, 3, -1.5, -1.9, 0), K.box(0.3, 3.4, 3, 1.5, -1.9, 0), K.box(3, 0.3, 3, 0, -3.6, 0)]);
  const iWell = im(wellGeo, std({ color: 0x8d918c, roughness: 0.95 }), WELLS.length, true);
  const iHatch = im(new THREE.CylinderGeometry(0.95, 0.95, 0.14, 20).translate(0, 0.07, 0), mIron, WELLS.length, true);
  const mtokGeo = K.merge([new THREE.CylinderGeometry(0.55, 0.55, 1.9, 14), new THREE.SphereGeometry(0.55, 14, 8).translate(0, 0.95, 0), new THREE.SphereGeometry(0.55, 14, 8).translate(0, -0.95, 0)]).rotateZ(Math.PI / 2);
  const MT = WELLS.filter((w) => w[2]);
  const iMtok = im(mtokGeo, std({ color: 0x2c3235, roughness: 0.55, metalness: 0.15 }), MT.length, false);
  const glowPts = (pts, color, size) => {
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3));
    const p = new THREE.Points(g, new THREE.PointsMaterial({ map: K.glowTex(), color, size, sizeAttenuation: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    root.add(p);
    return p;
  };
  const mtokGlow = glowPts(MT.map(([x, z]) => [x, FY + 0.4, z]), C.mint, 7);
  mtokGlow.renderOrder = 0;
  const wellSt = { v: '' };

  // ---------- мачты и антенны РРЛ ----------
  const mastG1 = new THREE.Group(), mastG2 = new THREE.Group();
  mastG1.position.set(MAST1.x, 0, MAST1.z);
  mastG2.position.set(MAST2.x, 6, MAST2.z);
  root.add(mastG1, mastG2);
  const mastGeo = (h) => K.merge([new THREE.CylinderGeometry(0.16, 0.26, h, 8).translate(0, h / 2, 0), new THREE.CylinderGeometry(0.7, 0.7, 0.12, 12).translate(0, h - 1.2, 0), K.box(0.08, h * 0.9, 0.08, 0.3, h * 0.45, 0)]);
  add(new THREE.Mesh(mastGeo(MAST1.y + 0.6), mSteel), true, true, mastG1);
  add(new THREE.Mesh(mastGeo(MAST2.y - 6 + 0.6), mSteel), true, true, mastG2);
  const dish = (at, to) => {
    const g = new THREE.Group();
    add(new THREE.Mesh(new THREE.CylinderGeometry(1.05, 0.55, 0.5, 28).rotateX(Math.PI / 2).translate(0, 0, 0.1), mWhite), true, true, g);
    add(new THREE.Mesh(K.box(0.75, 0.75, 0.6, 0, 0, -0.45), mDark), true, true, g);
    g.position.copy(at);
    g.lookAt(to);
    root.add(g);
    return g;
  };
  const dish1 = dish(MAST1, MAST2), dish2 = dish(MAST2, MAST1);
  const fresnel = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.MeshBasicMaterial({ color: C.copper, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  const bDir = MAST2.clone().sub(MAST1);
  fresnel.scale.set(bDir.length() / 2, 3.2, 3.2);
  fresnel.position.copy(MAST1).add(MAST2).multiplyScalar(0.5);
  fresnel.quaternion.setFromUnitVectors(new V3(1, 0, 0), bDir.clone().normalize());
  fresnel.renderOrder = 5;
  root.add(fresnel);

  // ---------- башенные краны: решётчатая башня растёт вместе с домом ----------
  const crane = (x, z, jibL, ry) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    root.add(g);
    const SEC = 2.4, n = 26, a = 0.7, dl = Math.hypot(2 * a, SEC), ang = Math.atan2(2 * a, SEC);
    const secGeo = K.merge([
      K.box(0.16, SEC, 0.16, -a, SEC / 2, -a), K.box(0.16, SEC, 0.16, a, SEC / 2, -a), K.box(0.16, SEC, 0.16, -a, SEC / 2, a), K.box(0.16, SEC, 0.16, a, SEC / 2, a),
      K.box(2 * a, 0.09, 0.09, 0, 0.05, -a), K.box(2 * a, 0.09, 0.09, 0, 0.05, a), K.box(0.09, 0.09, 2 * a, -a, 0.05, 0), K.box(0.09, 0.09, 2 * a, a, 0.05, 0),
      K.box(0.07, dl, 0.07, 0, SEC / 2, -a, 0, 0, -ang), K.box(0.07, dl, 0.07, 0, SEC / 2, a, 0, 0, ang), K.box(0.07, dl, 0.07, -a, SEC / 2, 0, ang, 0, 0), K.box(0.07, dl, 0.07, a, SEC / 2, 0, -ang, 0, 0),
    ]);
    const mast = im(secGeo, mYellow, n, true, g);
    for (let i = 0; i < n; i++) { tm.makeTranslation(0, i * SEC, 0); mast.setMatrixAt(i, tm); }
    mast.count = 0;
    add(new THREE.Mesh(K.box(4.5, 0.8, 4.5, 0, 0.4, 0), mCounter), true, true, g);
    const top = new THREE.Group();
    g.add(top);
    const jib = [K.box(2.2, 0.7, 2.2, 0, 0.35, 0), K.box(0.36, 5.4, 0.36, 0, 3.3, 0)];
    for (const zz of [-0.55, 0.55]) jib.push(K.box(jibL, 0.13, 0.13, jibL / 2 + 1, 0.8, zz));
    jib.push(K.box(jibL, 0.13, 0.13, jibL / 2 + 1, 2.0, 0));
    for (let s = 1; s < jibL; s += 2) {
      jib.push(K.box(0.07, Math.hypot(1.2, 0.55), 0.07, s + 1, 1.4, -0.27, Math.atan2(0.55, 1.2), 0, 0), K.box(0.07, Math.hypot(1.2, 0.55), 0.07, s + 1, 1.4, 0.27, -Math.atan2(0.55, 1.2), 0, 0));
      jib.push(K.box(0.07, 0.07, 1.1, s + 1, 0.8, 0));
    }
    jib.push(K.box(9, 0.3, 1.6, -4.5, 0.8, 0));
    add(new THREE.Mesh(K.merge(jib), mYellow), true, true, top);
    add(new THREE.Mesh(K.merge([K.box(1.8, 2.4, 1.8, -7.6, 0.1, 0), K.box(1.8, 2.4, 1.8, -5.6, 0.1, 0)]), mCounter), true, true, top);
    add(new THREE.Mesh(K.box(1.4, 1.5, 1.3, 1.2, -0.4, 1.25), mCab), true, true, top);
    const ties = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 6, 0, jibL * 0.62, 2.0, 0, 0, 6, 0, -8.4, 0.95, 0], 3)), new THREE.LineBasicMaterial({ color: 0x8d8f87 }));
    top.add(ties);
    const trolley = add(new THREE.Mesh(K.box(1.2, 0.4, 1.0, 0, 0.45, 0), mDark), true, true, top);
    const hook = add(new THREE.Mesh(K.box(0.7, 0.9, 0.7, 0, 0, 0), mYellow), true, true, top);
    const cable = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, -1, 0], 3)), new THREE.LineBasicMaterial({ color: 0x6f7570 }));
    top.add(cable);
    return { g, mast, top, trolley, hook, cable, SEC, n, jibL, ry, h: -1 };
  };
  const cranes = [crane(0, -61, 26, 0.6), crane(-44, -82, 24, 2.4)];
  const crCam = new THREE.Group();
  add(new THREE.Mesh(K.box(0.5, 0.42, 0.9), mWhite), true, true, crCam);
  const crCone = new THREE.Mesh(new THREE.ConeGeometry(4.5, 14, 22, 1, true).translate(0, -7, 0).rotateX(0.35),new THREE.MeshBasicMaterial({ color: C.copper, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  crCone.renderOrder = 5;
  crCam.add(crCone);
  crCam.position.set(0.4, -0.7, -1.5);
  cranes[0].top.add(crCam);
  const updCrane = (cr, targetTop, k) => {
    const erect = mo(0.2, 1.0), dis = mo(11.0, 11.6), h = Math.max(20, targetTop + 9) * erect * (1 - dis);
    cr.g.visible = h > 0.6;
    if (!cr.g.visible) return;
    const cnt = Math.min(cr.n, Math.max(1, Math.ceil(h / cr.SEC)));
    cr.mast.count = cnt;
    cr.top.position.y = cnt * cr.SEC;
    cr.top.rotation.y = cr.ry + Ts * 1.9 + M * 0.2 + k;
    const tx = 6 + (0.5 + 0.5 * Math.sin(Ts * 3.1 + k)) * (cr.jibL - 8), drop = 4 + (0.5 + 0.5 * Math.sin(Ts * 2.3 + k * 2)) * Math.max(2, cnt * cr.SEC - targetTop - 6);
    cr.trolley.position.x = tx;
    cr.hook.position.set(tx, 0.6 - drop, 0);
    const p = cr.cable.geometry.attributes.position;
    p.setXYZ(0, tx, 0.3, 0); p.setXYZ(1, tx, 0.6 - drop + 0.45, 0);
    p.needsUpdate = true;
  };

  // ---------- экскаваторы на траншее кольца ----------
  const excavator = () => {
    const g = new THREE.Group();
    root.add(g);
    add(new THREE.Mesh(K.merge([K.box(4.4, 0.9, 1.0, 0, 0.45, -1.15), K.box(4.4, 0.9, 1.0, 0, 0.45, 1.15), K.box(2.4, 0.5, 1.6, 0, 0.7, 0)]), mIron), true, true, g);
    const upper = new THREE.Group();
    upper.position.y = 1.0;
    g.add(upper);
    add(new THREE.Mesh(K.merge([K.box(3.2, 1.1, 2.5, -0.2, 0.55, 0), K.box(0.9, 1.0, 2.5, -1.95, 0.6, 0)]), mYellow), true, true, upper);
    add(new THREE.Mesh(K.box(1.3, 1.5, 1.1, 0.6, 1.4, 0.65), mCab), true, true, upper);
    const boom = new THREE.Group();
    boom.position.set(1.1, 1.0, -0.45);
    upper.add(boom);
    add(new THREE.Mesh(K.box(4.2, 0.5, 0.45, 2.1, 0, 0), mYellow), true, true, boom);
    const stick = new THREE.Group();
    stick.position.set(4.2, 0, 0);
    boom.add(stick);
    add(new THREE.Mesh(K.box(3, 0.38, 0.38, 1.5, 0, 0), mYellow), true, true, stick);
    const bucket = new THREE.Group();
    bucket.position.set(3, 0, 0);
    stick.add(bucket);
    add(new THREE.Mesh(K.box(0.9, 0.9, 1.0, 0.35, -0.2, 0), mIron), true, true, bucket);
    return { g, upper, boom, stick, bucket };
  };
  const EXC = [excavator(), excavator()];
  const posExc = (e, pts, d, phase) => {
    const p = along(pts, d);
    e.g.position.set(p.x, 0, p.z);
    e.g.rotation.y = Math.atan2(-p.dz, p.dx);
    e.upper.rotation.y = 0.55 * Math.max(0, Math.sin(phase * 0.5));
    e.boom.rotation.z = 0.45 + 0.25 * Math.sin(phase);
    e.stick.rotation.z = -1.55 + 0.4 * Math.sin(phase + 1.2);
    e.bucket.rotation.z = -0.7 + 0.6 * Math.sin(phase + 2.2);
  };

  // ---------- забор стройки, штаб в бытовках ----------
  const fenceG = new THREE.Group();
  root.add(fenceG);
  const fence = (x0, z0, x1, z1, gate) => {
    const segs = [[x0, z0, x1, z0], [x1, z0, x1, z1], [x0, z1, x1, z1], [x0, z0, x0, z1]], out = [];
    for (const [a, b, c, d] of segs) {
      if (gate && b === z0 && d === z0) { out.push(K.box(gate[0] - a, 1.6, 0.12, (a + gate[0]) / 2, 0.8, b), K.box(c - gate[1], 1.6, 0.12, (gate[1] + c) / 2, 0.8, b)); continue; }
      out.push(K.box(Math.max(0.12, Math.abs(c - a)), 1.6, Math.max(0.12, Math.abs(d - b)), (a + c) / 2, 0.8, (b + d) / 2));
    }
    return out;
  };
  add(new THREE.Mesh(K.merge(fence(-24, -36.5, 24, -90, [16, 22]).concat(fence(-90, -37, -37, -90, [-44, -38]))), mFence), true, true, fenceG);
  add(new THREE.Mesh(K.merge([K.box(2.4, 2.6, 6, 20.2, 1.3, -60), K.box(2.4, 2.6, 6, 22.6, 1.3, -60), K.box(2.4, 2.6, 6, 21.4, 3.9, -60)]), mWhite), true, true, fenceG);
  add(new THREE.Mesh(K.merge([K.box(4.9, 0.12, 6.2, 21.4, 2.62, -60), K.box(0.12, 1.4, 0.12, 21.4, 5.9, -58), new THREE.CylinderGeometry(0.4, 0.4, 0.16, 12).translate(21.4, 6.65, -58)]), mIron), true, true, fenceG);

  // ---------- опоры освещения у коттеджей, сплиттеры, терминалы ONT ----------
  const polesG = new THREE.Group();
  root.add(polesG);
  add(new THREE.Mesh(K.merge(POLES.flatMap((x) => [new THREE.CylinderGeometry(0.17, 0.22, PY + 0.6, 8).translate(x, (PY + 0.6) / 2, PZ), K.box(0.12, 0.12, 1.6, x, PY - 0.2, PZ), K.box(0.1, 0.1, 1.5, x, PY + 0.4, PZ + 0.75), K.box(0.5, 0.18, 0.7, x, PY + 0.32, PZ + 1.45)])), mSteel), true, true, polesG);
  const splG = new THREE.Group();
  root.add(splG);
  add(new THREE.Mesh(K.merge(SPL.map((x) => K.box(1.1, 1.3, 0.5, x, 5.8, PZ + 0.45))), mWhite), true, true, splG);
  add(new THREE.Mesh(K.merge(SPL.map((x) => K.box(0.18, 0.18, 0.05, x + 0.3, 6.2, PZ + 0.72))), mLed), false, false, splG);
  const ontG = new THREE.Group();
  root.add(ontG);
  add(new THREE.Mesh(K.merge(HOUSES.map((h) => K.box(0.9, 0.6, 0.14, h.x + 1.6, 1.7, h.front + (h.z < 60 ? 0.08 : -0.08)))), mWhite), true, true, ontG);
  add(new THREE.Mesh(K.merge(HOUSES.map((h) => K.box(0.2, 0.12, 0.04, h.x + 1.6, 1.78, h.front + (h.z < 60 ? 0.17 : -0.17)))), mLed), false, false, ontG);

  // ---------- фонари вдоль улиц: ночью горят ----------
  const LAMPS = [];
  for (const c of [-30, 30]) for (const e of [-6.4, 6.4]) for (let v = -84; v <= 84; v += 14) {
    if (Math.abs(Math.abs(v) - 30) < 8) continue;
    LAMPS.push([c + e, v, -Math.sign(e), 0], [v, c + e, 0, -Math.sign(e)]);
  }
  const lampGeo = K.merge([new THREE.CylinderGeometry(0.09, 0.12, 4.4, 6).translate(0, 2.2, 0), K.box(1.2, 0.08, 0.08, 0.55, 4.35, 0), K.box(0.5, 0.14, 0.32, 1.1, 4.28, 0)]);
  const iLamp = im(lampGeo, mSteel, LAMPS.length, true);
  const lampHeads = LAMPS.map(([x, z, dx, dz]) => [x + dx * 1.1, 4.1, z + dz * 1.1]).concat(POLES.map((x) => [x, PY + 0.2, PZ + 1.45]));
  const lampGlow = glowPts(lampHeads, 0xffd59a, 5.5);
  lampGlow.renderOrder = 8;
  const lampSt = { v: -1 };

  // ---------- деревья: растут при благоустройстве; у реки стоят с самого начала ----------
  const TREES = [];
  for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2 + 0.2; TREES.push([Math.cos(a) * 18.5, Math.sin(a) * 18.5, 0]); }
  TREES.push([-4, -55, 0], [4, -55, 0], [-4, -67, 0], [4, -67, 0], [-20, -61, 0], [20, -68, 0]);
  for (const h of HOUSES) TREES.push([h.x + 2.6, h.z < 60 ? h.z - 5.4 : h.z + 5.4, 0]);
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) if (rnd() < 0.78) { const x = 42 + i * 8.6 + (rnd() - 0.5) * 4, z = 42 + j * 8.6 + (rnd() - 0.5) * 4; if (Math.hypot(x - 72, z - 70) > 9) TREES.push([x, z, 0]); }
  for (let v = -84; v <= 30; v += 12) { if (Math.abs(Math.abs(v) - 30) < 9) continue; TREES.push([-38.6, v, 0], [38.6, v, 0]); }
  for (let k = 0; k < 9; k++) { const a = Math.PI * (0.52 + (k / 8) * 0.46); TREES.push([RC[0] + Math.cos(a) * 31, RC[1] + Math.sin(a) * 31, 1], [RC[0] + Math.cos(a) * 51, RC[1] + Math.sin(a) * 51, 1]); }
  TREES.forEach((t) => { t.push(0.8 + rnd() * 0.45, Math.hypot(t[0], t[1]) / 130); });
  const iCrown = im(K.merge([new THREE.IcosahedronGeometry(1.5, 1).translate(0, 2.9, 0), new THREE.IcosahedronGeometry(1.0, 1).translate(0.4, 4.0, 0.2)]), mTree, TREES.length, true);
  const iTrunk = im(new THREE.CylinderGeometry(0.15, 0.2, 2.0, 6).translate(0, 1.0, 0), mTrunk, TREES.length, true);
  const treeSt = { v: -1 };

  // ---------- камеры, Wi-Fi, домофоны, домовой узел ----------
  const CAMS = TOWERS.map((t) => [t.x - 2.6, 3.4, t.z + 6.25, 0, -0.7, 1, 0])
    .concat([[-45.7, 5, -12, 1, -0.55, 0.25, 0], [-56, 5, 9.2, 0.25, -0.55, 1, 0], [-47.6, 4.4, 24.4, -0.7, -0.5, -0.6, 1], [9.3, 5, 7.3, 1, -0.6, 1, 1], [-9.3, 5, 7.3, -0.6, -0.6, 1, 1], [-30.8, 4.6, 40, -0.2, -0.6, 1, 1], [-44.4, 4.6, -52, 1, -0.55, 0.3, 0], [40, 4.4, 40, 1, -0.6, 1, 1]]);
  const camBody = [], camCone = [], down0 = new V3(0, -1, 0), fwd = new V3(0, 0, 1);
  for (const [x, y, z, dx, dy, dz, pole] of CAMS) {
    const dir = new V3(dx, dy, dz).normalize();
    camBody.push(K.box(0.42, 0.38, 0.9).applyQuaternion(tq.setFromUnitVectors(fwd, dir)).translate(x, y, z));
    if (pole) camBody.push(new THREE.CylinderGeometry(0.09, 0.11, y, 6).translate(x, y / 2, z));
    camCone.push(new THREE.ConeGeometry(2.3, 6, 20, 1, true).translate(0, -3, 0).applyQuaternion(tq.setFromUnitVectors(down0, dir)).translate(x, y, z));
  }
  const camG = new THREE.Group();
  root.add(camG);
  add(new THREE.Mesh(K.merge(camBody), mWhite), true, true, camG);
  const coneMat = new THREE.MeshBasicMaterial({ color: C.copper, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const cones = new THREE.Mesh(K.merge(camCone), coneMat);
  cones.renderOrder = 5;
  root.add(cones);
  const WIFI = [[0, -61, 8.5], [13, 13, 8], [-64, 18, 8], [64, 64, 10]];
  const apG = new THREE.Group();
  root.add(apG);
  add(new THREE.Mesh(K.merge(WIFI.flatMap(([x, z]) => [new THREE.CylinderGeometry(0.12, 0.14, 4, 6).translate(x, 2, z), new THREE.CylinderGeometry(0.55, 0.55, 0.2, 16).translate(x, 4.1, z)])), mWhite), true, true, apG);
  const domeMat = new THREE.MeshBasicMaterial({ color: C.mint, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const domes = new THREE.Mesh(K.merge(WIFI.map(([x, z, r]) => new THREE.SphereGeometry(r, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2).translate(x, 0.05, z))), domeMat);
  domes.renderOrder = 5;
  root.add(domes);
  const siteDome = new THREE.Mesh(new THREE.SphereGeometry(7, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2).translate(21.4, 0.05, -58), new THREE.MeshBasicMaterial({ color: C.mint, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  siteDome.renderOrder = 5;
  root.add(siteDome);
  const wifiRings = new THREE.InstancedMesh(new THREE.RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), WIFI.length);
  wifiRings.frustumCulled = false;
  wifiRings.renderOrder = 5;
  root.add(wifiRings);
  const flatG = new THREE.Group();
  root.add(flatG);
  const HOUSE_NODE = new V3(15.2, 0.8, -43.4);
  add(new THREE.Mesh(K.merge(TOWERS.map((t) => K.box(0.6, 0.9, 0.12, t.x + 2, 1.2, t.z + 6.07)).concat([K.box(2.4, 1.6, 1.2, HOUSE_NODE.x, HOUSE_NODE.y, HOUSE_NODE.z)])), mDark), true, true, flatG);
  add(new THREE.Mesh(K.merge(TOWERS.map((t) => K.box(0.3, 0.12, 0.04, t.x + 2, 1.45, t.z + 6.15)).concat([K.box(1.6, 0.12, 0.04, HOUSE_NODE.x, 1.2, HOUSE_NODE.z + 0.62)])), mLed), false, false, flatG);

  // ---------- сеть NLS: светящиеся кабели; длина в развёртке общая, поэтому свет бежит с одной скоростью ----------
  const NETS = [];
  const tubeGeo = (paths, r) => {
    const curves = paths.map((pts) => { const p = new THREE.CurvePath(); for (let i = 0; i < pts.length - 1; i++) p.add(new THREE.LineCurve3(new V3(...pts[i]), new V3(...pts[i + 1]))); return p; });
    const lens = curves.map((c) => c.getLength()), Lm = Math.max(...lens);
    const geo = K.merge(curves.map((c, i) => {
      const g = new THREE.TubeGeometry(c, Math.max(4, Math.ceil(lens[i] * 0.8)), r, 6, false), uv = g.attributes.uv;
      for (let k = 0; k < uv.count; k++) uv.setX(k, uv.getX(k) * (lens[i] / Lm));
      return g;
    }));
    geo.userData.len = Lm;
    return geo;
  };
  const net = (paths, o) => {
    const mk = (geo, extra) => {
      const mat = K.tubeMat(Object.assign({ color: o.color != null ? o.color : C.mint, speed: o.speed || 10, gap: o.gap || 16, progress: 0 }, extra));
      mat.uniforms.uLen.value = geo.userData.len;
      const m = new THREE.Mesh(geo, mat);
      m.renderOrder = o.under ? 0 : 4;
      return m;
    };
    const pulse = o.pulse != null ? o.pulse : 1.2;
    const core = mk(tubeGeo(paths, o.r), { core: o.core != null ? o.core : 0.95, pow: 0.4, pulse });
    const halo = mk(tubeGeo(paths, o.r * (o.halo || 4.2)), { core: 0.14, opacity: 0.9, pow: 1.6, pulse: pulse * 1.8 });
    const g = new THREE.Group();
    g.add(halo, core);
    root.add(g);
    const n = { g, mats: [core.material, halo.material], base: [1, 0.9], p: o.p, o: o.o };
    NETS.push(n);
    return n;
  };
  const upTo = (pts2, y) => { const a = at3(pts2, FY), l = pts2[pts2.length - 1]; a.push([l[0], y, l[1]]); return a; };
  const rect3 = (x, z, w, d, y) => [[x - w / 2, y, z - d / 2], [x + w / 2, y, z - d / 2], [x + w / 2, y, z + d / 2], [x - w / 2, y, z + d / 2], [x - w / 2, y, z - d / 2]];
  const sag = (a, b, s, n) => { const out = []; for (let i = 0; i <= n; i++) { const t = i / n; out.push([K.lerp(a[0], b[0], t), K.lerp(a[1], b[1], t) - s * 4 * t * (1 - t), K.lerp(a[2], b[2], t)]); } return out; };
  const chain = (xs, z, y, s) => { const out = []; for (let i = 0; i < xs.length - 1; i++) { const seg = sag([xs[i], y, z], [xs[i + 1], y, z], s, 8); if (i) seg.shift(); out.push(...seg); } return out; };
  // проект: трассы пунктиром на поверхности
  net(R2ALL.map((p) => at3(p, 0.14)), { r: 0.2, speed: 3, gap: 2.8, core: 0.1, pulse: 2.6, halo: 3, p: () => ph('plan', 0.3, 0.85), o: () => 1 - lit(1.35, 1.9) });
  // кольцо и ввод от ЦОД NLS под улицами
  net([at3(R2.feeder, FY)], { r: 0.5, speed: 16, gap: 22, under: true, p: () => ph('ring', 0.25, 0.42), o: () => dim(3) });
  net([at3(R2.ringA, FY), at3(R2.ringB, FY)], { r: 0.5, speed: 16, gap: 22, under: true, p: () => ph('ring', 0.4, 0.8), o: () => dim(3) });
  net([upTo(R2.nodeN, 0.4), upTo(R2.nodeW, 0.4)], { r: 0.4, speed: 12, gap: 12, under: true, p: () => ph('ring', 0.65, 0.9), o: () => dim(3) });
  net([[[0, 0.4, -5.4], [0, 4.9, -5.4], [-5.6, 4.9, -5.4], [-5.6, 4.6, -4.9]], [[-7.4, 0.4, 0], [-7.4, 4.9, 0], [-7.4, 4.9, -4.6], [-6.95, 4.6, -4.6]]], { r: 0.22, speed: 6, gap: 5, p: () => ph('ring', 0.75, 0.97), o: () => dim(3, 0.3) });
  net([[[-1.4, 4.9, -5.2], [6.5, 4.9, -5.2], [6.5, 4.9, -6.8], [6.5, 18.6, -6.8]]], { r: 0.2, speed: 6, gap: 5, p: () => ph('rrl', 0.4, 0.6), o: () => dim(4, 0.3) });
  net([[MAST1.toArray(), MAST2.toArray()]], { r: 0.2, speed: 22, gap: 15, color: C.copper, pulse: 1.8, p: () => ph('rrl', 0.6, 0.92), o: () => dim(4, 0.3) });
  // ЖК: ввод в домовой узел, каналы во дворе, стояки, отводы к квартирам, крыши на сети
  net([upTo(R2.res, 0.6).concat([[14.6, 0.6, -43.4]])], { r: 0.4, speed: 11, gap: 11, under: true, p: () => ph('flats', 0.1, 0.3), o: () => dim(8) });
  net([[[14.6, -1.4, -43.4], [13.8, -1.4, -43.4], [13.8, -1.4, -45.2]], [[13.8, -1.4, -43.4], [-10.2, -1.4, -43.4], [-10.2, -1.4, -45.2]], [[0, -1.4, -43.4], [0, -1.4, -71.4], [13.8, -1.4, -71.4], [13.8, -1.4, -73.2]], [[0, -1.4, -71.4], [-10.2, -1.4, -71.4], [-10.2, -1.4, -73.2]]], { r: 0.3, speed: 8, gap: 9, under: true, p: () => ph('flats', 0.2, 0.4), o: () => dim(8) });
  TOWERS.forEach((t) => {
    net([[[t.x + 1.8, -1.4, t.z + 1.8], [t.x + 1.8, t.h - 0.3, t.z + 1.8]]], {
      r: 0.3, speed: 9, gap: 6,
      p: () => K.clamp((topOf(t) + 1.4) / (t.h + 1.1), 0, 1),
      o: () => Math.max(ph('frame', 0.25, 0.55) * 0.38, ph('flats', 0.3, 0.5) * dim(8)),
    });
  });
  net(TOWERS.map((t) => rect3(t.x, t.z, 12.4, 12.4, t.h + 0.6)), { r: 0.13, speed: 7, gap: 9, halo: 5, p: () => ph('flats', 0.85, 1.0), o: () => dim(8, 0.55) });
  // бизнес-центр: два ввода с разных сторон кольца, серверная, стояк до кровли
  net([upTo(R2.bizA, 0.6), upTo(R2.bizB, 0.6)], { r: 0.4, speed: 11, gap: 11, under: true, p: () => ph('biz', 0.25, 0.55), o: () => dim(6) });
  net([[[-45.4, 0.6, -50], [-49.4, 0.6, -50], [-49.4, 0.6, -52.4]], [[-50, 0.6, -45.4], [-50, 0.6, -49.4], [-49.4, 0.6, -50.8]], [[-49.4, 0.6, -52.4], [-49.4, 0.6, -61.8], [-61.8, 0.6, -61.8], [-61.8, BCT.h - 0.4, -61.8]]], { r: 0.32, speed: 9, gap: 7, p: () => Math.min(ph('biz', 0.45, 0.9), K.clamp((topOf(BCT) + 20) / (BCT.h + 20), 0, 1)), o: () => dim(6) });
  net([rect3(BCT.x, BCT.z, 20.4, 20.4, BCT.h + 0.6)], { r: 0.13, speed: 7, gap: 9, halo: 5, p: () => ph('biz', 0.85, 1.0) * (frameOf(BCT) >= BCT.F ? 1 : 0), o: () => dim(6, 0.55) });
  // школа
  net([upTo(R2.school, 0.6)], { r: 0.36, speed: 10, gap: 10, under: true, p: () => ph('cam', 0.2, 0.45), o: () => dim(9) });
  net([rect3(-64, -12, 36.4, 8.4, 8.75)], { r: 0.13, speed: 7, gap: 9, halo: 5, p: () => ph('cam', 0.4, 0.7), o: () => dim(9, 0.55) });
  // коттеджи: подъём на опору, кабель по опорам, отводы в дома, коньки крыш на сети
  net([upTo(R2.cot, PY)], { r: 0.36, speed: 11, gap: 10, under: true, p: () => ph('cot', 0.3, 0.5), o: () => dim(7) });
  net([chain([-30, -42, -54, -68, -82], PZ, PY, 0.7), chain([-30, -16, -2, 12], PZ, PY, 0.7)], { r: 0.28, speed: 10, gap: 9, p: () => ph('cot', 0.45, 0.75), o: () => dim(7) });
  net(HOUSES.map((h) => sag([h.x < -30 ? SPL[0] : SPL[1], 5.8, PZ + 0.4], [h.x, 3.1, h.front + (h.z < 60 ? 0.05 : -0.05)], 0.9, 10)), { r: 0.14, speed: 5, gap: 5, halo: 5, p: () => ph('cot', 0.7, 0.95), o: () => dim(7) });
  net(HOUSES.map((h) => [[h.x - 4.4, 6.3, h.z], [h.x + 4.4, 6.3, h.z]]),{ r: 0.11, speed: 4, gap: 6, halo: 5, p: () => ph('cot', 0.9, 1.0), o: () => dim(7, 0.5) });
  // задел под следующую очередь: труба уже в земле
  net([at3(R2.phase2, FY)], { r: 0.4, speed: 3, gap: 4, core: 0.32, color: C.copper, under: true, p: () => ph('dig', 0.55, 0.95), o: () => K.lerp(0.25, 1, Math.max(foc(10), foc(2) * 0.6)) });

  // отводы к квартирам на этажах ЖК: загораются снизу вверх
  const dropPos = [], dropF = [], dropT = [];
  TOWERS.forEach((t, j) => {
    for (let k = 1; k < t.F; k++) {
      const y = k * FH + 0.55, f = (k + 0.5) / t.F;
      for (const [ax, az] of [[-3.3, -3.3], [3.3, -3.3], [-3.3, 3.3], [3.3, 3.3]]) { dropPos.push(t.x + 1.8, y, t.z + 1.8, t.x + ax, y, t.z + az); dropF.push(f, f); dropT.push(j, j); }
    }
  });
  const dropU = { uLit: { value: [0, 0, 0, 0] }, uOp: { value: 0 }, uColor: { value: new THREE.Color(0x9ff3e4) } };
  const dropGeo = new THREE.BufferGeometry();
  dropGeo.setAttribute('position', new THREE.Float32BufferAttribute(dropPos, 3));
  dropGeo.setAttribute('aF', new THREE.Float32BufferAttribute(dropF, 1));
  dropGeo.setAttribute('aT', new THREE.Float32BufferAttribute(dropT, 1));
  const drops = new THREE.LineSegments(dropGeo, new THREE.ShaderMaterial({
    uniforms: dropU,
    vertexShader: 'attribute float aF; attribute float aT; uniform float uLit[4]; varying float vA; void main(){ float l = 0.0; for (int i = 0; i < 4; i++) { if (abs(aT - float(i)) < 0.5) l = uLit[i]; } vA = step(aF, l); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 uColor; uniform float uOp; varying float vA; void main(){ if (vA < 0.5) discard; gl_FragColor = vec4(uColor, uOp);\n#include <encodings_fragment>\n}',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  drops.renderOrder = 4;
  root.add(drops);

  // голограммы: ЖК 0, бизнес-центр 1, школа 2, узел связи 3, коттеджи 4, склад 5, следующая очередь 6
  TOWERS.forEach((t) => ghost(t.x, t.z, t.w, t.d, t.h, 0, 0, FH * 3));
  ghost(POD.x, POD.z, POD.w, POD.d, 6, 0, 1, 3);
  ghost(BCT.x, BCT.z, BCT.w, BCT.d, BCT.h - 6, 6, 1, 4.8);
  ghost(-64, -12, 36, 8, 8.4, 0, 2, 2.8); ghost(-69, 5, 26, 8, 8.4, 0, 2, 2.8); ghost(-66, -3.5, 8, 9, 8.4, 0, 2, 0);
  ghost(0, 0, 16, 12, 5, 0, 3, 0);
  HOUSES.forEach((h) => ghost(h.x, h.z, 8, 8, 4, 0, 4, 0));
  ghost(78, -78, 14, 10, 6, 0, 5, 0);
  ghost(52, -6, 12, 12, 32.4, 0, 6, 3.6); ghost(72, -6, 12, 12, 28.8, 0, 6, 3.6); ghost(62, 10, 14, 10, 21.6, 0, 6, 3.6);
  const mkG = (arr, grp, line) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
    g.setAttribute('aG', new THREE.Float32BufferAttribute(grp, 1));
    const m = line ? new THREE.LineSegments(g, ghostMat(0.78)) : new THREE.Mesh(g, ghostMat(0.065));
    m.renderOrder = 7;
    m.frustumCulled = false;
    root.add(m);
    return m;
  };
  mkG(GF, GFg, false);
  mkG(GE, GEg, true);

  // ---------- подписи ----------
  const labels = new K.Labels(layer, cam);
  const LBL = [];
  // подпись видна, пока прокрутка стоит на своём этапе; обзорные подписи района — ещё и на вступлении
  const lbl = (c, html, pos, cls) => {
    const it = labels.add(html, typeof pos === 'function' ? pos : (v) => v.set(pos[0], pos[1], pos[2]), cls);
    it.c = c; it.c2 = cls && cls.indexOf('lbl-o') >= 0 ? 0 : -9; it.on = false;
    LBL.push(it);
    return it;
  };
  lbl(CH.plan, '<b>Жилой комплекс</b>', [0, 42, -61], 'lbl-o');
  lbl(CH.plan, '<b>Бизнес-центр</b>', [-64, 48, -64], 'lbl-o');
  lbl(CH.plan, '<b>Школа</b>', [-64, 10, -4], 'lbl-o minor');
  lbl(CH.plan, '<b>Коттеджи</b>', [-36, 8, 61], 'lbl-o');
  lbl(CH.plan, '<b>Узел связи</b>', [0, 7, 0], 'lbl-o');
  lbl(CH.plan, '<b>Склад за рекой</b>', [78, 8, -78], 'lbl-o minor');
  lbl(CH.plan, '<b>Следующая очередь</b>', [62, 34, 0], 'lbl-o minor');
  lbl(CH.plan, '<b>Кольцо оптики</b><small>трасса по проекту</small>', [-30, 0.3, 12]);
  lbl(CH.dig, '<b>Траншея и трубы ПНД</b><small>в общей траншее со стройкой</small>', (v) => v.set(EXC[0].g.position.x, 4.6, EXC[0].g.position.z));
  lbl(CH.dig, '<b>Колодец ККС-2</b>', [0, 0.6, 30]);
  lbl(CH.dig, '<b>Трубы в подвалы домов</b>', [12, 0.6, -41.6], 'minor');
  lbl(CH.dig, '<b>Задел под следующую очередь</b>', [46, 0.6, -8], 'minor');
  lbl(CH.ring, '<b>Кольцо оптики</b><small>48 волокон, связь с двух сторон</small>', [8, 0, 30]);
  lbl(CH.ring, '<b>Узел связи</b><small>кросс, OLT, коммутатор, ИБП</small>', [-3.8, 6, -4.6]);
  lbl(CH.ring, '<b>Муфта МТОК-96</b><small>в колодце</small>', [30, 0.4, 0], 'minor');
  lbl(CH.ring, '<b>Ввод от ЦОД NLS</b>', [30, 0.4, 84], 'minor');
  lbl(CH.rrl, '<b>Антенна на узле связи</b>', [MAST1.x, MAST1.y + 1.6, MAST1.z]);
  lbl(CH.rrl, '<b>Антенна на складе</b>', [MAST2.x, MAST2.y + 1.6, MAST2.z]);
  lbl(CH.rrl, '<b>Река</b><small>кабель здесь не проложить</small>', [63, 0.5, -63], 'minor');
  lbl(CH.frame, '<b>Слаботочный стояк</b><small>растёт вместе с этажами</small>', [13.8, 18, -45.2]);
  lbl(CH.frame, '<b>Камера на кране</b>', (v) => crCam.getWorldPosition(v), 'minor');
  lbl(CH.frame, '<b>Интернет для штаба стройки</b>', [21.4, 7, -58], 'minor');
  lbl(CH.biz, '<b>Два ввода</b><small>с разных сторон кольца</small>', [-30, 0.6, -40]);
  lbl(CH.biz, '<b>Серверная</b><small>шкаф с коммутаторами</small>', [-50.6, 4.6, -52.4], 'minor');
  lbl(CH.biz, '<b>Коммутатор на каждом этаже</b>', [-61.6, 30, -61.6]);
  lbl(CH.cot, '<b>Кабель по опорам</b>', [-68, PY + 0.8, PZ], 'minor');
  lbl(CH.cot, '<b>Сплиттер 1:8</b><small>в коробке на опоре</small>', [SPL[0], 6.6, PZ + 0.4]);
  lbl(CH.cot, '<b>Терминал ONT</b><small>в каждом доме</small>', [-0.4, 1.9, 67.9]);
  lbl(CH.flats, '<b>Домовой узел</b><small>кросс и сплиттеры</small>', [HOUSE_NODE.x, 1.8, HOUSE_NODE.z]);
  lbl(CH.flats, '<b>Оптика в каждую квартиру</b><small>терминал ONT</small>', [15.1, 30, -43.9]);
  lbl(CH.flats, '<b>Домофон у подъезда</b>', [-10, 1.8, -40.6], 'minor');
  lbl(CH.cam, '<b>Камеры у подъездов</b>', [-14.6, 3.6, -40.8]);
  lbl(CH.cam, '<b>Камеры у школы</b>', [-45.7, 5.4, -12], 'minor');
  lbl(CH.cam, '<b>Wi-Fi в сквере</b>', [13, 8.6, 13]);
  lbl(CH.cam, '<b>Wi-Fi на стадионе</b>', [-64, 8.6, 18], 'minor');
  lbl(CH.done, '<b>Следующая очередь</b><small>трубы и колодцы уже в земле</small>', [46, 2, -8]);
  lbl(CH.done, '<b>Мониторинг 24/7</b><small>из ЦОД NLS</small>', [30, 0.4, 84], 'minor');

  // ---------- объекты для наведения и нажатия: переход к своему этапу ----------
  const PICK = [];
  const pick = (id, a, b, name) => PICK.push({ box: new THREE.Box3(new V3(...a), new V3(...b)), i: CH[id], name });
  pick('ring', [-9, 0, -7], [9, 8, 7], 'Узел связи района');
  pick('flats', [-18.5, 0, -81.5], [18.5, 42, -40.5], 'Жилой комплекс');
  pick('biz', [-79.5, 0, -79.5], [-44.5, 48, -44.5], 'Бизнес-центр');
  pick('cam', [-82.5, 0, -16.5], [-45.5, 9, 9.5], 'Школа');
  pick('cot', [-86.5, 0, 45.5], [16.5, 8, 76.5], 'Коттеджный посёлок');
  pick('rrl', [70.5, 0, -83.5], [85.5, 18, -72.5], 'Склад за рекой');
  pick('done', [44, 0, -14], [80, 33, 16], 'Следующая очередь');
  pick('cam', [37, 0, 37], [90, 6, 90], 'Парк');
  for (const [x0, z0, x1, z1] of [[-35, -35, 35, -25], [-35, 25, 35, 35], [-35, -25, -25, 25], [25, -25, 35, 25]]) pick('ring', [x0, -1, z0], [x1, 0.3, z1], 'Кольцо оптики под улицами');

  // ---------- кадр каждого этапа: цель, размер в кадре, соотношение сторон, поворот и наклон камеры ----------
  const VIEWS = {
    all: { t: [0, 6, -6], s: 190, ar: 1.5, az: 0, el: 33 },
    plan: { t: [0, 0, 0], s: 172, ar: 1.2, az: -6, el: 62 },
    dig: { t: [-2, 0, -2], s: 112, ar: 1.35, az: 8, el: 38 },
    ring: { t: [-2, 0, -4], s: 122, ar: 1.3, az: -4, el: 44 },
    rrl: { t: [42, 8, -42], s: 96, ar: 1.5, az: 14, el: 26 },
    frame: { t: [0, 16, -62], s: 80, ar: 1.0, az: -12, el: 22 },
    biz: { t: [-60, 20, -60], s: 82, ar: 1.0, az: 10, el: 24 },
    cot: { t: [-36, 3, 62], s: 62, ar: 1.8, az: -4, el: 30 },
    flats: { t: [0, 17, -60], s: 74, ar: 1.0, az: 18, el: 18 },
    cam: { t: [-20, 4, -12], s: 112, ar: 1.5, az: 4, el: 40 },
    done: { t: [0, 8, -8], s: 200, ar: 1.5, az: 22, el: 30 },
  };
  const VW = SID.map((id) => VIEWS[id] || VIEWS.all);
  const vc = { t: new V3(), s: 1, ar: 1, az: 0, el: 0 };
  // между этапами камера облетает макет: чуть выше и дальше в середине перехода
  const viewAt = (T) => {
    const k = Math.max(0, Math.min(NCH - 1, Math.floor(T))), u = smoother(K.seg(T, k + 0.04, k + 0.62)), a = VW[k], b = VW[k + 1], arc = Math.sin(Math.PI * u);
    vc.t.set(K.lerp(a.t[0], b.t[0], u), K.lerp(a.t[1], b.t[1], u), K.lerp(a.t[2], b.t[2], u));
    vc.s = Math.exp(K.lerp(Math.log(a.s), Math.log(b.s), u)) * (1 + 0.16 * arc);
    vc.ar = K.lerp(a.ar, b.ar, u);
    vc.az = K.lerp(a.az, b.az, u);
    vc.el = K.lerp(a.el, b.el, u) + 7 * arc;
    return vc;
  };

  // ---------- область кадра: в начале справа от вступления, дальше слева от карточки этапа ----------
  let W = 1, H = 1, R0 = { x0: 0, x1: 1, y0: 0, y1: 1 }, R1 = R0;
  const flow = document.getElementById('storyFlow'), rail = document.getElementById('storyRail');
  const hdrH = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hdr')) || 68;
  const measure = () => {
    const sr = stage.getBoundingClientRect(), hdr = hdrH();
    const rr = rail && rail.offsetParent ? rail.getBoundingClientRect() : null;
    const card = flow && flow.querySelector('.chap-card'), cr = card ? card.getBoundingClientRect() : null;
    const intro = flow && flow.querySelector('.story-intro'), ir = intro ? intro.getBoundingClientRect() : null;
    const side = !!cr && cr.left - sr.left > W * 0.45;
    if (side) {
      const yb = rr ? rr.top - sr.top - 14 : H - 24;
      R1 = { x0: 20, x1: cr.left - sr.left - 24, y0: hdr + 18, y1: yb };
      R0 = { x0: ir ? ir.right - sr.left + 28 : 20, x1: W - 20, y0: hdr + 18, y1: yb };
    } else {
      const y0 = (rr ? rr.bottom - sr.top : hdr) + 10;
      R0 = R1 = { x0: 6, x1: W - 6, y0, y1: Math.max(y0 + 120, H * 0.5 - 10) };
    }
  };
  const resize = (w, h) => { W = w; H = h; K.fit(renderer, w, h); cam.aspect = w / h; measure(); };
  K.watchSize(stage, resize);
  window.addEventListener('storylayout', measure);

  // ---------- мышь: повернуть макет, наведение и выбор объекта ----------
  const drag = { az: 0, el: 0, on: false, id: null, x: 0, y: 0, moved: 0, touch: false };
  const ndc = new THREE.Vector2(), rcast = new THREE.Raycaster(), hitP = new V3();
  let ptr = null, hoverDirty = false, ready = false;
  const tipB = document.createElement('b'), tipS = document.createElement('span');
  if (tip) tip.append(tipB, tipS);
  const setNdc = (e) => { const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); return r; };
  const pickAt = () => {
    rcast.setFromCamera(ndc, cam);
    let best = null, bd = Infinity;
    for (const p of PICK) if (rcast.ray.intersectBox(p.box, hitP)) { const d = hitP.distanceToSquared(rcast.ray.origin); if (d < bd) { bd = d; best = p; } }
    return best;
  };
  const setHover = (p) => {
    canvas.style.cursor = drag.on ? 'grabbing' : p ? 'pointer' : 'grab';
    if (!tip) return;
    if (!p || !ptr || drag.on) { tip.hidden = true; return; }
    tipB.textContent = p.name;
    tipS.textContent = 'Этап «' + TOUR[p.i].pill + '» · нажмите, чтобы перейти';
    tip.hidden = false;
    tip.style.transform = 'translate(' + Math.min(ptr.x + 16, W - 260) + 'px,' + Math.max(ptr.y - 64, 8) + 'px)';
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    Object.assign(drag, { on: true, id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0, touch: e.pointerType === 'touch' });
    if (!drag.touch && canvas.setPointerCapture) canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    const r = setNdc(e);
    ptr = { x: e.clientX - r.left, y: e.clientY - r.top, mouse: e.pointerType === 'mouse' };
    hoverDirty = true;
    if (!drag.on || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
    drag.az = K.clamp(drag.az - dx * 0.22, -55, 55);
    if (!drag.touch) drag.el = K.clamp(drag.el + dy * 0.12, -16, 18);
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!drag.on) return;
    drag.on = false;
    if (drag.moved < 6 && ready) { setNdc(e); const p = pickAt(); if (p && UI.storyGo) UI.storyGo(p.i); }
  });
  canvas.addEventListener('pointercancel', () => { drag.on = false; });
  canvas.addEventListener('pointerleave', () => { ptr = null; setHover(null); });

  // ---------- состояние макета для позиции истории ----------
  const litRes = (b) => {
    const j = TOWERS.indexOf(b);
    return Math.max(ph('flats', 0.35 + j * 0.05, 0.8 + j * 0.04), night);
  };
  const updScene = () => {
    night = lit(9.25, 9.85);
    // голограммы проекта
    const gBase = 1 - 0.62 * lit(1.25, 1.9), O = ghostU.uOp.value;
    O[0] = gBase * (1 - mo(9.6, 11.2));
    O[1] = gBase * (1 - mo(8.2, 9.2));
    O[2] = gBase * (1 - mo(7.2, 8.6));
    O[3] = gBase * (1 - ph('ring', 0.25, 0.6));
    O[4] = gBase * (1 - ph('cot', 0.12, 0.45));
    O[5] = gBase * (1 - mo(0.1, 0.8));
    O[6] = 0.32 + 0.68 * Math.max(1 - lit(1.25, 1.9), foc(10));
    // грунт, асфальт после труб, газоны при благоустройстве; рентген, когда показываем сеть под землёй
    GU.uRoad.value = mo(2.2, 4.0);
    GU.uLawn.value = mo(12.1, 13.3);
    const xr = Math.max(foc(3) * 0.58, foc(6) * 0.36, foc(8) * 0.32, foc(7) * 0.26, foc(9) * 0.2, foc(10) * 0.34, night * 0.34);
    groundMat.opacity = 0.96 - xr;
    // траншеи, трубы, отвалы
    const dg = ph('dig', 0.25, 0.95), cl = ph('ring', 0.05, 0.3);
    TU.uProg.value = dg; TU.uClose.value = cl; PU.value = Math.max(0, dg - 0.03);
    trench.visible = dg > 0.001 && cl < 0.999;
    pipes.visible = dg > 0.04;
    pipes.position.y = K.lerp(0, FY - 0.3, cl);
    if (Math.abs(moundSt.dg - dg) > 1e-4 || Math.abs(moundSt.cl - cl) > 1e-4) {
      moundSt.dg = dg; moundSt.cl = cl;
      MOUNDS.forEach((m, i) => { const s = K.clamp((dg - m.u) * 30, 0, 1) * (1 - cl) * m.s; setI(iMound, i, m.x, 0.05, m.z, 1.25 * s, 0.5 * s, 1.0 * s); });
      iMound.instanceMatrix.needsUpdate = true;
      iMound.visible = dg > 0 && cl < 1;
    }
    // колодцы опускаются в траншею, муфты встают в колодцы
    const wKey = Ts.toFixed(4);
    if (wellSt.v !== wKey) {
      wellSt.v = wKey;
      const mt = ph('ring', 0.55, 0.85);
      let j = 0;
      WELLS.forEach(([x, z, has], i) => {
        const e = K.ease.out(ph('dig', 0.45 + i * 0.035, 0.6 + i * 0.035)), y = (1 - e) * 16;
        if (e <= 0) { iWell.setMatrixAt(i, ZERO); iHatch.setMatrixAt(i, ZERO); }
        else { tm.makeTranslation(x, y, z); iWell.setMatrixAt(i, tm); iHatch.setMatrixAt(i, tm); }
        if (has) {
          const alongX = Math.abs(z) === 30 && Math.abs(x) !== 30;
          tq.setFromAxisAngle(tv.set(0, 1, 0), alongX ? 0 : Math.PI / 2);
          if (mt > 0) { tm.compose(ts.set(x, FY, z), tq, tv.set(mt, mt, mt)); iMtok.setMatrixAt(j, tm); } else iMtok.setMatrixAt(j, ZERO);
          j++;
        }
      });
      iWell.instanceMatrix.needsUpdate = iHatch.instanceMatrix.needsUpdate = iMtok.instanceMatrix.needsUpdate = true;
    }
    // узел связи и шкафы
    nodeWalls.scale.y = Math.max(0.001, K.ease.out(ph('ring', 0.25, 0.55)));
    nodeWalls.visible = nodeWalls.scale.y > 0.002;
    nodeRacks.scale.y = Math.max(0.001, K.ease.out(ph('ring', 0.5, 0.8)));
    nodeRacks.visible = nodeRacks.scale.y > 0.002;
    bizRacks.scale.y = Math.max(0.001, K.ease.out(ph('biz', 0.4, 0.6)));
    bizRacks.visible = bizRacks.scale.y > 0.002;
    rackMat.emissiveIntensity = 1.4 * Math.max(ph('ring', 0.75, 0.95), ph('biz', 0.5, 0.7));
    // постройки застройщика
    shedG.scale.y = Math.max(0.001, K.ease.out(mo(0.1, 0.8)));
    shedG.visible = shedG.scale.y > 0.002;
    schoolG.scale.y = Math.max(0.001, K.ease.out(mo(7.0, 8.6)));
    schoolG.visible = schoolG.scale.y > 0.002;
    HOUSES.forEach((h, i) => {
      const e = ph('cot', h.w, h.w + 0.16), s = e > 0 ? K.ease.back(e) : 0;
      setI(iHouse, i, h.x, 0, h.z, s > 0 ? 1 : 0, Math.max(0.001, s), 1);
      setI(iHRoof, i, h.x, 4 * s, h.z, s > 0 ? 1 : 0, Math.max(0.001, s), 1);
    });
    iHouse.instanceMatrix.needsUpdate = iHRoof.instanceMatrix.needsUpdate = true;
    updFloors((b) => (b.res ? litRes(b) : Math.max(ph('biz', 0.55, 0.95), night)));
    updCrane(cranes[0], Math.max(...TOWERS.map(topOf)), 0);
    updCrane(cranes[1], topOf(BCT), 1.7);
    crCone.material.opacity = ph('frame', 0.4, 0.7) * (0.05 + 0.1 * foc(5));
    crCam.visible = ph('frame', 0.35, 0.5) > 0;
    fenceG.scale.y = Math.max(0.001, mo(0.15, 0.45) * (1 - mo(11.4, 11.9)));
    fenceG.visible = fenceG.scale.y > 0.002;
    siteDome.material.opacity = ph('frame', 0.3, 0.6) * (1 - mo(11.4, 11.9)) * (0.03 + 0.07 * foc(5));
    // экскаваторы идут по траншее кольца с двух сторон
    const ev = ph('dig', 0.15, 0.3) * (1 - ph('ring', 0.02, 0.25));
    EXC.forEach((e, k) => {
      e.g.visible = ev > 0.001;
      if (!e.g.visible) return;
      e.g.scale.setScalar(Math.max(0.001, ev));
      posExc(e, k ? R2.ringB : R2.ringA, Math.max(0.5, dg * LMAX - 2.4), Ts * 26 + k * 1.7);
    });
    // РРЛ через реку
    mastG1.scale.y = Math.max(0.001, K.ease.out(ph('rrl', 0.3, 0.55)));
    mastG2.scale.y = mastG1.scale.y;
    mastG1.visible = mastG2.visible = mastG1.scale.y > 0.002;
    const ds = K.ease.back(ph('rrl', 0.5, 0.7));
    dish1.scale.setScalar(Math.max(0.001, ds)); dish2.scale.setScalar(Math.max(0.001, ds));
    dish1.visible = dish2.visible = ds > 0.002;
    fresnel.material.opacity = ph('rrl', 0.7, 1.0) * (0.02 + 0.06 * foc(4));
    // коттеджи: опоры, сплиттеры, терминалы
    polesG.scale.y = Math.max(0.001, K.ease.out(ph('cot', 0.3, 0.46)));
    polesG.visible = polesG.scale.y > 0.002;
    splG.visible = ph('cot', 0.6, 0.8) > 0;
    ontG.visible = ph('cot', 0.85, 1.0) > 0;
    // фонари вдоль улиц ставят вместе с асфальтом
    const ls = mo(3.2, 4.4);
    if (Math.abs(lampSt.v - ls) > 1e-4) {
      lampSt.v = ls;
      LAMPS.forEach(([x, z, dx, dz], i) => { if (ls <= 0) { iLamp.setMatrixAt(i, ZERO); return; } tq.setFromAxisAngle(tv.set(0, 1, 0), Math.atan2(-dz, dx)); tm.compose(ts.set(x, 0, z), tq, tv.set(1, ls, 1)); iLamp.setMatrixAt(i, tm); });
      iLamp.instanceMatrix.needsUpdate = true;
    }
    // деревья растут от центра района к краям
    const gr = ph('cam', 0.2, 0.9) * 1.25;
    if (Math.abs(treeSt.v - gr) > 1e-4) {
      treeSt.v = gr;
      TREES.forEach(([x, z, pre, s, d], i) => {
        const k = pre ? 1 : K.ease.out(K.clamp((gr - d) * 3.2, 0, 1)), q = s * k;
        if (q <= 0.001) { iCrown.setMatrixAt(i, ZERO); iTrunk.setMatrixAt(i, ZERO); return; }
        tm.compose(tv.set(x, 0, z), tq.identity(), ts.set(q, q, q));
        iCrown.setMatrixAt(i, tm); iTrunk.setMatrixAt(i, tm);
      });
      iCrown.instanceMatrix.needsUpdate = iTrunk.instanceMatrix.needsUpdate = true;
    }
    // камеры, Wi-Fi, домофоны и домовой узел
    camG.visible = ph('cam', 0.45, 0.6) > 0;
    coneMat.opacity = ph('cam', 0.5, 0.9) * (0.05 + 0.1 * foc(9)) + night * 0.02;
    apG.visible = ph('cam', 0.5, 0.75) > 0;
    domeMat.opacity = ph('cam', 0.6, 0.95) * (0.025 + 0.065 * foc(9));
    flatG.visible = ph('flats', 0.15, 0.35) > 0;
    dropU.uLit.value = TOWERS.map((t) => litRes(t));
    dropU.uOp.value = 0.85 * dim(8, 0.35) * ph('flats', 0.3, 0.45);
    drops.visible = dropU.uOp.value > 0.002;
    // ночь при сдаче района: солнце уходит, горят окна, фонари и сеть
    sun.intensity = K.lerp(2.1, 0.22, night);
    sun.color.copy(SUN_DAY).lerp(SUN_NIGHT, night);
    hemi.intensity = K.lerp(0.5, 0.1, night);
    fillL.intensity = K.lerp(0.34, 0.06, night);
    for (const m of STD) m.envMapIntensity = m.userData.env * (1 - 0.82 * night);
    mInt.color.setScalar(0.3 + 0.55 * night);
    mHouse.emissiveIntensity = 1.3 * night;
    mSchool.emissiveIntensity = 0.55 * night;
    lampGlow.material.opacity = 0.95 * night;
    section.style.setProperty('--night', night.toFixed(3));
  };

  // ---------- кадр ----------
  let introT = 0, introE = Ts > 0.5 || K.reduced ? 1 : 0, lastTs = -1, orbit = 0;
  const tick = (dt, t) => {
    introT += dt;
    const Tt = getT();
    if (K.reduced) Ts = Math.round(Tt);
    else { Ts += (Tt - Ts) * (1 - Math.exp(-dt * 4.5)); if (Math.abs(Tt - Ts) < 2e-4) Ts = Tt; }
    M = D.monthAt(Ts);
    if (introE < 1) introE = Ts > 0.5 ? 1 : K.ease.inOut(K.seg(introT, 0.15, 2.6));
    if (Math.abs(Ts - lastTs) > 1e-5) { lastTs = Ts; updScene(); renderer.shadowMap.needsUpdate = true; }
    if (!ready && introT > 1.4) { ready = true; if (UI.cityReady) UI.cityReady(); }

    // свет по кабелям, голограммы, Wi-Fi, муфты
    const tt = K.reduced ? 0 : t, netK = 1 + 0.3 * night;
    for (const n of NETS) {
      const p = n.p(), o = n.o();
      n.g.visible = p > 0.001 && o > 0.004;
      if (!n.g.visible) continue;
      for (let k = 0; k < 2; k++) { const u = n.mats[k].uniforms; u.uProgress.value = p; u.uOpacity.value = n.base[k] * o * netK; u.uTime.value = tt; }
    }
    rimMat.uniforms.uTime.value = tt;
    ghostU.uTime.value = tt;
    ghostU.uDraw.value = introE;
    // сканирование участка: в заставке и на этапе проекта
    const scanS = Ts < 0.12 ? K.seg(introT, 0.2, 2.6) : K.seg(Ts, 0.12, 0.85);
    GU.uScan.value = scanS > 0 && scanS < 1 && !K.reduced ? -140 + 280 * scanS : -999;
    mtokGlow.material.opacity = ph('ring', 0.6, 0.9) * (0.25 + 0.55 * foc(3)) * (0.75 + 0.25 * Math.sin(tt * 3));
    const wOp = domeMat.opacity;
    WIFI.forEach(([x, z, r], k) => {
      const q = K.reduced ? 0.5 : (tt * 0.4 + k * 0.33) % 1;
      tm.makeScale(r * q + 0.01, 1, r * q + 0.01).setPosition(x, 0.12, z);
      wifiRings.setMatrixAt(k, tm);
      wifiRings.setColorAt(k, tc.set(C.mint).multiplyScalar((1 - q) * 7 * wOp));
    });
    wifiRings.instanceMatrix.needsUpdate = true;
    if (wifiRings.instanceColor) wifiRings.instanceColor.needsUpdate = true;
    wifiRings.visible = wOp > 0.002;

    // камера: кадр этапа, поворот мышью, медленный облёт ночного района
    if (!drag.on) { drag.az *= Math.exp(-dt * 0.35); drag.el *= Math.exp(-dt * 0.5); }
    orbit = K.lerp(orbit, K.reduced ? 0 : lit(9.6, 10) * 16 * Math.sin(t * 0.07), Math.min(1, dt * 2));
    const v = viewAt(Ts), q = K.smooth(K.clamp(Ts, 0, 1));
    const rx0 = K.lerp(R0.x0, R1.x0, q), rx1 = K.lerp(R0.x1, R1.x1, q), ry0 = K.lerp(R0.y0, R1.y0, q), ry1 = K.lerp(R0.y1, R1.y1, q);
    const rw = Math.max(80, rx1 - rx0), rh = Math.max(80, ry1 - ry0), s = v.s * (1 + 0.24 * (1 - introE));
    const ppu = Math.min(rw / (s * v.ar), rh / s), d = H / (2 * ppu * TAN);
    const az = (BASE_AZ + v.az + drag.az + Math.sin(Ts * 1.3) * 2.5 + orbit) * RAD, el = K.clamp(v.el + drag.el, 8, 82) * RAD;
    cam.position.set(v.t.x + d * Math.cos(el) * Math.sin(az), v.t.y + d * Math.sin(el), v.t.z + d * Math.cos(el) * Math.cos(az));
    cam.lookAt(v.t);
    cam.near = Math.max(2, d - 330);
    cam.far = d + 420;
    cam.setViewOffset(W, H, W / 2 - (rx0 + rx1) / 2, H / 2 - (ry0 + ry1) / 2, W, H);
    cam.updateProjectionMatrix();

    renderer.render(scene, cam);
    if (ptr && ptr.mouse && hoverDirty && ready) { hoverDirty = false; setHover(pickAt()); }
    for (const it of LBL) it.on = ready && (Math.abs(Ts - it.c) < 0.34 || Math.abs(Ts - it.c2) < 0.34);
    labels.update(W, H);
  };
  updScene();
  renderer.shadowMap.needsUpdate = true;
  K.addScene({ el: stage, tick });
})();
