// Студия: сервер 2U разбирается до винта. Единицы — сантиметры; низ корпуса — y = 0, лицевая панель — z = +35.
import * as THREE from 'three';
import * as T from './tex.js';
import { PARTS, money } from './data.js';
import { SWITCH, clamp, range, ease, track } from './timeline.js';

const W = 43.8, D = 70, H = 8.7, HW = W / 2, FZ = D / 2;
const CX = 10.5, CZ = -8;
const DIMM_X = [];
for (const c of [-CX, CX]) for (let i = 0; i < 4; i++) DIMM_X.push(c - 5.2 - 0.85 * i, c + 5.2 + 0.85 * i);

const BG_V = `
varying vec3 vD;
void main() {
  vD = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const BG_F = `
uniform vec3 uTop;
uniform vec3 uBot;
uniform vec3 uGlow;
varying vec3 vD;
void main() {
  vec3 d = normalize(vD);
  vec3 c = mix(uBot, uTop, smoothstep(-0.05, 0.6, d.y));
  float back = smoothstep(-0.2, 1.0, -d.z);
  c += uGlow * exp(-pow((d.y - 0.1) * 5.0, 2.0)) * smoothstep(0.0, 0.08, d.y) * (0.15 + 0.85 * back);
  gl_FragColor = vec4(c, 1.0);
}`;
const FLOOR_V = `
varying vec2 vP;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vP = wp.xz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const FLOOR_F = `
uniform vec3 uBase;
uniform vec3 uFar;
uniform vec3 uLine;
varying vec2 vP;
void main() {
  float r = length(vP);
  vec2 g = abs(fract(vP / 10.0 + 0.5) - 0.5) * 10.0;
  float fw = max(fwidth(vP.x), fwidth(vP.y));
  float ln = 1.0 - smoothstep(0.0, fw * 1.2 + 0.03, min(g.x, g.y));
  vec3 c = mix(uFar, uBase, exp(-r / 500.0));
  c += uLine * ln * exp(-r * r / 30000.0) * (1.0 - smoothstep(0.6, 2.5, fw));
  gl_FragColor = vec4(c, 1.0);
}`;

