// Процедурные текстуры: всё рисуется на canvas при загрузке, без картинок с сервера.
import * as THREE from 'three';
import { rng } from './timeline.js';

export function canvasTex(renderer, w, h, draw, { srgb = true, repeat = false } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

const R = rng(42);
const FONT = '"Manrope", "Segoe UI", Arial, sans-serif';
const MONO = '"JetBrains Mono", Consolas, monospace';
const rect = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const text = (g, s, x, y, size, c, w = 600, f = FONT, align = 'left') => { g.font = `${w} ${size}px ${f}`; g.fillStyle = c; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y); };
const speck = (g, w, h, n, a) => { for (let i = 0; i < n; i++) { const v = R(); g.fillStyle = v > 0.5 ? `rgba(255,255,255,${(v - 0.5) * a})` : `rgba(0,0,0,${(0.5 - v) * a})`; g.fillRect(R() * w, R() * h, 1 + R() * 2, 1 + R() * 2); } };
const brushed = (g, w, h, base, a) => { rect(g, base, 0, 0, w, h); for (let y = 0; y < h; y++) { g.fillStyle = `rgba(255,255,255,${R() * a})`; g.fillRect(0, y, w, 1); } };
const holes = (g, x0, y0, w, h, step, r, c) => { g.fillStyle = c; for (let y = y0 + step / 2, k = 0; y < y0 + h; y += step * 0.86, k++) for (let x = x0 + step / 2 + (k % 2) * step / 2; x < x0 + w; x += step) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } };

// ——— мир ———
export function soil(g, w, h) {
  rect(g, '#e2e0dc', 0, 0, w, h);
  speck(g, w, h, 3200, 0.5);
  for (let i = 0; i < 16; i++) { g.fillStyle = `rgba(0,0,0,${0.04 + R() * 0.08})`; g.fillRect(0, R() * h, w, 1 + R() * 3); }
  for (let i = 0; i < 110; i++) { g.fillStyle = `rgba(255,255,255,${0.1 + R() * 0.15})`; g.beginPath(); g.ellipse(R() * w, R() * h, 1 + R() * 3, 1 + R() * 2, 0, 0, 7); g.fill(); }
}

export function pavers(g, w, h) {
  rect(g, '#2a2d32', 0, 0, w, h);
  const s = 32;
  for (let y = 0, row = 0; y < h; y += s / 2, row++) for (let x = row % 2 ? -s / 2 : 0; x < w; x += s) {
    const v = (46 + R() * 14) | 0;
    rect(g, `rgb(${v},${v + 2},${v + 6})`, x + 1, y + 1, s - 2, s / 2 - 2);
  }
  g.fillStyle = 'rgba(34,58,46,0.92)';
  for (let i = 0; i < 3; i++) { const x = R() * w * 0.7, y = R() * h * 0.7; g.fillRect(x, y, w * 0.18 + R() * w * 0.12, h * 0.14 + R() * h * 0.1); }
}

export function epoxy(g, w, h) {
  rect(g, '#4c5562', 0, 0, w, h);
  speck(g, w, h, 4000, 0.12);
  const n = 25, s = w / n;
  g.strokeStyle = 'rgba(15,18,24,0.55)'; g.lineWidth = 2;
  for (let i = 1; i < n; i++) { g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, h); g.moveTo(0, i * s); g.lineTo(w, i * s); g.stroke(); }
  const band = 22;
  for (let i = -band; i < w + band; i += 28) {
    g.fillStyle = '#d6a21e'; g.beginPath(); g.moveTo(i, h); g.lineTo(i + 14, h); g.lineTo(i + 14 + band, h - band); g.lineTo(i + band, h - band); g.fill();
    g.beginPath(); g.moveTo(w, i); g.lineTo(w, i + 14); g.lineTo(w - band, i + 14 + band); g.lineTo(w - band, i + band); g.fill();
  }
}

export function concrete(g, w, h) {
  rect(g, '#d9d9d6', 0, 0, w, h);
  speck(g, w, h, 5000, 0.22);
  g.strokeStyle = 'rgba(0,0,0,0.16)'; g.lineWidth = 2;
  for (let x = 0; x <= w; x += w / 4) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  for (let y = 0; y <= h; y += h / 2) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  g.fillStyle = 'rgba(0,0,0,0.25)';
  for (let x = w / 8; x < w; x += w / 4) for (let y = h / 8; y < h; y += h / 4) { g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); }
}

