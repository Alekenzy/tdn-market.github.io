/* Процедурные 3D-модели в духе предметной съёмки: сервер 2U с деталями для разборки и товары каталога.
   Единица — сантиметр. Перед сервера смотрит в +z. Материалы реальные: сталь с порошковой краской, оцинковка,
   алюминий, ABS, текстолит, дерево, картон, бетон. Цвета бренда — только в светодиодах. */
(() => {
  'use strict';
  if (!window.K || !K.ok) return;
  const M = (window.M = {});
  const C = K.C;
  const cache = {};
  const once = (k, f) => cache[k] || (cache[k] = f());
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const basic = (o) => new THREE.MeshBasicMaterial(Object.assign({ toneMapped: false }, o));
  // Тень отбрасывают крупные детали; мелочь — нет, чтобы карта теней не тратила проходы впустую
  const mesh = (geo, m, cast = true) => { const o = new THREE.Mesh(geo, m); o.castShadow = cast; o.receiveShadow = true; return o; };
  M.mesh = mesh;
  const rb = (w, h, d, r, x = 0, y = 0, z = 0, seg = 2) => K.xf(K.rbox(w, h, d, r, seg), x, y, z);
  const bx = K.box;
  const mg = K.mergeOl;
  const cylX = (r, len, seg = 24) => new THREE.CylinderGeometry(r, r, len, seg).rotateZ(Math.PI / 2);
  const cylY = (r, len, seg = 24) => new THREE.CylinderGeometry(r, r, len, seg);
  const cylZ = (r, len, seg = 24) => new THREE.CylinderGeometry(r, r, len, seg).rotateX(Math.PI / 2);
  const grp = (...xs) => { const g = new THREE.Group(); xs.forEach((x) => x && g.add(x)); return g; };
  const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };

  // ---------- печать и фактуры (canvas) ----------
  const SANS = '"Arial", "Helvetica Neue", "Onest", sans-serif';
  const MONO = '"JetBrains Mono", "Consolas", monospace';
  const tex = (key, w, h, draw, o) => once('t-' + key, () => K.tex(w, h, draw, o));
  const font = (g, px, w = 600, f = SANS) => { g.font = w + ' ' + px + 'px ' + f; };
  // Штрихкод и QR-подобный код для наклеек
  const barcode = (g, x, y, w, h, seed) => {
    const r = K.rng(seed || 3);
    g.fillStyle = '#111';
    for (let cx = x; cx < x + w;) { const bw = 1 + Math.floor(r() * 3.2); if (r() > 0.42) g.fillRect(cx, y, bw, h); cx += bw + 1; }
  };
  const qr = (g, x, y, s, seed) => {
    const r = K.rng(seed || 5), n = 21, c = s / n;
    g.fillStyle = '#111';
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (r() > 0.52) g.fillRect(x + i * c, y + j * c, c, c);
    [[0, 0], [n - 7, 0], [0, n - 7]].forEach(([i, j]) => {
      g.fillStyle = '#111'; g.fillRect(x + i * c, y + j * c, c * 7, c * 7);
      g.fillStyle = '#fff'; g.fillRect(x + (i + 1) * c, y + (j + 1) * c, c * 5, c * 5);
      g.fillStyle = '#111'; g.fillRect(x + (i + 2) * c, y + (j + 2) * c, c * 3, c * 3);
    });
  };
  // Карты шероховатости (множитель около 1): зерно порошковой краски и следы шлифовки металла
  const rough = (kind) => {
    const t = tex('r-' + kind, 256, 256, (g, w, h) => {
      const r = K.rng(kind === 'brush' ? 21 : 13);
      g.fillStyle = '#e6e6e6'; g.fillRect(0, 0, w, h);
      if (kind === 'brush') {
        for (let i = 0; i < 900; i++) { const v = 170 + Math.floor(r() * 85); g.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; g.fillRect(r() * w - 40, r() * h, 40 + r() * 160, 1); }
      } else {
        for (let i = 0; i < 9000; i++) { const v = 212 + Math.floor(r() * 34); g.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; g.fillRect(r() * w, r() * h, 1 + (r() < 0.3), 1 + (r() < 0.3)); }
      }
    }, { srgb: false, repeat: true });
    // Грани скруглённых деталей имеют UV 0..1 на всю грань: зерно краски повторяется 4 раза, чтобы на крышке оно не было крупным
    if (kind === 'grain') t.repeat.set(4, 4);
    return t;
  };

  // ---------- материалы ----------
  const mt = (M.mt = {
    powder: () => once('m-powder', () => std({ color: 0x1a1b1d, roughness: 0.6, metalness: 0.12, roughnessMap: rough('grain') })),
    powderG: () => once('m-powderG', () => std({ color: 0x2b2d30, roughness: 0.58, metalness: 0.14, roughnessMap: rough('grain') })),
    zinc: () => once('m-zinc', () => std({ color: 0x7f8488, roughness: 0.6, metalness: 0.75, roughnessMap: rough('grain'), envMapIntensity: 0.6 })),
    nickel: () => once('m-nickel', () => std({ color: 0xc4c7ca, roughness: 0.32, metalness: 1 })),
    alu: () => once('m-alu', () => std({ color: 0xc9cdd0, roughness: 0.36, metalness: 1, roughnessMap: rough('brush') })),
    aluD: () => once('m-aluD', () => std({ color: 0x8e9396, roughness: 0.4, metalness: 1, roughnessMap: rough('brush') })),
    steelSt: () => once('m-steelSt', () => std({ color: 0xb9bdc0, roughness: 0.33, metalness: 1, roughnessMap: rough('brush') })),
    anod: () => once('m-anod', () => std({ color: 0x1e1f21, roughness: 0.44, metalness: 0.7 })),
    gun: () => once('m-gun', () => std({ color: 0x3c4045, roughness: 0.38, metalness: 0.85, roughnessMap: rough('brush') })),
    abs: () => once('m-abs', () => std({ color: 0x141516, roughness: 0.5, metalness: 0 })),
    absG: () => once('m-absG', () => std({ color: 0x36393d, roughness: 0.55, metalness: 0 })),
    absW: () => once('m-absW', () => std({ color: 0xe3e4e1, roughness: 0.46, metalness: 0 })),
    rubber: () => once('m-rubber', () => std({ color: 0x0e0f10, roughness: 0.9, metalness: 0 })),
    pcbG: () => once('m-pcbG', () => std({ color: 0x1b4d33, roughness: 0.6, metalness: 0.05, envMapIntensity: 0.55 })),
    gold: () => once('m-gold', () => std({ color: 0xdcb15a, roughness: 0.3, metalness: 1 })),
    chip: () => once('m-chip', () => std({ color: 0x161718, roughness: 0.6, metalness: 0.05 })),
    ferrite: () => once('m-ferrite', () => std({ color: 0x55585b, roughness: 0.7, metalness: 0.25 })),
    glass: () => once('m-glass', () => std({ color: 0x060708, roughness: 0.2, metalness: 0.3 })),
    lens: () => once('m-lens', () => std({ color: 0x030304, roughness: 0.14, metalness: 0.5 })),
    smoke: () => once('m-smoke', () => std({ color: 0x15181a, roughness: 0.28, metalness: 0.1, transparent: true, opacity: 0.5, depthWrite: false })),
    sc: () => once('m-sc', () => std({ color: 0x2c8f49, roughness: 0.45, metalness: 0 })),
    scBlue: () => once('m-scBlue', () => std({ color: 0x2a58a8, roughness: 0.45, metalness: 0 })),
    hole: () => once('m-hole', () => std({ color: 0x050506, roughness: 0.85, metalness: 0 })),
    ceramic: () => once('m-ceramic', () => std({ color: 0xefeee8, roughness: 0.35, metalness: 0 })),
    cable: () => once('m-cable', () => std({ color: 0x121314, roughness: 0.42, metalness: 0 })),
    ral7035: () => once('m-ral7035', () => std({ color: 0xc3c5c1, roughness: 0.52, metalness: 0.05, roughnessMap: rough('grain') })),
    galv: () => once('m-galv', () => std({ color: 0xa9afb2, roughness: 0.48, metalness: 0.85, roughnessMap: rough('grain') })),
    radome: () => once('m-radome', () => std({ color: 0xe0e1dd, roughness: 0.62, metalness: 0 })),
    castIron: () => once('m-castIron', () => std({ color: 0x2c2c2d, roughness: 0.7, metalness: 0.5, roughnessMap: rough('grain') })),
    ledG: () => once('m-ledG', () => basic({ color: 0x45ff7c })),
    ledA: () => once('m-ledA', () => basic({ color: 0xffa31f })),
    ledOff: () => once('m-ledOff', () => std({ color: 0x1c2420, roughness: 0.3, metalness: 0 })),
    led: () => once('m-led', () => basic({ color: C.mint })),
  });
  const printed = (t, o) => std(Object.assign({ map: t, roughness: 0.55, metalness: 0.08 }, o || {}));
  // Массив материалов бокса: печать на одной грани (4 — перед +z, 2 — верх +y), остальные грани — side
  const faces = (side, front, i = 4) => { const a = [side, side, side, side, side, side]; a[i] = front; return a; };

  // ---------- печать деталей сервера ----------
  const hexes = (g, x0, y0, x1, y1, rr, fill) => {
    const dx = rr * 1.8, dy = rr * 1.56;
    for (let y = y0 + rr, row = 0; y < y1 - rr * 0.6; y += dy, row++) for (let x = x0 + rr + (row % 2) * dx / 2; x < x1 - rr * 0.6; x += dx) {
      g.beginPath();
      for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + (k * Math.PI) / 3; g.lineTo(x + Math.cos(a) * rr * 0.86, y + Math.sin(a) * rr * 0.86); }
      g.closePath(); g.fillStyle = fill || '#040405'; g.fill();
    }
  };
  const traces = (g, w, h, r, n, col) => {
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (let b = 0; b < n; b++) {
      const pts = [[r() * w, r() * h]];
      for (let k = 0; k < 4; k++) {
        const [x, y] = pts[pts.length - 1], d = (30 + r() * 150) * (r() < 0.5 ? -1 : 1), m = Math.floor(r() * 3);
        pts.push(m === 0 ? [x + d, y] : m === 1 ? [x, y + d] : [x + d, y + d]);
      }
      const lanes = 2 + Math.floor(r() * 6);
      g.strokeStyle = col; g.lineWidth = 1.5;
      for (let l = 0; l < lanes; l++) { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x + l * 4, y + l * 4) : g.moveTo(x + l * 4, y + l * 4))); g.stroke(); }
    }
  };
  const T = (M.T = {
    pcb: () => tex('pcb', 1024, 1424, (g, w, h) => {
      const r = K.rng(7), X = (x) => ((x + 16.5) / 33) * w, Y = (z) => ((z + 23) / 46) * h, S = w / 33;
      g.fillStyle = '#15402a'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 30; i++) { g.fillStyle = 'rgba(46,112,74,.16)'; g.fillRect(r() * w, r() * h, 40 + r() * 240, 30 + r() * 200); }
      traces(g, w, h, r, 70, 'rgba(64,142,96,.42)');
      for (let i = 0; i < 1100; i++) {
        const x = r() * w, y = r() * h;
        g.fillStyle = 'rgba(205,176,98,.8)'; g.beginPath(); g.arc(x, y, 2.3, 0, 6.283); g.fill();
        g.fillStyle = '#0a2116'; g.beginPath(); g.arc(x, y, 0.9, 0, 6.283); g.fill();
      }
      g.strokeStyle = 'rgba(236,240,234,.78)'; g.fillStyle = 'rgba(236,240,234,.86)'; g.lineWidth = 2;
      [-8, 8.4].forEach((lx, i) => {
        g.strokeRect(X(lx - 4.7), Y(4 - 4.5), 9.4 * S, 9 * S);
        font(g, 24, 700); g.fillText('CPU' + i, X(lx - 4.5), Y(4 + 5.5));
        font(g, 12, 600, MONO);
        for (let k = 0; k < 4; k++) for (const s of [-1, 1]) {
          g.save(); g.translate(X(lx + s * (5.2 + k * 0.82)) + 4, Y(4 + 6.9)); g.rotate(-Math.PI / 2);
          g.fillText('DIMM' + 'AB'[i] + (s < 0 ? 4 - k : 5 + k), 0, 0); g.restore();
        }
      });
      font(g, 19, 700, MONO);
      g.fillText('NLS R2-MB  REV 1.20', X(3.5), Y(20.8));
      g.fillText('PCIE_RISER1', X(-7.2), Y(-17.6));
      g.fillText('BMC', X(5.3), Y(-15.9));
      g.fillText('PCH', X(-1.4), Y(-9.8));
      g.fillText('M.2_1', X(-14.8), Y(-12));
      [[-15.8, -22.2], [15.8, -22.2], [-15.8, 22.2], [15.8, 22.2], [-0.4, 9.5], [-15.8, 0], [15.8, 0]].forEach(([x, z]) => {
        g.fillStyle = 'rgba(214,184,104,.95)'; g.beginPath(); g.arc(X(x), Y(z), 11, 0, 6.283); g.fill();
        g.fillStyle = '#060807'; g.beginPath(); g.arc(X(x), Y(z), 6, 0, 6.283); g.fill();
      });
      g.fillStyle = '#efefea'; g.fillRect(X(9.2), Y(-21.6), 4.8 * S, 1.7 * S);
      barcode(g, X(9.45), Y(-21.4), 4.3 * S, 0.9 * S, 11);
      g.fillStyle = '#111'; font(g, 11, 600, MONO); g.fillText('MB 26R2 0412 KZ', X(9.5), Y(-19.95));
    }),
    driveFace: () => tex('drive', 512, 196, (g, w, h) => {
      g.fillStyle = '#18191b'; g.fillRect(0, 0, w, h);
      hexes(g, 14, 12, w * 0.76, h * 0.66, 9);
      g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(0, h * 0.7, w, 2);
      g.fillStyle = 'rgba(225,228,226,.72)'; font(g, 15, 700); g.fillText('NVMe', w * 0.8, h * 0.84);
    }),
    driveTop: () => tex('driveTop', 256, 512, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#a9aeb1'); gr.addColorStop(1, '#c3c7ca');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = '#f4f4f0'; g.fillRect(18, 120, w - 36, 290);
      g.fillStyle = '#141516'; font(g, 22, 800); g.fillText('NLS', 30, 156);
      font(g, 15, 600); g.fillText('NVMe U.2 SSD', 30, 184); g.fillText('3.84 TB', 30, 206);
      font(g, 11, 500, MONO); ['PCIe Gen4 x4 · 1 DWPD', 'P/N NLS-U2-3840', 'S/N 26R2A0412', '12V ⎓ 1.6A  3.3V ⎓ 0.5A'].forEach((s, i) => g.fillText(s, 30, 232 + i * 17));
      barcode(g, 30, 312, 150, 34, 17); qr(g, 184, 300, 46, 19);
      font(g, 9, 500, MONO); g.fillText('Не вскрывать · гарантия NLS', 30, 380);
      g.strokeStyle = 'rgba(0,0,0,.25)'; g.strokeRect(18, 120, w - 36, 290);
    }),
    lid: () => tex('lid', 768, 1280, (g, w, h) => {
      const r = K.rng(11);
      g.fillStyle = '#1c1d1f'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 9000; i++) { g.fillStyle = 'rgba(255,255,255,' + (r() * 0.03).toFixed(3) + ')'; g.fillRect(r() * w, r() * h, 2, 2); }
      const L = w * 0.12, T0 = h * 0.3, LW = w * 0.76, LH = h * 0.4;
      g.fillStyle = '#d3d5d2'; g.fillRect(L, T0, LW, LH);
      g.strokeStyle = '#1a1b1c'; g.fillStyle = '#1a1b1c'; g.lineWidth = 2;
      font(g, 26, 800); g.fillText('NLS R2', L + 24, T0 + 44);
      font(g, 15, 600); g.fillText('Схема обслуживания · Service map', L + 140, T0 + 42);
      g.beginPath(); g.moveTo(L + 20, T0 + 60); g.lineTo(L + LW - 20, T0 + 60); g.stroke();
      const bx0 = L + 30, by0 = T0 + 84, bw = LW - 60;
      for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(bx0 + 30 + i * (bw - 60) / 5, by0 + 26, 20, 0, 6.283); g.stroke(); g.beginPath(); g.arc(bx0 + 30 + i * (bw - 60) / 5, by0 + 26, 5, 0, 6.283); g.fill(); }
      [0, 1].forEach((k) => {
        const cx = bx0 + 40 + k * 250;
        g.strokeRect(cx, by0 + 80, 120, 120); g.strokeRect(cx + 22, by0 + 102, 76, 76);
        for (let d = 0; d < 8; d++) g.fillRect(cx + (d < 4 ? -30 + d * 6 : 132 + (d - 4) * 6), by0 + 70, 3, 140);
      });
      g.strokeRect(bx0 + bw - 110, by0 + 76, 100, 60); g.strokeRect(bx0 + bw - 110, by0 + 146, 100, 60);
      font(g, 12, 600, MONO); g.fillText('PSU1', bx0 + bw - 100, by0 + 110); g.fillText('PSU2', bx0 + bw - 100, by0 + 180);
      for (let i = 0; i < 9; i++) { g.fillStyle = 'rgba(26,27,28,.85)'; g.fillRect(bx0, by0 + 250 + i * 16, (0.45 + r() * 0.5) * bw * 0.48, 5); g.fillRect(bx0 + bw * 0.52, by0 + 250 + i * 16, (0.45 + r() * 0.5) * bw * 0.48, 5); }
      g.fillStyle = '#1a1b1c'; font(g, 13, 600); g.fillText('Перед снятием крышки отключите питание · 8 винтов', bx0, T0 + LH - 22);
    }),
    cpuTop: () => tex('cpuTop', 256, 256, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#c9cdd0'); gr.addColorStop(1, '#a7acaf');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(70,76,80,.75)'; font(g, 22, 700); g.fillText('NLS C32-2800', 22, 70);
      font(g, 15, 600, MONO); g.fillText('32C/64T  2.8GHz  240W', 22, 104); g.fillText('SN 26R2-0412-A1', 22, 128); g.fillText('KZ  2026', 22, 152);
      qr(g, 182, 168, 48, 23);
      g.beginPath(); g.moveTo(14, h - 14); g.lineTo(34, h - 14); g.lineTo(14, h - 34); g.fill();
    }),
    pins: () => tex('pins', 256, 256, (g, w, h) => {
      g.fillStyle = '#1a3d2b'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#c9a457';
      for (let y = 14; y < h - 10; y += 6) for (let x = 14; x < w - 10; x += 6) if (!(x > 96 && x < 160 && y > 96 && y < 160)) g.fillRect(x, y, 3, 3);
    }),
    dimm: () => tex('dimm', 1024, 204, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#4a4f54'); gr.addColorStop(1, '#33373b');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      const r = K.rng(29);
      for (let i = 0; i < 300; i++) { g.fillStyle = 'rgba(255,255,255,' + (r() * 0.05).toFixed(3) + ')'; g.fillRect(0, r() * h, w, 1); }
      g.fillStyle = '#f1f1ec'; g.fillRect(w * 0.06, h * 0.16, w * 0.5, h * 0.68);
      g.fillStyle = '#141516'; font(g, 26, 800); g.fillText('NLS', w * 0.08, h * 0.42);
      font(g, 21, 600); g.fillText('64GB 2Rx4 PC5-4800B-RB0', w * 0.17, h * 0.42);
      font(g, 16, 500, MONO); g.fillText('DDR5 RDIMM ECC 1.1V  S/N 0412A7', w * 0.08, h * 0.62);
      barcode(g, w * 0.36, h * 0.66, w * 0.18, h * 0.12, 31);
      g.fillStyle = 'rgba(210,214,216,.35)'; font(g, 30, 800); g.fillText('DDR5', w * 0.8, h * 0.6);
    }),
    grill: () => tex('grill', 512, 214, (g, w, h) => {
      g.fillStyle = '#141516'; g.fillRect(0, 0, w, h);
      hexes(g, w * 0.36, 8, w * 0.95, h - 6, 10);
      g.fillStyle = 'rgba(225,228,226,.7)'; font(g, 14, 700); g.fillText('1600W', w * 0.05, h * 0.2);
    }),
    psuLabel: () => tex('psuLabel', 256, 800, (g, w, h) => {
      g.fillStyle = '#a3a8ac'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#f2f2ee'; g.fillRect(16, 230, w - 32, 360);
      g.fillStyle = '#141516'; font(g, 24, 800); g.fillText('NLS', 30, 272);
      font(g, 17, 700); g.fillText('PSU 1600W', 30, 300);
      font(g, 13, 700); g.fillText('80 PLUS PLATINUM', 30, 326);
      font(g, 11, 500, MONO);
      ['AC IN 200–240V~ 10A', '50–60Hz', 'DC OUT 12V ⎓ 133A', '12Vsb ⎓ 3A', 'P/N NLS-PS1600-P', 'S/N 26R2P0412'].forEach((s, i) => g.fillText(s, 30, 356 + i * 18));
      g.strokeStyle = '#141516'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(40, 520); g.lineTo(62, 482); g.lineTo(84, 520); g.closePath(); g.stroke(); font(g, 20, 800); g.fillText('!', 58, 515);
      barcode(g, 100, 490, 120, 34, 37);
    }),
    fanHub: () => tex('fanHub', 128, 128, (g, w, h) => {
      g.fillStyle = '#0f1011'; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(230,232,230,.8)'; font(g, 12, 700); g.textAlign = 'center';
      g.fillText('NLS 6056', w / 2, 52); font(g, 10, 600, MONO); g.fillText('DC 12V 1.80A', w / 2, 70); g.fillText('18K RPM', w / 2, 84);
    }),
    nic: () => tex('nic', 512, 300, (g, w, h) => {
      const r = K.rng(41);
      g.fillStyle = '#15402a'; g.fillRect(0, 0, w, h);
      traces(g, w, h, r, 20, 'rgba(64,142,96,.45)');
      g.fillStyle = 'rgba(236,240,234,.85)'; font(g, 13, 700, MONO);
      g.fillText('NLS 25G-2P · SFP28 · PCIe4 x8', w * 0.42, h * 0.9);
      g.strokeStyle = 'rgba(236,240,234,.7)'; g.strokeRect(w * 0.55, h * 0.2, w * 0.28, h * 0.5);
    }),
  });

  // ---------- детали сервера ----------
  // Винт с полукруглой головкой и крестовым шлицем
  M.screw = (k = 1) => {
    const g = new THREE.Group();
    const prof = [[0, 0], [0.58, 0], [0.58, 0.11], [0.52, 0.2], [0.36, 0.26], [0, 0.28]].map(([x, y]) => new THREE.Vector2(x * k, y * k));
    g.add(mesh(new THREE.LatheGeometry(prof, 20), mt.nickel(), false));
    g.add(mesh(K.merge([bx(0.62 * k, 0.05 * k, 0.12 * k, 0, 0.27 * k, 0), bx(0.12 * k, 0.05 * k, 0.62 * k, 0, 0.27 * k, 0)]), mt.hole(), false));
    const th = [cylY(0.19 * k, 0.9 * k, 10).translate(0, -0.45 * k, 0)];
    for (let i = 0; i < 6; i++) th.push(new THREE.TorusGeometry(0.19 * k, 0.04 * k, 5, 12).rotateX(Math.PI / 2).translate(0, -0.12 * k - i * 0.13 * k, 0));
    g.add(mesh(K.merge(th), mt.zinc(), false));
    return g;
  };

  // Накопитель в лотке горячей замены: перфорированная панель, рычаг, световоды, диск с наклейкой
  M.drive = () => {
    const g = new THREE.Group();
    g.add(mesh(rb(9.4, 3.6, 0.55, 0.14, 0, 0, 0.275), faces(mt.abs(), printed(T.driveFace(), { roughness: 0.55, metalness: 0.05 }))));
    g.add(mesh(rb(6.6, 0.72, 0.32, 0.14, -1.0, -1.18, 0.66), mt.absG(), false));
    g.add(mesh(rb(1.1, 0.6, 0.24, 0.1, 3.1, -1.18, 0.64), mt.nickel(), false));
    g.add(mesh(mg([rb(0.4, 2.7, 16.6, 0.1, -4.45, -0.2, -8.6), rb(0.4, 2.7, 16.6, 0.1, 4.45, -0.2, -8.6), rb(9.3, 0.3, 1.2, 0.1, 0, -1.4, -16.5)]), mt.abs()));
    g.add(mesh(rb(8.3, 2.4, 15.8, 0.25, 0, -0.25, -8.4), faces(mt.alu(), printed(T.driveTop(), { roughness: 0.45, metalness: 0.55 }), 2)));
    g.add(mesh(rb(5.2, 0.9, 0.5, 0.05, 0, -0.4, -16.6, 1), mt.abs(), false));
    const led = mesh(rb(0.55, 0.32, 0.14, 0.06, 3.85, 1.3, 0.57, 1), mt.led(), false);
    g.add(led);
    g.add(mesh(rb(0.55, 0.32, 0.14, 0.06, 3.85, 0.82, 0.57, 1), mt.ledOff(), false));
    g.userData.led = led;
    return g;
  };

  // Вентилятор 60 мм в модуле горячей замены: рамка со скруглениями, 7 изогнутых лопастей, ручка
  M.fan = () => {
    const g = new THREE.Group();
    const sh = new THREE.Shape(), rr = 0.55, a = 3;
    sh.moveTo(-a + rr, -a); sh.lineTo(a - rr, -a); sh.quadraticCurveTo(a, -a, a, -a + rr); sh.lineTo(a, a - rr); sh.quadraticCurveTo(a, a, a - rr, a);
    sh.lineTo(-a + rr, a); sh.quadraticCurveTo(-a, a, -a, a - rr); sh.lineTo(-a, -a + rr); sh.quadraticCurveTo(-a, -a, -a + rr, -a);
    const hole = new THREE.Path(); hole.absarc(0, 0, 2.82, 0, Math.PI * 2, true); sh.holes.push(hole);
    [[-2.45, -2.45], [2.45, -2.45], [2.45, 2.45], [-2.45, 2.45]].forEach(([x, y]) => { const p = new THREE.Path(); p.absarc(x, y, 0.2, 0, Math.PI * 2, true); sh.holes.push(p); });
    const fg = new THREE.ExtrudeGeometry(sh, { depth: 5.5, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2, curveSegments: 24 });
    fg.translate(0, 0, -2.75);
    g.add(mesh(fg, mt.abs()));
    const sp = [cylZ(1.15, 0.5, 24).translate(0, 0, -2.5)];
    for (let i = 0; i < 4; i++) sp.push(bx(1.9, 0.16, 0.3, 1.95, 0, -2.6).rotateZ(Math.PI / 4 + (i * Math.PI) / 2));
    g.add(mesh(K.merge(sp), mt.abs(), false));
    const rotor = new THREE.Group();
    rotor.add(mesh(cylZ(1.05, 2.3, 28).translate(0, 0, 0.1), mt.abs()));
    rotor.add(new THREE.Mesh(cylZ(0.86, 0.02, 28).translate(0, 0, 1.26), [mt.abs(), printed(T.fanHub(), { roughness: 0.35 }), mt.abs()]));
    const bl = [];
    for (let i = 0; i < 7; i++) {
      const b = new THREE.BoxGeometry(1.8, 1.25, 0.07, 4, 1, 1), p = b.attributes.position;
      for (let j = 0; j < p.count; j++) {
        const x = p.getX(j), y = p.getY(j), t = (x + 0.9) / 1.8, tw = 0.5 + t * 0.25;
        p.setXYZ(j, x + 1.9, y * Math.cos(tw) + t * t * 0.35, y * Math.sin(tw) + p.getZ(j));
      }
      b.computeVertexNormals();
      b.rotateZ((i / 7) * Math.PI * 2);
      bl.push(b);
    }
    rotor.add(mesh(K.merge(bl), mt.absG()));
    g.add(rotor);
    g.add(mesh(mg([rb(4.6, 0.4, 1.8, 0.15, 0, 3.2, 0.6), rb(0.5, 0.6, 1.4, 0.12, -2.0, 3.5, 0.6), rb(0.5, 0.6, 1.4, 0.12, 2.0, 3.5, 0.6), rb(4.5, 0.3, 1.4, 0.12, 0, 3.85, 0.6)]), mt.abs()));
    g.userData.rotor = rotor;
    return g;
  };

  // Блок питания: оцинкованный корпус с наклейкой, задняя панель с сотовой решёткой, ручка, разъём C14, защёлка
  M.psu = () => {
    const g = new THREE.Group();
    g.add(mesh(rb(9.6, 4.0, 29.4, 0.12, 0, 0, 15.1), faces(mt.zinc(), printed(T.psuLabel(), { roughness: 0.45, metalness: 0.6 }), 2)));
    g.add(mesh(rb(9.6, 4.0, 0.5, 0.15, 0, 0, 0.25), faces(mt.abs(), printed(T.grill(), { roughness: 0.6 }), 5)));
    g.add(mesh(mg([rb(0.55, 0.55, 2.6, 0.2, -3.9, 1.15, -1.3), rb(0.55, 0.55, 2.6, 0.2, -3.9, -1.15, -1.3), rb(0.6, 2.9, 0.6, 0.22, -3.9, 0, -2.55)]), mt.abs()));
    g.add(mesh(rb(2.5, 1.8, 0.5, 0.15, 2.3, -0.75, -0.2), mt.abs(), false));
    g.add(mesh(K.merge([bx(0.35, 0.25, 0.3, 1.6, -0.8, -0.45), bx(0.35, 0.25, 0.3, 3.0, -0.8, -0.45), bx(0.35, 0.25, 0.3, 2.3, -0.3, -0.45)]), mt.nickel(), false));
    g.add(mesh(rb(1.6, 0.5, 0.35, 0.12, 2.3, 1.3, -0.12, 1), mt.absG(), false));
    const led = mesh(cylZ(0.24, 0.16, 16).translate(3.9, 1.3, -0.08), mt.led(), false);
    g.add(led);
    g.userData.led = led;
    return g;
  };

  // Радиатор: никелированное основание, 44 тонких алюминиевых ребра, тепловые трубки, 4 винта на пружинах
  M.heatsink = () => {
    const g = new THREE.Group();
    g.add(mesh(rb(10, 0.5, 12.4, 0.08, 0, 0.25, 0, 1), mt.nickel()));
    const fins = [];
    for (let i = 0; i < 44; i++) fins.push(bx(0.06, 4.4, 10.4, -4.6 + (9.2 * i) / 43, 2.75, 0));
    g.add(mesh(K.merge(fins), mt.alu()));
    const hp = [];
    [[-3.6, 1], [-1.2, -1], [1.2, 1], [3.6, -1]].forEach(([z, s]) => {
      const c = new THREE.CatmullRomCurve3([[s * 3.8, 0.45, z], [s * 4.95, 0.75, z], [s * 5.05, 2.2, z], [s * 4.9, 3.7, z], [s * 3.9, 4.0, z], [s * -4.7, 4.0, z]].map((q) => new THREE.Vector3(q[0], q[1], q[2])));
      hp.push(new THREE.TubeGeometry(c, 40, 0.3, 10, false));
    });
    g.add(mesh(K.merge(hp), mt.nickel(), false));
    const screws = [], spr = [];
    // крест-накрест: 0 и 1 по диагонали, затем 2 и 3
    [[-4.6, 5.8], [4.6, -5.8], [4.6, 5.8], [-4.6, -5.8]].forEach(([x, z]) => {
      const s = M.screw(0.8); s.position.set(x, 1.05, z); g.add(s); screws.push(s);
      const pts = [];
      for (let t = 0; t <= 1.0001; t += 1 / 40) pts.push(new THREE.Vector3(x + Math.cos(t * 25) * 0.32, 0.5 + t * 0.55, z + Math.sin(t * 25) * 0.32));
      spr.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.045, 5, false));
    });
    g.add(mesh(K.merge(spr), mt.nickel(), false));
    g.userData.screws = screws;
    return g;
  };

  // Процессор: зелёная подложка с контактами снизу, никелированная крышка с лазерной маркировкой
  M.cpu = () => {
    const g = new THREE.Group();
    g.add(mesh(rb(7.6, 0.18, 7.2, 0.05, 0, 0.09, 0, 1), faces(mt.pcbG(), printed(T.pins(), { roughness: 0.5, metalness: 0.4 }), 3)));
    g.add(mesh(rb(6.7, 0.12, 6.5, 0.1, 0, 0.24, 0, 1), mt.nickel()));
    g.add(mesh(rb(5.4, 0.24, 5.6, 0.16, 0, 0.4, 0), faces(mt.nickel(), printed(T.cpuTop(), { roughness: 0.35, metalness: 0.85 }), 2)));
    const caps = [], r = K.rng(5);
    for (let i = 0; i < 16; i++) { const sd = i % 4, t = -3 + r() * 6; caps.push(bx(0.2, 0.08, 0.12, sd < 2 ? t : sd === 2 ? -3.55 : 3.55, 0.22, sd < 2 ? (sd ? -3.45 : 3.45) : t)); }
    g.add(mesh(K.merge(caps), mt.gold(), false));
    return g;
  };

  // Модуль памяти: текстолит, позолоченные контакты с ключом, радиатор-теплораспределитель с наклейкой
  M.dimm = () => {
    const g = new THREE.Group();
    g.add(mesh(rb(0.12, 3.1, 13.3, 0.03, 0, 1.55, 0, 1), mt.pcbG()));
    g.add(mesh(K.merge([bx(0.14, 0.34, 6.3, 0, 0.19, -3.25), bx(0.14, 0.34, 6.5, 0, 0.19, 3.35)]), mt.gold(), false));
    const lab = printed(T.dimm(), { roughness: 0.4, metalness: 0.55 });
    g.add(mesh(rb(0.09, 2.5, 12.7, 0.03, 0.115, 1.9, 0, 1), faces(mt.gun(), lab, 0)));
    g.add(mesh(rb(0.09, 2.5, 12.7, 0.03, -0.115, 1.9, 0, 1), faces(mt.gun(), lab, 1)));
    g.add(mesh(rb(0.34, 0.14, 12.4, 0.05, 0, 3.17, 0, 1), mt.gun(), false));
    return g;
  };

  // Сетевая карта 2 × SFP28: плата, радиатор контроллера, клетки SFP, планка с вентиляцией, светодиоды
  M.nic = () => {
    const g = new THREE.Group();
    g.add(mesh(rb(12, 0.16, 7, 0.04, 0, 0, 0, 1), faces(mt.pcbG(), printed(T.nic(), { roughness: 0.45 }), 2)));
    const hs = [rb(3.2, 0.25, 3.2, 0.06, 1.4, 0.2, 0.6, 1)];
    for (let i = 0; i < 11; i++) hs.push(bx(0.08, 0.75, 3.0, -0.1 + i * 0.3, 0.68, 0.6));
    g.add(mesh(K.merge(hs), mt.anod()));
    g.add(mesh(mg([rb(1.5, 1.2, 4.4, 0.06, -3.2, 0.68, -1.4, 1), rb(1.5, 1.2, 4.4, 0.06, -1.3, 0.68, -1.4, 1)]), mt.zinc()));
    g.add(mesh(K.merge([bx(1.2, 0.9, 0.05, -3.2, 0.68, -3.63), bx(1.2, 0.9, 0.05, -1.3, 0.68, -3.63)]), mt.hole(), false));
    g.add(mesh(rb(12, 2.0, 0.1, 0.03, 0, 0.6, -3.56, 1), mt.zinc()));
    const vents = [];
    for (let i = 0; i < 9; i++) vents.push(bx(0.25, 1.1, 0.04, 1.2 + i * 0.55, 0.65, -3.62));
    g.add(mesh(K.merge(vents), mt.hole(), false));
    g.add(mesh(K.merge([bx(1.0, 0.12, 0.8, -4.6, 0.14, 1.6), bx(0.6, 0.1, 0.6, 4.6, 0.13, -1.8), bx(1.4, 0.12, 0.7, 4.2, 0.14, 1.9)]), mt.chip(), false));
    const led = mesh(K.merge([bx(0.32, 0.2, 0.08, -3.2, 1.45, -3.65), bx(0.32, 0.2, 0.08, -1.3, 1.45, -3.65)]), mt.led(), false);
    g.add(led);
    g.add(mesh(K.merge([bx(4.6, 0.17, 0.6, 2.6, 0, 3.4), bx(1.8, 0.17, 0.6, -2.0, 0, 3.4)]), mt.gold(), false));
    g.userData.led = led;
    return g;
  };

  // ---------- сервер целиком ----------
  // o.shell — только корпус, диски, блоки питания и крышка (для каталога и шкафа, где начинка не видна)
  M.server = (o = {}) => {
    const W = 43.8, H = 8.7, D = 73, hw = W / 2, hd = D / 2;
    const root = new THREE.Group();
    const P = { screws: [], drives: [], fans: [], rotors: [], psus: [], heatsinks: [], cpus: [], dimms: [], leds: [] };

    const ch = new THREE.Group();
    ch.add(mesh(rb(W, 0.12, D, 0.04, 0, 0.06, 0, 1), mt.zinc()));
    ch.add(mesh(mg([rb(0.12, 8.5, D, 0.04, -hw + 0.06, 4.33, 0, 1), rb(0.12, 8.5, D, 0.04, hw - 0.06, 4.33, 0, 1)]), mt.powder()));
    // задняя стенка с проёмом под сетевую карту; на нижней полосе — порты управления
    const rz = -hd + 0.06;
    ch.add(mesh(mg([rb(33.4, 4.8, 0.12, 0.03, -hw + 16.7, 2.5, rz, 1), rb(33.4, 1.3, 0.12, 0.03, -hw + 16.7, 7.95, rz, 1), rb(1.7, 2.4, 0.12, 0.03, -hw + 0.85, 6.1, rz, 1), rb(19.5, 2.4, 0.12, 0.03, 1.75, 6.1, rz, 1)]), mt.powder()));
    const rj = [], rjH = [], io = [[-17, 'rj'], [-14.6, 'rj'], [-12.2, 'rj'], [-8.6, 'usb'], [-6.9, 'usb'], [-3.6, 'vga'], [2, 'rj']];
    io.forEach(([x, k]) => {
      if (k === 'rj') { rj.push(rb(1.6, 1.35, 0.5, 0.05, x, 2.6, rz - 0.2, 1)); rjH.push(bx(1.15, 0.82, 0.05, x, 2.55, rz - 0.47)); }
      else if (k === 'usb') { rj.push(rb(1.45, 0.62, 0.45, 0.04, x, 2.6, rz - 0.18, 1)); rjH.push(bx(1.25, 0.42, 0.05, x, 2.6, rz - 0.42)); }
      else { rj.push(rb(3.2, 1.2, 0.3, 0.12, x, 2.6, rz - 0.12, 1)); rjH.push(bx(2.6, 0.7, 0.05, x, 2.6, rz - 0.28)); }
    });
    ch.add(mesh(mg(rj), mt.zinc(), false));
    ch.add(mesh(K.merge(rjH), mt.hole(), false));
    // передняя рамка: планки, тёмная ниша за дисками
    ch.add(mesh(mg([rb(W, 0.5, 0.6, 0.12, 0, 0.25, hd - 0.3, 1), rb(W, 0.5, 0.6, 0.12, 0, H - 0.25, hd - 0.3, 1), rb(W - 4, 0.3, 0.5, 0.08, 0, 4.3, hd - 0.25, 1)]), mt.powder()));
    ch.add(mesh(bx(W - 0.6, H - 0.8, 0.1, 0, H / 2, hd - 0.75), mt.hole(), false));
    // уши для стойки: левое — панель управления, правое — табличка модели; чёрные ручки и барашковые винты
    const earTex = tex('ear', 96, 384, (g, w, h) => {
      g.fillStyle = '#1a1b1d'; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(232,234,232,.85)'; font(g, 17, 800); g.save(); g.translate(w * 0.62, h * 0.86); g.rotate(-Math.PI / 2); g.fillText('NLS R2', 0, 0);
      font(g, 10, 600, MONO); g.fillText('2U · SN 26R2-0412', 0, 16); g.restore();
    });
    for (const s of [-1, 1]) {
      ch.add(mesh(rb(2.2, H, 0.3, 0.08, s * (hw + 1.1), H / 2, hd - 0.15, 1), s > 0 ? faces(mt.powder(), printed(earTex, { roughness: 0.55 })) : mt.powder()));
      ch.add(mesh(mg([rb(0.6, H * 0.6, 0.6, 0.25, s * (hw + 1.75), H / 2, hd + 0.75), rb(0.6, 0.6, 0.9, 0.2, s * (hw + 1.75), H * 0.2 + 0.3, hd + 0.3), rb(0.6, 0.6, 0.9, 0.2, s * (hw + 1.75), H * 0.8 - 0.3, hd + 0.3)]), mt.abs()));
      const ts = new THREE.CylinderGeometry(0.42, 0.42, 0.5, 18).rotateX(Math.PI / 2).translate(s * (hw + 0.95), 0.9, hd + 0.25);
      ch.add(mesh(ts, mt.nickel(), false));
    }
    ch.add(mesh(new THREE.TorusGeometry(0.5, 0.08, 8, 24).translate(-(hw + 0.95), 6.5, hd + 0.05), mt.nickel(), false));
    const pbtn = mesh(cylZ(0.38, 0.2, 20).translate(-(hw + 0.95), 6.5, hd + 0.05), mt.led(), false);
    ch.add(pbtn); P.leds.push(pbtn);
    const sled = mesh(K.merge([bx(0.4, 0.4, 0.1, -(hw + 0.95), 4.6, hd + 0.03), bx(0.4, 0.4, 0.1, -(hw + 0.95), 3.6, hd + 0.03)]), mt.led(), false);
    ch.add(sled); P.leds.push(sled);
    ch.add(mesh(rb(1.2, 0.55, 0.3, 0.05, -(hw + 1.05), 2.2, hd + 0.05, 1), mt.zinc(), false));
    ch.add(mesh(bx(1.0, 0.3, 0.05, -(hw + 1.05), 2.2, hd + 0.21), mt.hole(), false));
    // клетка дисков, объединительная плата, стенка вентиляторов, стойки платы
    ch.add(mesh(bx(W - 0.4, 0.1, 18, 0, 0.17, hd - 9), mt.zinc()));
    ch.add(mesh(rb(40, 7.8, 0.16, 0.03, 0, 4.35, hd - 18.2, 1), mt.pcbG()));
    const bpc = [];
    [6.3, 2.3].forEach((y) => [-14.7, -4.9, 4.9, 14.7].forEach((x) => bpc.push(bx(5.4, 1.0, 0.5, x, y - 0.4, hd - 17.85))));
    ch.add(mesh(K.merge(bpc), mt.abs(), false));
    if (!o.shell) {
      ch.add(mesh(mg([rb(W - 0.4, 0.3, 1.2, 0.05, 0, 1.25, 15, 1), rb(W - 0.4, 0.3, 1.2, 0.05, 0, 7.6, 15, 1)]), mt.zinc()));
      const so = [];
      [[-20.5, -34], [10.5, -34], [-20.5, 10], [10.5, 10], [-5, -34], [-5, 10], [-20.5, -12], [10.5, -12], [-5, -20], [-5, 0]].forEach(([x, z]) => so.push(new THREE.CylinderGeometry(0.35, 0.35, 0.9, 6).translate(x, 0.55, z)));
      ch.add(mesh(K.merge(so), mt.nickel(), false));
      const cab = [];
      [[-19.2, 0], [-18.4, 0.5], [19.0, 0]].forEach(([x, dy]) => {
        const c = new THREE.CatmullRomCurve3([[x, 2.2 + dy, hd - 18.6], [x, 1.1 + dy, 13], [x, 1.0 + dy, 4], [x + (x < 0 ? 3 : -3), 1.4 + dy, -1]].map((q) => new THREE.Vector3(q[0], q[1], q[2])));
        cab.push(new THREE.TubeGeometry(c, 40, 0.28, 8, false));
      });
      ch.add(mesh(K.merge(cab), mt.cable(), false));
    }
    root.add(ch);
    P.chassis = ch;

    [6.3, 2.3].forEach((y) => [-14.7, -4.9, 4.9, 14.7].forEach((x) => {
      const d = M.drive(); d.position.set(x, y, hd - 0.5); root.add(d); P.drives.push(d); P.leds.push(d.userData.led);
    }));

    if (!o.shell) {
      [-17.5, -10.5, -3.5, 3.5, 10.5, 17.5].forEach((x) => {
        const f = M.fan(); f.position.set(x, 4.45, 15); root.add(f); P.fans.push(f); P.rotors.push(f.userData.rotor);
      });

      const board = new THREE.Group();
      board.position.set(-5, 1.05, -12);
      board.add(mesh(rb(33, 0.16, 46, 0.05, 0, 0, 0, 1), faces(mt.pcbG(), printed(T.pcb(), { roughness: 0.62, metalness: 0.05, envMapIntensity: 0.55 }), 2)));
      const pinsM = printed(T.pins(), { roughness: 0.55, metalness: 0.3 });
      const slots = [], latch = [], vrm = [], fets = [], caps = [], ilm = [];
      [-8, 8.4].forEach((lx) => {
        board.add(mesh(rb(8.6, 0.3, 8.2, 0.08, lx, 0.23, 4, 1), faces(mt.abs(), pinsM, 2)));
        ilm.push(bx(8.8, 0.14, 0.5, lx, 0.42, 4 - 4.05), bx(8.8, 0.14, 0.5, lx, 0.42, 4 + 4.05), bx(0.5, 0.14, 8.6, lx - 4.15, 0.42, 4), bx(0.5, 0.14, 8.6, lx + 4.15, 0.42, 4));
        for (let k = 0; k < 4; k++) for (const s of [-1, 1]) {
          const x = lx + s * (5.2 + k * 0.82);
          slots.push(rb(0.62, 0.5, 14, 0.06, x, 0.33, 4, 1));
          latch.push(bx(0.66, 0.75, 0.45, x, 0.45, 4 - 7.1), bx(0.66, 0.75, 0.45, x, 0.45, 4 + 7.1));
        }
        for (let k = 0; k < 7; k++) { vrm.push(rb(1.05, 0.7, 1.05, 0.08, lx - 3.6 + k * 1.2, 0.43, -2.4, 1)); fets.push(bx(0.7, 0.14, 0.55, lx - 3.6 + k * 1.2, 0.15, -1.3)); }
        for (let k = 0; k < 6; k++) caps.push(new THREE.CylinderGeometry(0.33, 0.33, 0.9, 14).translate(lx - 3 + k * 1.2, 0.53, -3.9));
      });
      board.add(mesh(mg(slots), mt.abs(), false));
      board.add(mesh(K.merge(latch), mt.absG(), false));
      board.add(mesh(K.merge(ilm), mt.zinc(), false));
      board.add(mesh(mg(vrm), mt.ferrite(), false));
      board.add(mesh(K.merge(fets), mt.chip(), false));
      board.add(mesh(K.merge(caps), mt.alu(), false));
      const pch = [rb(3.2, 0.3, 3.2, 0.06, 0.2, 0.25, -12, 1)];
      for (let i = 0; i < 9; i++) pch.push(bx(0.08, 0.9, 3.0, 0.2 - 1.4 + i * 0.35, 0.8, -12));
      board.add(mesh(K.merge(pch), mt.anod(), false));
      board.add(mesh(K.merge([bx(1.6, 0.25, 1.6, 6, 0.2, -14), bx(2.6, 0.9, 1.0, 13.5, 0.53, -19.5), bx(2.6, 0.9, 1.0, 13.5, 0.53, -17.6)]), mt.chip(), false));
      board.add(mesh(cylY(0.95, 0.3, 24).translate(9.5, 0.23, -20.5), mt.nickel(), false));
      board.add(mesh(rb(2.2, 0.14, 8, 0.04, -12.2, 0.42, -12, 1), mt.pcbG(), false));
      board.add(mesh(K.merge([bx(0.6, 0.14, 0.9, -12.2, 0.55, -14.6), bx(0.6, 0.14, 0.9, -12.2, 0.55, -12.4), bx(0.6, 0.14, 0.9, -12.2, 0.55, -10.2)]), mt.chip(), false));
      board.add(mesh(rb(0.3, 4.3, 6.5, 0.04, -2.6, 2.23, -20.4, 1), mt.pcbG()));
      board.add(mesh(rb(0.7, 0.6, 7, 0.05, -2.6, 0.38, -20.4, 1), mt.abs(), false));
      root.add(board);
      P.board = board;

      [-13, 3.4].forEach((x) => {
        const cpu = M.cpu(); cpu.position.set(x, 1.43, -8); root.add(cpu); P.cpus.push(cpu);
        const hs = M.heatsink(); hs.position.set(x, 1.96, -8); root.add(hs); P.heatsinks.push(hs);
        for (let k = 0; k < 4; k++) for (const s of [-1, 1]) {
          const dm = M.dimm(); dm.position.set(x + s * (5.2 + k * 0.82), 1.38, -8); root.add(dm); P.dimms.push(dm);
        }
      });
      P.dimms.sort((a, b) => a.position.x - b.position.x);

      const nic = M.nic(); nic.position.set(-14, 5.6, -32.4); root.add(nic); P.nic = nic; P.leds.push(nic.userData.led);

      // воздуховод из дымчатого пластика над процессорами и памятью: снимается вместе с крышкой
      const shroud = mesh(mg([rb(33.4, 0.15, 21, 0.06, -4.3, 8.3, -8.5, 1), rb(0.15, 6.4, 21, 0.05, -20.9, 5.2, -8.5, 1), rb(0.15, 6.4, 21, 0.05, 12.3, 5.2, -8.5, 1)]), mt.smoke().clone(), false);
      shroud.renderOrder = 2;
      root.add(shroud);
      P.shroud = shroud;
    }

    [6.25, 2.15].forEach((y) => { const p = M.psu(); p.position.set(16.5, y, -hd + 0.1); root.add(p); P.psus.push(p); P.leds.push(p.userData.led); });

    const lidTop = std({ map: T.lid(), roughness: 0.6, metalness: 0.12, transparent: true });
    const lidSide = std({ color: 0x1a1b1d, roughness: 0.6, metalness: 0.12, transparent: true });
    const latchM = std({ color: 0x141516, roughness: 0.5, metalness: 0, transparent: true });
    const lockM = std({ color: 0xc4c7ca, roughness: 0.32, metalness: 1, transparent: true });
    const lid = mesh(rb(W - 0.1, 0.12, D - 0.4, 0.04, 0, 0, 0, 1), [lidSide, lidSide, lidTop, lidSide, lidSide, lidSide]);
    lid.position.set(0, H - 0.06, -0.1);
    lid.add(mesh(rb(9, 0.22, 3.2, 0.12, 0, 0.17, 20.5), latchM, false));
    lid.add(mesh(cylY(0.55, 0.12, 24).translate(3.4, 0.33, 20.5), lockM, false));
    lid.add(mesh(bx(0.7, 0.05, 0.12, 3.4, 0.4, 20.5), latchM, false));
    root.add(lid);
    P.lid = lid;
    P.lidMats = [lidTop, lidSide, latchM, lockM];

    [27, 9, -9, -27].forEach((z) => [-1, 1].forEach((s) => { const sc = M.screw(); sc.position.set(s * 20.6, H, z); root.add(sc); P.screws.push(sc); }));

    // светодиоды этого сервера гаснут при выключении — свой материал
    P.ledMat = mt.led().clone();
    P.leds.forEach((l) => { l.material = P.ledMat; });

    return { group: root, P, W, H, D };
  };

  // ---------- сетевое оборудование: общие части ----------
  const PX = 28;
  // Печать передней панели; координаты в сантиметрах от центра панели
  const panelTex = (key, w, h, draw, bg) => tex('p-' + key, Math.round(w * PX), Math.round(h * PX), (g, cw, chh) => {
    g.fillStyle = bg || '#1c1d1f'; g.fillRect(0, 0, cw, chh);
    const r = K.rng(key.length * 7 + 1);
    for (let i = 0; i < 2200; i++) { g.fillStyle = 'rgba(255,255,255,' + (r() * 0.025).toFixed(3) + ')'; g.fillRect(r() * cw, r() * chh, 2, 2); }
    draw(g, (x) => (x + w / 2) * PX, (y) => (h / 2 - y) * PX);
  });
  const txt = (g, s, x, y, px, col, wgt, align, f) => {
    g.fillStyle = col || 'rgba(226,229,227,.84)'; font(g, px, wgt || 600, f);
    g.textAlign = align || 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y);
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  };
  const sideTex = () => tex('side', 512, 128, (g, w, h) => {
    g.fillStyle = '#1b1c1e'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#060607';
    for (let x = 36; x < w * 0.42; x += 14) { g.beginPath(); if (g.roundRect) g.roundRect(x, h * 0.26, 6, h * 0.48, 3); else g.rect(x, h * 0.26, 6, h * 0.48); g.fill(); }
  });
  const topTex = (key, model, sub) => tex('top-' + key, 512, 300, (g, w, h) => {
    const r = K.rng(3);
    g.fillStyle = '#1b1c1e'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2500; i++) { g.fillStyle = 'rgba(255,255,255,' + (r() * 0.025).toFixed(3) + ')'; g.fillRect(r() * w, r() * h, 2, 2); }
    g.fillStyle = '#ecece7'; g.fillRect(w * 0.6, h * 0.08, w * 0.34, h * 0.26);
    g.fillStyle = '#141516'; font(g, 16, 800); g.fillText('NLS', w * 0.62, h * 0.155);
    font(g, 10, 600); g.fillText(model, w * 0.62, h * 0.22);
    font(g, 9, 500, MONO); g.fillText(sub, w * 0.62, h * 0.29);
    barcode(g, w * 0.83, h * 0.11, w * 0.09, h * 0.1, model.length);
  });
  // Уши крепления в стойку с винтами
  const ears = (h) => {
    const g = grp(mesh(mg([rb(2.3, h, 0.25, 0.08, -23.1, 0, -0.12, 1), rb(2.3, h, 0.25, 0.08, 23.1, 0, -0.12, 1)]), mt.powder()));
    const n = Math.max(1, Math.round(h / 4.4));
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
      const sc = M.screw(0.55); sc.rotation.x = Math.PI / 2; sc.position.set(s * 23.4, (i - (n - 1) / 2) * 4.445, 0.02); g.add(sc);
    }
    return g;
  };
  // Корпус 19" высотой u юнитов: чёрная сталь, печать спереди, прорези на боках, наклейка модели сверху
  const chassis = (key, u, depth, front, model, sub) => {
    const h = 4.445 * u - 0.05, side = printed(sideTex(), { roughness: 0.6, metalness: 0.12 });
    const mats = [side, side, printed(topTex(key, model, sub), { roughness: 0.6, metalness: 0.12 }), mt.powder(), printed(front, { roughness: 0.55, metalness: 0.12 }), mt.powder()];
    return grp(mesh(rb(44, h, depth, 0.15, 0, 0, -depth / 2), mats), ears(h));
  };
  // Порты RJ45 в металлическом экране: [x, y, защёлка сверху, зелёный, жёлтый]
  const rj45 = (list) => {
    const fr = [], ho = [], lg = [], la = [];
    list.forEach(([x, y, up, l1, l2]) => {
      fr.push(rb(1.36, 1.24, 0.3, 0.04, x, y, 0.1, 1));
      ho.push(bx(1.12, 0.8, 0.05, x, y + (up ? -0.06 : 0.06), 0.26), bx(0.46, 0.22, 0.05, x, y + (up ? 0.42 : -0.42), 0.26));
      const ly = y + (up ? 0.5 : -0.5);
      if (l1) lg.push(bx(0.2, 0.13, 0.04, x - 0.47, ly, 0.27));
      if (l2) la.push(bx(0.2, 0.13, 0.04, x + 0.47, ly, 0.27));
    });
    const g = grp(mesh(mg(fr), mt.zinc(), false), mesh(K.merge(ho), mt.hole(), false));
    if (lg.length) g.add(mesh(K.merge(lg), mt.ledG(), false));
    if (la.length) g.add(mesh(K.merge(la), mt.ledA(), false));
    return g;
  };
  // Клетки SFP: [x, y, модуль вставлен]
  const sfpCages = (list, bail) => {
    const fr = [], ho = [], mod = [], tab = [];
    list.forEach(([x, y, m]) => {
      fr.push(rb(1.5, 1.08, 0.3, 0.03, x, y, 0.1, 1));
      if (!m) ho.push(bx(1.3, 0.86, 0.05, x, y, 0.26));
      else { mod.push(rb(1.32, 0.84, 0.9, 0.05, x, y, 0.4, 1)); ho.push(bx(0.62, 0.5, 0.05, x, y + 0.04, 0.86)); tab.push(rb(1.2, 0.22, 0.35, 0.08, x, y - 0.5, 0.75, 1)); }
    });
    const g = grp(mesh(mg(fr), mt.zinc(), false), mesh(K.merge(ho), mt.hole(), false));
    if (mod.length) g.add(mesh(mg(mod), mt.steelSt(), false), mesh(mg(tab), bail || mt.abs(), false));
    return g;
  };
  // Оптические адаптеры SC: корпус (зелёный — APC), тёмное окно, керамическая втулка
  const scAdapters = (list, mat) => {
    const body = [], win = [], fer = [];
    list.forEach(([x, y]) => {
      body.push(rb(1.22, 0.92, 0.7, 0.08, x, y, 0.25, 1));
      win.push(bx(0.7, 0.58, 0.05, x, y, 0.61));
      fer.push(cylZ(0.13, 0.06, 10).translate(x, y, 0.63));
    });
    return grp(mesh(mg(body), mat || mt.sc(), false), mesh(K.merge(win), mt.hole(), false), mesh(K.merge(fer), mt.ceramic(), false));
  };
  const yellow = () => once('m-yellow', () => std({ color: 0xd9b416, roughness: 0.5, metalness: 0 }));
  // Патч-корд SC/APC, вставленный в адаптер: разъём, хвостовик и жёлтый одномодовый кабель
  const cord = (x, y, z, dx, dy, len) => {
    const c = new THREE.CatmullRomCurve3([[x, y, z + 2.1], [x, y, z + 3.4], [x + dx * 0.4, y + dy * 0.5, z + 4.2], [x + dx, y + dy, z + len]].map((q) => new THREE.Vector3(q[0], q[1], q[2])));
    return grp(
      mesh(rb(0.8, 0.75, 1.5, 0.12, x, y, z + 0.95, 1), mt.sc(), false),
      mesh(new THREE.CylinderGeometry(0.2, 0.3, 1.2, 12).rotateX(Math.PI / 2).translate(x, y, z + 2.2), mt.sc(), false),
      mesh(new THREE.TubeGeometry(c, 30, 0.15, 8, false), yellow(), false),
    );
  };
  const leds = (list) => {
    const gq = [], aq = [], oq = [];
    list.forEach(([x, y, k]) => (k === 'g' ? gq : k === 'a' ? aq : oq).push(rb(0.26, 0.26, 0.12, 0.05, x, y, 0.05, 1)));
    const g = new THREE.Group();
    if (gq.length) g.add(mesh(mg(gq), mt.ledG(), false));
    if (aq.length) g.add(mesh(mg(aq), mt.ledA(), false));
    if (oq.length) g.add(mesh(mg(oq), mt.ledOff(), false));
    return g;
  };

  // Коммутатор доступа 48 × 1G PoE+ и 4 × 10G SFP+, 1U
  M.switch = () => {
    const r = K.rng(48), xs = (c) => -17.1 + c * 1.37 + Math.floor(c / 6) * 0.55, ports = [];
    for (let c = 0; c < 24; c++) for (const up of [true, false]) ports.push([xs(c), up ? 0.72 : -0.72, up, r() < 0.72, r() < 0.42]);
    const cages = [[17.9, 0.65, true], [19.6, 0.65, false], [17.9, -0.65, true], [19.6, -0.65, false]];
    const front = panelTex('sw', 44, 4.4, (g, X, Y) => {
      for (let c = 0; c < 24; c++) { txt(g, String(c * 2 + 1), X(xs(c)), Y(1.72), 9); txt(g, String(c * 2 + 2), X(xs(c)), Y(-1.72), 9); }
      txt(g, 'NLS', X(-20.2), Y(1.5), 15, null, 800); txt(g, 'SW-48P', X(-20.2), Y(0.95), 8, null, 700);
      ['PWR', 'SYS', 'FAN'].forEach((s, i) => txt(g, s, X(-21.0), Y(0.35 - i * 0.45), 7, null, 600, 'left'));
      txt(g, 'CONSOLE', X(-18.9), Y(-1.95), 6);
      ['49', '50', '51', '52'].forEach((s, i) => txt(g, s, X(i % 2 ? 19.6 : 17.9), Y(i < 2 ? 1.5 : -1.5), 8));
      txt(g, '10G SFP+', X(18.75), Y(1.98), 6, 'rgba(226,229,227,.6)');
      txt(g, '10/100/1000BASE-T PoE+', X(-0.5), Y(2.02), 6, 'rgba(226,229,227,.55)');
    });
    const g = chassis('sw', 1, 26, front, 'SW-48P · 48×1G PoE+ · 4×10G', 'PoE 740W · S/N 26S48-0412');
    g.add(rj45(ports), rj45([[-18.9, -0.95, false, false, false]]), sfpCages(cages), leds([[-21.3, 0.35, 'g'], [-21.3, -0.1, 'g'], [-21.3, -0.55, 'g']]));
    return g;
  };

  // OLT GPON: 16 портов PON в клетках SFP (часть с модулями), 4 аплинка 10G, съёмный модуль вентиляторов, 1U
  M.olt = () => {
    const r = K.rng(16), xo = (c) => -12.6 + c * 1.72, pon = [];
    for (let c = 0; c < 8; c++) for (const y of [0.65, -0.65]) pon.push([xo(c), y, r() < 0.7]);
    const up = [[4.9, 0.65, true], [6.6, 0.65, true], [4.9, -0.65, false], [6.6, -0.65, false]];
    const front = panelTex('olt', 44, 4.4, (g, X, Y) => {
      txt(g, 'NLS', X(-20.3), Y(1.45), 15, null, 800); txt(g, 'OLT-16G', X(-20.3), Y(0.9), 8, null, 700);
      ['PWR', 'SYS', 'ALM', 'FAN'].forEach((s, i) => txt(g, s, X(-21.0), Y(0.35 - i * 0.42), 7, null, 600, 'left'));
      txt(g, 'MGMT', X(-17.2), Y(1.62), 6); txt(g, 'CON', X(-17.2), Y(-1.62), 6);
      for (let c = 0; c < 8; c++) { txt(g, String(c * 2 + 1), X(xo(c)), Y(1.55), 8); txt(g, String(c * 2 + 2), X(xo(c)), Y(-1.55), 8); }
      txt(g, 'GPON', X(-6.6), Y(2.0), 6, 'rgba(226,229,227,.55)'); txt(g, '10GE', X(5.75), Y(2.0), 6, 'rgba(226,229,227,.55)');
      hexes(g, X(9.4), Y(1.75), X(19.4), Y(-1.75), 8, '#050506');
      txt(g, 'FAN', X(20.9), Y(1.7), 6);
    });
    const g = chassis('olt', 1, 30, front, 'OLT-16G · 16×GPON · 4×10G', 'C+ · 48V DC / 220V AC · S/N 26O16-0412');
    g.add(sfpCages(pon, mt.scBlue()), sfpCages(up), rj45([[-17.2, 0.72, true, true, false], [-17.2, -0.72, false, false, false]]));
    g.add(leds([[-21.3, 0.35, 'g'], [-21.3, -0.07, 'g'], [-21.3, -0.49, 'o'], [-21.3, -0.91, 'g']]));
    g.add(mesh(rb(0.6, 3.2, 0.8, 0.25, 20.9, -0.1, 0.45), mt.abs(), false));
    const cs = M.screw(0.5); cs.rotation.x = Math.PI / 2; cs.position.set(20.9, -1.95, 0.05); g.add(cs);
    return g;
  };

  // Оптический кросс 96 × SC/APC, 2U: выдвижной ящик с кассетами для сварки (в каталоге выдвинут, в шкафу закрыт)
  const FIB = ['#2f6fd0', '#e8862a', '#2f9a4f', '#8a5a2b', '#9aa0a4', '#f2f2ee', '#d23b30', '#151515', '#e6cf2a', '#8e4fb8', '#e78fb0', '#3cc3c8'];
  M.odf = (o = {}) => {
    const h = 8.84, xs = (c) => -16.0 + c * 1.39, rows = [3.1, 1.05, -1.05, -3.1], ad = [];
    rows.forEach((y) => { for (let c = 0; c < 24; c++) ad.push([xs(c), y]); });
    const front = panelTex('odf', 44, h, (g, X, Y) => {
      rows.forEach((y, ri) => { for (let c = 0; c < 24; c++) txt(g, String(ri * 24 + c + 1), X(xs(c)), Y(y + (ri % 2 ? -0.66 : 0.66)), 6); });
      txt(g, 'NLS', X(-19.9), Y(3.3), 15, null, 800); txt(g, 'ODF-96', X(-19.9), Y(2.6), 8, null, 700); txt(g, 'SC/APC', X(-19.9), Y(2.05), 7);
      'ABCD'.split('').forEach((s, i) => txt(g, s, X(-17.35), Y(rows[i]), 9, null, 800));
    });
    const g = new THREE.Group(), open = o.closed ? 0 : 9;
    g.add(mesh(rb(44, h, 26, 0.15, 0, 0, -13), [mt.powder(), mt.powder(), printed(topTex('odf', 'ODF-96 · 4 кассеты по 24', 'SC/APC · G.652D · S/N 26F96-0412'), { roughness: 0.6, metalness: 0.12 }), mt.powder(), mt.hole(), mt.powder()]));
    g.add(ears(h));
    const dr = new THREE.Group();
    dr.add(mesh(rb(43, h - 0.3, 0.3, 0.1, 0, 0, 0.15), faces(mt.powder(), printed(front, { roughness: 0.55, metalness: 0.12 }))));
    dr.add(scAdapters(ad));
    for (const s of [-1, 1]) dr.add(mesh(mg([rb(0.7, 5.2, 0.6, 0.28, s * 20.4, 0, 1.25), rb(0.6, 0.6, 0.9, 0.2, s * 20.4, 2.2, 0.7), rb(0.6, 0.6, 0.9, 0.2, s * 20.4, -2.2, 0.7)]), mt.abs()));
    if (open) {
      dr.add(mesh(mg([rb(42, 0.15, 24, 0.05, 0, -h / 2 + 0.5, -12, 1), rb(0.15, 3, 24, 0.05, -20.9, -h / 2 + 2, -12, 1), rb(0.15, 3, 24, 0.05, 20.9, -h / 2 + 2, -12, 1)]), mt.zinc()));
      const cs = [];
      for (let i = 0; i < 4; i++) cs.push(rb(19, 0.62, 13, 0.25, -8, -h / 2 + 0.95 + i * 0.66, -6.2));
      dr.add(mesh(mg(cs), std({ color: 0xd6d7d3, roughness: 0.5 })));
      const fl = [];
      FIB.forEach((col, i) => fl.push(mesh(new THREE.TorusGeometry(3.6 + (i % 4) * 0.22, 0.035, 5, 48).rotateX(Math.PI / 2).translate(-10 + (i % 3) * 1.6, -h / 2 + 3.32, -6.2), std({ color: col, roughness: 0.45 }), false)));
      fl.forEach((m) => dr.add(m));
      [[2, 0], [3, 0], [2, 1], [3, 1], [10, 2], [11, 2]].forEach(([c, ri], k) => dr.add(cord(xs(c), rows[ri], 0, (k % 2 ? 1 : -1) * 1.2, -6 - ri * 2, 9)));
    }
    dr.position.z = open;
    g.add(dr);
    return g;
  };

  // Видеорегистратор 32 канала, 4 диска: шлифованная панель с полосой индикаторов, 1,5U
  M.nvr = () => {
    const h = 4.445 * 1.5 - 0.05;
    const front = panelTex('nvr', 44, h, (g, X, Y) => {
      const r = K.rng(9);
      for (let i = 0; i < 400; i++) { g.fillStyle = 'rgba(255,255,255,' + (r() * 0.04).toFixed(3) + ')'; g.fillRect(0, r() * h * PX, 44 * PX, 1); }
      g.fillStyle = '#07080a'; g.fillRect(X(-21.2), Y(0.85), 42.4 * PX, 1.7 * PX);
      txt(g, 'NLS', X(-17.6), Y(0), 18, null, 800);
      txt(g, 'NVR-32 · 4K', X(-12.6), Y(0), 9, 'rgba(226,229,227,.7)', 600);
      ['PWR', 'HDD', 'NET', 'ALM'].forEach((s, i) => txt(g, s, X(6.4 + i * 1.6), Y(-0.55), 6, 'rgba(226,229,227,.6)'));
      txt(g, 'USB', X(17.5), Y(-0.6), 6, 'rgba(226,229,227,.6)');
    }, '#222326');
    const g = chassis('nvr', 1.5, 32, front, 'NVR-32 · 32 канала · 4×HDD', 'H.265+ · 4K · S/N 26N32-0412');
    g.add(leds([[6.4, 0.15, 'g'], [8.0, 0.15, 'g'], [9.6, 0.15, 'a'], [11.2, 0.15, 'o']]));
    g.add(mesh(mg([rb(1.4, 0.6, 0.3, 0.05, 16.7, 0.1, 0.1, 1), rb(1.4, 0.6, 0.3, 0.05, 18.4, 0.1, 0.1, 1)]), mt.zinc(), false));
    g.add(mesh(K.merge([bx(1.2, 0.4, 0.05, 16.7, 0.1, 0.26), bx(1.2, 0.4, 0.05, 18.4, 0.1, 0.26)]), mt.hole(), false));
    g.add(mesh(rb(1.6, 0.9, 0.12, 0.2, 13.4, 0.05, 0.06, 1), mt.glass(), false));
    return g;
  };

  // Модуль SFP GPON OLT C+: корпус из шлифованной стали с наклейкой, гнездо SC/UPC, проволочная скоба, контакты
  M.sfp = () => {
    const lab = tex('sfpLabel', 128, 512, (g, w, h) => {
      g.fillStyle = '#b5b9bc'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#f3f3ef'; g.fillRect(10, 70, w - 20, 340);
      g.save(); g.translate(w * 0.3, 395); g.rotate(-Math.PI / 2); g.fillStyle = '#141516';
      font(g, 20, 800); g.fillText('NLS', 0, 0); font(g, 14, 700); g.fillText('GPON OLT C+', 64, 0);
      font(g, 11, 600, MONO); g.fillText('TX 1490nm 2.5G · RX 1310nm 1.25G', 0, 22); g.fillText('SC/UPC · 20 km · DDM · 3.3V', 0, 40); g.fillText('S/N 26G0412C', 0, 58);
      g.restore();
    });
    const g = new THREE.Group();
    g.add(mesh(rb(1.34, 0.85, 5.2, 0.06, 0, 0, -0.2, 1), faces(mt.steelSt(), printed(lab, { roughness: 0.4, metalness: 0.55 }), 2)));
    g.add(mesh(rb(1.34, 0.98, 0.9, 0.12, 0, 0.04, 2.85, 1), mt.abs()));
    g.add(mesh(bx(0.8, 0.72, 0.05, 0, 0.04, 3.31), mt.scBlue(), false));
    g.add(mesh(bx(0.5, 0.46, 0.05, 0, 0.04, 3.34), mt.hole(), false));
    g.add(mesh(cylZ(0.11, 0.06, 10).translate(0, 0.04, 3.36), mt.ceramic(), false));
    g.add(mesh(new THREE.TorusGeometry(0.66, 0.045, 6, 24, Math.PI).translate(0, -0.12, 3.4), mt.nickel(), false));
    g.add(mesh(rb(0.62, 0.28, 0.14, 0.06, 0, 0.6, 3.4, 1), mt.abs(), false));
    g.add(mesh(rb(1.0, 0.1, 0.7, 0.02, 0, -0.12, -3.05, 1), mt.pcbG(), false));
    const gc = []; for (let i = 0; i < 8; i++) gc.push(bx(0.07, 0.11, 0.45, -0.4 + i * 0.115, -0.12, -3.15));
    g.add(mesh(K.merge(gc), mt.gold(), false));
    return g;
  };

  // Сплиттер PLC 1:8 в модуле: светлый корпус с наклейкой, чёрная лицевая планка, 9 адаптеров SC/APC, два патч-корда
  M.splitter = () => {
    const top = tex('plcTop', 512, 420, (g, w, h) => {
      g.fillStyle = '#d9dad6'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#f5f5f1'; g.fillRect(w * 0.12, h * 0.16, w * 0.76, h * 0.6);
      g.fillStyle = '#141516'; font(g, 30, 800); g.fillText('NLS', w * 0.16, h * 0.3);
      font(g, 26, 700); g.fillText('PLC 1×8', w * 0.38, h * 0.3);
      font(g, 15, 600, MONO); ['SC/APC · G.657A1 · 1.5 m', 'IL ≤ 10.5 dB · PDL ≤ 0.3 dB', 'λ 1260–1650 nm', 'S/N 26P08-0412'].forEach((s, i) => g.fillText(s, w * 0.16, h * (0.42 + i * 0.075)));
      barcode(g, w * 0.6, h * 0.6, w * 0.24, h * 0.1, 8);
    });
    const plate = panelTex('plc', 12.8, 3.0, (g, X, Y) => {
      txt(g, 'IN', X(-5.2), Y(1.15), 9, null, 800);
      for (let i = 1; i <= 8; i++) txt(g, String(i), X(-5.2 + i * 1.3), Y(1.15), 9, null, 700);
    });
    const ad = [[-5.2, -0.05]];
    for (let i = 1; i <= 8; i++) ad.push([-5.2 + i * 1.3, -0.05]);
    const g = grp(
      mesh(rb(12.4, 2.6, 10, 0.3, 0, 0, -5.1), faces(std({ color: 0xd7d8d4, roughness: 0.5 }), printed(top, { roughness: 0.5 }), 2)),
      mesh(rb(12.8, 3.0, 0.3, 0.1, 0, 0, 0.15, 1), faces(mt.powder(), printed(plate, { roughness: 0.55, metalness: 0.12 }))),
      mesh(mg([rb(0.9, 3.0, 0.25, 0.08, -6.85, 0, 0.12, 1), rb(0.9, 3.0, 0.25, 0.08, 6.85, 0, 0.12, 1)]), mt.powder()),
    );
    const sa = scAdapters(ad); sa.position.z = 0.3; g.add(sa);
    g.add(cord(-5.2, -0.05, 0.3, -1.6, -5, 8), cord(-3.9, -0.05, 0.3, 1.2, -6, 9));
    return g;
  };

  // ИБП онлайн 3 кВА в корпусе «башня»: лицевая панель с ЖК-экраном, кнопками и решёткой, чёрный корпус
  M.ups = () => {
    const face = tex('upsFace', 400, 880, (g, w, h) => {
      const r = K.rng(5);
      g.fillStyle = '#1b1c1e'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 3000; i++) { g.fillStyle = 'rgba(255,255,255,' + (r() * 0.025).toFixed(3) + ')'; g.fillRect(r() * w, r() * h, 2, 2); }
      g.fillStyle = 'rgba(228,230,228,.88)'; font(g, 34, 800); g.fillText('NLS', 46, 92);
      font(g, 17, 600); g.fillText('UPS 3000 · ONLINE', 150, 90);
      g.fillStyle = '#060707'; g.fillRect(70, 132, 260, 158);
      ['ON', 'OFF', 'FUNC', 'ENTER'].forEach((s, i) => { g.fillStyle = 'rgba(228,230,228,.7)'; font(g, 12, 700); g.textAlign = 'center'; g.fillText(s, 95 + i * 70, 386); g.textAlign = 'left'; });
      g.fillStyle = '#060707';
      for (let y = 470; y < h - 70; y += 18) for (let x = 46; x < w - 46; x += 62) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, 50, 8, 4); else g.rect(x, y, 50, 8); g.fill(); }
      g.fillStyle = 'rgba(228,230,228,.5)'; font(g, 11, 600, MONO); g.fillText('3000 VA / 2700 W · 230 V~', 46, h - 34);
    });
    const lcd = tex('upsLcd', 256, 156, (g, w, h) => {
      g.fillStyle = '#9fb8c2'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#16262c'; font(g, 34, 700, MONO); g.fillText('230V', 18, 52); g.fillText('100%', 140, 52);
      font(g, 12, 700); g.fillText('INPUT', 20, 72); g.fillText('BATTERY', 140, 72);
      for (let i = 0; i < 10; i++) { g.fillRect(20 + i * 22, 92, 16, 18); if (i < 6) g.fillRect(20 + i * 22, 120, 16, 18); }
      g.fillText('LOAD 60%', 20, 152);
    });
    const g = new THREE.Group();
    g.add(mesh(rb(20, 44, 45, 0.9, 0, 22, -0.6), [mt.powder(), mt.powder(), mt.powder(), mt.powder(), mt.powder(), mt.powder()]));
    g.add(mesh(rb(19.6, 43.6, 1.4, 0.8, 0, 22, 22.4), faces(mt.abs(), printed(face, { roughness: 0.5 }))));
    g.add(mesh(bx(13, 7.9, 0.05, 0, 33.05, 23.11), basic({ map: lcd, color: 0xb8c4c8 }), false));
    const bt = [];
    for (let i = 0; i < 4; i++) bt.push(cylZ(0.75, 0.35, 24).translate(-5.25 + i * 3.5, 26.6, 23.2));
    g.add(mesh(K.merge(bt), mt.absG(), false));
    g.add(mesh(rb(0.5, 0.5, 0.12, 0.08, 7.5, 26.6, 23.15, 1), mt.ledG(), false));
    g.add(mesh(K.merge([cylY(1.2, 0.6, 16).translate(-7.5, 0.3, 18), cylY(1.2, 0.6, 16).translate(7.5, 0.3, 18), cylY(1.2, 0.6, 16).translate(-7.5, 0.3, -18), cylY(1.2, 0.6, 16).translate(7.5, 0.3, -18)]), mt.rubber(), false));
    return g;
  };

  // Серверный шкаф 42U, RAL 9005: перфорированная дверь открыта, внутри оборудование NLS
  M.rack = () => {
    const g = new THREE.Group(), w = 60, h = 200, d = 100, fz = d / 2 - 6;
    const perf = tex('perf', 512, 1024, (c, cw, chh) => { c.fillStyle = '#18191b'; c.fillRect(0, 0, cw, chh); hexes(c, 26, 26, cw - 26, chh - 26, 5.5, '#030304'); });
    const rail = tex('rail', 64, 1024, (c, cw, chh) => { c.fillStyle = '#9da2a6'; c.fillRect(0, 0, cw, chh); c.fillStyle = '#0b0c0d'; for (let y = 6; y < chh; y += 10) c.fillRect(cw * 0.55, y, 12, 6); });
    // Боковины и крыша не отбрасывают тень внутрь шкафа: оборудование остаётся видно, как на предметной съёмке с подсветкой
    g.add(mesh(mg([rb(0.8, h - 8, d - 2, 0.3, -w / 2 + 0.4, h / 2 + 2, 0), rb(0.8, h - 8, d - 2, 0.3, w / 2 - 0.4, h / 2 + 2, 0), rb(w, 2.5, d, 0.6, 0, h - 1.25, 0), rb(w - 1, 6, d - 1, 0.4, 0, 3.5, 0)]), mt.powder(), false));
    g.add(mesh(mg([rb(3, h - 9, 3, 0.4, -w / 2 + 2.2, h / 2 + 1.5, d / 2 - 1.6), rb(3, h - 9, 3, 0.4, w / 2 - 2.2, h / 2 + 1.5, d / 2 - 1.6), rb(w - 2, 4, 3, 0.4, 0, h - 4.2, d / 2 - 1.6), rb(w - 2, 3, 3, 0.4, 0, 7.6, d / 2 - 1.6)]), mt.powder()));
    g.add(mesh(bx(w - 3, h - 14, 0.5, 0, h / 2 + 1, -d / 2 + 2), mt.hole(), false));
    g.add(mesh(bx(36, 0.4, 6, 0, h + 0.05, -10), mt.hole(), false));
    const rm = printed(rail, { roughness: 0.45, metalness: 0.8 });
    g.add(mesh(mg([rb(2.4, h - 16, 0.3, 0.05, -23.2, h / 2 + 1, fz - 0.3, 1), rb(2.4, h - 16, 0.3, 0.05, 23.2, h / 2 + 1, fz - 0.3, 1)]), faces(mt.zinc(), rm)));
    const blank = (u) => grp(mesh(rb(44, 4.445 * u - 0.05, 0.2, 0.06, 0, 0, -0.1, 1), mt.powder()), ears(4.445 * u - 0.05));
    let y = h - 10;
    const put = (o, u) => { y -= 4.445 * u; o.position.set(0, y + (4.445 * u) / 2, fz); g.add(o); };
    const sw = M.switch();
    put(M.odf({ closed: true }), 2); put(blank(1), 1); put(sw, 1); put(sw.clone(), 1); put(M.olt(), 1); put(blank(1), 1);
    const s1 = M.server({ shell: true }).group, s2 = s1.clone();
    [s1, s2].forEach((s) => { y -= 8.89; s.position.set(0, y, fz - 36.8); g.add(s); });
    const b2 = blank(2);
    put(M.nvr(), 1.5); put(b2, 2); put(b2.clone(), 2);
    const door = new THREE.Group(), dw = w - 2.5, dh = h - 12;
    const pm = printed(perf, { roughness: 0.6, metalness: 0.12 }), pw = mt.powder();
    door.add(mesh(rb(dw, dh, 1.2, 0.4, dw / 2, 0, 0), [pw, pw, pw, pw, pm, pm]));
    door.add(mesh(mg([rb(2.4, 26, 2.2, 0.6, dw - 4, 4, 1.2), rb(1.6, 9, 1.0, 0.5, dw - 4, 12, 2.6)]), mt.abs()));
    door.add(mesh(cylZ(0.6, 0.6, 20).translate(dw - 4, -4, 2.4), mt.nickel(), false));
    door.position.set(-w / 2 + 1.2, h / 2 + 3, d / 2 + 0.8);
    door.rotation.y = -1.75;
    g.add(door);
    const cw = [];
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => cw.push(cylX(2.3, 1.8, 20).translate(sx * (w / 2 - 6), 0.1, sz * (d / 2 - 7))));
    g.add(mesh(K.merge(cw), mt.rubber(), false));
    return g;
  };

  // ---------- кабель и стройка ----------
  // Фанерная щека барабана: доски с волокнами и сучками, трафаретная печать, стрелка направления раскатки
  const woodTex = (key, title, sub) => tex('wood-' + key, 512, 512, (g, w, h) => {
    const r = K.rng(key.length + 3), cols = ['#b88a57', '#aa7c4b', '#c19563', '#b3854f', '#a77841', '#ba8b55'];
    for (let i = 0; i < 6; i++) { g.fillStyle = cols[i]; g.fillRect((i * w) / 6, 0, w / 6 + 1, h); }
    for (let i = 0; i < 420; i++) {
      const x = r() * w; g.strokeStyle = 'rgba(78,48,20,' + (0.05 + r() * 0.12).toFixed(2) + ')'; g.lineWidth = 0.6 + r() * 1.4;
      g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + (r() - 0.5) * 18, h * 0.33, x + (r() - 0.5) * 18, h * 0.66, x + (r() - 0.5) * 10, h); g.stroke();
    }
    for (let i = 0; i < 7; i++) { g.fillStyle = 'rgba(92,56,24,.45)'; g.beginPath(); g.ellipse(r() * w, r() * h, 3 + r() * 5, 7 + r() * 8, 0, 0, 6.283); g.fill(); }
    g.fillStyle = 'rgba(40,24,10,.55)'; for (let i = 1; i < 6; i++) g.fillRect((i * w) / 6 - 1, 0, 2, h);
    if (!title) return;
    g.fillStyle = 'rgba(26,22,18,.85)'; g.textAlign = 'center';
    font(g, 58, 900); g.fillText('NLS', w / 2, h * 0.23);
    font(g, 30, 800); g.fillText(title, w / 2, h * 0.3);
    font(g, 21, 700); g.fillText(sub, w / 2, h * 0.8);
    g.textAlign = 'left';
    g.strokeStyle = 'rgba(26,22,18,.85)'; g.lineWidth = 8;
    g.beginPath(); g.arc(w / 2, h / 2, w * 0.37, -2.5, -0.65); g.stroke();
    const ax = w / 2 + Math.cos(-0.65) * w * 0.37, ay = h / 2 + Math.sin(-0.65) * w * 0.37;
    g.fillStyle = 'rgba(26,22,18,.85)'; g.beginPath(); g.moveTo(ax + 18, ay + 4); g.lineTo(ax - 14, ay - 16); g.lineTo(ax - 6, ay + 22); g.fill();
  });
  // Намотка кабеля: ряды витков с бликом, печатная маркировка по оболочке
  const woundTex = (key, col, mark, rows) => tex('wound-' + key, 1024, 256, (g, w, h) => {
    g.fillStyle = col; g.fillRect(0, 0, w, h);
    const rh = h / rows, light = col === '#f0f0ec';
    for (let i = 0; i < rows; i++) {
      const y = i * rh, gr = g.createLinearGradient(0, y, 0, y + rh);
      gr.addColorStop(0, 'rgba(0,0,0,' + (light ? 0.3 : 0.6) + ')'); gr.addColorStop(0.2, 'rgba(255,255,255,.05)');
      gr.addColorStop(0.45, 'rgba(255,255,255,' + (light ? 0.1 : 0.13) + ')'); gr.addColorStop(0.8, 'rgba(0,0,0,.08)'); gr.addColorStop(1, 'rgba(0,0,0,' + (light ? 0.3 : 0.6) + ')');
      g.fillStyle = gr; g.fillRect(0, y, w, rh);
      if (mark) { g.fillStyle = light ? 'rgba(40,40,40,.55)' : 'rgba(236,236,230,.78)'; font(g, Math.max(7, Math.round(rh * 0.4)), 700); g.fillText(mark + '  ' + (1204 + i * 37) + ' м', ((i * 173) % w) - 40, y + rh * 0.64); }
    }
  }, { repeat: true });
  const discFace = (r, map, x, side) => { const c = new THREE.CircleGeometry(r, 48).rotateY(side > 0 ? Math.PI / 2 : -Math.PI / 2).translate(x, 0, 0); return mesh(c, printed(map, { roughness: 0.78, metalness: 0 }), false); };

  // Кабельный барабан: деревянные щёки, стяжные шпильки, металлическая втулка, намотка с маркировкой, свободный конец
  M.spool = (o = {}) => {
    const s = o.s || 1, g = new THREE.Group(), R = 6 * s, fx = 3.3 * s * (o.w || 1), ft = 0.5 * s;
    const plain = printed(woodTex('plain'), { roughness: 0.8, metalness: 0 });
    for (const sd of [-1, 1]) {
      g.add(mesh(cylX(R, ft, 48).translate(sd * fx, 0, 0), plain));
      g.add(discFace(R * 0.995, woodTex(o.key || 'okl48', o.title || 'ОКЛ-48', o.sub || '2 км · G.652D · 2,7 кН'), sd * (fx + ft / 2 + 0.005), sd));
      g.add(mesh(new THREE.RingGeometry(0.75 * s, 1.7 * s, 32).rotateY(sd > 0 ? Math.PI / 2 : -Math.PI / 2).translate(sd * (fx + ft / 2 + 0.012), 0, 0), mt.galv(), false));
      g.add(mesh(new THREE.CircleGeometry(0.75 * s, 24).rotateY(sd > 0 ? Math.PI / 2 : -Math.PI / 2).translate(sd * (fx + ft / 2 + 0.008), 0, 0), mt.hole(), false));
      const nuts = [];
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.3; nuts.push(new THREE.CylinderGeometry(0.28 * s, 0.28 * s, 0.22 * s, 6).rotateZ(Math.PI / 2).translate(sd * (fx + ft / 2 + 0.1 * s), Math.cos(a) * 2.6 * s, Math.sin(a) * 2.6 * s)); }
      g.add(mesh(K.merge(nuts), mt.galv(), false));
    }
    const wt = woundTex(o.key || 'okl48', '#141516', o.mark || 'NLS ОКЛ-48 G.652D', o.rows || 26);
    const wm = std({ map: wt, roughness: 0.42, metalness: 0 });
    g.add(mesh(cylX(4.75 * s, (fx - ft / 2) * 2, 64), [wm, mt.cable(), mt.cable()]));
    const end = new THREE.CatmullRomCurve3([[2.2 * s, 4.7 * s, 0.6 * s], [2.4 * s, 4.6 * s, 3 * s], [2.9 * s, 2.4 * s, 6.2 * s], [3.4 * s, -1.2 * s, 7.4 * s], [4.6 * s, -5.6 * s, 8.6 * s], [7 * s, -6 * s, 10 * s]].map((q) => new THREE.Vector3(q[0], q[1], q[2])));
    g.add(mesh(new THREE.TubeGeometry(end, 60, 0.17 * s, 10, false), mt.cable(), false));
    return g;
  };
  M.spool2 = () => M.spool({ s: 0.8, w: 0.68, key: 'okl12', title: 'ОКЛ-12', sub: '1 км · LSZH · стояки', mark: 'NLS ОКЛ-12 LSZH', rows: 16 });

  // Абонентский плоский кабель FTTH на пластиковой катушке с рёбрами и наклейкой
  M.coil = () => {
    const g = new THREE.Group(), R = 5.6, fx = 2.4;
    const hubLab = tex('dropLab', 256, 256, (c, w, h) => {
      c.fillStyle = '#121314'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#f2f2ee'; c.beginPath(); c.arc(w / 2, h / 2, w * 0.3, 0, 6.283); c.fill();
      c.fillStyle = '#141516'; c.textAlign = 'center'; font(c, 26, 900); c.fillText('NLS', w / 2, h * 0.43);
      font(c, 13, 700); c.fillText('FTTH DROP 1F', w / 2, h * 0.52); c.fillText('G.657A2 · 1000 м', w / 2, h * 0.59); c.textAlign = 'left';
    });
    for (const sd of [-1, 1]) {
      g.add(mesh(cylX(R, 0.28, 56).translate(sd * fx, 0, 0), mt.abs()));
      const ribs = [];
      for (let i = 0; i < 8; i++) ribs.push(bx(0.3, R - 1.9, 0.3, sd * (fx + 0.28), (R - 1.9) / 2 + 1.7, 0).rotateX((i / 8) * Math.PI * 2));
      g.add(mesh(K.merge(ribs), mt.abs(), false));
      g.add(mesh(cylX(1.75, 0.5, 32).translate(sd * (fx + 0.3), 0, 0), mt.abs(), false));
      g.add(discFace(1.7, hubLab, sd * (fx + 0.56), sd));
    }
    const wt = woundTex('drop', '#f0f0ec', 'NLS FTTH 1F G.657A2', 30);
    g.add(mesh(cylX(4.1, fx * 2 - 0.28, 64), [std({ map: wt, roughness: 0.5, metalness: 0 }), mt.absW(), mt.absW()]));
    const end = new THREE.CatmullRomCurve3([[1.2, 4.05, 0.5], [1.4, 3.9, 2.6], [1.9, 1.6, 5.2], [2.6, -2.6, 6.2], [4.4, -5.4, 7.6]].map((q) => new THREE.Vector3(q[0], q[1], q[2])));
    g.add(mesh(new THREE.TubeGeometry(end, 50, 0.13, 4, false), mt.absW(), false));
    return g;
  };

  // Коробка витой пары 305 м: крафт-картон с печатью, окно вытяжки кабеля, серый кабель, скотч
  M.box305 = () => {
    const kraftBg = (c, w, h, seed) => {
      const r = K.rng(seed);
      c.fillStyle = '#c49a68'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 4000; i++) { c.fillStyle = 'rgba(90,60,30,' + (r() * 0.08).toFixed(3) + ')'; c.fillRect(r() * w, r() * h, 1 + r() * 3, 1); }
    };
    const front = tex('boxF', 512, 512, (c, w, h) => {
      kraftBg(c, w, h, 31);
      c.fillStyle = '#1d2327'; c.fillRect(0, h * 0.66, w, h * 0.34);
      font(c, 64, 900); c.fillText('NLS', 34, 92);
      font(c, 46, 800); c.fillText('Cat.6 U/UTP', 34, 160);
      font(c, 22, 700); c.fillText('4 × 2 × 0,57 мм (23 AWG) · LSZH', 34, 200);
      font(c, 20, 600, MONO); c.fillText('IEC 60332-1 · 250 МГц', 34, 232);
      c.fillStyle = '#eef0ee'; font(c, 64, 900); c.fillText('305 м', 34, h * 0.83);
      font(c, 22, 700); c.fillText('1000 ft · серый', 34, h * 0.92);
      c.strokeStyle = '#1d2327'; c.lineWidth = 5; c.beginPath(); c.arc(w * 0.74, h * 0.44, 64, 0, 6.283); c.stroke();
      c.fillStyle = '#1d2327'; font(c, 15, 800); c.textAlign = 'center'; c.fillText('ВЫТЯНУТЬ', w * 0.74, h * 0.62); c.textAlign = 'left';
    });
    const side = tex('boxS', 512, 512, (c, w, h) => {
      kraftBg(c, w, h, 33);
      c.fillStyle = '#1d2327'; font(c, 40, 900); c.fillText('NLS', 30, 70); font(c, 24, 700); c.fillText('Cat.6 · 305 м', 30, 110);
      c.fillStyle = '#f4f4f0'; c.fillRect(30, h * 0.62, 260, 130); barcode(c, 44, h * 0.66, 230, 70, 41);
      c.fillStyle = '#141516'; font(c, 14, 600, MONO); c.fillText('4 607012 304611', 60, h * 0.62 + 118);
    });
    const kraft = std({ color: 0xc49a68, roughness: 0.88 });
    const pf = printed(front, { roughness: 0.86, metalness: 0 }), ps = printed(side, { roughness: 0.86, metalness: 0 });
    const g = grp(mesh(rb(9, 9, 5.6, 0.12, 0, 4.5, 0), [ps, ps, kraft, kraft, pf, kraft]));
    g.add(mesh(rb(1.6, 0.04, 5.7, 0.02, 0, 9.0, 0, 1), std({ color: 0xb08a5a, roughness: 0.3, metalness: 0, transparent: true, opacity: 0.85 }), false));
    g.add(mesh(new THREE.RingGeometry(0.55, 1.05, 32).translate(2.16, 5.04, 2.82), mt.abs(), false));
    g.add(mesh(new THREE.CircleGeometry(0.55, 24).translate(2.16, 5.04, 2.81), mt.hole(), false));
    const c = new THREE.CatmullRomCurve3([[2.16, 5.04, 2.6], [2.2, 5.1, 3.6], [2.9, 5.6, 4.6], [4.2, 6.6, 4.4], [4.9, 5.2, 3.6], [4.3, 3.6, 4.6], [3.2, 0.25, 6.6], [1.2, 0.25, 8]].map((q) => new THREE.Vector3(q[0], q[1], q[2])));
    g.add(mesh(new THREE.TubeGeometry(c, 70, 0.2, 10, false), std({ color: 0x8c9196, roughness: 0.5 }), false));
    return g;
  };

  // Муфта МТОК-96: купол из тёмного пластика, хомут с замком, основание с 4 вводами и уплотнителями, наклейка
  M.closure = () => {
    const g = new THREE.Group(), pl = std({ color: 0x2a2c2f, roughness: 0.55, metalness: 0, roughnessMap: rough('grain') });
    const prof = [[2.6, 3.2], [2.45, 3.4], [2.45, 10.5], [2.38, 11.8], [2.0, 12.8], [1.2, 13.4], [0, 13.6]].map(([x, y]) => new THREE.Vector2(x, y));
    g.add(mesh(new THREE.LatheGeometry(prof, 48), pl));
    g.add(mesh(cylY(2.75, 3.2, 48).translate(0, 1.6, 0), pl));
    g.add(mesh(cylY(2.92, 1.1, 48).translate(0, 3.35, 0), std({ color: 0x1b1c1e, roughness: 0.5 })));
    g.add(mesh(rb(1.4, 1.5, 0.9, 0.2, 0, 3.35, 2.9), mt.abs(), false));
    g.add(mesh(cylX(0.18, 1.1, 12).translate(0, 3.35, 3.4), mt.nickel(), false));
    const ports = [], seals = [];
    [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]].forEach(([x, z]) => { ports.push(cylY(0.62, 1.2, 20).translate(x, -0.6, z)); seals.push(cylY(0.5, 0.3, 20).translate(x, -1.3, z)); });
    g.add(mesh(K.merge(ports), pl, false));
    g.add(mesh(K.merge(seals), mt.rubber(), false));
    [[-1.3, 1.3, -1], [1.3, 1.3, 1]].forEach(([x, z, sd]) => {
      const c = new THREE.CatmullRomCurve3([[x, -1.2, z], [x, -2.6, z + 0.3], [x + sd * 1.5, -3.4, z + 2.4], [x + sd * 3.2, -3.5, z + 7]].map((q) => new THREE.Vector3(q[0], q[1], q[2])));
      g.add(mesh(new THREE.TubeGeometry(c, 40, 0.42, 12, false), mt.cable(), false));
    });
    const lab = tex('mtokLab', 256, 160, (c, w, h) => {
      c.fillStyle = '#efefea'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#141516'; font(c, 34, 900); c.fillText('NLS', 16, 46); font(c, 26, 800); c.fillText('МТОК-96', 96, 46);
      font(c, 15, 600, MONO); c.fillText('96 сварок · IP68 · 4 ввода', 16, 84); c.fillText('S/N 26M96-0412', 16, 108);
      barcode(c, 16, 120, 150, 26, 61);
    });
    g.add(mesh(new THREE.CylinderGeometry(2.47, 2.47, 1.6, 24, 1, true, -0.55, 1.1).translate(0, 7.2, 0), printed(lab, { roughness: 0.5 }), false));
    g.position.y = 3.5;
    return grp(g);
  };

  // Колодец ККС-2: бетон с порами и подтёками, горловина, чугунный люк типа Т в раме, вводы труб ПНД
  M.well = () => {
    const con = tex('concrete', 512, 512, (c, w, h) => {
      const r = K.rng(77);
      c.fillStyle = '#767874'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 9000; i++) { const v = 84 + Math.floor(r() * 64); c.fillStyle = 'rgba(' + v + ',' + v + ',' + (v - 3) + ',.35)'; c.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3); }
      for (let i = 0; i < 260; i++) { c.fillStyle = 'rgba(40,40,40,.45)'; c.beginPath(); c.arc(r() * w, r() * h, 0.8 + r() * 2.2, 0, 6.283); c.fill(); }
      for (let i = 0; i < 6; i++) { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(60,55,45,0)'); gr.addColorStop(1, 'rgba(60,55,45,.18)'); c.fillStyle = gr; c.fillRect(r() * w, 0, 30 + r() * 60, h); }
      c.fillStyle = 'rgba(50,50,50,.35)'; c.fillRect(0, h * 0.5, w, 2);
    });
    const cm = std({ map: con, roughness: 0.92, metalness: 0 });
    const hatch = tex('hatch', 512, 512, (c, w, h) => {
      c.fillStyle = '#2e2e2f'; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#3d3d3e'; c.lineWidth = 9;
      for (let k = 1; k < 5; k++) { c.beginPath(); c.arc(w / 2, h / 2, k * 46, 0, 6.283); c.stroke(); }
      for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; c.beginPath(); c.moveTo(w / 2 + Math.cos(a) * 46, h / 2 + Math.sin(a) * 46); c.lineTo(w / 2 + Math.cos(a) * 240, h / 2 + Math.sin(a) * 240); c.stroke(); }
      c.fillStyle = '#2e2e2f'; c.beginPath(); c.arc(w / 2, h / 2, 80, 0, 6.283); c.fill();
      c.fillStyle = '#444445'; c.textAlign = 'center'; font(c, 40, 900); c.fillText('ККС', w / 2, h / 2 + 4); font(c, 22, 800); c.fillText('NLS · Т', w / 2, h / 2 + 34); c.textAlign = 'left';
    });
    const g = new THREE.Group();
    g.add(mesh(rb(26, 16, 20, 0.5, 0, 8, 0), cm));
    g.add(mesh(cylY(7, 1.6, 48).translate(0, 16.8, 0), cm));
    g.add(mesh(cylY(6.2, 0.9, 48).translate(0, 18.05, 0), mt.castIron()));
    g.add(mesh(cylY(5.4, 0.5, 48).translate(0, 18.4, 0), [mt.castIron(), printed(hatch, { roughness: 0.7, metalness: 0.45 }), mt.castIron()]));
    const pipes = [], holes = [];
    [-6.5, 0, 6.5].forEach((x) => { pipes.push(cylZ(1.9, 2.4, 28).translate(x, 5, 10.9)); holes.push(new THREE.CircleGeometry(1.55, 24).translate(x, 5, 12.11)); });
    g.add(mesh(K.merge(pipes), std({ color: 0x141516, roughness: 0.38 }), false));
    g.add(mesh(K.merge(holes), mt.hole(), false));
    return g;
  };

  // Труба ПНД 40 мм в бухте: чёрный полиэтилен с оранжевой полосой, витки змейкой, белые стяжки
  M.pipe = () => {
    const pts = [], turns = 10, Rr = 6, dp = 1.12;
    for (let i = 0; i <= turns * 48; i++) {
      const t = i / 48, layer = Math.min(1, Math.floor(t / 5)), k = t - layer * 5, a = t * Math.PI * 2;
      const y = (layer % 2 ? 5 - k : k) * dp, rr = Rr + layer * dp;
      pts.push(new THREE.Vector3(Math.cos(a) * rr, y + 0.56, Math.sin(a) * rr));
    }
    // Две узкие оранжевые полосы по окружности трубы, как у кабельной ПНД
    const stripe = tex('pndStripe', 64, 128, (c, w, h) => { c.fillStyle = '#151617'; c.fillRect(0, 0, w, h); c.fillStyle = '#c8661a'; for (let k = 0; k < 2; k++) c.fillRect(0, h * (k / 2 + 0.1), w, h * 0.03); });
    const g = grp(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), turns * 64, 0.55, 14, false), std({ map: stripe, roughness: 0.36, metalness: 0 })));
    // Плоские стяжки из чёрной полипропиленовой ленты, плотно по сечению бухты
    const st = [];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4, r0 = Rr - 0.6, r1 = Rr + dp + 0.6, y0 = 0, y1 = 5 * dp + 1.12, rm = (r0 + r1) / 2, ym = (y0 + y1) / 2;
      const put = (gw, gh, rr, yy) => st.push(K.xf(K.rbox(gw, gh, 0.8, 0.03, 1), Math.cos(a) * rr, yy, Math.sin(a) * rr, 0, -a, 0));
      put(r1 - r0 + 0.12, 0.1, rm, y1 + 0.05); put(r1 - r0 + 0.12, 0.1, rm, y0 - 0.05); put(0.1, y1 - y0, r0 - 0.05, ym); put(0.1, y1 - y0, r1 + 0.05, ym);
    }
    g.add(mesh(mg(st), std({ color: 0x2e3033, roughness: 0.45, metalness: 0 }), false));
    return g;
  };

  // Уличный шкаф 12U, RAL 7035: дверь с поворотной ручкой и замком, жалюзи, предупреждающий знак, крыша и цоколь
  M.cabinet = () => {
    const w = 60, h = 78, d = 50, g = new THREE.Group(), R = mt.ral7035();
    const door = tex('cabDoor', 512, 666, (c, cw, chh) => {
      const r = K.rng(71);
      c.fillStyle = '#c4c6c2'; c.fillRect(0, 0, cw, chh);
      for (let i = 0; i < 6000; i++) { c.fillStyle = 'rgba(0,0,0,' + (r() * 0.025).toFixed(3) + ')'; c.fillRect(r() * cw, r() * chh, 2, 2); }
      c.strokeStyle = 'rgba(38,40,42,.7)'; c.lineWidth = 4; c.strokeRect(cw * 0.035, chh * 0.03, cw * 0.93, chh * 0.94);
      for (let i = 0; i < 7; i++) { const y = chh * (0.78 + i * 0.022); c.fillStyle = 'rgba(40,42,44,.8)'; c.fillRect(cw * 0.22, y, cw * 0.56, chh * 0.01); c.fillStyle = 'rgba(255,255,255,.4)'; c.fillRect(cw * 0.22, y + chh * 0.01, cw * 0.56, 2); }
      const tx = cw * 0.5, ty = chh * 0.1;
      c.fillStyle = '#f0c000'; c.strokeStyle = '#151515'; c.lineWidth = 5; c.beginPath(); c.moveTo(tx, ty - 34); c.lineTo(tx + 38, ty + 30); c.lineTo(tx - 38, ty + 30); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#151515'; c.beginPath(); c.moveTo(tx + 4, ty - 16); c.lineTo(tx - 9, ty + 6); c.lineTo(tx + 1, ty + 6); c.lineTo(tx - 5, ty + 24); c.lineTo(tx + 11, ty); c.lineTo(tx + 1, ty); c.lineTo(tx + 8, ty - 16); c.fill();
      c.fillStyle = '#f2f2ee'; c.fillRect(cw * 0.3, chh * 0.19, cw * 0.4, chh * 0.07);
      c.fillStyle = '#141516'; font(c, 20, 900); c.fillText('NLS', cw * 0.32, chh * 0.225); font(c, 12, 600); c.fillText('Шкаф уличный 12U · IP55', cw * 0.32, chh * 0.25);
    });
    g.add(mesh(rb(w, h, d, 1.2, 0, h / 2 + 8, 0), [R, R, R, R, printed(door, { roughness: 0.52, metalness: 0.05 }), R]));
    g.add(mesh(rb(w + 4, 2.4, d + 4, 0.8, 0, h + 9.2, 0), R));
    g.add(mesh(rb(w - 3, 8, d - 3, 0.5, 0, 4, 0), mt.powderG()));
    g.add(mesh(K.merge([cylY(0.7, 5, 16).translate(-w / 2 + 1.6, 22, d / 2 + 0.5), cylY(0.7, 5, 16).translate(-w / 2 + 1.6, h - 6, d / 2 + 0.5)]), R, false));
    g.add(mesh(rb(3.4, 15, 1.6, 0.8, w / 2 - 7, 50, d / 2 + 0.8), mt.abs()));
    g.add(mesh(cylZ(0.8, 0.5, 20).translate(w / 2 - 7, 55.6, d / 2 + 1.75), mt.nickel(), false));
    g.add(mesh(bx(0.5, 0.15, 0.1, w / 2 - 7, 55.6, d / 2 + 2.02), mt.hole(), false));
    const lv = [];
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) lv.push(rb(1.0, 0.7, 26, 0.2, s * (w / 2 + 0.4), h - 2 - i * 2.2, 0, 1));
    g.add(mesh(mg(lv), R, false));
    return g;
  };

  // IP-камера «цилиндр» 4 Мп: белый корпус, козырёк, стекло с объективом и ИК-светодиодами, кронштейн с шаровой опорой
  M.camera = () => {
    const wh = std({ color: 0xe8e8e5, roughness: 0.4, metalness: 0.05 }), g = new THREE.Group();
    const prof = [[0, -8.6], [2.5, -8.5], [3.15, -7.9], [3.3, -6.6], [3.3, 6.4], [3.2, 7.1], [3.05, 7.3]].map(([x, y]) => new THREE.Vector2(x, y));
    g.add(mesh(new THREE.LatheGeometry(prof, 48).rotateX(Math.PI / 2), wh));
    const shield = new THREE.Shape(), a0 = Math.PI / 2 - 1.2, a1 = Math.PI / 2 + 1.2;
    shield.absarc(0, 0, 3.78, a0, a1, false); shield.absarc(0, 0, 3.56, a1, a0, true); shield.closePath();
    g.add(mesh(new THREE.ExtrudeGeometry(shield, { depth: 17.5, bevelEnabled: false, curveSegments: 32 }).translate(0, 0, 1.6 - 8.75), wh));
    g.add(mesh(cylZ(3.05, 0.25, 48).translate(0, 0, 7.3), mt.glass(), false));
    g.add(mesh(cylZ(1.25, 0.7, 32).translate(0, 0.2, 7.2), mt.abs(), false));
    g.add(mesh(cylZ(0.85, 0.1, 32).translate(0, 0.2, 7.58), mt.lens(), false));
    const ir = [];
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.26; ir.push(new THREE.SphereGeometry(0.32, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).translate(Math.cos(a) * 2.15, 0.2 + Math.sin(a) * 2.15, 7.42)); }
    g.add(mesh(K.merge(ir), std({ color: 0x2a0d14, roughness: 0.22, metalness: 0.1 }), false));
    g.add(mesh(new THREE.SphereGeometry(1.4, 24, 16).translate(0, -4.2, -1.5), wh, false));
    g.add(mesh(cylY(0.95, 5, 20).translate(0, -7, -1.5), wh));
    g.add(mesh(cylY(4.4, 0.9, 48).translate(0, -9.9, -1.5), wh));
    const sc = [];
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.5; sc.push(cylY(0.35, 0.2, 12).translate(Math.cos(a) * 3.3, -9.35, -1.5 + Math.sin(a) * 3.3)); }
    g.add(mesh(K.merge(sc), mt.nickel(), false));
    const c = new THREE.CatmullRomCurve3([[0, 0, -8.5], [0, -0.4, -10.5], [0.6, -3.5, -12], [1.6, -9.6, -12.5]].map((q) => new THREE.Vector3(q[0], q[1], q[2])));
    g.add(mesh(new THREE.TubeGeometry(c, 30, 0.35, 10, false), mt.cable(), false));
    return g;
  };

  // IP-домофон: рамка из шлифованной нержавейки, чёрное стекло с камерой, динамиком, клавиатурой с подсветкой, RFID
  M.intercom = () => {
    const keys = '123456789*0#', KX = (col) => 176 + (col - 1) * 84, KY = (row) => 400 + row * 88;
    const face = tex('icFace', 352, 980, (c, w, h) => {
      c.fillStyle = '#08090b'; c.fillRect(0, 0, w, h);
      const gr = c.createLinearGradient(0, 0, w, h); gr.addColorStop(0, 'rgba(255,255,255,.05)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
      c.strokeStyle = 'rgba(120,126,130,.55)'; c.lineWidth = 3; c.beginPath(); c.arc(w / 2, 128, 50, 0, 6.283); c.stroke();
      c.fillStyle = 'rgba(150,155,158,.4)';
      for (let y = 226; y < 282; y += 11) for (let x = w / 2 - 66; x <= w / 2 + 66; x += 11) { c.beginPath(); c.arc(x, y, 2.6, 0, 6.283); c.fill(); }
      c.strokeStyle = 'rgba(200,205,208,.28)'; c.lineWidth = 2;
      for (let i = 0; i < 12; i++) { c.beginPath(); if (c.roundRect) c.roundRect(KX(i % 3) - 33, KY(Math.floor(i / 3)) - 33, 66, 66, 10); else c.rect(KX(i % 3) - 33, KY(Math.floor(i / 3)) - 33, 66, 66); c.stroke(); }
      c.beginPath(); c.arc(w / 2, 880, 42, 0, 6.283); c.stroke();
    });
    const emi = tex('icEmi', 352, 980, (c, w, h) => {
      c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#dfe9f0'; c.textAlign = 'center'; c.textBaseline = 'middle'; font(c, 34, 500);
      for (let i = 0; i < 12; i++) c.fillText(keys[i], KX(i % 3), KY(Math.floor(i / 3)));
      font(c, 15, 700); c.fillText('RFID', w / 2, 790); c.lineWidth = 3; c.strokeStyle = '#dfe9f0';
      for (let k = 1; k < 4; k++) { c.beginPath(); c.arc(w / 2 - 50, 790, k * 7, -0.8, 0.8); c.stroke(); }
      c.beginPath(); c.arc(w / 2, 880, 38, 0, 6.283); c.strokeStyle = '#9fe6da'; c.stroke();
      c.fillStyle = '#dfe9f0'; c.beginPath(); c.arc(w / 2, 874, 13, Math.PI, 0); c.lineTo(w / 2 + 15, 888); c.lineTo(w / 2 - 15, 888); c.closePath(); c.fill();
      c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    });
    const g = new THREE.Group();
    g.add(mesh(rb(10.6, 27.6, 3, 0.6, 0, 13.8, -2.3), mt.powder()));
    g.add(mesh(rb(11, 28, 2.2, 0.8, 0, 14, 0), mt.steelSt()));
    g.add(mesh(rb(9.4, 26.2, 0.3, 0.4, 0, 14, 1.15, 1), faces(mt.glass(), std({ map: face, roughness: 0.2, metalness: 0.3 }))));
    // Подсветка клавиш и кнопки вызова — отдельный слой поверх стекла
    g.add(mesh(new THREE.PlaneGeometry(9.4, 26.2).translate(0, 14, 1.312), new THREE.MeshBasicMaterial({ map: emi, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), false));
    const cy = 14 + 13.1 - (128 / 980) * 26.2;
    g.add(mesh(cylZ(0.75, 0.3, 32).translate(0, cy, 1.3), mt.lens(), false));
    g.add(mesh(new THREE.TorusGeometry(0.95, 0.12, 8, 32).translate(0, cy, 1.36), mt.abs(), false));
    return g;
  };

  // Уличная точка доступа Wi-Fi 6: белый диск с мягкой кромкой, световод индикатора, кронштейн и гермоввод
  M.ap = () => {
    const prof = [[0, 0], [8.5, 0], [9.3, 0.1], [9.7, 0.6], [9.6, 1.4], [8.9, 2.4], [7, 3.1], [4, 3.5], [0, 3.6]].map(([x, y]) => new THREE.Vector2(x, y));
    const wh = std({ color: 0xebebe8, roughness: 0.45, metalness: 0 });
    const g = grp(mesh(new THREE.LatheGeometry(prof, 72), wh));
    const logo = tex('apLogo', 256, 256, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = 'rgba(150,152,150,.7)'; c.textAlign = 'center'; font(c, 46, 900); c.fillText('NLS', w / 2, h / 2 + 16); c.textAlign = 'left'; });
    g.add(mesh(new THREE.CircleGeometry(3.6, 32).rotateX(-Math.PI / 2).translate(0, 3.63, 0), std({ map: logo, transparent: true, roughness: 0.45, depthWrite: false }), false));
    g.add(mesh(new THREE.TorusGeometry(0.55, 0.07, 8, 32).rotateX(Math.PI / 2).translate(0, 3.6, 2.6), mt.led(), false));
    g.add(mesh(rb(7, 0.5, 3.2, 0.2, 0, -0.3, -2.5, 1), mt.galv()));
    g.add(mesh(rb(1.2, 3.4, 3.2, 0.2, 0, -2.2, -2.5, 1), mt.galv()));
    g.add(mesh(cylX(0.7, 1.6, 16).translate(9.8, 1.0, 0), mt.abs(), false));
    const c = new THREE.CatmullRomCurve3([[10.5, 1.0, 0], [11.6, 0.6, 0.3], [12.4, -1.8, 1.2], [12.8, -4.2, 2.4]].map((q) => new THREE.Vector3(q[0], q[1], q[2])));
    g.add(mesh(new THREE.TubeGeometry(c, 24, 0.3, 8, false), mt.cable(), false));
    return g;
  };

  // Абонентский терминал ONT GPON: матовый белый корпус, индикаторы сверху у переднего края,
  // сзади SC/APC, 4 × RJ45 (LAN1 жёлтый), питание, сброс; две короткие антенны
  M.ont = () => {
    const W = 18, H = 3.5, D = 13, LX = [-4.5, -2.25, 0, 2.25, 4.5], names = ['PWR', 'PON', 'LOS', 'LAN', 'WIFI'];
    const body = std({ color: 0xeceeeb, roughness: 0.5, metalness: 0 });
    const top = tex('ontTop', 720, 520, (c, w, h) => {
      c.fillStyle = '#eceeeb'; c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(120,124,122,.55)'; c.textAlign = 'center'; font(c, 54, 900); c.fillText('NLS', w / 2, h * 0.47);
      font(c, 15, 700); c.fillText('GPON · Wi-Fi 6', w / 2, h * 0.55);
      c.fillStyle = 'rgba(70,74,72,.85)'; font(c, 15, 700);
      LX.forEach((x, i) => c.fillText(names[i], ((x + W / 2) / W) * w, h * 0.8));
      c.textAlign = 'left';
    });
    const rear = tex('ontRear', 720, 140, (c, w, h) => {
      c.fillStyle = '#e6e8e5'; c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(60,64,62,.85)'; c.textAlign = 'center'; font(c, 13, 700);
      const X = (x) => ((W / 2 - x) / W) * w;
      [['PON', 7.0], ['LAN1', 4.2], ['LAN2', 2.4], ['LAN3', 0.6], ['LAN4', -1.2], ['RESET', -3.4], ['POWER', -5.4], ['12V 1A', -7.4]].forEach(([s, x]) => c.fillText(s, X(x), h * 0.3));
      c.textAlign = 'left';
    });
    const g = new THREE.Group();
    g.add(mesh(rb(W, H, D, 0.6, 0, H / 2 + 0.25, 0), [body, body, printed(top, { roughness: 0.5, metalness: 0 }), body, body, printed(rear, { roughness: 0.5, metalness: 0 })]));
    g.add(mesh(rb(W - 0.6, 0.12, D - 0.6, 0.05, 0, 0.2, 0, 1), std({ color: 0xcfd1ce, roughness: 0.6 }), false));
    const ld = [];
    LX.forEach((x, i) => ld.push([x, D / 2 - 1.6, i === 2 ? 'o' : i === 4 ? 'a' : 'g']));
    const lg = new THREE.Group();
    ld.forEach(([x, z, k]) => lg.add(mesh(rb(0.5, 0.12, 0.28, 0.05, x, H + 0.27, z, 1), k === 'g' ? mt.ledG() : k === 'a' ? mt.ledA() : mt.ledOff(), false)));
    g.add(lg);
    const rp = new THREE.Group();
    const sa = scAdapters([[-7.0, 1.95]]); sa.position.z = -0.35; rp.add(sa);
    rp.add(rj45([[-2.4, 1.85, true, true, false], [-0.6, 1.85, true, false, false], [1.2, 1.85, true, true, true]]));
    rp.add(mesh(rb(1.36, 1.24, 0.3, 0.04, -4.2, 1.85, 0.1, 1), std({ color: 0xd9b84c, roughness: 0.45 }), false));
    rp.add(mesh(K.merge([bx(1.12, 0.8, 0.05, -4.2, 1.79, 0.26), bx(0.46, 0.22, 0.05, -4.2, 2.27, 0.26)]), mt.hole(), false));
    rp.add(mesh(cylZ(0.55, 0.5, 20).translate(5.4, 1.85, 0.2), mt.abs(), false));
    rp.add(mesh(cylZ(0.14, 0.52, 10).translate(5.4, 1.85, 0.22), mt.nickel(), false));
    rp.add(mesh(cylZ(0.09, 0.05, 10).translate(3.4, 1.85, 0.03), mt.hole(), false));
    rp.rotation.y = Math.PI;
    rp.position.z = -D / 2;
    g.add(rp);
    for (const s of [-1, 1]) {
      g.add(mesh(cylX(0.5, 1.4, 16).translate(s * 7.4, H + 0.4, -D / 2 + 0.9), mt.abs(), false));
      const an = mesh(rb(1.1, 11, 0.6, 0.28, 0, 5.4, 0), mt.abs());
      an.position.set(s * 7.4, H + 0.4, -D / 2 + 0.9); an.rotation.z = -s * 0.08; an.rotation.x = -0.12;
      g.add(an);
    }
    const ft = [];
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => ft.push(cylY(0.7, 0.25, 16).translate(sx * 7, 0.12, sz * 4.8)));
    g.add(mesh(K.merge(ft), mt.rubber(), false));
    return g;
  };

  // Радиорелейный терминал 70/80 ГГц: антенна 0,3 м со светлым обтекателем, ODU с рёбрами радиатора,
  // кронштейн на оцинкованной трубе с U-болтами, гермоввод кабеля
  M.rrl = () => {
    const g = new THREE.Group(), paint = std({ color: 0xd9dbd8, roughness: 0.55, metalness: 0.05 });
    const dish = [];
    for (let i = 0; i <= 12; i++) { const r = (15.4 * i) / 12; dish.push(new THREE.Vector2(r, -5.4 + (r * r) / (4 * 11.5))); }
    g.add(mesh(new THREE.LatheGeometry(dish, 64).rotateX(Math.PI / 2), paint));
    const ring = [[15.5, -1.1], [15.8, -1.1], [15.8, 2.3], [15.5, 2.3], [15.5, -1.1]].map(([x, y]) => new THREE.Vector2(x, y));
    g.add(mesh(new THREE.LatheGeometry(ring, 64).rotateX(Math.PI / 2), paint));
    const rad = [[15.8, 2.25], [13, 2.75], [8, 3.1], [0, 3.25]].map(([x, y]) => new THREE.Vector2(x, y));
    g.add(mesh(new THREE.LatheGeometry(rad, 64).rotateX(Math.PI / 2), mt.radome()));
    g.add(mesh(new THREE.TorusGeometry(15.85, 0.32, 8, 72).translate(0, 0, 2.2), std({ color: 0xbfc2bf, roughness: 0.5 }), false));
    const clips = [];
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4; clips.push(K.xf(K.rbox(1.6, 0.9, 2.2, 0.2, 1), Math.cos(a) * 16.1, Math.sin(a) * 16.1, 1.6, 0, 0, a)); }
    g.add(mesh(mg(clips), mt.galv(), false));
    // Наклейка на боку ODU (грань 9 × 22 см, холст в той же пропорции)
    const lab = tex('rrlLab', 288, 704, (c, w, h) => {
      c.fillStyle = '#d9dbd8'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#f4f4f0'; c.fillRect(w * 0.12, h * 0.3, w * 0.76, h * 0.36);
      c.fillStyle = '#141516'; font(c, 40, 900); c.fillText('NLS', w * 0.18, h * 0.37);
      font(c, 19, 800); c.fillText('E-band', w * 0.18, h * 0.42); c.fillText('70/80 ГГц', w * 0.18, h * 0.46);
      font(c, 16, 700); c.fillText('10 Гбит/с · IP67', w * 0.18, h * 0.5);
      font(c, 13, 600, MONO); c.fillText('ODU-E10', w * 0.18, h * 0.54); c.fillText('S/N 26E80-0412', w * 0.18, h * 0.57);
      barcode(c, w * 0.18, h * 0.59, w * 0.62, h * 0.05, 81);
    });
    g.add(mesh(rb(22, 22, 9, 1.5, 0, 0, -10), faces(paint, printed(lab, { roughness: 0.55, metalness: 0.05 }), 0)));
    const fins = [];
    for (let i = 0; i < 15; i++) fins.push(bx(0.4, 19, 3.2, -8.4 + i * 1.2, 0, -16));
    g.add(mesh(K.merge(fins), std({ color: 0xc9ccc9, roughness: 0.5, metalness: 0.3 }), false));
    g.add(mesh(cylY(0.9, 1.8, 20).translate(4, -11.8, -10), mt.abs(), false));
    const cc = new THREE.CatmullRomCurve3([[4, -12.6, -10], [4, -15, -11], [3.2, -17.5, -17], [2.8, -22, -20.6]].map((q) => new THREE.Vector3(q[0], q[1], q[2])));
    g.add(mesh(new THREE.TubeGeometry(cc, 40, 0.42, 10, false), mt.cable(), false));
    g.add(mesh(cylY(3.0, 40, 32).translate(0, 0, -24.4), mt.galv()));
    g.add(mesh(rb(5, 28, 1.2, 0.3, 0, 0, -20.6), mt.galv()));
    g.add(mesh(mg([rb(2, 2, 18, 0.3, -13, 4, -9.5), rb(2, 2, 18, 0.3, 13, 4, -9.5), rb(28, 2, 2, 0.3, 0, 4, -19.4)]), mt.galv(), false));
    const ub = [], nuts = [];
    [-9, 9].forEach((y) => {
      ub.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-3.4, y, -20], [-3.4, y, -24.4], [-2.4, y, -27], [0, y, -27.8], [2.4, y, -27], [3.4, y, -24.4], [3.4, y, -20]].map((q) => new THREE.Vector3(q[0], q[1], q[2]))), 40, 0.32, 8, false));
      for (const x of [-3.4, 3.4]) nuts.push(new THREE.CylinderGeometry(0.62, 0.62, 0.6, 6).rotateX(Math.PI / 2).translate(x, y, -19.7));
    });
    g.add(mesh(K.merge(ub), mt.galv(), false));
    g.add(mesh(K.merge(nuts), mt.nickel(), false));
    return g;
  };

  M.serverModel = () => M.server({ shell: true }).group;

  M.build = (name) => {
    const map = {
      spool: () => M.spool(), spool2: M.spool2, coil: M.coil, box305: M.box305, closure: M.closure, splitter: M.splitter,
      odf: () => M.odf(), olt: M.olt, sfp: M.sfp, switch: M.switch, rack: M.rack, ups: M.ups, server: M.serverModel,
      drive: M.drive, dimm: M.dimm, cpu: M.cpu, psu: M.psu, fan: M.fan, nic: M.nic,
      well: M.well, pipe: M.pipe, cabinet: M.cabinet, camera: M.camera, nvr: M.nvr, intercom: M.intercom, ap: M.ap,
      ont: M.ont, rrl: M.rrl,
    };
    return map[name] ? map[name]() : null;
  };
})();