// Склейка геометрий в одну: меньше вызовов отрисовки.
const _v = new THREE.Vector3(), _n = new THREE.Matrix3();
function merge(list) {
  const pos = [], nor = [], uv = [];
  for (const [src, m] of list) {
    const g = src.index ? src.toNonIndexed() : src;
    const p = g.attributes.position, n = g.attributes.normal, t = g.attributes.uv;
    _n.getNormalMatrix(m);
    for (let i = 0; i < p.count; i++) {
      _v.fromBufferAttribute(p, i).applyMatrix4(m); pos.push(_v.x, _v.y, _v.z);
      _v.fromBufferAttribute(n, i).applyMatrix3(_n).normalize(); nor.push(_v.x, _v.y, _v.z);
      uv.push(t ? t.getX(i) : 0, t ? t.getY(i) : 0);
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return out;
}
const at = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

// Короткие подписи деталей на разборке.
const S = {
  chassis: ['Корпус 2U', '438 × 700 × 87 мм'],
  screw: ['Винты M3 × 6', 'Torx T10, снимаются первыми'],
  cover: ['Крышка корпуса', 'сталь 0,8 мм'],
  shroud: ['Воздуховод', 'поликарбонат'],
  fan: ['Вентиляторы 60 мм', 'горячая замена'],
  heatsink: ['Радиаторы', 'медь и 4 тепловые трубки'],
  dimm: ['Память DDR5 64 ГБ', 'всего 1 ТБ'],
  drive: ['Диски 20 ТБ', 'всего 240 ТБ'],
  cpu: ['Процессоры', '32 ядра, 2,8 ГГц'],
  psu: ['Блоки питания 1 600 Вт', 'резерв 1 + 1'],
  backplane: ['Объединительная плата', '12 отсеков SAS'],
  nic: ['Сетевая карта', '2 × 25 Гбит/с'],
  mb: ['Системная плата', '2 сокета, 16 слотов DDR5']
};
const priceTxt = k => (PARTS[k].qty > 1 ? PARTS[k].qty + ' × ' : '') + money(PARTS[k].price);

export function createStudio(renderer, env, { mobile = false } = {}) {
  const scene = new THREE.Scene();
  scene.environment = env;
  scene.environmentIntensity = 0.55;
  const camera = new THREE.PerspectiveCamera(40, 1, 0.5, 9000);
  const tex = (w, h, fn, o) => T.canvasTex(renderer, w, h, fn, o);
  const std = o => new THREE.MeshStandardMaterial(o);

  // ——— фон, пол, тени ———
  const bg = new THREE.Mesh(new THREE.SphereGeometry(2400, 48, 24), new THREE.ShaderMaterial({
    uniforms: { uTop: { value: new THREE.Color(0x05070b) }, uBot: { value: new THREE.Color(0x0c1018) }, uGlow: { value: new THREE.Color(0x9a582c).multiplyScalar(0.3) } },
    vertexShader: BG_V, fragmentShader: BG_F, side: THREE.BackSide, depthWrite: false
  }));
  bg.renderOrder = -10;
  scene.add(bg);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(4600, 4600).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: { uBase: { value: new THREE.Color(0x10141c) }, uFar: { value: new THREE.Color(0x0c1018) }, uLine: { value: new THREE.Color(0xc9824e).multiplyScalar(0.16) } },
    vertexShader: FLOOR_V, fragmentShader: FLOOR_F
  }));
  floor.position.y = -30;
  scene.add(floor);
  const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(260, 260).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.5 }));
  shadowPlane.position.y = -29.95; shadowPlane.receiveShadow = true;
  scene.add(shadowPlane);
  const blobT = tex(256, 256, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gr.addColorStop(0, 'rgba(0,0,0,0.75)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(90, 120).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blobT, transparent: true, depthWrite: false }));
  blob.position.y = -29.9;
  scene.add(blob);

  scene.add(new THREE.HemisphereLight(0x2a3346, 0x0e0b09, 0.5));
  const key = new THREE.DirectionalLight(0xfff0e0, 2.2);
  key.position.set(-70, 150, 90);
  key.castShadow = true;
  key.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 20, far: 450 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.bias = -0.0002; key.shadow.normalBias = 0.06;
  const rim = new THREE.DirectionalLight(0xd38b52, 3.0); rim.position.set(90, 60, -150);
  const fill = new THREE.DirectionalLight(0x8fa6d8, 0.6); fill.position.set(150, 30, 70);
  scene.add(key, rim, fill);

  // ——— служебное ———
  const pivot = new THREE.Group(); pivot.position.set(0, 16, 0); scene.add(pivot);
  const root = new THREE.Group(); root.position.set(0, -16, 0); pivot.add(root);
  const mats = {}, cache = new Map(), pickables = [], movers = [], rotors = [];
  const M = (k, base) => {
    const id = k + base.uuid;
    if (!cache.has(id)) { const m = base.clone(); m.userData.base = base; cache.set(id, m); (mats[k] ||= []).push(m); }
    return cache.get(id);
  };
  const group = (k, x = 0, y = 0, z = 0, parent = root) => { const g = new THREE.Group(); g.position.set(x, y, z); g.userData.key = k; parent.add(g); return g; };
  const mesh = (k, parent, geo, mat, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, Array.isArray(mat) ? mat.map(b => M(k, b)) : M(k, mat));
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    m.userData.key = k;
    parent.add(m); pickables.push(m);
    return m;
  };
  const move = (obj, d, s0, s1, spin = 0) => movers.push({ obj, base: obj.position.clone(), d: new THREE.Vector3(...d), s0, s1, spin });
  const anchor = (parent, x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); parent.add(o); return o; };

  const steel = std({ color: 0x9aa1a9, metalness: 0.82, roughness: 0.34 });
  const steelD = std({ color: 0x30353d, metalness: 0.7, roughness: 0.42 });
  const black = std({ color: 0x14171c, metalness: 0.15, roughness: 0.55 });
  const copper = std({ color: 0xc8804c, metalness: 1, roughness: 0.28 });
  const alu = std({ color: 0xc9ced5, metalness: 0.92, roughness: 0.3 });
  const pcbG = std({ color: 0x0f2a22, metalness: 0.2, roughness: 0.5 });
  const plastic = std({ color: 0x1b1f26, metalness: 0.05, roughness: 0.32, transparent: true, opacity: 0.86 });
  const screwM = std({ color: 0xd3d6da, metalness: 1, roughness: 0.22 });
  const mapM = (t, o = {}) => std({ map: t, metalness: 0.4, roughness: 0.5, ...o });
  const tx = {
    rear: tex(1024, 248, T.rearPanel), ear: tex(128, 512, T.earPanel), cover: tex(1024, 1280, T.coverTop),
    hub: tex(256, 256, T.hub), pcb: tex(1024, 1024, T.pcb), cpu: tex(512, 512, T.cpuTop), dimm: tex(1024, 240, T.dimm),
    psu: tex(512, 280, T.psuRear), bezel: tex(512, 136, T.driveBezel), dtop: tex(512, 768, T.driveTop),
    blank1: tex(1024, 96, T.blank), blank2: tex(1024, 190, T.blank), rail: tex(32, 512, T.rail, { repeat: true })
  };

  // ——— корпус ———
  const ch = group('chassis');
  mesh('chassis', ch, box(W, 0.15, D), steel, 0, 0.075, 0);
  for (const s of [-1, 1]) mesh('chassis', ch, box(0.12, H, D), steel, s * (HW - 0.06), H / 2, 0);
  mesh('chassis', ch, box(35.9, H, 0.12), [steel, steel, steel, steel, steel, mapM(tx.rear, { metalness: 0.5 })], -HW + 35.9 / 2, H / 2, -FZ + 0.06);
  mesh('chassis', ch, box(W, 0.1, 16), steel, 0, H + 0.05, FZ - 8);
  mesh('chassis', ch, box(W, 0.3, 0.3), steelD, 0, H - 0.15, FZ - 0.15);
  const earM = mapM(tx.ear, { metalness: 0.45, roughness: 0.45 });
  for (const s of [-1, 1]) mesh('chassis', ch, box(2.23, H, 0.3), [steelD, steelD, steelD, steelD, earM, steelD], s * (HW + 1.115), H / 2, FZ - 0.15);
  const cage = [];
  for (const x of [-10.2, 0, 10.2]) cage.push([box(0.1, 8.1, 14.7), at(x, 4.35, 27.65)]);
  for (const y of [2.975, 5.725]) cage.push([box(40.8, 0.08, 14.7), at(0, y, 27.65)]);
  mesh('chassis', ch, merge(cage), steelD);

  // ——— крышка и винты ———
  const cover = group('cover');
  mesh('cover', cover, box(W, 0.1, 54), [steel, steel, mapM(tx.cover, { metalness: 0.25, roughness: 0.62 }), steelD, steel, steel], 0, H + 0.05, -8);
  move(cover, [0, 34, 0], 0.26, 0.4);
  const screwGeo = merge([[new THREE.CylinderGeometry(0.36, 0.36, 0.16, 20), at(0, 0.08, 0)], [new THREE.CylinderGeometry(0.14, 0.14, 0.7, 10), at(0, -0.35, 0)]]);
  const slotGeo = merge([[box(0.42, 0.02, 0.09), at(0, 0.165, 0)], [box(0.09, 0.02, 0.42), at(0, 0.165, 0)]]);
  const screws = [[-HW + 1.2, -30], [-HW + 1.2, -8], [-HW + 1.2, 14], [HW - 1.2, -30], [HW - 1.2, -8], [HW - 1.2, 14], [-10, -33.5], [10, -33.5]].map(([x, z], i) => {
    const s = group('screw', x, H + 0.1, z);
    mesh('screw', s, screwGeo, screwM);
    mesh('screw', s, slotGeo, black);
    // Винты поднимаются и расходятся наружу: крышка потом проходит между ними, не задевая.
    move(s, [Math.sign(x) * 8, 32, z < -32 ? -6 : 0], 0.16 + i * 0.012, 0.235 + i * 0.008, 12);
    return s;
  });

  // ——— воздуховод ———
  const shroud = group('shroud');
  mesh('shroud', shroud, box(39.6, 0.15, 22), plastic, 0, 6.6, -6);
  for (const x of [-19.7, 0, 19.7]) mesh('shroud', shroud, box(0.15, 5.7, 22), plastic, x, 3.75, -6);
  move(shroud, [0, 26, 0], 0.36, 0.48);

  // ——— вентиляторы ———
  const fanShape = new THREE.Shape();
  fanShape.moveTo(-3.3, -3); fanShape.lineTo(3.3, -3); fanShape.lineTo(3.3, 3); fanShape.lineTo(-3.3, 3); fanShape.lineTo(-3.3, -3);
  const hole = new THREE.Path(); hole.absarc(0, 0, 2.85, 0, Math.PI * 2, true); fanShape.holes.push(hole);
  const frameGeo = new THREE.ExtrudeGeometry(fanShape, { depth: 3.8, bevelEnabled: false, curveSegments: 32 }).translate(0, 0, -1.9);
  const hubGeo = new THREE.CylinderGeometry(1.25, 1.25, 2.6, 32).rotateX(Math.PI / 2);
  const rz = a => new THREE.Matrix4().makeRotationZ(a);
  const bladeGeo = merge(Array.from({ length: 7 }, (_, k) => [box(1.5, 1.5, 0.1), rz(k * Math.PI * 2 / 7).multiply(new THREE.Matrix4().makeRotationX(0.6)).multiply(at(2.05, 0, 0))]));
  const spokeGeo = merge([0, 1, 2, 3].map(k => [box(0.25, 3.0, 0.3), rz(k * Math.PI / 2 + Math.PI / 4).multiply(at(0, 1.7, -1.7))]));
  const fanM = std({ color: 0x16191e, metalness: 0.1, roughness: 0.6 });
  const hubM = mapM(tx.hub, { metalness: 0.3, roughness: 0.5 });
  const fans = [];
  for (let k = 0; k < 6; k++) {
    const f = group('fan', -17.5 + 7 * k, 3.5, 11);
    mesh('fan', f, frameGeo, fanM);
    mesh('fan', f, spokeGeo, fanM);
    const rotor = new THREE.Group(); f.add(rotor); rotors.push(rotor);
    mesh('fan', rotor, hubGeo, [fanM, hubM, fanM]);
    mesh('fan', rotor, bladeGeo, fanM);
    move(f, [0, 13, 7], 0.42 + k * 0.016, 0.5 + k * 0.014);
    fans.push(f);
  }

  // ——— системная плата (сокеты и слоты — её часть) ———
  const mb = group('mb', 0, 0.6, 0);
  const sh = new THREE.Shape();
  sh.moveTo(-20, -7); sh.lineTo(20, -7); sh.lineTo(20, 16.5); sh.lineTo(13.6, 16.5); sh.lineTo(13.6, 33); sh.lineTo(-20, 33); sh.lineTo(-20, -7);
  const mbGeo = new THREE.ExtrudeGeometry(sh, { depth: 0.16, bevelEnabled: false }).rotateX(-Math.PI / 2);
  tx.pcb.repeat.set(1 / 40, 1 / 40); tx.pcb.offset.set(0.5, 7 / 40);
  mesh('mb', mb, mbGeo, [mapM(tx.pcb, { metalness: 0.25, roughness: 0.55 }), pcbG]);
  for (const s of [-1, 1]) mesh('mb', mb, box(8.4, 0.25, 8.4), steelD, s * CX, 0.285, CZ);
  mesh('mb', mb, merge(DIMM_X.map(x => [box(0.55, 0.7, 14.2), at(x, 0.51, CZ)])), black);
  mesh('mb', mb, box(5, 1.1, 5), alu, 0, 0.71, -18);
  mesh('mb', mb, merge([-12, -4, 4, 12].map(x => [box(2.2, 0.8, 1.1), at(x, 0.56, 4.5)])), black);
  mesh('mb', mb, box(0.9, 1.4, 9), black, -12.5, 0.86, -26);
  move(mb, [0, 3.5, 0], 0.66, 0.78);

  // ——— процессоры и радиаторы ———
  const cpuM = mapM(tx.cpu, { metalness: 0.85, roughness: 0.32 });
  const subM = std({ color: 0x18382a, metalness: 0.2, roughness: 0.6 });
  const cpus = [-1, 1].map((s, i) => {
    const c = group('cpu', s * CX, 1.01, CZ);
    mesh('cpu', c, box(7.6, 0.15, 7.6), subM, 0, 0.075, 0);
    mesh('cpu', c, box(6.2, 0.3, 6.2), [alu, alu, cpuM, alu, alu, alu], 0, 0.3, 0);
    move(c, [0, 9.5, 0], 0.56 + i * 0.02, 0.66 + i * 0.02);
    return c;
  });
  const finGeo = merge(Array.from({ length: 32 }, (_, k) => [box(0.05, 4.0, 9.0), at(-4.166 + k * 0.2688, 2.5, 0)]));
  const pipeGeo = merge([-2.7, -0.9, 0.9, 2.7].map((x, i) => [new THREE.CylinderGeometry(0.3, 0.3, 4.6, 12), at(x, 2.55, i % 2 ? 1.4 : -1.4)]));
  const sinks = [-1, 1].map((s, i) => {
    const h = group('heatsink', s * CX, 1.46, CZ);
    mesh('heatsink', h, box(8.6, 0.5, 8.6), copper, 0, 0.25, 0);
    mesh('heatsink', h, finGeo, alu);
    mesh('heatsink', h, pipeGeo, copper);
    move(h, [0, 18, 0], 0.46 + i * 0.02, 0.58 + i * 0.02);
    return h;
  });

  // ——— память ———
  const dimmM = mapM(tx.dimm, { metalness: 0.2, roughness: 0.5 });
  const dimms = DIMM_X.map((x, i) => {
    const d = group('dimm', x, 2.51, CZ);
    mesh('dimm', d, box(0.12, 3.1, 13.3), [dimmM, dimmM, pcbG, pcbG, pcbG, pcbG]);
    move(d, [0, 10.5, 0], 0.5 + i * 0.006, 0.57 + i * 0.006);
    return d;
  });

  // ——— блоки питания ———
  const psuBody = std({ color: 0x4a5058, metalness: 0.75, roughness: 0.4 });
  const psuM = mapM(tx.psu, { metalness: 0.4 });
  const psus = [2.25, 6.45].map((y, i) => {
    const g = group('psu', 17.7, y, -26.05);
    mesh('psu', g, box(7.3, 4.0, 18.1), [psuBody, psuBody, psuBody, psuBody, psuBody, psuM]);
    mesh('psu', g, box(0.35, 2.6, 1.4), black, 2.6, 0, -9.75);
    move(g, [0, 0, -26], 0.56 + i * 0.025, 0.66 + i * 0.03);
    return g;
  });

  // ——— диски и объединительная плата ———
  const carrier = std({ color: 0x1b1e23, metalness: 0.5, roughness: 0.5 });
  const bezelM = mapM(tx.bezel, { metalness: 0.3, roughness: 0.5 });
  const dtopM = mapM(tx.dtop, { metalness: 0.6, roughness: 0.4 });
  const drives = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
    const i = r * 4 + c;
    const g = group('drive', -15.3 + 10.2 * c, 1.6 + 2.75 * r, 27.65);
    mesh('drive', g, box(10, 2.6, 14.7), [carrier, carrier, dtopM, carrier, bezelM, carrier]);
    move(g, [0, 0, 24], 0.5 + i * 0.011, 0.58 + i * 0.011);
    drives.push(g);
  }
  const bp = group('backplane', 0, 4.35, 19.6);
  mesh('backplane', bp, box(40.8, 8.0, 0.25), pcbG);
  const conn = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) conn.push([box(3.2, 0.9, 0.6), at(-15.3 + 10.2 * c, 1.6 + 2.75 * r - 4.35, 0.42)]);
  mesh('backplane', bp, merge(conn), black);
  move(bp, [0, 2, 11], 0.6, 0.72);

  // ——— сетевая карта ———
  const nic = group('nic', -12.5, 5.6, -30.5);
  mesh('nic', nic, box(12, 0.15, 7), pcbG);
  mesh('nic', nic, box(3, 0.7, 3), alu, 1.5, 0.43, 0.5);
  mesh('nic', nic, merge([-3.2, -0.8].map(x => [box(1.5, 1.2, 4.2), at(x, 0.68, -2.6)])), steel);
  move(nic, [0, 16, -12], 0.6, 0.72);

  // ——— стойка вокруг сервера в начале: заглушки и направляющие уезжают назад ———
  const rack = new THREE.Group(); scene.add(rack);
  const fade = [];
  const fm = o => { const m = std({ ...o, transparent: true }); fade.push(m); return m; };
  const side = fm({ color: 0x15181c, metalness: 0.5, roughness: 0.5 });
  const b1 = new THREE.Mesh(box(48.26, 4.345, 40), [side, side, side, side, fm({ map: tx.blank1, metalness: 0.25, roughness: 0.55 }), side]);
  b1.position.set(0, 8.95 + 2.1725, 15);
  const b2 = new THREE.Mesh(box(48.26, 8.79, 40), [side, side, side, side, fm({ map: tx.blank2, metalness: 0.25, roughness: 0.55 }), side]);
  b2.position.set(0, -0.05 - 4.395, 15);
  tx.rail.repeat.set(1, 3);
  const railM = fm({ map: tx.rail, metalness: 0.7, roughness: 0.4 });
  for (const s of [-1, 1]) { const r = new THREE.Mesh(box(1.5, 90, 1.2), railM); r.position.set(s * 23.6, 15, 34.1); rack.add(r); }
  rack.add(b1, b2);

  // ——— размерные линии ———
  const dimM = new THREE.LineBasicMaterial({ color: new THREE.Color(1.5, 0.78, 0.4), transparent: true, opacity: 0, depthTest: false });
  const dp = [], L = (a, b) => dp.push(...a, ...b), zf = FZ + 1.2;
  L([-HW, -2, zf], [HW, -2, zf]); L([-HW, -3, zf], [-HW, -1, zf]); L([HW, -3, zf], [HW, -1, zf]);
  L([HW + 3.5, H + 1.6, FZ], [HW + 3.5, H + 1.6, -FZ]); L([HW + 2.5, H + 1.6, FZ], [HW + 4.5, H + 1.6, FZ]); L([HW + 2.5, H + 1.6, -FZ], [HW + 4.5, H + 1.6, -FZ]);
  L([HW + 4.8, 0, zf], [HW + 4.8, H, zf]); L([HW + 3.8, 0, zf], [HW + 5.8, 0, zf]); L([HW + 3.8, H, zf], [HW + 5.8, H, zf]);
  const dims = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(dp, 3)), dimM);
  dims.renderOrder = 5;
  root.add(dims);

  // ——— подписи ———
  const sw = s => SWITCH + (1 - SWITCH) * s;
  const labels = [
    { title: '438 мм', dim: true, at: anchor(root, 0, -4.2, zf), a: sw(0.06), b: sw(0.2) },
    { title: '700 мм', dim: true, at: anchor(root, HW + 3.5, H + 3.6, 0), a: sw(0.06), b: sw(0.2) },
    { title: '2U · 87 мм', dim: true, at: anchor(root, HW + 11, H / 2, zf), a: sw(0.06), b: sw(0.2) }
  ];
  const where = {
    chassis: [anchor(ch, -HW, H * 0.6, -14), 0.2],
    screw: [anchor(screws[0], 0, 0.3, 0), 0.16],
    cover: [anchor(cover, -14, H + 0.12, -24), 0.26],
    shroud: [anchor(shroud, -12, 6.7, -6), 0.36],
    fan: [anchor(fans[0], 0, 3.1, 0), 0.42],
    heatsink: [anchor(sinks[0], 0, 4.6, 0), 0.46],
    dimm: [anchor(dimms[0], 0, 1.6, 0), 0.5],
    drive: [anchor(drives[8], 0, 1.3, 7.4), 0.5],
    cpu: [anchor(cpus[0], 0, 0.45, 0), 0.56],
    psu: [anchor(psus[1], 0, 2.05, -4), 0.56],
    backplane: [anchor(bp, 16, 4.1, 0.15), 0.6],
    nic: [anchor(nic, 0, 0.2, 0), 0.6],
    mb: [anchor(mb, -16, 0.2, -26), 0.66]
  };
  for (const [k, [o, s0]] of Object.entries(where)) {
    const a = sw(s0 + 0.02);
    labels.push({ title: S[k][0], sub: S[k][1], price: priceTxt(k), part: k, at: o, a, b: mobile ? a + 0.07 : 1.05, off: [60, -30] });
  }

  // ——— камера ———
  const camTrack = track([
    { p: SWITCH, pos: [6, 6, 92], tgt: [0, 4.4, 35], fov: 40 },
    { p: 0.7, pos: [36, 30, 128], tgt: [0, 5, 6], fov: 38 },
    { p: 0.77, pos: [86, 64, 120], tgt: [0, 10, 0], fov: 38 },
    { p: 0.85, pos: [-10, 104, 132], tgt: [0, 15, 0], fov: 38 },
    { p: 0.93, pos: [-118, 86, 140], tgt: [0, 18, 2], fov: 38 },
    { p: 1, pos: [-118, 86, 140], tgt: [0, 18, 2], fov: 38 }
  ]);
  const cpos = new THREE.Vector3(), ctgt = new THREE.Vector3();
  let lastDist = 57;

  function update(p, t, { yaw = 0, pitch = 0, mx = 0, my = 0, fit = 1 } = {}) {
    const sp = range(p, SWITCH, 1);
    const fov = camTrack(Math.max(p, SWITCH), cpos, ctgt);
    cpos.sub(ctgt).multiplyScalar(fit).add(ctgt);
    const par = range(sp, 0.12, 0.3);
    cpos.x += mx * 8 * par;
    cpos.y -= my * 5 * par;
    camera.position.copy(cpos);
    camera.lookAt(ctgt);
    lastDist = cpos.distanceTo(ctgt);
    camera.fov = fov;
    camera.near = clamp(lastDist * 0.008, 0.05, 4);
    camera.far = 9000;
    camera.updateProjectionMatrix();
    pivot.rotation.set(pitch, yaw, 0, 'YXZ');
    for (const m of movers) {
      const e = ease(range(sp, m.s0, m.s1));
      m.obj.position.copy(m.base).addScaledVector(m.d, e);
      if (m.spin) m.obj.rotation.y = m.spin * e;
    }
    for (const r of rotors) r.rotation.z = -t * 8;
    rack.position.z = -80 * ease(range(sp, 0.02, 0.2));
    const ro = 1 - range(sp, 0.06, 0.2);
    for (const m of fade) m.opacity = ro;
    rack.visible = ro > 0.003;
    dimM.opacity = range(sp, 0.05, 0.08) * (1 - range(sp, 0.17, 0.2));
    dims.visible = dimM.opacity > 0.003;
  }

  const ray = new THREE.Raycaster();
  function pick(ndc) {
    ray.setFromCamera(ndc, camera);
    const h = ray.intersectObjects(pickables, false);
    return h.length ? h[0].object.userData.key : null;
  }

  let hi = null;
  function highlight(k) {
    if (k === hi) return;
    if (hi) for (const m of mats[hi] || []) { m.emissive.copy(m.userData.base.emissive); m.emissiveIntensity = m.userData.base.emissiveIntensity; }
    hi = k;
    if (k) for (const m of mats[k] || []) { m.emissive.setHex(0xc9824e); m.emissiveIntensity = 0.5; }
  }

  function warm(on) { if (on) rack.visible = dims.visible = true; }

  return { scene, camera, labels, update, pick, highlight, warm, dist: () => lastDist };
}
