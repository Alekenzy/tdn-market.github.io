// Точка входа концепта: рендер, пролёт по скроллу, смена сцен, выноски, панели глав и работа с разобранным сервером.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createWorld } from './world.js';
import { createStudio } from './studio.js';
import { Labels } from './labels.js';
import { initUI } from './ui.js';
import { CHAPTERS, SWITCH, clamp, range, smooth } from './timeline.js';
import { fmt, SERVER_COUNT, SERVER_TOTAL } from './data.js';

const B = window.__boot || { step() {}, done() {}, fail() {} };
const $ = id => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const journey = $('journey'), stage = journey.querySelector('.stage'), canvas = $('gl');
const header = document.querySelector('.top');
const panels = [...stage.querySelectorAll('.panel')];
// Окна появления и ухода панелей глав по прогрессу пролёта: [начало входа, конец входа, начало ухода, конец ухода].
const PANEL = {
  hero: [-0.2, -0.1, 0.03, 0.055],
  c1: [0.075, 0.095, 0.235, 0.255],
  c2: [0.275, 0.295, 0.47, 0.49],
  c3: [0.51, 0.53, 0.625, 0.645],
  c4: [0.7, 0.72, 2, 3]
};
const TOUR_S = 42;
const wait = ms => new Promise(r => setTimeout(r, ms));
const frame = () => Promise.race([new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))), wait(150)]);
const span = () => Math.max(1, journey.offsetHeight - stage.offsetHeight);
const journeyTop = () => journey.getBoundingClientRect().top + scrollY;
const readP = () => clamp(-journey.getBoundingClientRect().top / span());

// ——— автопролёт и переходы к точкам пролёта ———
let tour = null;
function stopTour() {
  if (!tour) return;
  tour = null;
  document.documentElement.classList.remove('touring');
}
function startTour() {
  if (reduced) { jump(CHAPTERS[1].jump); return; }
  let p0 = readP();
  if (p0 > 0.97 || journey.getBoundingClientRect().bottom < innerHeight) p0 = 0;
  tour = { p: p0 };
  document.documentElement.classList.add('touring');
}
function jump(p) {
  stopTour();
  scrollTo({ top: journeyTop() + clamp(p) * span() + 1, behavior: reduced ? 'auto' : 'smooth' });
}

// ——— цифры на панелях ———
const nf = (v, dec) => v.toLocaleString('ru-RU', { minimumFractionDigits: dec, maximumFractionDigits: dec });
function fillStats(vals) {
  for (const el of document.querySelectorAll('[data-stat]')) {
    const v = vals[el.dataset.stat];
    if (v == null) continue;
    el.dataset.v = v;
    el.textContent = nf(v, +(el.dataset.dec || 0));
  }
}
function countUp(root) {
  for (const el of root.querySelectorAll('[data-v]')) {
    const v = +el.dataset.v, dec = +(el.dataset.dec || 0);
    if (reduced) { el.textContent = nf(v, dec); continue; }
    const t0 = performance.now();
    const step = now => {
      const k = Math.min(1, (now - t0) / 1400);
      el.textContent = nf(v * (1 - Math.pow(1 - k, 3)), dec);
      if (k < 1) requestAnimationFrame(step);
    };
    el.textContent = nf(0, dec);
    requestAnimationFrame(step);
  }
}

