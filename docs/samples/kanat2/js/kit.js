/* Общий набор для 3D-сцен концепта: цикл кадров, материалы свечения, текстуры, подписи.
   three.js r147 (UMD), без постобработки: свечение собрано из аддитивных материалов. */
(() => {
  'use strict';
  const K = (window.K = {});
  const mqReduce = matchMedia('(prefers-reduced-motion: reduce)');
  K.reduced = mqReduce.matches;
  if (mqReduce.addEventListener) mqReduce.addEventListener('change', (e) => { K.reduced = e.matches; });
  K.coarse = matchMedia('(pointer: coarse)').matches;
  K.hasGL = (() => {
    try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); }
    catch (e) { return false; }
  })();
  K.ok = !!(window.THREE && K.hasGL);

  K.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  K.seg = (p, a, b) => K.clamp((p - a) / (b - a), 0, 1);
  K.lerp = (a, b, t) => a + (b - a) * t;
  K.smooth = (t) => t * t * (3 - 2 * t);
  K.ease = {
    out: (t) => 1 - Math.pow(1 - t, 3),
    inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    back: (t) => { const c1 = 1.4, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  };
  K.rng = (seed) => { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); };
  const nf = new Intl.NumberFormat('ru-RU');
  K.fmt = (n) => nf.format(Math.round(n));
  K.money = (n) => nf.format(Math.round(n)) + '\u00a0₸';

  // ---------- цикл кадров: рисуем только видимые сцены ----------
  K.scenes = [];
  const sceneObserver = 'IntersectionObserver' in window ? new IntersectionObserver((list) => {
    for (const e of list) { const s = K.scenes.find((x) => x.el === e.target); if (s) s.visible = e.isIntersecting; }
  }, { rootMargin: '160px 0px' }) : null;
  K.addScene = (s) => { s.visible = !sceneObserver; K.scenes.push(s); if (sceneObserver) sceneObserver.observe(s.el); };
  // Частота кадров (Р-11): не чаще 60 в секунду, а без действий пользователя дольше 2,5 с — около 30.
  // На экранах 144–300 Гц видеокарта не работает вхолостую.
  K.lastInput = performance.now();
  const poke = () => { K.lastInput = performance.now(); };
  ['pointerdown', 'pointermove', 'wheel', 'keydown', 'touchstart', 'scroll'].forEach((t) => window.addEventListener(t, poke, { passive: true, capture: true }));
  let last = performance.now();
  const frame = (now) => {
    requestAnimationFrame(frame);
    const gap = now - K.lastInput > 2500 ? 32 : 15.5;
    if (now - last < gap) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    for (const s of K.scenes) {
      if (!s.visible || s.dead) continue;
      try { s.tick(dt, now / 1000); } catch (err) { console.error(err); s.dead = true; }
    }
  };
  requestAnimationFrame(frame);

  if (!K.ok) return;

  THREE.ColorManagement.legacyMode = false;
  const C = (K.C = { bg: 0x090b0b, mint: 0x07d0b2, mint2: 0x088c72, mint3: 0x064b34, copper: 0xd09067, warm: 0x585553 });

  K.renderer = (canvas, o = {}) => {
    const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: !!o.alpha, powerPreference: 'high-performance', preserveDrawingBuffer: !!o.keep });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, o.dpr || 1.5));
    r.outputEncoding = THREE.sRGBEncoding;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = o.exposure || 1;
    if (o.shadows) { r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; }
    return r;
  };

  // Бюджет пикселей сцены (Р-11): 2,4 млн на компьютере, 1,3 млн на телефоне
  K.fit = (r, w, h, cap) => {
    const budget = K.coarse ? 1.3e6 : 2.4e6;
    const dpr = Math.max(0.8, Math.min(window.devicePixelRatio || 1, cap || 1.5, Math.sqrt(budget / Math.max(1, w * h))));
    if (Math.abs(r.getPixelRatio() - dpr) > 0.01) r.setPixelRatio(dpr);
    r.setSize(w, h, false);
  };

  K.watchSize = (el, cb) => {
    const sizeObserver = new ResizeObserver(() => { const w = el.clientWidth, h = el.clientHeight; if (w > 0 && h > 0) cb(w, h); });
    sizeObserver.observe(el);
    return sizeObserver;
  };

  K.fitOrtho = (cam, w, h, viewH) => {
    const a = w / h;
    cam.left = (-viewH * a) / 2; cam.right = (viewH * a) / 2; cam.top = viewH / 2; cam.bottom = -viewH / 2;
    cam.updateProjectionMatrix();
  };

  // ---------- текстуры из canvas ----------
  K.tex = (w, h, draw, o = {}) => {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    if (o.srgb !== false) t.encoding = THREE.sRGBEncoding;
    if (o.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = o.aniso || 4;
    return t;
  };

  let glow = null;
  K.glowTex = () => glow || (glow = K.tex(128, 128, (g, w) => {
    const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.22, 'rgba(255,255,255,.55)');
    gr.addColorStop(0.55, 'rgba(255,255,255,.12)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
  }, { srgb: false }));

  K.glowSprite = (color, size, opacity = 0.6) => {
    const m = new THREE.SpriteMaterial({ map: K.glowTex(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const s = new THREE.Sprite(m);
    s.scale.set(size, size, 1);
    return s;
  };

  // Солнечные панели / светящиеся крыши в духе референса
  let panel = null;
  K.panelTex = () => panel || (panel = K.tex(128, 128, (g, w) => {
    const gr = g.createLinearGradient(0, 0, w, w);
    gr.addColorStop(0, '#2ff0d2'); gr.addColorStop(1, '#06b89d');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
    g.strokeStyle = 'rgba(2,40,33,.7)'; g.lineWidth = 3;
    for (let i = 0; i <= w; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, w); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); }
  }, { repeat: true }));

  // Фасад: карта окон + карта свечения (горят случайные окна)
  K.facade = (seed, mode) => {
    const r = K.rng(seed), cols = 16, rows = 32, cw = 32, ch = 32;
    const office = mode === 'off';
    const lit = [];
    for (let i = 0; i < cols * rows; i++) lit.push(r() < (office ? 0.3 : 0.2) ? (r() < (office ? 0.45 : 0.22) ? 'm' : 'w') : '');
    const draw = (emi) => (g, w, h) => {
      g.fillStyle = emi ? '#000' : office ? '#151b1c' : '#1b2122';
      g.fillRect(0, 0, w, h);
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
        const L = lit[y * cols + x];
        const px = x * cw + (office ? 3 : 7), py = y * ch + (office ? 5 : 9), pw = cw - (office ? 6 : 14), ph = ch - (office ? 9 : 16);
        if (emi) {
          if (!L) continue;
          g.fillStyle = L === 'm' ? 'rgba(7,208,178,.95)' : 'rgba(255,190,120,.8)';
          g.fillRect(px, py, pw, ph);
        } else {
          g.fillStyle = office ? '#0b1213' : '#0e1415';
          g.fillRect(px, py, pw, ph);
          g.fillStyle = 'rgba(255,255,255,.06)';
          g.fillRect(px, py, pw, 2);
        }
      }
      if (!emi) { g.fillStyle = 'rgba(255,255,255,.03)'; for (let y = 0; y < rows; y++) g.fillRect(0, y * ch, w, 2); }
    };
    return {
      map: K.tex(cols * cw, rows * ch, draw(false), { repeat: true }),
      emi: K.tex(cols * cw, rows * ch, draw(true), { repeat: true }),
      cols, rows,
    };
  };

  // ---------- карта окружения для металла (своя «студия» вместо RoomEnvironment) ----------
  K.env = (renderer, o = {}) => {
    const pm = new THREE.PMREMGenerator(renderer);
    const sc = new THREE.Scene();
    sc.add(new THREE.Mesh(new THREE.BoxGeometry(12, 12, 12), new THREE.MeshBasicMaterial({ color: o.room || 0x161b1b, side: THREE.BackSide })));
    const add = (w, h, pos, color, k) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
      m.material.color.multiplyScalar(k);
      m.position.set(pos[0], pos[1], pos[2]);
      m.lookAt(0, 0, 0);
      sc.add(m);
    };
    add(6, 2.2, [0.2, 5.6, 0.4], 0xffffff, o.top || 4);
    add(3, 4, [-5.6, 1.5, 2.5], 0xfff1e2, o.key || 6);
    add(3, 4, [5.6, 1, -2], 0xdbe9ff, o.fill || 2.4);
    add(4, 1.2, [0, 2, -5.6], C.mint, o.rim || 3);
    const rt = pm.fromScene(sc, 0.035);
    pm.dispose();
    sc.traverse((x) => { if (x.geometry) x.geometry.dispose(); if (x.material) x.material.dispose(); });
    return rt.texture;
  };

  // ---------- светящиеся трассы: ядро, ореол и бегущие импульсы данных ----------
  const tubeVS = `
    varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vW;
    void main(){
      vUv = uv;
      vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz;
      vec4 mv = viewMatrix * wp;
      vN = normalize(normalMatrix * normal);
      vV = (projectionMatrix[3][3] > 0.5) ? vec3(0.0, 0.0, 1.0) : normalize(-mv.xyz);
      gl_Position = projectionMatrix * mv;
    }`;
  const tubeFS = `
    uniform vec3 uColor;
    uniform float uOpacity, uTime, uLen, uSpeed, uGap, uProgress, uPulse, uCore, uFade, uPow;
    varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vW;
    void main(){
      if (vUv.x > uProgress) discard;
      float f = abs(dot(normalize(vN), normalize(vV)));
      float body = pow(f, uPow);
      float s = vUv.x * uLen;
      float ph = fract((s - uTime * uSpeed) / uGap);
      float pulse = smoothstep(0.70, 0.95, ph) * (1.0 - smoothstep(0.95, 1.0, ph));
      float head = (1.0 - step(0.999, uProgress)) * smoothstep(uProgress - 0.04, uProgress, vUv.x);
      float a = body * (uCore + uPulse * pulse) * uOpacity + head * body;
      if (uFade > 0.0) a *= 1.0 - smoothstep(uFade * 0.6, uFade, length(vW.xz));
      gl_FragColor = vec4(uColor * (1.0 + pulse * uPulse * 0.6), clamp(a, 0.0, 1.0));
      #include <encodings_fragment>
    }`;

  K.tubeMat = (o = {}) => new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(o.color != null ? o.color : C.mint) },
      uOpacity: { value: o.opacity != null ? o.opacity : 1 },
      uTime: { value: 0 },
      uLen: { value: 10 },
      uSpeed: { value: o.speed != null ? o.speed : 12 },
      uGap: { value: o.gap || 16 },
      uProgress: { value: o.progress != null ? o.progress : 1 },
      uPulse: { value: o.pulse != null ? o.pulse : 1.6 },
      uCore: { value: o.core != null ? o.core : 0.5 },
      uFade: { value: o.fade || 0 },
      uPow: { value: o.pow || 1.4 },
    },
    vertexShader: tubeVS,
    fragmentShader: tubeFS,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  // pts: массив [x, y, z]
  K.tube = (pts, radius, mat) => {
    const path = new THREE.CurvePath();
    for (let i = 0; i < pts.length - 1; i++) path.add(new THREE.LineCurve3(new THREE.Vector3(...pts[i]), new THREE.Vector3(...pts[i + 1])));
    const len = path.getLength();
    const geo = new THREE.TubeGeometry(path, Math.max(8, Math.ceil(len * 1.2)), radius, 6, false);
    const m = new THREE.Mesh(geo, mat);
    if (mat.uniforms) mat.uniforms.uLen.value = len;
    m.userData.len = len;
    m.renderOrder = 3;
    return m;
  };

  // Трасса из двух слоёв: яркое ядро + мягкий ореол
  K.fiber = (pts, o = {}) => {
    const g = new THREE.Group();
    const core = K.tube(pts, o.r || 0.12, K.tubeMat({ core: 0.95, pow: 0.4, pulse: 1.2, speed: o.speed, gap: o.gap, fade: o.fade, color: o.color, progress: o.progress }));
    const halo = K.tube(pts, (o.r || 0.12) * 5, K.tubeMat({ core: 0.16, opacity: o.halo != null ? o.halo : 0.9, pow: 1.6, pulse: 2.2, speed: o.speed, gap: o.gap, fade: o.fade, color: o.color, progress: o.progress }));
    g.add(halo, core);
    g.userData.mats = [core.material, halo.material];
    g.userData.len = core.userData.len;
    return g;
  };
  K.setFiber = (g, key, v) => { for (const m of g.userData.mats) m.uniforms[key].value = v; };

  // ---------- геометрия ----------
  K.box = (w, h, d, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const g = new THREE.BoxGeometry(w, h, d);
    if (rx || ry || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)));
    g.translate(x, y, z);
    return g;
  };
  K.merge = (geos) => {
    const parts = geos.map((g) => (g.index ? g.toNonIndexed() : g));
    let n = 0;
    for (const g of parts) n += g.attributes.position.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
    let o = 0;
    for (const g of parts) {
      const c = g.attributes.position.count;
      pos.set(g.attributes.position.array, o * 3);
      nor.set(g.attributes.normal.array, o * 3);
      if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
      o += c;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return out;
  };

  // ---------- подписи, привязанные к точкам сцены ----------
  K.Labels = class {
    constructor(layer, camera) { this.layer = layer; this.camera = camera; this.items = []; this.v = new THREE.Vector3(); }
    add(html, getPos, cls) {
      const el = document.createElement('div');
      el.className = 'lbl' + (cls ? ' ' + cls : '');
      el.innerHTML = '<span>' + html + '</span>';
      this.layer.appendChild(el);
      const it = { el, getPos, on: true };
      this.items.push(it);
      return it;
    }
    update(w, h) {
      for (const it of this.items) {
        if (!it.on) { it.el.style.visibility = 'hidden'; continue; }
        const p = it.getPos(this.v);
        p.project(this.camera);
        const vis = p.z < 1 && p.x > -1.05 && p.x < 1.05 && p.y > -1.05 && p.y < 1.05;
        it.el.style.visibility = vis ? 'visible' : 'hidden';
        if (!vis) continue;
        // подпись не выходит за левый и правый край сцены
        if (!it.w) it.w = it.el.offsetWidth || 1;
        const half = it.w / 2 + 8, sx = ((p.x + 1) / 2) * w;
        const x = half * 2 < w ? Math.min(Math.max(sx, half), w - half) : sx;
        it.el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + (((1 - p.y) / 2) * h).toFixed(1) + 'px)';
      }
    }
  };

  // Экранные координаты точки (для выносок)
  K.toScreen = (v3, camera, w, h, out) => {
    const p = out || new THREE.Vector3();
    p.copy(v3).project(camera);
    return { x: ((p.x + 1) / 2) * w, y: ((1 - p.y) / 2) * h, ok: p.z < 1 };
  };
})();