export function sign(g, w, h) {
  rect(g, '#14171c', 0, 0, w, h);
  rect(g, '#c9824e', 0, h - 10, w, 10);
  text(g, 'Узел связи NLS', 40, h * 0.38, 64, '#eee8df', 700);
  text(g, 'УА-07 · ввод 48 ОВ · ИБП 10 кВА', 42, h * 0.74, 30, '#a3a9b3', 500, MONO);
}

function ears(g, w, h, c) { const e = w * 0.045; rect(g, c, 0, 0, e, h); rect(g, c, w - e, 0, e, h); g.fillStyle = '#05060a'; for (const x of [e * 0.5, w - e * 0.5]) for (const y of [h * 0.25, h * 0.75]) { g.beginPath(); g.arc(x, y, Math.min(6, h * 0.08), 0, 7); g.fill(); } return e; }

export function serverFront(g, w, h) {
  rect(g, '#101216', 0, 0, w, h);
  const e = ears(g, w, h, '#1c1f25');
  text(g, 'NLS', e * 0.5, h * 0.5, 20, '#c9824e', 800, FONT, 'center');
  const x0 = e + 10, x1 = w - e - 10, y0 = 8, y1 = h - 8, cw = (x1 - x0) / 4, rh = (y1 - y0) / 3;
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
    const x = x0 + c * cw + 3, y = y0 + r * rh + 3, bw = cw - 6, bh = rh - 6;
    rect(g, '#23272e', x, y, bw, bh);
    holes(g, x + 22, y + 4, bw * 0.62, bh - 8, 9, 2.2, '#0b0d10');
    rect(g, '#c9824e', x + bw - bw * 0.16, y + 3, bw * 0.13, bh - 6);
    rect(g, R() < 0.7 ? '#2bd66b' : '#2a8bff', x + 6, y + bh * 0.3, 8, bh * 0.4);
  }
}

export function switchFront(g, w, h) {
  rect(g, '#0e1014', 0, 0, w, h);
  const e = ears(g, w, h, '#191c21');
  text(g, 'NLS', e + 18, h * 0.34, 18, '#c9824e', 800);
  text(g, 'AGG-4825', e + 18, h * 0.7, 13, '#7d838c', 500, MONO);
  const x0 = e + 110, pw = 15.5;
  for (let r = 0; r < 2; r++) for (let i = 0; i < 24; i++) {
    const x = x0 + i * pw + Math.floor(i / 4) * 4, y = 10 + r * (h / 2 - 6);
    rect(g, '#8b9199', x, y, pw - 3, h / 2 - 16);
    rect(g, '#15171b', x + 2, y + 3, pw - 7, h / 2 - 22);
  }
  for (let i = 0; i < 8; i++) { const x = x0 + 24 * pw + 30 + (i % 4) * 34, y = 10 + Math.floor(i / 4) * (h / 2 - 6); rect(g, '#9aa1a9', x, y, 30, h / 2 - 16); rect(g, '#121418', x + 3, y + 4, 24, h / 2 - 24); }
}

export function odfFront(g, w, h) {
  rect(g, '#8e959d', 0, 0, w, h);
  const e = ears(g, w, h, '#7c838b');
  text(g, 'ODF 48 · LC/UPC', e + 16, h * 0.5, 18, '#22262c', 700, MONO);
  const x0 = e + 200, pw = (w - e * 2 - 230) / 24;
  for (let r = 0; r < 2; r++) for (let i = 0; i < 24; i++) {
    const x = x0 + i * pw, y = 22 + r * (h / 2 - 12);
    rect(g, '#2c63a5', x + 1, y, pw - 3, h / 2 - 34);
    rect(g, '#d8d2c2', x + 3, y + 4, pw * 0.3, h / 2 - 42);
    rect(g, '#d8d2c2', x + pw * 0.55, y + 4, pw * 0.3, h / 2 - 42);
  }
}

