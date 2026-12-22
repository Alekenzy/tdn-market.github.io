// Выноски поверх 3D: HTML-подписи, привязанные к точкам сцены, и линии-выноски в SVG.
// Режим 'float' — подпись рядом с точкой; режим 'col' — подписи в колонках по краям (разнесённый сервер).
import * as THREE from 'three';
import { range } from './timeline.js';

const NS = 'http://www.w3.org/2000/svg';
const v = new THREE.Vector3();
const hit = (a, b) => a.x < b.x1 && a.x + a.w > b.x0 && a.y < b.y1 && a.y + a.h > b.y0;

export class Labels {
  constructor(root, svg, { onPick, onHover } = {}) {
    this.root = root; this.svg = svg; this.items = [];
    this.onPick = onPick; this.onHover = onHover;
    this.compact = false; this.active = null;
  }

  add(list, scene) {
    for (const d of list) {
      const el = document.createElement('div');
      el.className = 'lab' + (d.part ? ' pick' : '') + (d.dim ? ' dim' : '');
      const t = document.createElement('b');
      t.textContent = d.title;
      el.append(t);
      if (d.sub) { const s = document.createElement('span'); s.textContent = d.sub; el.append(s); }
      if (d.price) { const s = document.createElement('i'); s.textContent = d.price; el.append(s); }
      if (d.part) {
        el.setAttribute('aria-label', d.title + (d.price ? ', ' + d.price : '') + ' — открыть карточку');
        el.setAttribute('role', 'button');
        el.tabIndex = -1;
        const go = () => this.onPick && this.onPick(d.part);
        el.addEventListener('click', go);
        el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
        el.addEventListener('pointerenter', () => this.onHover && this.onHover(d.part, true));
        el.addEventListener('pointerleave', () => this.onHover && this.onHover(d.part, false));
        el.addEventListener('focus', () => this.onHover && this.onHover(d.part, true));
        el.addEventListener('blur', () => this.onHover && this.onHover(d.part, false));
      }
      this.root.append(el);
      const path = document.createElementNS(NS, 'path');
      const dot = document.createElementNS(NS, 'circle');
      dot.setAttribute('r', '3');
      if (d.dim) { path.setAttribute('class', 'dim'); dot.setAttribute('class', 'dim'); }
      this.svg.append(path, dot);
      this.items.push({ d, scene, el, path, dot, w: 0, h: 0, x: 0, y: 0, sx: 0, sy: 0, a: 0, shown: true });
    }
  }

  // Два размера подписи: полный и сжатый (без второй строки) — сжатый нужен, когда колонка не помещается по высоте.
  measure() {
    for (const it of this.items) {
      it.el.classList.remove('tight');
      it.wf = it.el.offsetWidth; it.hf = it.el.offsetHeight;
      it.el.classList.add('tight');
      it.wc = it.el.offsetWidth; it.hc = it.el.offsetHeight;
      it.el.classList.toggle('tight', !!it.tight);
      it.w = it.tight ? it.wc : it.wf; it.h = it.tight ? it.hc : it.hf;
    }
  }

  tight(it, on) {
    if (it.tight !== on) { it.tight = on; it.el.classList.toggle('tight', on); }
    it.w = on ? it.wc : it.wf; it.h = on ? it.hc : it.hf;
  }

  setActive(key) {
    this.active = key;
    for (const it of this.items) it.el.classList.toggle('on', !!key && it.d.part === key);
  }

  update(cam, sceneName, p, W, H, mode, avoid) {
    const vis = [];
    for (const it of this.items) {
      const d = it.d;
      let a = 0;
      if (it.scene === sceneName) a = Math.min(range(p, d.a, d.a + 0.012), 1 - range(p, d.b - 0.012, d.b));
      if (a > 0.002) {
        d.at.getWorldPosition(v);
        v.project(cam);
        if (v.z > 1 || v.z < -1 || Math.abs(v.x) > 1.2 || Math.abs(v.y) > 1.2) a = 0;
        it.sx = (v.x + 1) / 2 * W;
        it.sy = (1 - v.y) / 2 * H;
      }
      it.a = a;
      if (a > 0.002) vis.push(it); else this.hide(it);
    }
    const main = vis.filter(it => !it.d.dim);
    if (mode === 'col') this.cols(main, W, H, avoid); else this.float(main, W, H, avoid);
    for (const it of vis) {
      if (it.d.dim) { it.x = it.sx - it.w / 2; it.y = it.sy - it.h / 2; }
      this.show(it);
    }
  }