// Масштаб «как на чертеже»: сколько метров сцены помещается в метр экрана.
function niceScale(v) {
  if (v < 1.5) return 1;
  const e = 10 ** Math.floor(Math.log10(v)), m = v / e;
  return [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(x => x >= m - 1e-9) * e;
}

function noGL(msg) {
  document.documentElement.classList.add('nogl');
  if (msg) $('noglNote').textContent = msg;
  B.done();
}

async function main() {
  const ui = initUI({ jump });
  fillStats({ serverCount: SERVER_COUNT, serverTotal: SERVER_TOTAL / 1e6 });
  $('tourBtn').addEventListener('click', startTour);
  for (const ev of ['wheel', 'touchstart', 'keydown', 'pointerdown']) {
    addEventListener(ev, e => { if (!(ev === 'pointerdown' && e.target.closest && e.target.closest('#tourBtn'))) stopTour(); }, { passive: true, capture: true });
  }
  // Ссылки на разделы — плавно, с переводом фокуса на раздел.
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a) return;
    const t = document.getElementById(a.getAttribute('href').slice(1));
    if (!t) return;
    e.preventDefault();
    if (t === journey) { jump(0); return; }
    stopTour();
    t.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
    if (!t.hasAttribute('tabindex')) t.setAttribute('tabindex', '-1');
    t.focus({ preventScroll: true });
  });
  const onScroll = () => header.classList.toggle('solid', journey.getBoundingClientRect().bottom < 72);
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // ——— WebGL ———
  const mobile = matchMedia('(max-width: 760px), (pointer: coarse)').matches;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
  } catch (e) {
    console.warn(e);
    noGL();
    return;
  }
  let dpr = Math.min(devicePixelRatio || 1, mobile ? 1.5 : 1.75);
  renderer.setPixelRatio(dpr);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  // Шрифты нужны до того, как текстуры нарисуют надписи; кириллица грузится отдельным файлом.
  B.step('Загружаем шрифты', 0.62);
  const probe = 'Аа Яя Zz 09';
  await Promise.race([
    Promise.all(['500 20px Manrope', '600 20px Manrope', '700 20px Manrope', '800 20px Manrope', '500 20px "JetBrains Mono"', '700 20px "JetBrains Mono"'].map(f => document.fonts.load(f, probe))),
    wait(3000)
  ]).catch(() => {});

  B.step('Строим город', 0.7);
  await frame();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  const world = createWorld(renderer, env, { mobile });
  B.step('Собираем сервер', 0.8);
  await frame();
  const studio = createStudio(renderer, env, { mobile });

  const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: mobile ? 0 : 4 });
  const composer = new EffectComposer(renderer, rt);
  const rp = new RenderPass(world.scene, world.camera);
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.85, 0.55, 0.75);
  composer.addPass(rp);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  let hoverKey = null;
  const labels = new Labels($('labels'), $('leaders'), {
    onPick: k => ui.openCard(k),
    onHover: (k, on) => { hoverKey = on ? k : (hoverKey === k ? null : hoverKey); }
  });
  labels.add(world.labels, 'world');
  labels.add(studio.labels, 'studio');
  const st = world.stats;
  fillStats({ buildings: st.buildings, district: st.district, area: st.area / 1e6, fiberKm: st.fiberKm, nodes: st.nodes, distKm: st.distKm });

  let W = 0, H = 0, compact = false;
  function resize() {
    const w = stage.clientWidth || innerWidth, h = stage.clientHeight || innerHeight;
    if (w === W && h === H) return;
    W = w; H = h;
    renderer.setSize(W, H, false);
    composer.setSize(W, H);
    world.setViewH(H * dpr);
    compact = W < 760;
    labels.compact = compact;
    labels.measure();
  }
  addEventListener('resize', resize);
  document.fonts.ready.then(() => labels.measure());

  // Прогрев: шейдеры и тени собираются до первого кадра, пока виден загрузчик.
  B.step('Готовим сцены', 0.9);
  await frame();
  resize();
  const fit0 = Math.max(1, 1.25 / (W / H));
  for (const c of [world.camera, studio.camera]) { c.aspect = W / H; c.updateProjectionMatrix(); }
  world.warm(true);
  studio.warm(true);
  try {
    renderer.setRenderTarget(composer.renderTarget1);
    const jobs = [renderer.compileAsync(world.scene, world.camera), renderer.compileAsync(studio.scene, studio.camera)];
    renderer.setRenderTarget(null);
    await Promise.race([Promise.all(jobs), wait(10000)]);
  } catch (e) {
    renderer.setRenderTarget(null);
    console.warn(e);
  }
  rp.scene = world.scene; rp.camera = world.camera;
  for (const q of [0, 0.2, 0.31, 0.46, 0.6, 0.64]) { world.update(q, 0, 0, 0, true, fit0); composer.render(0); }
  rp.scene = studio.scene; rp.camera = studio.camera;
  for (const q of [0.7, 0.97]) { studio.update(q, 0, { fit: fit0 }); composer.render(0); }
  world.warm(false);
  studio.warm(false);

  // ——— главы внизу экрана ———
  const segs = CHAPTERS.map(ch => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'seg';
    b.innerHTML = '<i></i><span class="nm"></span>';
    b.querySelector('.nm').textContent = ch.name;
    b.setAttribute('aria-label', 'Глава «' + ch.name + '»');
    b.addEventListener('click', () => jump(ch.jump));
    $('barList').append(b);
    return { ch, el: b, f: -1, on: null };
  });
  const barNow = $('barNow'), scaleEl = $('scale'), veil = $('veil'), hint = $('dragHint');

  // ——— указатель: подсветка детали, клик по детали, поворот сервера ———
  const ndc = new THREE.Vector2();
  let ptrIn = false, ptrMouse = false, pickKey = null, dragging = null, downAt = null, idle = 0;
  let mx = 0, my = 0, mxT = 0, myT = 0, yaw = 0, pitch = 0, yawT = 0, pitchT = 0, pS = readP();
  const setNdc = e => { const r = canvas.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); };
  canvas.addEventListener('pointermove', e => {
    setNdc(e);
    ptrIn = true; ptrMouse = e.pointerType === 'mouse'; idle = 0;
    if (ptrMouse) { mxT = ndc.x; myT = -ndc.y; }
    if (downAt && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 5) downAt.moved = true;
    if (dragging) {
      yawT += (e.clientX - dragging.x) * 0.008;
      pitchT = clamp(pitchT + (e.clientY - dragging.y) * 0.005, -0.45, 0.6);
      dragging.x = e.clientX; dragging.y = e.clientY;
    }
  });
  canvas.addEventListener('pointerdown', e => {
    setNdc(e);
    idle = 0;
    downAt = { x: e.clientX, y: e.clientY, moved: false };
    if (pS >= SWITCH && range(pS, SWITCH, 1) >= 0.82 && e.button === 0) {
      dragging = { x: e.clientX, y: e.clientY };
      canvas.setPointerCapture(e.pointerId);
    }
  });
  const endPtr = e => {
    if (e.type === 'pointerup' && downAt && !downAt.moved && pS >= SWITCH) {
      setNdc(e);
      const k = studio.pick(ndc);
      if (k) ui.openCard(k);
    }
    downAt = null;
    if (dragging) { dragging = null; try { canvas.releasePointerCapture(e.pointerId); } catch { /* захват уже снят */ } }
  };
  canvas.addEventListener('pointerup', endPtr);
  canvas.addEventListener('pointercancel', endPtr);
  canvas.addEventListener('pointerleave', () => { ptrIn = false; mxT = myT = 0; });
  addEventListener('wheel', () => { idle = 0; }, { passive: true });

  let running = true;
  new IntersectionObserver(es => {
    const was = running;
    running = es[0].isIntersecting;
    if (running && !was) pS = readP();
  }).observe(journey);

  // Качество под видеокарту: если кадр стабильно дольше 28 мс (обычно встроенная графика ноутбука),
  // снижаем плотность пикселей и убираем MSAA. Медиана по 60 кадрам, нужно два плохих замера подряд.
  let qLevel = 0, qBad = 0, qWait = 1.5;
  const qT = [];
  function quality(dt) {
    if (qLevel >= 2 || dt <= 0 || (qWait -= dt) > 0) return;
    qT.push(dt);
    if (qT.length < 60) return;
    const med = qT.sort((a, b) => a - b)[30];
    qT.length = 0;
    qBad = med > 0.028 ? qBad + 1 : 0;
    if (qBad < 2) return;
    qBad = 0;
    qLevel++;
    dpr = qLevel === 1 ? Math.min(dpr, 1) : 0.75;
    renderer.setPixelRatio(dpr);
    composer.setPixelRatio(dpr);
    for (const t of [composer.renderTarget1, composer.renderTarget2]) { t.samples = 0; t.dispose(); }
    W = H = 0;
    resize();
    qWait = 1;
    console.info('NLS Market: качество 3D снижено до уровня ' + qLevel + ' (медиана кадра ' + Math.round(med * 1000) + ' мс)');
  }

  // ——— кадр ———
  let last = performance.now(), t = 0, lastScale = '', lastVeil = -1, hintOn = null;
  function tick(now) {
    requestAnimationFrame(tick);
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    if (!running || document.hidden) return;
    resize();
    if (tour) {
      tour.p = Math.min(1, tour.p + dt / TOUR_S);
      scrollTo({ top: journeyTop() + tour.p * span(), behavior: 'instant' });
      if (tour.p >= 1) stopTour();
    }
    const pT = readP();
    pS = reduced ? pT : pS + (pT - pS) * (1 - Math.exp(-dt * 5));
    if (Math.abs(pT - pS) < 2e-5) pS = pT;
    const p = pS;
    if (!reduced) t += dt;
    const inStudio = p >= SWITCH, sp = range(p, SWITCH, 1);

    const k3 = 1 - Math.exp(-dt * 3), k8 = 1 - Math.exp(-dt * 8);
    mx += ((reduced ? 0 : mxT) - mx) * k3;
    my += ((reduced ? 0 : myT) - my) * k3;
    if (sp < 0.75) { const d = Math.exp(-dt * 3); yawT *= d; pitchT *= d; }
    else if (!reduced && !dragging && !hoverKey && !pickKey && sp >= 0.9 && (idle += dt) > 4) yawT += dt * 0.1;
    yaw += (yawT - yaw) * k8;
    pitch += (pitchT - pitch) * k8;

    // Камера: на широком экране мир сдвинут вправо от панелей, на узком — вверх, над панелью.
    // Сервер на широком экране тоже смещён вправо и чуть отодвинут: слева панель и колонка подписей.
    const cam = inStudio ? studio.camera : world.camera;
    const fit = Math.max(1, 1.25 / (W / H));
    cam.aspect = W / H;
    const offX = compact ? 0 : inStudio ? -W * 0.115 : -W * 0.14 * (1 - range(p, 0.62, 0.655));
    const offY = compact ? H * 0.16 : 0;
    cam.setViewOffset(W, H, offX, offY, W, H);
    if (inStudio) studio.update(p, t, { yaw, pitch, mx, my, fit: fit * (compact ? 0.86 : 1.06) });
    else world.update(p, t, mx, my, reduced, fit);

    rp.scene = inStudio ? studio.scene : world.scene;
    rp.camera = cam;
    if (inStudio) { bloom.strength = 0.4; bloom.radius = 0.4; bloom.threshold = 1.02; renderer.toneMappingExposure = 1.0; }
    else {
      // В главе «Район» окна близко и каждое светится: свечение слабее, чтобы квартал не тонул в дымке.
      const focus = smooth(range(p, 0.04, 0.1)) * (1 - smooth(range(p, 0.25, 0.3)));
      bloom.strength = 0.85 - 0.3 * focus; bloom.radius = 0.55; bloom.threshold = 0.75 + 0.22 * focus;
      renderer.toneMappingExposure = 1.05;
    }
    composer.render(dt);
    quality(dt);

    const vo = Math.round(clamp(1 - Math.abs(p - SWITCH) / 0.012) * 1000) / 1000;
    if (vo !== lastVeil) { lastVeil = vo; veil.style.opacity = vo; }

    // Панели глав.
    let best = null, bestA = 0;
    for (const el of panels) {
      const w = PANEL[el.dataset.ch];
      const a = Math.round(Math.min(range(p, w[0], w[1]), 1 - range(p, w[2], w[3])) * 1000) / 1000;
      if (a !== el._a) {
        el._a = a;
        el.style.opacity = a;
        el.style.visibility = a < 0.01 ? 'hidden' : 'visible';
        el.style.setProperty('--ty', ((1 - a) * 18).toFixed(1) + 'px');
        el.inert = a < 0.5;
      }
      if (a > bestA) { bestA = a; best = el; }
      if (a > 0.6 && !el._counted) { el._counted = true; countUp(el); }
    }
    let avoid = null;
    if (best && bestA > 0.3) {
      const r = best.getBoundingClientRect(), s = stage.getBoundingClientRect();
      avoid = { x0: r.left - s.left, y0: r.top - s.top, x1: r.right - s.left, y1: r.bottom - s.top };
    }

    labels.update(cam, inStudio ? 'studio' : 'world', p, W, H, inStudio && !compact ? 'col' : 'float', avoid);

    // Подсветка детали под указателем или под выноской.
    pickKey = inStudio && ptrIn && ptrMouse && sp > 0.1 && !dragging ? studio.pick(ndc) : null;
    const hk = hoverKey || pickKey || null;
    studio.highlight(inStudio ? hk : null);
    if (hk !== labels.active) labels.setActive(hk);
    const cur = dragging ? 'grabbing' : pickKey ? 'pointer' : inStudio && sp >= 0.82 ? 'grab' : '';
    if (canvas.style.cursor !== cur) canvas.style.cursor = cur;
    const ho = inStudio && sp >= 0.82;
    if (ho !== hintOn) { hintOn = ho; hint.classList.toggle('on', ho); }

    for (const s of segs) {
      const f = Math.round(range(p, s.ch.a, s.ch.b) * 1000) / 1000;
      if (f !== s.f) { s.f = f; s.el.style.setProperty('--f', f); }
      const on = p >= s.ch.a && (p < s.ch.b || s.ch.b >= 1);
      if (on !== s.on) {
        s.on = on;
        if (on) { s.el.setAttribute('aria-current', 'step'); barNow.textContent = s.ch.name; } else s.el.removeAttribute('aria-current');
      }
    }

    const dist = inStudio ? studio.dist() / 100 : world.dist();
    const n = niceScale(2 * dist * Math.tan(cam.fov * Math.PI / 360) / (H * 0.0002646));
    const txt = 'Масштаб 1 : ' + fmt(n);
    if (txt !== lastScale) { lastScale = txt; scaleEl.textContent = txt; }
  }
  requestAnimationFrame(tick);
  document.documentElement.classList.add('ready');
  B.done();
}

main().catch(e => {
  console.error(e);
  noGL('3D-пролёт не запустился в этом браузере. Каталог, конструктор и заявка работают.');
});