export function patchFront(g, w, h) {
  rect(g, '#121418', 0, 0, w, h);
  const e = ears(g, w, h, '#1a1d22');
  const x0 = e + 60, pw = (w - e * 2 - 120) / 24;
  for (let i = 0; i < 24; i++) { const x = x0 + i * pw + Math.floor(i / 6) * 3; rect(g, '#2a2e35', x + 2, 14, pw - 6, h - 28); rect(g, '#07080a', x + 5, 22, pw - 12, h - 44); }
}

export function blank(g, w, h) {
  rect(g, '#16191e', 0, 0, w, h);
  ears(g, w, h, '#1d2026');
  holes(g, w * 0.1, 6, w * 0.8, h - 12, 12, 2.6, '#090a0d');
}

export function upsFront(g, w, h) {
  rect(g, '#191c21', 0, 0, w, h);
  rect(g, '#0c2a1b', w * 0.18, h * 0.08, w * 0.64, h * 0.13);
  text(g, '220 В · 50 Гц', w * 0.24, h * 0.12, 30, '#56f08f', 600, MONO);
  text(g, 'нагрузка 42%', w * 0.24, h * 0.175, 26, '#56f08f', 500, MONO);
  for (let i = 0; i < 4; i++) { g.fillStyle = '#2d323a'; g.beginPath(); g.arc(w * (0.3 + i * 0.13), h * 0.26, 12, 0, 7); g.fill(); }
  text(g, 'ИБП 10 кВА', w * 0.5, h * 0.33, 34, '#c9824e', 700, FONT, 'center');
  for (let y = h * 0.42; y < h * 0.95; y += 22) rect(g, '#0b0d10', w * 0.12, y, w * 0.76, 9);
}

export function panelFront(g, w, h) {
  rect(g, '#b8bcc0', 0, 0, w, h);
  g.strokeStyle = '#7d8288'; g.lineWidth = 4; g.strokeRect(10, 10, w - 20, h - 20);
  text(g, 'ЩС-1', w * 0.5, h * 0.2, 40, '#1d2026', 800, FONT, 'center');
  g.fillStyle = '#e8c21f'; g.beginPath(); g.moveTo(w * 0.5, h * 0.32); g.lineTo(w * 0.62, h * 0.52); g.lineTo(w * 0.38, h * 0.52); g.fill();
  text(g, '!', w * 0.5, h * 0.45, 40, '#111', 900, FONT, 'center');
  rect(g, '#3a3e44', w * 0.8, h * 0.45, 14, 60);
}

// ——— сервер ———
export function pcb(g, w, h) {
  rect(g, '#0a1524', 0, 0, w, h);
  speck(g, w, h, 2500, 0.1);
  g.lineCap = 'round';
  for (let i = 0; i < 260; i++) {
    let x = R() * w, y = R() * h;
    g.strokeStyle = `rgba(190,110,55,${0.18 + R() * 0.3})`; g.lineWidth = 1 + R() * 2.5;
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 4; k++) { if (R() < 0.5) x += (R() - 0.5) * 220; else y += (R() - 0.5) * 220; g.lineTo(x, y); }
    g.stroke();
  }
  g.fillStyle = 'rgba(214,170,90,0.85)';
  for (let i = 0; i < 700; i++) g.fillRect(R() * w, R() * h, 3, 3);
  g.strokeStyle = 'rgba(230,226,215,0.7)'; g.lineWidth = 2;
  for (const [x, y, s] of [[0.24, 0.62, 'CPU0'], [0.76, 0.62, 'CPU1']]) { g.strokeRect(w * x - 70, h * y - 55, 140, 110); text(g, s, w * x, h * y + 75, 18, 'rgba(230,226,215,0.8)', 700, MONO, 'center'); }
  text(g, 'NLS · SERVER BOARD · REV 1.2', w * 0.04, h * 0.05, 22, 'rgba(230,226,215,0.75)', 700, MONO);
  for (let i = 0; i < 6; i++) rect(g, '#0d0e10', w * (0.08 + i * 0.15), h * 0.12, w * 0.07, h * 0.05);
  rect(g, '#111316', w * 0.42, h * 0.3, w * 0.16, w * 0.16);
  rect(g, '#c8a24a', w * 0.445, h * 0.325, w * 0.11, w * 0.11);
  g.fillStyle = '#c8a24a';
  for (const [x, y] of [[0.03, 0.03], [0.97, 0.03], [0.03, 0.97], [0.97, 0.97], [0.5, 0.95]]) { g.beginPath(); g.arc(w * x, h * y, 12, 0, 7); g.fill(); }
}

