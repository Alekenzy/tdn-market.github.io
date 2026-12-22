/* Миниатюры каталога в духе предметной съёмки: один скрытый рендерер по очереди снимает 3D-модели товаров.
   Нейтральная студия (софтбоксы в отражениях), длинный объектив, графитовый фон с глянцевым полом.
   Кадр рендерится в 2×, ключевой свет снимается в нескольких положениях и усредняется — получается мягкая
   тень от большого софтбокса и чистые кромки. Под предметом — слабое отражение в глянцевом полу.
   Одна модель за простой браузера; неизвестная модель пропускается, очередь идёт дальше. */
(() => {
  'use strict';
  if (!window.K || !K.ok || !window.M || !window.D) return;
  const UI = window.UI || {};
  const cache = (window.THUMBS = window.THUMBS || {});
  const models = [...new Set(D.products.filter((p) => !p.hidden && p.model).map((p) => p.model))];
  // Ракурс: направление на камеру (x — вправо, y — вверх, z — к зрителю); blob — мягкое пятно тени, refl — отражение в полу
  const VIEW = {
    spool: { d: [1.1, 0.45, 0.9] }, spool2: { d: [1.1, 0.5, 0.95] }, coil: { d: [1.1, 0.55, 0.95] },
    box305: { d: [0.75, 0.5, 1.2] }, closure: { d: [0.6, 0.35, 1.2] }, splitter: { d: [0.55, 0.95, 1] },
    odf: { d: [0.5, 0.95, 1.2] }, olt: { d: [0.5, 0.42, 1.2] }, switch: { d: [0.5, 0.42, 1.2] }, nvr: { d: [0.5, 0.42, 1.2] },
    sfp: { d: [1, 0.8, 1] }, rack: { d: [0.42, 0.22, 1.5] }, ups: { d: [0.62, 0.35, 1.2] }, server: { d: [0.8, 0.72, 1.3] },
    drive: { d: [0.7, 0.6, 1.2] }, dimm: { d: [1.35, 0.7, 0.75] }, cpu: { d: [0.55, 1.5, 0.85], refl: false }, psu: { d: [0.95, 0.6, -1.25] },
    fan: { d: [0.75, 0.5, 1.2] }, nic: { d: [0.6, 1.3, 1], refl: false }, well: { d: [0.8, 0.7, 1.2] }, pipe: { d: [0.6, 1.1, 1] },
    cabinet: { d: [0.75, 0.32, 1.25] }, camera: { d: [1.0, 0.32, 1.0] }, intercom: { d: [0.45, 0.18, 1.2] },
    ap: { d: [0.5, 0.9, 1.1] }, ont: { d: [0.7, 0.75, 1.2] }, rrl: { d: [1.15, 0.3, 0.9], blob: false },
  };
  const W = 560, H = 420, SS = 2, FOV = 20;
  // Положения ключевого света (доли расстояния до камеры): площадка софтбокса вокруг основной точки
  const JIT = [[0, 0, 0, 0], [0.2, 0.05, -0.25, 0.25], [-0.22, -0.04, 0.25, -0.25], [0.06, 0.2, -0.25, -0.25], [-0.08, -0.2, 0.25, 0.25]];
  let renderer = null, scene = null, cam = null, key = null, fill = null, rim = null, ground = null, blob = null;
  let out = null, acc = null, refl = null;
  const radial = (stops) => K.tex(256, 256, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    stops.forEach(([o, c]) => gr.addColorStop(o, c));
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  const canvas2d = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
  const init = () => {
    const c = document.createElement('canvas');
    renderer = K.renderer(c, { alpha: true, keep: true, dpr: 1, exposure: 1.0, shadows: true });
    renderer.setPixelRatio(1);
    renderer.setSize(W * SS, H * SS, false);
    renderer.setClearColor(0x000000, 0);
    scene = new THREE.Scene();
    scene.environment = K.studioEnv ? K.studioEnv(renderer) : K.env(renderer, { rim: 2.4, key: 6, fill: 2.4, top: 4 });
    cam = new THREE.PerspectiveCamera(FOV, W / H, 0.1, 5000);
    scene.add(cam);
    // Свет крепится к камере: у каждого товара одна схема — ключевой слева сверху, холодный заполняющий справа, контровой сзади
    key = new THREE.DirectionalLight(0xfff3e6, 1.55);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.bias = -0.0004;
    cam.add(key);
    fill = new THREE.DirectionalLight(0xe1e9ff, 0.32); fill.position.set(1.3, 0.2, 0.5); cam.add(fill);
    rim = new THREE.DirectionalLight(0xffffff, 0.85); rim.position.set(0.5, 0.9, -1.5); cam.add(rim);
    scene.add(new THREE.HemisphereLight(0x2c3033, 0x08090a, 0.4));
    ground = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.45 }));
    ground.receiveShadow = true;
    scene.add(ground);
    blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: radial([[0, 'rgba(0,0,0,.6)'], [0.5, 'rgba(0,0,0,.34)'], [1, 'rgba(0,0,0,0)']]), transparent: true, depthWrite: false }));
    blob.renderOrder = -1;
    scene.add(blob);
    out = canvas2d(); acc = canvas2d(); refl = canvas2d();
  };
  // Фон студии: графит с мягким световым пятном за предметом и лёгкой виньеткой
  const backdrop = (g, floorY) => {
    g.fillStyle = '#090b0b'; g.fillRect(0, 0, W, H);
    const gr = g.createRadialGradient(W * 0.5, H * 0.56, 0, W * 0.5, H * 0.56, W * 0.68);
    gr.addColorStop(0, '#272b2d'); gr.addColorStop(0.42, '#16191b'); gr.addColorStop(1, '#080a0a');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    // Пол чуть темнее стены: горизонт студийного циклорамы проходит у основания предмета
    const fy = K.clamp(floorY, H * 0.45, H * 0.95), fl = g.createLinearGradient(0, fy - 30, 0, H);
    fl.addColorStop(0, 'rgba(0,0,0,0)'); fl.addColorStop(0.25, 'rgba(0,0,0,.18)'); fl.addColorStop(1, 'rgba(0,0,0,.42)');
    g.fillStyle = fl; g.fillRect(0, fy - 30, W, H - fy + 30);
  };
  const box = new THREE.Box3(), size = new THREE.Vector3(), center = new THREE.Vector3(), dir = new THREE.Vector3();
  const corners = Array.from({ length: 8 }, () => new THREE.Vector3()), v = new THREE.Vector3();
  const right = new THREE.Vector3(), up = new THREE.Vector3(), tgt = new THREE.Vector3();
  // Кадрирование по проекции углов габарита: предмет занимает около 78 % кадра
  const frame = () => {
    const ty = Math.tan(THREE.MathUtils.degToRad(FOV / 2)), tx = ty * cam.aspect;
    const r = size.length() / 2;
    let dist = r / Math.sin(THREE.MathUtils.degToRad(FOV / 2));
    tgt.set(0, 0, 0);
    for (let it = 0; it < 3; it++) {
      cam.position.copy(dir).multiplyScalar(dist).add(tgt);
      cam.lookAt(tgt);
      cam.updateMatrixWorld();
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      corners.forEach((c) => {
        v.copy(c).applyMatrix4(cam.matrixWorldInverse);
        const z = Math.max(1e-3, -v.z), nx = v.x / z / tx, ny = v.y / z / ty;
        x0 = Math.min(x0, nx); x1 = Math.max(x1, nx); y0 = Math.min(y0, ny); y1 = Math.max(y1, ny);
      });
      right.setFromMatrixColumn(cam.matrixWorld, 0); up.setFromMatrixColumn(cam.matrixWorld, 1);
      tgt.addScaledVector(right, ((x0 + x1) / 2) * tx * dist).addScaledVector(up, ((y0 + y1) / 2) * ty * dist);
      dist *= Math.max((x1 - x0) / 2, (y1 - y0) / 2) / 0.78;
    }
    // Предмет чуть выше центра кадра: под ним остаётся место для отражения в полу
    up.setFromMatrixColumn(cam.matrixWorld, 1);
    tgt.addScaledVector(up, -0.07 * ty * dist);
    cam.position.copy(dir).multiplyScalar(dist).add(tgt);
    cam.lookAt(tgt);
    cam.near = dist / 50; cam.far = dist * 6;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    return { dist, r };
  };
  // Экранная высота нижних углов габарита: линия, где предмет касается пола
  const floorLine = () => {
    let a = 1e9, b = -1e9;
    corners.forEach((c) => { if (c.y > 0) return; v.copy(c).project(cam); const y = (1 - v.y) * 0.5 * H; a = Math.min(a, y); b = Math.max(b, y); });
    return [a, b];
  };
  let meshCount = 0;
  // Шаг 1: построить модель (JS-геометрия). Шаг 2 в следующий простой: кадр, проходы света, картинка
  const prep = (name) => {
    const obj = typeof M.build === 'function' ? M.build(name) : null;
    if (!obj) return null;
    obj.updateMatrixWorld(true);
    box.setFromObject(obj);
    box.getSize(size); box.getCenter(center);
    obj.position.sub(center);
    meshCount = 0; obj.traverse((o) => { if (o.isMesh) meshCount++; });
    const hx = size.x / 2, hy = size.y / 2, hz = size.z / 2;
    let k = 0;
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) corners[k++].set(sx * hx, sy * hy, sz * hz);
    return { name, obj, hy };
  };
  const snap = ({ name, obj, hy }) => {
    scene.add(obj);
    const vw = VIEW[name] || {};
    dir.fromArray(vw.d || [0.85, 0.5, 1.2]).normalize();
    const { dist, r } = frame();
    const [fTop, fBot] = floorLine();
    const sc = key.shadow.camera;
    sc.left = sc.bottom = -r * 1.2; sc.right = sc.top = r * 1.2; sc.near = dist * 0.05; sc.far = dist * 4;
    sc.updateProjectionMatrix();
    key.shadow.normalBias = r * 0.003;
    ground.position.set(0, -hy - r * 0.002, 0);
    ground.scale.set(r * 12, 1, r * 12);
    blob.position.set(0, -hy + r * 0.001, 0);
    blob.scale.set(size.x * 1.3 + r * 0.25, 1, size.z * 1.3 + r * 0.25);
    const gl = renderer.domElement;
    // 1) Отражение в глянцевом полу: предмет зеркалится относительно плоскости пола, свет приглушён, к низу гаснет
    const rg = refl.getContext('2d');
    rg.clearRect(0, 0, W, H);
    if (vw.refl !== false) {
      const py = obj.position.y, ki = key.intensity;
      obj.scale.y = -1; obj.position.y = 2 * (-hy) - py;
      ground.visible = blob.visible = false;
      key.position.set(-0.95, 1.35, 0.35).multiplyScalar(dist); key.intensity = ki * 0.45;
      renderer.render(scene, cam);
      rg.globalCompositeOperation = 'source-over';
      rg.drawImage(gl, 0, 0, W, H);
      const span = Math.max(24, (fBot - fTop) * 0.6 + H * 0.08), mk = rg.createLinearGradient(0, fTop, 0, fBot + span);
      mk.addColorStop(0, 'rgba(0,0,0,.30)'); mk.addColorStop((fBot - fTop) / (fBot - fTop + span), 'rgba(0,0,0,.16)'); mk.addColorStop(1, 'rgba(0,0,0,0)');
      rg.globalCompositeOperation = 'destination-in';
      rg.fillStyle = mk; rg.fillRect(0, 0, W, H);
      rg.globalCompositeOperation = 'source-over';
      obj.scale.y = 1; obj.position.y = py; key.intensity = ki;
    }
    // 2) Основной снимок: несколько положений ключевого света и субпиксельные сдвиги камеры, кадры усредняются
    ground.visible = true; blob.visible = vw.blob !== false;
    const n = meshCount > 260 ? 2 : JIT.length, ag = acc.getContext('2d');
    ag.globalCompositeOperation = 'source-over'; ag.globalAlpha = 1; ag.clearRect(0, 0, W, H);
    ag.globalCompositeOperation = 'lighter'; ag.globalAlpha = 1 / n;
    for (let i = 0; i < n; i++) {
      const j = JIT[i];
      key.position.set(-0.95 + j[0], 1.35 + j[1], 0.35 + j[0] * 0.5).multiplyScalar(dist);
      cam.setViewOffset(W * SS, H * SS, j[2], j[3], W * SS, H * SS);
      renderer.render(scene, cam);
      ag.drawImage(gl, 0, 0, W, H);
    }
    cam.clearViewOffset();
    ag.globalCompositeOperation = 'source-over'; ag.globalAlpha = 1;
    const g = out.getContext('2d');
    backdrop(g, fBot);
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    g.drawImage(refl, 0, 0);
    g.drawImage(acc, 0, 0);
    let url = out.toDataURL('image/webp', 0.92);
    if (url.indexOf('data:image/webp') !== 0) url = out.toDataURL('image/png');
    scene.remove(obj);
    // Геометрию освобождаем сразу; общие материалы и текстуры живут до конца очереди
    obj.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    return url;
  };
  // Прогрев шейдеров: основные варианты материалов компилируются по одному за простой, а не все в первом кадре
  const warm = (k) => {
    const mats = [
      () => (M.mt && M.mt.abs ? M.mt.abs() : new THREE.MeshStandardMaterial()),
      () => (M.mt && M.mt.powder ? M.mt.powder() : new THREE.MeshStandardMaterial()),
      () => new THREE.MeshStandardMaterial({ map: blob.material.map }),
    ];
    if (!mats[k]) return;
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mats[k]());
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
    renderer.compile(scene, cam);
    scene.remove(m);
    m.geometry.dispose();
  };
  const todo = models.filter((m) => !cache[m]);
  const queue = todo.length ? ['@init', '@w0', '@w1', '@w2'].concat(todo) : [];
  const idle = window.requestIdleCallback ? (fn) => requestIdleCallback(fn, { timeout: 400 }) : (fn) => setTimeout(fn, 40);
  const stats = (window.THUMB_STATS = []);
  let pending = null;
  const next = () => {
    if (!queue.length) {
      if (renderer) { renderer.dispose(); renderer.forceContextLoss(); renderer = null; }
      return;
    }
    const name = queue.shift();
    try {
      const t0 = performance.now();
      let url = null;
      if (name === '@init') init();
      else if (!renderer) { queue.length = 0; return; }
      else if (name[0] === '@') warm(+name.slice(2));
      else if (!pending) { pending = prep(name); if (pending) queue.unshift(name); }
      else { const pd = pending; pending = null; try { url = snap(pd); } finally { scene.remove(pd.obj); } }
      stats.push([name, Math.round(performance.now() - t0), !!url]);
      if (url) { cache[name] = url; if (UI.thumb) UI.thumb(name, url); }
    } catch (e) { console.error('[thumbs]', name, e); }
    idle(next);
  };
  const start = () => setTimeout(() => idle(next), 700);
  if (document.readyState === 'complete') start(); else addEventListener('load', start);
})();