  float(vis, W, H, avoid) {
    const top = 78, bottom = H - 84;
    for (const it of vis) {
      this.tight(it, false);
      const o = it.d.off || [56, -44];
      const dx = this.compact ? Math.sign(o[0]) * 22 : o[0], dy = this.compact ? o[1] * 0.5 : o[1];
      it.side = dx >= 0 ? 1 : -1;
      it.x = dx >= 0 ? it.sx + dx : it.sx + dx - it.w;
      it.y = it.sy + dy - it.h / 2;
      it.x = Math.max(12, Math.min(W - it.w - 12, it.x));
      it.y = Math.max(top, Math.min(bottom - it.h, it.y));
      if (avoid && hit(it, avoid)) {
        if (avoid.x1 + 16 + it.w < W - 12 && avoid.y0 < H * 0.5) { it.x = avoid.x1 + 16; it.side = 1; }
        else it.y = Math.max(top, avoid.y0 - it.h - 12);
      }
    }
    vis.sort((a, b) => a.y - b.y);
    for (let i = 1; i < vis.length; i++) {
      const b = vis[i];
      for (let j = 0; j < i; j++) {
        const a = vis[j];
        if (b.x < a.x + a.w + 8 && b.x + b.w + 8 > a.x && b.y < a.y + a.h + 6 && b.y + b.h + 6 > a.y) b.y = a.y + a.h + 6;
      }
    }
    // Подпись, которую раздвижка столкнула на панель главы или под нижнюю полосу, прячем: под текстом её не прочесть.
    for (const it of vis) if ((avoid && hit(it, avoid)) || it.y + it.h > bottom + 4) it.a = 0;
    for (const it of vis) this.leader(it, it.x + it.w / 2 >= it.sx ? 1 : -1);
  }

  cols(vis, W, H, avoid) {
    const top = 80, base = H - 84;
    let x0 = 14, x1 = W - 14, bL = base, bR = base;
    if (avoid) {
      const left = avoid.x0 < W * 0.5;
      if (left && avoid.y0 < H * 0.45) x0 = avoid.x1 + 22;
      else if (left) bL = Math.min(bL, avoid.y0 - 12);
      if (avoid.x1 > W * 0.5) bR = Math.min(bR, avoid.y0 - 12);
    }
    // Делим поровну по горизонтали: левая половина точек — в левую колонку, правая — в правую.
    // Так выноски двух колонок не пересекаются, а детали в середине модели остаются открытыми.
    const byX = vis.slice().sort((a, b) => a.sx - b.sx);
    const nL = Math.floor(byX.length / 2), L = byX.slice(0, nL), Rt = byX.slice(nL);
    const place = (list, left) => {
      const bottom = left ? bL : bR, room = bottom - top, n = list.length;
      if (!n) return;
      const full = list.reduce((s, it) => s + it.hf, 0) + 8 * (n - 1);
      for (const it of list) this.tight(it, full > room);
      const sum = list.reduce((s, it) => s + it.h, 0);
      const gap = n > 1 ? Math.max(2, Math.min(8, (room - sum) / (n - 1))) : 8;
      list.sort((a, b) => a.sy - b.sy);
      let y = top;
      for (const it of list) {
        it.y = Math.max(y, Math.min(bottom - it.h, it.sy - it.h / 2));
        y = it.y + it.h + gap;
        it.x = left ? x0 : x1 - it.w;
      }
      for (let i = n - 1; i >= 0; i--) {
        const lim = i === n - 1 ? bottom : list[i + 1].y - gap;
        if (list[i].y + list[i].h > lim) list[i].y = lim - list[i].h;
      }
      if (list[0].y < top) { let yy = top; for (const it of list) { it.y = yy; yy += it.h + gap; } }
    };
    place(L, true);
    place(Rt, false);
    for (const it of L) this.leader(it, -1);
    for (const it of Rt) this.leader(it, 1);
  }

  // dir = 1: подпись справа от точки; -1: слева.
  leader(it, dir) {
    const ax = dir > 0 ? it.x : it.x + it.w, ay = it.y + Math.min(it.h / 2, 18);
    const ex = ax - dir * 16;
    it.path.setAttribute('d', `M${it.sx.toFixed(1)},${it.sy.toFixed(1)} L${ex.toFixed(1)},${ay.toFixed(1)} L${ax.toFixed(1)},${ay.toFixed(1)}`);
    it.dot.setAttribute('cx', it.sx.toFixed(1));
    it.dot.setAttribute('cy', it.sy.toFixed(1));
  }

  show(it) {
    const s = it.el.style, live = it.d.part && it.a > 0.6;
    s.visibility = 'visible';
    s.opacity = it.a.toFixed(3);
    s.transform = `translate3d(${Math.round(it.x)}px,${Math.round(it.y)}px,0)`;
    s.pointerEvents = live ? 'auto' : 'none';
    if (it.d.part) it.el.tabIndex = live ? 0 : -1;
    it.path.style.opacity = it.dot.style.opacity = it.d.dim ? '0' : it.a.toFixed(3);
    it.shown = true;
  }

  hide(it) {
    if (!it.shown) return;
    const s = it.el.style;
    s.visibility = 'hidden';
    s.pointerEvents = 'none';
    if (it.d.part) it.el.tabIndex = -1;
    it.path.style.opacity = it.dot.style.opacity = '0';
    it.shown = false;
  }
}