// Верх холста — задняя часть сервера, низ — лицевая: схема совпадает с тем, что под крышкой.
export function coverTop(g, w, h) {
  brushed(g, w, h, '#2a2e35', 0.035);
  const x = w * 0.1, y = h * 0.08, lw = w * 0.8, lh = h * 0.7;
  rect(g, '#c2bdb2', x, y, lw, lh);
  g.strokeStyle = '#2a2e35'; g.lineWidth = 3;
  text(g, 'NLS · сервер 2U', x + 28, y + 40, 30, '#1d2026', 800);
  text(g, 'Схема обслуживания', x + 28, y + 80, 22, '#3a3e44', 600);
  const sx = v => x + 28 + v * (lw - 56), sy = v => y + 120 + v * (lh - 200);
  for (const k of [0, 1]) { g.strokeRect(sx(0.8), sy(0.02) + k * 40, sx(1) - sx(0.8), 32); text(g, 'PSU ' + (k + 1), (sx(0.8) + sx(1)) / 2, sy(0.02) + k * 40 + 16, 16, '#1d2026', 700, MONO, 'center'); }
  for (const c of [0.25, 0.75]) {
    const cx = sx(c), cy = sy(0.42);
    g.strokeRect(cx - 55, cy - 50, 110, 100);
    text(g, c < 0.5 ? 'CPU 0' : 'CPU 1', cx, cy, 18, '#1d2026', 800, MONO, 'center');
    for (let d = 0; d < 4; d++) { g.strokeRect(cx - 75 - d * 13, cy - 90, 6, 180); g.strokeRect(cx + 69 + d * 13, cy - 90, 6, 180); }
  }
  const fw = (lw - 56) / 6 - 10;
  for (let i = 0; i < 6; i++) { const fx = sx(i / 6) + 5; g.strokeRect(fx, sy(0.78), fw, 56); text(g, 'FAN ' + (i + 1), fx + fw / 2, sy(0.78) + 28, 15, '#1d2026', 700, MONO, 'center'); }
  for (let i = 0; i < 4; i++) g.strokeRect(sx(i / 4) + 4, sy(1) - 6, (lw - 56) / 4 - 12, 34);
  text(g, 'Крепление крышки: 8 винтов M3, Torx T10', x + 28, y + lh - 30, 20, '#3a3e44', 600);
}

export function driveTop(g, w, h) {
  brushed(g, w, h, '#a6acb3', 0.06);
  rect(g, '#e9e6df', w * 0.08, h * 0.12, w * 0.84, h * 0.56);
  text(g, '20 ТБ', w * 0.14, h * 0.21, 60, '#1d2026', 800);
  text(g, '7 200 об/мин · SAS 12G', w * 0.14, h * 0.31, 28, '#3a3e44', 600, MONO);
  for (let i = 0; i < 60; i++) rect(g, '#1d2026', w * 0.14 + i * 5.6, h * 0.42, R() < 0.5 ? 2 : 4, h * 0.12);
  text(g, 'S/N NL2026-' + String(1000 + ((R() * 8999) | 0)), w * 0.14, h * 0.6, 22, '#3a3e44', 500, MONO);
}

export function driveBezel(g, w, h) {
  rect(g, '#1b1e23', 0, 0, w, h);
  holes(g, w * 0.08, 6, w * 0.68, h - 12, 12, 3, '#08090b');
  rect(g, '#c9824e', w * 0.82, 8, w * 0.13, h - 16);
  rect(g, '#2bd66b', w * 0.03, h * 0.3, 8, h * 0.4);
}

