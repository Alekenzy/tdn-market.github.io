// Сценарий прокрутки: главы, функции плавности и траектория камеры.
// p — общий прогресс пролёта от 0 до 1.

export const CHAPTERS = [
  { id: 'hero', name: 'Город', a: 0, b: 0.06, jump: 0 },
  { id: 'c1', name: 'Район', a: 0.06, b: 0.26, jump: 0.105 },
  { id: 'c2', name: 'Здание', a: 0.26, b: 0.5, jump: 0.3 },
  { id: 'c3', name: 'Узел связи', a: 0.5, b: 0.66, jump: 0.548 },
  { id: 'c4', name: 'Сервер', a: 0.66, b: 1, jump: 0.745 }
];

// На этой точке мир сменяется студией с сервером.
export const SWITCH = 0.66;

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const range = (x, a, b) => clamp((x - a) / (b - a));
export const smooth = t => t * t * (3 - 2 * t);
export const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - ((2 - 2 * t) ** 3) / 2);
export const easeOut = t => 1 - (1 - t) ** 3;
export const lerp = (a, b, t) => a + (b - a) * t;

// Детерминированный генератор: один и тот же город при каждой загрузке.
export function rng(seed) {
  let s = seed | 0;
  return function () {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const cr = (a, b, c, d, t) => {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
};

// Траектория по ключам {p, pos, tgt, fov}: сплайн Катмулла — Рома по каждой координате.
export function track(keys) {
  const n = keys.length;
  return function (p, pos, tgt) {
    let i = 0;
    if (p <= keys[0].p) p = keys[0].p;
    if (p >= keys[n - 1].p) { p = keys[n - 1].p; i = n - 2; }
    else while (i < n - 2 && p > keys[i + 1].p) i++;
    const k0 = keys[Math.max(0, i - 1)], k1 = keys[i], k2 = keys[i + 1], k3 = keys[Math.min(n - 1, i + 2)];
    const t = clamp((p - k1.p) / (k2.p - k1.p));
    const f = (key, j) => cr(k0[key][j], k1[key][j], k2[key][j], k3[key][j], t);
    pos.set(f('pos', 0), f('pos', 1), f('pos', 2));
    tgt.set(f('tgt', 0), f('tgt', 1), f('tgt', 2));
    return cr(k0.fov, k1.fov, k2.fov, k3.fov, t);
  };
}