/* Дополнение: студийный свет и скруглённые детали для реалистичных товаров (каталог и разборка сервера). */
(() => {
  'use strict';
  const K = window.K;
  if (!K || !K.ok) return;

  // Скруглённый параллелепипед: плоские грани, скруглённые рёбра. UV и группы граней — как у BoxGeometry.
  // userData.ol — 12 рёбер исходного бокса для режима «Чертёж» (рёбра скругления в чертёж не попадают).
  K.rbox = (w, h, d, r = 0.1, seg = 2) => {
    const s = seg * 2 + 1;
    r = Math.max(0.0001, Math.min(r, w / 2, h / 2, d / 2));
    const g = new THREE.BoxGeometry(1, 1, 1, s, s, s).toNonIndexed();
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
    const bx = w / 2 - r, by = h / 2 - r, bz = d / 2 - r, hs = 0.5 / s, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), fx = n.getX(i), fy = n.getY(i), fz = n.getZ(i);
      v.set(x - Math.sign(x) * hs, y - Math.sign(y) * hs, z - Math.sign(z) * hs).normalize();
      const px = bx * Math.sign(x) + v.x * r, py = by * Math.sign(y) + v.y * r, pz = bz * Math.sign(z) + v.z * r;
      p.setXYZ(i, px, py, pz);
      n.setXYZ(i, v.x, v.y, v.z);
      if (fx) uv.setXY(i, fx > 0 ? (d / 2 - pz) / d : (pz + d / 2) / d, (py + h / 2) / h);
      else if (fy) uv.setXY(i, (px + w / 2) / w, fy > 0 ? (d / 2 - pz) / d : (pz + d / 2) / d);
      else uv.setXY(i, fz > 0 ? (px + w / 2) / w : (w / 2 - px) / w, (py + h / 2) / h);
    }
    const a = w / 2, b = h / 2, c = d / 2, L = [], q = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
    for (const [i, j] of q) {
      L.push(-a, i * b, j * c, a, i * b, j * c);
      L.push(i * a, -b, j * c, i * a, b, j * c);
      L.push(i * a, j * b, -c, i * a, j * b, c);
    }
    g.userData.ol = new Float32Array(L);
    g.userData.olOnly = true;
    return g;
  };

  // Перенос и поворот геометрии вместе с её контуром для чертежа
  const m4 = new THREE.Matrix4(), eu = new THREE.Euler(), v3 = new THREE.Vector3();
  K.xf = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    m4.makeRotationFromEuler(eu.set(rx, ry, rz)).setPosition(x, y, z);
    g.applyMatrix4(m4);
    const ol = g.userData.ol;
    if (ol) for (let i = 0; i < ol.length; i += 3) { v3.set(ol[i], ol[i + 1], ol[i + 2]).applyMatrix4(m4); ol[i] = v3.x; ol[i + 1] = v3.y; ol[i + 2] = v3.z; }
    return g;
  };

  // Слияние геометрий с сохранением контуров скруглённых деталей
  K.mergeOl = (geos) => {
    const out = K.merge(geos);
    const ols = geos.map((g) => g.userData.ol).filter(Boolean);
    if (ols.length) {
      const arr = new Float32Array(ols.reduce((n, o) => n + o.length, 0));
      let k = 0;
      ols.forEach((o) => { arr.set(o, k); k += o.length; });
      out.userData.ol = arr;
    }
    out.userData.olOnly = ols.length === geos.length;
    return out;
  };

  // Мягкие края софтбоксов
  let soft = null;
  const softTex = () => soft || (soft = K.tex(128, 128, (g, w, h) => {
    g.filter = 'blur(9px)';
    g.fillStyle = '#fff';
    g.fillRect(18, 18, w - 36, h - 36);
  }, { srgb: false }));

  // Нейтральная фотостудия для отражений: тёмная комната, верхний софтбокс, ключевой, заполняющий и контровые полосы.
  // Без цветных источников: металл и пластик отражают белый свет, как на предметной съёмке.
  K.studioEnv = (renderer, o = {}) => {
    const pm = new THREE.PMREMGenerator(renderer);
    const sc = new THREE.Scene();
    const room = new THREE.Mesh(new THREE.BoxGeometry(26, 16, 26), new THREE.MeshBasicMaterial({ color: o.room != null ? o.room : 0x1c1e1f, side: THREE.BackSide }));
    room.position.y = 4;
    sc.add(room);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 26).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: o.floor != null ? o.floor : 0x0c0d0e }));
    floor.position.y = -3;
    sc.add(floor);
    const panel = (w, h, pos, k, col) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), map: softTex(), transparent: true, depthWrite: false, side: THREE.DoubleSide }));
      m.position.set(pos[0], pos[1], pos[2]);
      m.lookAt(0, 0, 0);
      sc.add(m);
    };
    const rim = o.rim != null ? o.rim : 3.2;
    panel(10, 7, [0, 10.5, 1.5], o.top != null ? o.top : 2.6, 0xfffaf3);
    panel(5, 8, [-10, 3.2, 6.5], o.key != null ? o.key : 4.2, 0xfff2e6);
    panel(4.5, 6.5, [10.5, 2.2, 4.5], o.fill != null ? o.fill : 1.3, 0xeaf1ff);
    panel(14, 1.8, [0, 4.5, -11], rim, 0xffffff);
    panel(1.8, 10, [-11.5, 3.5, -6], rim * 0.55, 0xffffff);
    const rt = pm.fromScene(sc, 0.025);
    pm.dispose();
    sc.traverse((x) => { if (x.geometry) x.geometry.dispose(); if (x.material) x.material.dispose(); });
    return rt.texture;
  };
})();