export function dimm(g, w, h) {
  rect(g, '#0b1622', 0, 0, w, h);
  for (let i = 0; i < 10; i++) { rect(g, '#09090b', w * (0.03 + i * 0.096), h * 0.16, w * 0.075, h * 0.5); text(g, 'D5', w * (0.068 + i * 0.096), h * 0.41, 14, '#4c5058', 600, MONO, 'center'); }
  rect(g, '#e8e5de', w * 0.36, h * 0.03, w * 0.28, h * 0.1);
  text(g, 'DDR5 64 ГБ ECC', w * 0.5, h * 0.08, 15, '#1d2026', 700, MONO, 'center');
  for (let i = 0; i < 70; i++) if (i !== 36) rect(g, '#c8a24a', w * 0.02 + i * w * 0.0137, h * 0.82, w * 0.009, h * 0.16);
}

export function cpuTop(g, w, h) {
  brushed(g, w, h, '#b5b9bf', 0.05);
  text(g, 'NLS C32', w * 0.08, h * 0.2, 54, 'rgba(40,44,52,0.75)', 800);
  text(g, '32 ядра · 2,8 ГГц', w * 0.08, h * 0.38, 30, 'rgba(40,44,52,0.7)', 600, MONO);
  text(g, 'LOT 2026-11 · 270 Вт', w * 0.08, h * 0.52, 24, 'rgba(40,44,52,0.6)', 500, MONO);
  for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) if (R() < 0.5) rect(g, 'rgba(40,44,52,0.65)', w * 0.72 + i * 9, h * 0.62 + j * 9, 8, 8);
}

export function psuRear(g, w, h) {
  rect(g, '#16191e', 0, 0, w, h);
  holes(g, w * 0.05, h * 0.08, w * 0.6, h * 0.84, 16, 5, '#050608');
  rect(g, '#2a2e35', w * 0.72, h * 0.18, w * 0.2, h * 0.45);
  rect(g, '#07080a', w * 0.75, h * 0.24, w * 0.14, h * 0.32);
  rect(g, '#2bd66b', w * 0.78, h * 0.75, 14, 10);
  rect(g, '#c9824e', w * 0.68, h * 0.72, w * 0.28, h * 0.12);
}

export function rearPanel(g, w, h) {
  rect(g, '#20242a', 0, 0, w, h);
  holes(g, w * 0.04, h * 0.1, w * 0.3, h * 0.8, 14, 4, '#08090c');
  for (let i = 0; i < 3; i++) rect(g, '#111317', w * (0.4 + i * 0.07), h * 0.2, w * 0.05, h * 0.6);
  rect(g, '#2d3138', w * 0.62, h * 0.55, 40, 24); rect(g, '#2d3138', w * 0.62 + 50, h * 0.55, 40, 24);
  rect(g, '#1a1d22', w * 0.62, h * 0.2, 90, 40);
}

export function earPanel(g, w, h) {
  rect(g, '#1c1f25', 0, 0, w, h);
  g.fillStyle = '#2d3138'; g.beginPath(); g.arc(w * 0.5, h * 0.3, w * 0.24, 0, 7); g.fill();
  g.strokeStyle = '#c9824e'; g.lineWidth = 4; g.beginPath(); g.arc(w * 0.5, h * 0.3, w * 0.13, -1.1, 4.25); g.stroke();
  rect(g, '#2bd66b', w * 0.3, h * 0.55, w * 0.14, h * 0.05);
  rect(g, '#2a8bff', w * 0.56, h * 0.55, w * 0.14, h * 0.05);
  text(g, 'NLS', w * 0.5, h * 0.78, w * 0.26, '#c9824e', 800, FONT, 'center');
}

export function hub(g, w, h) {
  rect(g, '#121418', 0, 0, w, h);
  g.fillStyle = '#c9824e'; g.beginPath(); g.arc(w / 2, h / 2, w * 0.42, 0, 7); g.fill();
  text(g, 'NLS', w / 2, h / 2, w * 0.28, '#121418', 900, FONT, 'center');
}

export function rail(g, w, h) {
  rect(g, '#3a3f47', 0, 0, w, h);
  g.fillStyle = '#0b0c0f';
  for (let y = 4; y < h; y += 16) g.fillRect(w * 0.3, y, w * 0.4, 9);
}
