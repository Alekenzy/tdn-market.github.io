// Интерфейс страницы: проект (корзина), карточка товара, каталог, конструктор сметы и заявка.
import { PARTS, CATS, TYPES, RATES, fmt, money, short, esc } from './data.js';

const KEY = 'nls-market-project-v1';
const $ = id => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const qfmt = q => q.toLocaleString('ru-RU', { maximumFractionDigits: 1 });
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const NS = 'http://www.w3.org/2000/svg';
const sv = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
const plural = (n, f) => { const a = Math.abs(n) % 100, b = a % 10; return a > 10 && a < 20 ? f[2] : b === 1 ? f[0] : b > 1 && b < 5 ? f[1] : f[2]; };

// Линейные иллюстрации разделов каталога.
const G = '<svg class="art" viewBox="0 0 200 120" aria-hidden="true" focusable="false"><g fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round">';
const ART = {
  build: G + '<path d="M20 110h170" opacity=".35"/><path d="M70 110V36l32-16 32 16v74"/><path d="M70 36l32 16 32-16M102 52v58"/>'
    + '<path d="M70 50l32 16 32-16M70 64l32 16 32-16M70 78l32 16 32-16M70 92l32 16 32-16" opacity=".5"/>'
    + '<path d="M152 110V12M146 12h42M152 12l-8 6M178 12v22"/><path d="M173 34h10v7h-10z" opacity=".8"/></g></svg>',
  eng: G + '<rect x="30" y="18" width="46" height="84" rx="1.5"/><path d="M38 30h30M38 42h30M38 54h30M38 66h30" opacity=".55"/><circle cx="53" cy="84" r="5"/>'
    + '<path d="M112 6v108M132 6v108M152 6v108"/><path d="M112 34H76M132 58H76M152 82H76" opacity=".7"/>'
    + '<circle cx="112" cy="34" r="3"/><circle cx="132" cy="58" r="3"/><circle cx="152" cy="82" r="3"/><path d="M176 6v108" stroke-dasharray="3 4" opacity=".45"/></g></svg>',
  fiber: G + '<circle cx="100" cy="60" r="48"/><circle cx="100" cy="60" r="40" opacity=".55"/><circle cx="100" cy="60" r="7"/>'
    + '<circle cx="124" cy="60" r="8.5"/><circle cx="117" cy="77" r="8.5"/><circle cx="100" cy="84" r="8.5"/><circle cx="83" cy="77" r="8.5"/>'
    + '<circle cx="76" cy="60" r="8.5"/><circle cx="83" cy="43" r="8.5"/><circle cx="100" cy="36" r="8.5"/><circle cx="117" cy="43" r="8.5"/>'
    + '<path d="M148 60h40M12 60h40" stroke-dasharray="2 4" opacity=".45"/></g></svg>',
  node: G + '<rect x="66" y="6" width="68" height="108" rx="1.5"/><path d="M74 6v108M126 6v108" opacity=".45"/>'
    + '<rect x="78" y="14" width="44" height="14"/><rect x="78" y="32" width="44" height="7"/><rect x="78" y="42" width="44" height="7"/>'
    + '<rect x="78" y="56" width="44" height="14"/><rect x="78" y="84" width="44" height="22"/>'
    + '<path d="M116 28c12 4 12 8 2 12M110 28c12 6 12 14 2 20" opacity=".7"/><path d="M30 40h36M134 40h36" stroke-dasharray="3 4" opacity=".45"/></g></svg>',
  dc: G + '<path d="M40 96l60-22 60 22-60 22z"/><path d="M40 63l60-22 60 22-60 22z" opacity=".75"/><path d="M40 30l60-22 60 22-60 22z"/>'
    + '<path d="M78 60l12-4 12 4-12 4zM104 69l12-4 12 4-12 4z" opacity=".8"/><path d="M100 52v12M100 85v10M40 30v66M160 30v66" stroke-dasharray="2 4" opacity=".45"/></g></svg>',
  svc: G + '<g opacity=".55"><rect x="14" y="14" width="34" height="34"/><rect x="58" y="14" width="34" height="34"/><rect x="102" y="14" width="34" height="34"/>'
    + '<rect x="146" y="14" width="40" height="34"/><rect x="14" y="66" width="34" height="40"/><rect x="58" y="66" width="34" height="40"/><rect x="146" y="66" width="40" height="40"/></g>'
    + '<rect x="104" y="72" width="30" height="28"/><path d="M119 72V57H31v9M119 57h88M75 57v9M163 57v9M31 57V48M75 57v-9M163 48v9"/><circle cx="119" cy="57" r="4"/></g></svg>'
};

export function initUI({ jump }) {
  // ——— проект ———
  let items = [];
  try { items = JSON.parse(localStorage.getItem(KEY)) || []; } catch { items = []; }
  if (!Array.isArray(items)) items = [];
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(items)); } catch { /* хранилище недоступно — проект живёт до перезагрузки */ } };
  const toastEl = $('toast');
  let toastT = 0;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('on');
    clearTimeout(toastT);
    toastT = setTimeout(() => toastEl.classList.remove('on'), 2600);
  }
  function add(id, name, price, qty, unit, step = 1) {
    const it = items.find(i => i.id === id);
    if (it) it.qty = +(it.qty + qty).toFixed(2);
    else items.push({ id, name, price, qty, unit, step });
    save(); renderCart();
    toast('Добавлено в проект: ' + name);
  }
  const total = () => items.reduce((s, i) => s + i.price * i.qty, 0);

  const list = $('drawerList');
  function renderCart(focus) {
    list.replaceChildren();
    $('projCount').textContent = String(items.length);
    if (!items.length) list.append(el('li', 'empty', 'Проект пока пуст. Добавляйте детали с пролёта, разделы каталога и сметы из конструктора.'));
    items.forEach((it, i) => {
      const li = el('li', 'row');
      const nm = el('div', 'nm');
      nm.append(el('b', null, it.name), el('span', null, `${money(it.price)} за ${it.unit}`));
      const q = el('div', 'qty');
      const minus = el('button', null, '−'), plus = el('button', null, '+');
      minus.type = plus.type = 'button';
      minus.setAttribute('aria-label', 'Уменьшить количество: ' + it.name);
      plus.setAttribute('aria-label', 'Увеличить количество: ' + it.name);
      minus.dataset.f = it.id + '-'; plus.dataset.f = it.id + '+';
      minus.addEventListener('click', () => {
        it.qty = +(it.qty - it.step).toFixed(2);
        if (it.qty <= 0.0001) { items.splice(i, 1); save(); renderCart(); $('drawer').querySelector('.x').focus(); return; }
        save(); renderCart(it.id + '-');
      });
      plus.addEventListener('click', () => { it.qty = +(it.qty + it.step).toFixed(2); save(); renderCart(it.id + '+'); });
      q.append(minus, el('output', null, qfmt(it.qty)), plus);
      li.append(nm, q, el('b', 'sm', money(it.price * it.qty)));
      list.append(li);
    });
    $('drawerTotal').textContent = money(total());
    $('drawerSend').disabled = $('drawerClear').disabled = !items.length;
    if (focus) { const b = [...list.querySelectorAll('button')].find(x => x.dataset.f === focus); if (b) b.focus(); }
  }

  // ——— боковые панели: карточка и проект ———
  const drawer = $('drawer'), card = $('card');
  let opener = null;
  function openPanel(p) {
    const keep = opener;
    closePanels(false);
    opener = keep || document.activeElement;
    p.hidden = false;
    p.querySelector('.x').focus();
  }
  function closePanels(restore = true) {
    for (const p of [drawer, card]) p.hidden = true;
    if (restore && opener && document.contains(opener) && opener.focus) opener.focus({ preventScroll: true });
    if (restore) opener = null;
  }
  for (const p of [drawer, card]) p.querySelector('.x').addEventListener('click', () => closePanels());
  addEventListener('keydown', e => { if (e.key === 'Escape' && (!drawer.hidden || !card.hidden)) closePanels(); });
  $('projBtn').addEventListener('click', () => { if (drawer.hidden) { opener = null; openPanel(drawer); } else closePanels(); });

  let clearArmed = 0;
  $('drawerClear').addEventListener('click', e => {
    const b = e.currentTarget;
    if (!clearArmed) { b.textContent = 'Точно очистить?'; clearArmed = setTimeout(() => { clearArmed = 0; b.textContent = 'Очистить'; }, 3000); return; }
    clearTimeout(clearArmed); clearArmed = 0; b.textContent = 'Очистить';
    items = []; save(); renderCart(); toast('Проект очищен');
    $('drawer').querySelector('.x').focus();
  });
  $('drawerSend').addEventListener('click', () => {
    const msg = $('r-msg');
    if (!msg.value.trim()) {
      msg.value = 'Состав проекта:\n' + items.map(i => `— ${i.name}: ${qfmt(i.qty)} ${i.unit}, ${money(i.price * i.qty)}`).join('\n') + '\nИтого: ' + money(total());
      msg.dispatchEvent(new Event('input', { bubbles: true }));
    }
    const ty = $('r-type');
    ty.value = 'Комплект по проекту';
    ty.dispatchEvent(new Event('input', { bubbles: true }));
    opener = null;
    closePanels(false);
    $('request').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
    setTimeout(() => $('r-name').focus({ preventScroll: true }), reduced ? 0 : 700);
  });

  // Карточка товара.
  function openCard(key) {
    const d = PARTS[key];
    if (!d) return;
    const body = $('cardBody');
    body.replaceChildren();
    body.append(el('p', 'cat', d.cat), el('h3', null, d.name), el('p', 'desc', d.desc));
    const tb = el('table', 'specs');
    const tbody = tb.createTBody();
    for (const [k, v] of d.specs) { const tr = tbody.insertRow(); tr.append(el('th', null, k), el('td', null, v)); }
    body.append(tb);
    if (d.info) {
      body.append(el('p', 'note', 'Изыскания входят в проект квартала и отдельно не продаются.'));
      const b = el('button', 'btn ghost', 'Открыть проект квартала');
      b.type = 'button';
      b.addEventListener('click', () => openCard('district'));
      body.append(b);
    } else {
      const step = d.unit === 'км' ? 0.1 : 1;
      const price = el('p', 'price');
      price.append(el('b', null, money(d.price)), el('span', null, ' за ' + d.unit));
      const lab = el('label', 'qlab', 'Количество');
      lab.htmlFor = 'c-qty';
      const inp = el('input');
      Object.assign(inp, { id: 'c-qty', type: 'number', min: String(step), step: String(step), value: String(d.qty), inputMode: 'decimal' });
      const sum = el('p', 'sum');
      const upd = () => { const q = Math.max(step, +inp.value || step); sum.textContent = 'Сумма: ' + money(d.price * q); };
      inp.addEventListener('input', upd);
      upd();
      const go = el('button', 'btn', 'Добавить в проект');
      go.type = 'button';
      go.addEventListener('click', () => add(key, d.name, d.price, Math.max(step, +(+inp.value || step).toFixed(2)), d.unit, step));
      const qrow = el('div', 'qrow');
      qrow.append(lab, inp);
      body.append(price, qrow, sum, go);
      if (key === 'server') {
        const b = el('button', 'btn ghost', 'Разобрать до винта');
        b.type = 'button';
        b.addEventListener('click', () => { opener = null; closePanels(false); jump(d.jump); });
        body.append(b);
      }
    }
    if (!card.hidden) { card.querySelector('.x').focus(); return; }
    openPanel(card);
  }

  // Кнопки на странице: открыть карточку, добавить в проект, перейти к точке пролёта.
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-card],[data-add],[data-jump]');
    if (!t) return;
    if (t.dataset.card) openCard(t.dataset.card);
    else if (t.dataset.add) { const d = PARTS[t.dataset.add]; add(t.dataset.add, d.name, d.price, 1, d.unit); }
    else if (t.dataset.jump) jump(+t.dataset.jump);
  });

  // ——— каталог ———
  const grid = $('catGrid');
  for (const c of CATS) {
    const a = el('article', 'cat-card' + (c.wide ? ' w' + c.wide : ''));
    a.innerHTML = ART[c.id] + `<h3>${esc(c.name)}</h3><p>${esc(c.text)}</p><p class="cnt">${esc(c.count)}</p>`;
    const b = el('button', 'btn ghost', 'Показать на модели');
    b.type = 'button';
    b.addEventListener('click', () => jump(c.jump));
    a.append(b);
    grid.append(a);
  }

  // ——— конструктор сметы ———
  const bn = $('b-n'), bf = $('b-floors'), ba = $('b-area'), design = $('b-design'), turnkey = $('b-turnkey');
  const curType = () => (document.querySelector('input[name="btype"]:checked') || { value: 'res' }).value;
  function calc() {
    const k = curType(), ty = TYPES[k], n = +bn.value, fl = +bf.value, ar = +ba.value, area = n * fl * ar;
    const rows = [];
    const row = (grp, name, qty, unit, sum) => rows.push({ grp, name, qty, unit, sum });
    if (ty.k > 0) {
      const conc = area * ty.k, reb = conc * 0.11, fac = 4 * Math.sqrt(ar) * fl * 3.3 * n * 0.8;
      row('Застройка', 'Бетон B25–B30', conc, 'м³', conc * RATES.concrete);
      row('Застройка', 'Арматура A500C', reb, 'т', reb * RATES.rebar);
      row('Застройка', 'Фасадные системы', fac, 'м²', fac * RATES.facade);
      row('Инженерия', 'Инженерные системы', area, 'м²', area * ty.eng);
    }
    const fib = n * 0.35 + 0.8;
    row('Сеть и оборудование', 'Оптический кабель 48 волокон', fib, 'км', fib * RATES.fiber);
    const ports = ty.port ? Math.ceil(area / ty.port) : 0;
    if (ports) row('Сеть и оборудование', 'Абонентские порты', ports, 'шт.', ports * RATES.port);
    const nodes = Math.max(1, Math.ceil(ports / 2000));
    row('Сеть и оборудование', 'Узлы агрегации', nodes, 'шт.', nodes * RATES.node);
    if (k === 'dc') { const racks = Math.ceil(area * 0.3 / 2.6); row('Сеть и оборудование', 'Серверные стойки с питанием', racks, 'шт.', racks * RATES.rack); }
    const cams = n * fl * 2;
    row('Сеть и оборудование', 'Камеры видеонаблюдения', cams, 'шт.', cams * RATES.camera);
    if (k === 'net') row('Услуги NLS', 'Подключение домов к сети NLS', n, 'дом', n * RATES.connect);
    const base = rows.reduce((s, r) => s + r.sum, 0);
    const eq = rows.filter(r => r.grp === 'Сеть и оборудование').reduce((s, r) => s + r.sum, 0);
    if (design.checked) row('Услуги NLS', 'Проектирование', 1, 'проект', base * RATES.design);
    if (turnkey.checked) row('Услуги NLS', 'Монтаж сетей и оборудования под ключ', 1, 'комплекс', eq * RATES.turnkey);
    return { k, ty, n, fl, ar, area, rows, sum: rows.reduce((s, r) => s + r.sum, 0) };
  }
  function plan(c) {
    const ph = [];
    let end = 0;
    const step = (name, w, overlap = 0) => { const st = Math.max(0, end - overlap); ph.push({ name, st, w }); end = Math.max(end, st + w); };
    step('Проект и смета', c.k === 'net' ? 3 : 6);
    if (c.ty.k > 0) {
      step('Нулевой цикл', 6 + c.n);
      step('Каркас', Math.ceil(c.fl * 1.1 + c.n * 1.5), 2);
      step('Фасад и инженерия', Math.ceil(c.fl * 0.8 + c.n), Math.ceil(c.fl * 0.5));
    }
    step(c.k === 'net' ? 'Прокладка оптики и узлы' : 'Сеть и узлы связи', 4 + Math.ceil(c.n * 0.6), c.k === 'net' ? 0 : 3);
    step('Пусконаладка', 3);
    return { ph, weeks: end };
  }
  function drawBom(c) {
    const tb = $('bom');
    tb.replaceChildren();
    let g = '';
    for (const r of c.rows) {
      if (r.grp !== g) { g = r.grp; const tr = tb.insertRow(); tr.className = 'g'; const td = tr.insertCell(); td.colSpan = 3; td.dataset.l = ''; td.textContent = g; }
      const tr = tb.insertRow();
      tr.insertCell().textContent = r.name;
      tr.insertCell().textContent = `${r.qty < 100 ? qfmt(r.qty) : fmt(r.qty)} ${r.unit}`;
      tr.insertCell().textContent = money(r.sum);
    }
  }
  function drawGantt(pl) {
    const g = $('gantt');
    g.replaceChildren();
    for (const p of pl.ph) {
      const row = el('div', 'g-row');
      const tr = el('div', 'g-track');
      const bar = el('i', 'g-bar');
      bar.style.left = (p.st / pl.weeks * 100).toFixed(2) + '%';
      bar.style.width = (p.w / pl.weeks * 100).toFixed(2) + '%';
      tr.append(bar);
      row.append(el('span', 'g-name', p.name), tr, el('span', 'g-w', `нед. ${p.st + 1}–${p.st + p.w}`));
      g.append(row);
    }
  }
  // Изометрическая схема объекта.
  function drawIso(c) {
    const svg = $('iso');
    const Wd = Math.max(260, svg.clientWidth || 560), Ht = Math.max(200, svg.clientHeight || 300);
    svg.setAttribute('viewBox', `0 0 ${Wd} ${Ht}`);
    svg.replaceChildren();
    const a = Math.sqrt(c.ar), h = c.fl * 3.3, gap = Math.max(14, a * 0.75);
    const cols = Math.ceil(Math.sqrt(c.n)), rows = Math.ceil(c.n / cols);
    const B = [];
    for (let i = 0; i < c.n; i++) B.push({ x: (i % cols) * (a + gap), z: Math.floor(i / cols) * (a + gap) });
    const sx = cols * (a + gap) - gap, sz = rows * (a + gap) - gap, m = gap * 0.6;
    const node = { x: -m - 14, z: sz + m + 6 };
    const P = (x, y, z) => [(x - z) * 0.866, (x + z) * 0.5 - y];
    const pts = [P(-m - 20, 0, -m), P(sx + m, 0, -m), P(sx + m, 0, sz + m + 20), P(-m - 20, 0, sz + m + 20), P(0, h, 0), P(sx, h, 0)];
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const k = Math.min((Wd - 32) / (maxX - minX), (Ht - 32) / (maxY - minY));
    const ox = (Wd - (maxX - minX) * k) / 2, oy = (Ht - (maxY - minY) * k) / 2;
    const T = (x, y, z) => { const [u, v] = P(x, y, z); return [(u - minX) * k + ox, (v - minY) * k + oy]; };
    const pt = ps => ps.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ');
    svg.append(sv('polygon', { points: pt([T(-m, 0, -m), T(sx + m, 0, -m), T(sx + m, 0, sz + m), T(-m, 0, sz + m)]), class: 'site' }));
    // Оптика от узла к домам — по земле, до зданий.
    const fpath = [];
    for (const b of B) {
      const ez = b.z + a + gap * 0.5;
      const p = [T(node.x + 5, 0, node.z - 5), T(node.x + 5, 0, Math.min(ez, sz + gap * 0.5)), T(b.x + a / 2, 0, Math.min(ez, sz + gap * 0.5)), T(b.x + a / 2, 0, b.z + a)];
      fpath.push('M' + p.map(q => q.map(v => v.toFixed(1)).join(' ')).join('L'));
    }
    svg.append(sv('path', { d: fpath.join(''), class: 'fib' }));
    const nb = [node.x, node.z, 10, 10];
    const cube = (x, z, w, d, hh, cls) => {
      svg.append(sv('polygon', { points: pt([T(x, 0, z + d), T(x + w, 0, z + d), T(x + w, hh, z + d), T(x, hh, z + d)]), class: cls + ' fl' }));
      svg.append(sv('polygon', { points: pt([T(x + w, 0, z), T(x + w, 0, z + d), T(x + w, hh, z + d), T(x + w, hh, z)]), class: cls + ' fr' }));
      svg.append(sv('polygon', { points: pt([T(x, hh, z), T(x + w, hh, z), T(x + w, hh, z + d), T(x, hh, z + d)]), class: cls + ' tp' }));
    };
    B.sort((p, q) => (p.x + p.z) - (q.x + q.z));
    for (const b of B) {
      cube(b.x, b.z, a, a, h, 'bd');
      const every = k * 3.3 < 3 ? Math.ceil(3 / (k * 3.3)) : 1;
      const fl = [];
      for (let f = every; f < c.fl; f += every) {
        const y = f * 3.3, p1 = T(b.x, y, b.z + a), p2 = T(b.x + a, y, b.z + a), p3 = T(b.x + a, y, b.z);
        fl.push(`M${p1[0].toFixed(1)} ${p1[1].toFixed(1)}L${p2[0].toFixed(1)} ${p2[1].toFixed(1)}L${p3[0].toFixed(1)} ${p3[1].toFixed(1)}`);
      }
      if (fl.length) svg.append(sv('path', { d: fl.join(''), class: 'flr' }));
      if (c.k === 'dc') {
        const r = [];
        for (let i = 1; i < 6; i++) { const z = b.z + a * i / 6, p1 = T(b.x + a * 0.1, h, z), p2 = T(b.x + a * 0.9, h, z); r.push(`M${p1[0].toFixed(1)} ${p1[1].toFixed(1)}L${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`); }
        svg.append(sv('path', { d: r.join(''), class: 'flr' }));
      }
    }
    cube(nb[0], nb[1], nb[2], nb[3], 8, 'nd');
    const m0 = T(node.x, 0, node.z + 5), m1 = T(node.x - 60, 0, node.z + 5);
    svg.append(sv('path', { d: `M${m0[0].toFixed(1)} ${m0[1].toFixed(1)}L${m1[0].toFixed(1)} ${m1[1].toFixed(1)}`, class: 'mag' }));
  }
  function update() {
    const c = calc(), pl = plan(c);
    $('o-n').textContent = c.n;
    $('o-floors').textContent = c.fl;
    $('o-area').textContent = fmt(c.ar);
    $('bTotal').textContent = short(c.sum);
    $('bWeeks').textContent = `${pl.weeks} ${plural(pl.weeks, ['неделя', 'недели', 'недель'])}`;
    $('bArea').textContent = c.ty.k > 0 || c.k === 'net' ? fmt(c.area) + ' м²' : '';
    drawBom(c); drawGantt(pl); drawIso(c);
  }
  document.querySelectorAll('input[name="btype"]').forEach(r => r.addEventListener('change', e => {
    if (e.isTrusted) { const t = TYPES[curType()]; bn.value = t.n; bf.value = t.floors; ba.value = t.area; }
    update();
  }));
  for (const i of [bn, bf, ba, design, turnkey]) i.addEventListener('input', update);
  $('bAdd').addEventListener('click', () => {
    const c = calc();
    const id = ['est', c.k, c.n, c.fl, c.ar, design.checked ? 'd' : '', turnkey.checked ? 't' : ''].join('-');
    add(id, `Смета: ${c.ty.name}, ${c.n} × ${c.fl} эт. × ${fmt(c.ar)} м²`, Math.round(c.sum), 1, 'смета');
  });
  if ('ResizeObserver' in window) new ResizeObserver(() => drawIso(calc())).observe($('iso'));
  update();

  // ——— заявка ———
  const form = $('req');
  form.addEventListener('submit', e => {
    e.preventDefault();
    if (!form.checkValidity()) { form.reportValidity(); return; }
    $('r-note').textContent = 'Это концепт: заявка никуда не отправлена. В рабочей версии её получит менеджер NLS и свяжется с вами в течение рабочего дня.';
    toast('Заявка оформлена — демо-режим');
    form.reset();
    for (const f of form.elements) if (f.id) f.dispatchEvent(new Event('input', { bubbles: true }));
  });

  renderCart();
  return { openCard, add, toast };
}
