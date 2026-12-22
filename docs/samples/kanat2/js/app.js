/* Интерфейс концепта: проект (корзина), карточки на карте, конструктор района, шаги разборки, каталог, услуги, заявка.
   Работает и без WebGL: 3D-модули подключаются к этим функциям, если доступны. */
(() => {
  'use strict';
  const D = window.D;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const nf = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 });
  const fmt = (n) => nf.format(Math.round(n));
  const money = (n) => fmt(n) + '\u00a0₸';
  const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const plural = (n, one, few, many) => { const a = Math.abs(n) % 100, b = a % 10; return a > 10 && a < 20 ? many : b > 1 && b < 5 ? few : b === 1 ? one : many; };
  // количество с единицей и цена «за единицу» по правилам русского языка
  const UNITS = { 'порт': ['порт', 'порта', 'портов'], 'камера': ['камера', 'камеры', 'камер'], 'дом': ['дом', 'дома', 'домов'], 'проект': ['проект', 'проекта', 'проектов'], 'месяц': ['месяц', 'месяца', 'месяцев'] };
  const qu = (q, u) => fmt(q) + '\u00a0' + (UNITS[u] ? plural(q, UNITS[u][0], UNITS[u][1], UNITS[u][2]) : u);
  const per = (u) => 'за\u00a0' + (u === 'камера' ? 'камеру' : u);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const has3d = !!(window.K && K.ok);
  document.documentElement.classList.toggle('no3d', !has3d);

  const UI = (window.UI = { state: {}, bus: {} });
  UI.on = (ev, fn) => { (UI.bus[ev] = UI.bus[ev] || []).push(fn); };
  UI.emit = (ev, d) => { (UI.bus[ev] || []).forEach((fn) => { try { fn(d); } catch (e) { console.error(e); } }); };
  const catName = {};
  D.cats.forEach((c) => { catName[c.id] = c.name; });

  // ---------- шапка и меню ----------
  const burger = $('#burger'), nav = $('#nav');
  burger.addEventListener('click', () => { const open = burger.getAttribute('aria-expanded') !== 'true'; burger.setAttribute('aria-expanded', String(open)); nav.classList.toggle('open', open); });
  nav.addEventListener('click', (e) => { if (e.target.closest('a')) { burger.setAttribute('aria-expanded', 'false'); nav.classList.remove('open'); } });
  const links = $$('#nav a');
  if ('IntersectionObserver' in window) {
    const navObserver = new IntersectionObserver((list) => {
      list.forEach((en) => { if (en.isIntersecting) links.forEach((a) => a.toggleAttribute('aria-current', a.getAttribute('href') === '#' + en.target.id)); });
    }, { rootMargin: '-45% 0px -50% 0px' });
    $$('main > section[id]').forEach((s) => navObserver.observe(s));
  }

  // ---------- уведомление ----------
  const toastEl = $('#toast');
  let toastT = 0;
  const toast = (msg) => { toastEl.textContent = msg; toastEl.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('on'), 2800); };
  UI.toast = toast;

  // ---------- проект (корзина) ----------
  const KEY = 'nlsB.project';
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } };
  let proj = load();
  if (!proj || !Array.isArray(proj.items)) proj = { items: [], notes: [] };
  proj.items = proj.items.filter((it) => it && D.byId[it.id] && it.qty > 0 && typeof it.price === 'number');
  proj.notes = Array.isArray(proj.notes) ? proj.notes.filter((n) => typeof n === 'string') : [];
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(proj)); } catch (e) { /* без хранилища проект живёт до перезагрузки */ } renderProject(); };
  const keyOf = (l) => l.id + (l.price !== D.byId[l.id].price ? '@' + l.price : '');
  const addLine = (l) => {
    if (!l) return;
    const k = keyOf(l), it = proj.items.find((x) => x.key === k);
    if (it) it.qty += l.qty; else proj.items.push({ key: k, id: l.id, qty: l.qty, price: l.price });
  };
  const total = () => proj.items.reduce((s, it) => s + it.price * it.qty, 0);
  const projBtn = $('#projBtn');
  const bump = () => { if (reduced) return; projBtn.classList.remove('bump'); void projBtn.offsetWidth; projBtn.classList.add('bump'); };
  UI.add = (id, qty) => {
    const l = D.line(id, qty || 1);
    if (!l) return;
    addLine(l); save(); bump();
    toast('В проекте: ' + l.name + (l.qty > 1 ? ', ' + qu(l.qty, l.unit) : ''));
  };
  UI.addLines = (lines, msg, note) => {
    lines.filter(Boolean).forEach(addLine);
    if (note) { proj.notes = proj.notes.filter((n) => n !== note); proj.notes.push(note); }
    save(); bump(); toast(msg);
  };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-add]');
    if (!b) return;
    UI.add(b.dataset.add, Number(b.dataset.qty) || 1);
  });

  const drawer = $('#drawer'), scrim = $('#scrim');
  let lastFocus = null;
  const openDrawer = () => { lastFocus = document.activeElement; drawer.hidden = false; scrim.hidden = false; document.body.classList.add('lock'); projBtn.setAttribute('aria-expanded', 'true'); $('#drawerClose').focus(); };
  const closeDrawer = () => { drawer.hidden = true; scrim.hidden = true; document.body.classList.remove('lock'); projBtn.setAttribute('aria-expanded', 'false'); if (lastFocus && lastFocus.focus) lastFocus.focus(); };
  projBtn.addEventListener('click', openDrawer);
  $('#drawerClose').addEventListener('click', closeDrawer);
  scrim.addEventListener('click', closeDrawer);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !drawer.hidden) closeDrawer(); });
  $('#drawerGo').addEventListener('click', () => { closeDrawer(); $('#request').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' }); setTimeout(() => $('#rqName').focus({ preventScroll: true }), reduced ? 0 : 600); });
  $('#drawerClear').addEventListener('click', () => { proj = { items: [], notes: [] }; save(); toast('Проект очищен'); });
  $('#drawerList').addEventListener('click', (e) => {
    const li = e.target.closest('[data-key]');
    if (!li) return;
    const it = proj.items.find((x) => x.key === li.dataset.key);
    if (!it) return;
    const step = D.byId[it.id].step || 1;
    if (e.target.closest('[data-del]')) proj.items = proj.items.filter((x) => x !== it);
    else if (e.target.closest('[data-q]')) { it.qty += Number(e.target.closest('[data-q]').dataset.q) * step; if (it.qty <= 0) proj.items = proj.items.filter((x) => x !== it); }
    else return;
    save();
  });
  function renderProject() {
    const n = proj.items.length, sum = total();
    $('#projCount').textContent = n;
    $('#projSum').textContent = n ? money(sum) : 'пусто';
    $('#drawerList').innerHTML = proj.items.map((it) => {
      const p = D.byId[it.id];
      return '<li class="pl" data-key="' + esc(it.key) + '"><div class="pl-main"><b>' + esc(p.name) + '</b><span>' + money(it.price) + ' ' + esc(per(p.unit)) + '</span></div>' +
        '<div class="qty"><button type="button" data-q="-1" aria-label="Меньше: ' + esc(p.name) + '">−</button><output>' + fmt(it.qty) + '</output><button type="button" data-q="1" aria-label="Больше: ' + esc(p.name) + '">+</button></div>' +
        '<p class="pl-sum">' + money(it.price * it.qty) + '</p><button type="button" class="pl-del" data-del aria-label="Убрать: ' + esc(p.name) + '">×</button></li>';
    }).join('');
    $('#drawerNotes').innerHTML = proj.notes.map((t) => '<li>' + esc(t) + '</li>').join('');
    $('#drawerEmpty').hidden = n > 0;
    $('#drawerTotal').textContent = money(sum);
    $('#drawerGo').disabled = !n;
    renderReqSummary();
  }

  // ---------- значки услуг: в карточке шага макета и в разделе услуг ----------
  const ICON = {
    plan: '<path d="M4 20V8l8-4 8 4v12"/><path d="M9 20v-6h6v6"/><path d="M4 12h16"/>',
    tools: '<path d="M14 6a4 4 0 0 1 4.9 4.9L21 13l-3 3-2.1-2.1A4 4 0 0 1 11 9z"/><path d="M11 13l-7 7"/>',
    camera: '<rect x="3" y="7" width="13" height="8" rx="2"/><path d="M16 10l5-3v8l-5-3"/><path d="M8 15v4h4"/>',
    wifi: '<path d="M2 9a15 15 0 0 1 20 0"/><path d="M5.5 12.5a10 10 0 0 1 13 0"/><path d="M9 16a5 5 0 0 1 6 0"/><circle cx="12" cy="19" r="1"/>',
    server: '<rect x="3" y="4" width="18" height="7" rx="1.5"/><rect x="3" y="13" width="18" height="7" rx="1.5"/><path d="M7 7.5h.01M7 16.5h.01"/>',
    shield: '<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  };
  const svcIcon = {};
  D.services.forEach((s) => { svcIcon[s.id] = '<svg viewBox="0 0 24 24" aria-hidden="true">' + (ICON[s.icon] || ICON.tools) + '</svg>'; });

  // ---------- первый экран: стройка района по прокрутке ----------
  // Позиция истории T: 0 — вступление, 1…10 — этапы стройки. Её в каждом кадре читает макет района (city.js).
  const TOUR = D.tour, NCH = TOUR.length - 1;
  const story = $('#city'), flow = $('#storyFlow'), chapsEl = $('#storyChapters');
  const railDots = $('#railDots'), railFill = $('#railFill'), railMonth = $('#railMonth'), railStage = $('#railStage'), playBtn = $('#storyPlay');
  const tourLines = (s) => s.items.map(([id, q]) => D.line(id, q)).filter(Boolean);
  const sumOf = (lines) => lines.reduce((a, l) => a + l.sum, 0);
  const posWord = (n) => n + ' ' + plural(n, 'позиция', 'позиции', 'позиций');
  const monthWord = (s) => {
    if (s.id === 'done') return 'месяц ' + Math.ceil(s.span[1]) + ' и дальше';
    const [a, b] = s.span;
    if (b <= 0) return 'до начала стройки';
    const m1 = Math.floor(a) + 1, m2 = Math.ceil(b);
    return m1 === m2 ? 'месяц ' + m1 + ' стройки' : 'месяцы ' + m1 + '–' + m2 + ' стройки';
  };
  const pic = (p) => {
    if (p.service) return svcIcon[p.id];
    const src = p.model && (window.THUMBS || {})[p.model];
    return '<img alt="" data-model="' + esc(p.model) + '"' + (src ? ' src="' + src + '"' : '') + '>';
  };
  // карточка этапа: когда, сколько длятся работы NLS, что делаем, что получает застройщик, что ставим и сколько стоит
  const chapHTML = (s, i) => {
    const lines = tourLines(s), n = lines.length;
    const pics = lines.slice(0, 5).map((l) => '<span class="ki">' + pic(D.byId[l.id]) + '</span>').join('') + (n > 5 ? '<span class="ck-more">+' + (n - 5) + '</span>' : '');
    return '<article class="chap" id="ch-' + s.id + '" data-i="' + i + '" aria-labelledby="chh-' + s.id + '"><div class="chap-card glass">' +
      '<h2 id="chh-' + s.id + '">' + esc(s.title) + '</h2>' +
      '<dl class="chap-facts"><div><dt>Когда</dt><dd>' + esc(s.when) + '<small>' + esc(monthWord(s)) + '</small></dd></div><div><dt>Срок работ NLS</dt><dd>' + esc(s.dur) + '</dd></div></dl>' +
      '<p class="chap-text">' + esc(s.text) + '</p>' +
      '<div class="chap-gets"><h3>Что вы получаете</h3><p>' + esc(s.gets) + '</p></div>' +
      '<details class="chap-kit"><summary><span class="ck-t">Что ставим<small>' + posWord(n) + '</small></span><span class="ck-pics" aria-hidden="true">' + pics + '</span></summary>' +
      '<ul class="kit kit-img">' + lines.map((l) => '<li><span class="ki">' + pic(D.byId[l.id]) + '</span><span class="kn">' + esc(l.name) + '<small>' + esc(qu(l.qty, l.unit)) + '</small></span><b>' + money(l.sum) + '</b></li>').join('') + '</ul>' +
      (s.cat ? '<a class="hc-link" href="#catalog" data-cat-go="' + s.cat + '">' + esc(catName[s.cat]) + ' в каталоге</a>' : '') + '</details>' +
      '<div class="chap-foot"><span class="chap-price">' + money(sumOf(lines)) + '</span><button type="button" class="btn btn-mint" data-tour-add="' + i + '">Добавить в проект</button></div>' +
      '</div></article>';
  };
  // итог: график работ NLS по месяцам стройки и весь район одной кнопкой
  const [M0, M1] = D.months, pc = (m) => (((m - M0) / (M1 - M0)) * 100).toFixed(2) + '%';
  const allLines = (() => {
    const q = {};
    TOUR.forEach((s) => s.items.forEach(([id, n]) => { q[id] = (q[id] || 0) + n; }));
    return Object.keys(q).map((id) => D.line(id, q[id])).filter(Boolean);
  })();
  const ganttHTML = '<article class="chap chap-sum" id="ch-sum" aria-labelledby="chh-sum"><div class="chap-card glass">' +
    '<h2 id="chh-sum">График работ NLS по месяцам стройки</h2>' +
    '<p class="chap-text">Работы NLS встроены в график стройки: каждый этап идёт, когда для него готов объект. Сроки примерные, точный график собираем по генплану и графику застройщика.</p>' +
    '<ol class="gantt">' + TOUR.slice(1).map((s) => '<li><span class="g-n">' + esc(s.pill) + '<small>' + esc(s.dur) + '</small></span><span class="g-bar" aria-hidden="true"><i style="left:' + pc(s.span[0]) + ';width:max(6px,' + pc(M0 + s.span[1] - s.span[0]) + ')"></i></span><span class="sr">, ' + esc(monthWord(s)) + '</span></li>').join('') + '</ol>' +
    '<div class="g-axis" aria-hidden="true">' + [-2, 0, 4, 8, 12, 16].map((m) => '<span style="left:' + pc(m) + '">' + (m < 0 ? '−' + -m : m) + '</span>').join('') + '</div>' +
    '<p class="g-cap">Месяцы от начала стройки</p>' +
    '<div class="chap-foot"><span class="chap-price">' + money(sumOf(allLines)) + '<small>весь район, ' + posWord(allLines.length) + '</small></span><button type="button" class="btn btn-mint" data-tour-all>Весь район в проект</button></div>' +
    '<a class="btn btn-ghost btn-wide" href="#build">Собрать свой район в конструкторе</a>' +
    '</div></article>';
  chapsEl.innerHTML = TOUR.slice(1).map((s, j) => chapHTML(s, j + 1)).join('') + ganttHTML;
  railDots.innerHTML = TOUR.slice(1).map((s, j) => '<li><button type="button" data-go="' + (j + 1) + '" aria-label="' + esc(s.pill + ': ' + s.when.toLowerCase()) + '" title="' + esc(s.pill) + '"><i></i></button></li>').join('');
  $('#storyCue').textContent = matchMedia('(pointer: coarse)').matches ? 'Листайте вниз' : 'Прокрутите колесом мыши';

  // где на странице стоит каждый этап. На широком экране карточка этапа стоит по центру справа от макета.
  // На узком экране макет занимает верхнюю половину, карточка читается в нижней и уходит под край макета;
  // пока длинная карточка листается (от A до B), макет держит этап и не уезжает к следующему.
  const sideMQ = matchMedia('(min-width: 1000px) and (orientation: landscape)');
  const READ = 0.55, CUT = 0.5;
  const stageEl = $('#cityStage');
  let A = [0], B = [0], measQ = 0, clipEls = [], clipped = false;
  const measure = () => {
    measQ = 0;
    const vh = innerHeight, y0 = scrollY, side = sideMQ.matches;
    const hdr = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hdr')) || 68;
    const s0 = Math.max(0, story.getBoundingClientRect().top + y0);
    A = [s0]; B = [s0];
    $$('#storyChapters .chap[data-i]').forEach((el) => {
      const r = el.querySelector('.chap-card').getBoundingClientRect(), top = r.top + y0;
      let a = side ? top + r.height / 2 - (vh + hdr) / 2 : top - vh * READ;
      a = Math.max(a, B[B.length - 1] + 40);
      A.push(a);
      B.push(side ? a : Math.max(a, top + r.height + 24 - vh));
    });
    clipEls = [flow.querySelector('.story-intro')].concat($$('#storyChapters .chap-card'));
    dispatchEvent(new Event('storylayout'));
    syncRail();
  };
  const remeasure = () => { if (!measQ) measQ = requestAnimationFrame(measure); };
  const tAt = (y) => {
    if (y <= A[0]) return 0;
    for (let k = 0; k < A.length - 1; k++) {
      if (y <= B[k]) return k;
      if (y < A[k + 1]) return k + (y - B[k]) / (A[k + 1] - B[k]);
    }
    return A.length - 1;
  };
  UI.storyT = () => tAt(scrollY);
  UI.storyGo = (i) => {
    stopPlay();
    const k = Math.max(0, Math.min(NCH, i));
    scrollTo({ top: A[k] + (k ? 1 : 0), behavior: reduced ? 'auto' : 'smooth' });
  };
  // узкий экран: часть вступления и карточек выше края макета скрыта и не перехватывает касания макета
  const clipFlow = () => {
    if (sideMQ.matches) {
      if (clipped) { clipEls.forEach((el) => { el.style.removeProperty('--cut'); el._cut = null; }); clipped = false; }
      return;
    }
    clipped = true;
    const st = stageEl.getBoundingClientRect(), cut = st.top + st.height * CUT, vh = innerHeight;
    clipEls.forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.bottom < -80 || r.top > vh + 80) return;
      const c = Math.round(Math.max(-60, Math.min(r.height + 60, cut - r.top)));
      if (el._cut !== c) { el._cut = c; el.style.setProperty('--cut', c + 'px'); }
    });
  };
  UI.cityReady = () => story.classList.add('ready');

  // шкала этапов: месяц стройки, этап, пройденная часть
  let railQ = 0, curK = -1, curMonth = '';
  function syncRail() {
    railQ = 0;
    clipFlow();
    const T = UI.storyT(), k = Math.round(T), M = D.monthAt(T);
    railFill.style.transform = 'scaleX(' + Math.max(0, (T - 1) / (NCH - 1)).toFixed(4) + ')';
    story.style.setProperty('--t', Math.min(1, T).toFixed(3));
    const mw = T < 0.5 ? 'Район целиком' : M <= 0 ? 'До начала стройки' : 'Месяц ' + Math.min(M1, Math.floor(M) + 1) + ' стройки';
    if (mw !== curMonth) { curMonth = mw; railMonth.textContent = mw; }
    if (k === curK) return;
    curK = k;
    $$('#storyChapters .chap[data-i]').forEach((el) => el.classList.toggle('is-on', Number(el.dataset.i) === k));
    railDots.querySelectorAll('button').forEach((b) => {
      const i = Number(b.dataset.go);
      b.classList.toggle('done', i < k);
      if (i === k) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
    });
    railStage.textContent = k ? TOUR[k].pill : 'Листайте, чтобы начать';
  }
  addEventListener('scroll', () => { if (!railQ) railQ = requestAnimationFrame(syncRail); }, { passive: true });
  addEventListener('resize', remeasure);
  if ('ResizeObserver' in window) new ResizeObserver(remeasure).observe(flow);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(remeasure);
  measure();

  // показ стройки: страница сама листается от этапа к этапу; колесо, касание, клавиша или щелчок останавливают показ
  let play = null;
  const inOut = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
  const setPlayUI = (on) => {
    const t = on ? 'Остановить показ' : 'Смотреть стройку';
    playBtn.classList.toggle('playing', on);
    playBtn.setAttribute('aria-label', t);
    playBtn.title = t;
  };
  function stopPlay() {
    if (!play) return;
    cancelAnimationFrame(play.raf);
    play = null;
    document.documentElement.style.removeProperty('scroll-behavior');
    setPlayUI(false);
  }
  const startPlay = () => {
    stopPlay();
    measure();
    document.documentElement.style.scrollBehavior = 'auto';
    if (UI.storyT() > NCH - 0.05) scrollTo(0, A[0]);
    // переезд к этапу 3 с, затем пауза; длинную карточку на узком экране показ медленно пролистывает до конца
    const TRAVEL = reduced ? 0 : 3000, HOLD = reduced ? 4500 : 2600, PAUSE = 900, READ_MS = 4;
    const p = (play = { k: Math.min(NCH - 1, Math.floor(UI.storyT() + 0.02)), y0: scrollY, t0: performance.now(), hold: false, raf: 0 });
    setPlayUI(true);
    const step = (now) => {
      if (play !== p) return;
      p.raf = requestAnimationFrame(step);
      const el = now - p.t0;
      if (!p.hold) {
        const u = TRAVEL ? Math.min(1, el / TRAVEL) : 1;
        scrollTo(0, p.y0 + (A[p.k + 1] - p.y0) * inOut(u));
        if (u >= 1) { p.k++; p.hold = true; p.t0 = now; }
      } else {
        const span = reduced ? 0 : B[p.k] - A[p.k];
        if (span > 0) scrollTo(0, A[p.k] + span * Math.min(1, Math.max(0, (el - PAUSE) / (span * READ_MS))));
        if (el > HOLD + span * READ_MS) {
          if (p.k >= NCH) { stopPlay(); return; }
          p.hold = false; p.t0 = now; p.y0 = scrollY;
        }
      }
    };
    p.raf = requestAnimationFrame(step);
  };
  const userStop = (e) => {
    if (!play) return;
    const own = e.target && e.target.closest && e.target.closest('#storyPlay, #storyStart');
    if (own && (e.type === 'pointerdown' || e.key === 'Enter' || e.key === ' ')) return;
    stopPlay();
  };
  ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach((t) => addEventListener(t, userStop, { passive: true, capture: true }));
  playBtn.addEventListener('click', () => (play ? stopPlay() : startPlay()));
  $('#storyStart').addEventListener('click', startPlay);
  railDots.addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (b) UI.storyGo(Number(b.dataset.go)); });
  chapsEl.addEventListener('click', (e) => {
    const add = e.target.closest('[data-tour-add]');
    if (add) {
      const s = TOUR[Number(add.dataset.tourAdd)], lines = tourLines(s);
      UI.addLines(lines, 'В проекте: ' + s.pill + ', ' + posWord(lines.length), 'Макет района, этап «' + s.pill + '»');
      return;
    }
    if (e.target.closest('[data-tour-all]')) { UI.addLines(allLines, 'Весь район в проекте: ' + posWord(allLines.length), 'Макет района: все этапы стройки'); return; }
    const cg = e.target.closest('[data-cat-go]');
    if (cg) setCat(cg.dataset.catGo);
  });
  setPlayUI(false);

  // ---------- конструктор района ----------
  const bp = (UI.state.district = { type: 'res', b: 6, f: 12, a: 6, video: true, intercom: true, wifi: false, server: false });
  const inB = $('#inB'), inF = $('#inF'), inA = $('#inA');
  const setRanges = () => {
    const t = D.TYPES[bp.type];
    inB.min = 1; inB.max = t.maxB; inB.value = bp.b;
    inF.min = t.minF; inF.max = t.maxF; inF.value = bp.f;
    inA.value = bp.a;
    $('#rowA').hidden = bp.type === 'cot';
    $('#lblA').textContent = t.per || 'Квартир на этаже';
  };
  let emitQ = 0;
  const emit = () => { if (emitQ) return; emitQ = requestAnimationFrame(() => { emitQ = 0; UI.emit('district', Object.assign({}, bp)); }); };
  $$('input[name="btype"]').forEach((r) => r.addEventListener('change', () => {
    if (!r.checked) return;
    bp.type = r.value;
    Object.assign(bp, D.TYPES[bp.type].def);
    setRanges(); renderBuild(); emit();
  }));
  [[inB, 'b'], [inF, 'f'], [inA, 'a']].forEach(([el, k]) => el.addEventListener('input', () => { bp[k] = Number(el.value); renderBuild(); emit(); }));
  [['#tgVideo', 'video'], ['#tgIntercom', 'intercom'], ['#tgWifi', 'wifi'], ['#tgServer', 'server']].forEach(([s, k]) => { const el = $(s); el.checked = bp[k]; el.addEventListener('change', () => { bp[k] = el.checked; renderBuild(); emit(); }); });
  let lastBom = null;
  function renderBuild() {
    const r = (lastBom = D.bom(bp)), t = D.TYPES[bp.type], L = r.L;
    $('#oB').textContent = L.b; $('#oF').textContent = L.f; $('#oA').textContent = bp.a;
    [inB, inF, inA].forEach((el) => el.style.setProperty('--p', ((el.value - el.min) / (el.max - el.min || 1)) * 100 + '%'));
    const unitsWord = bp.type === 'cot' ? plural(r.units, 'дом', 'дома', 'домов') : bp.type === 'biz' ? plural(r.units, 'офис', 'офиса', 'офисов') : plural(r.units, 'квартира', 'квартиры', 'квартир');
    const chip = L.b + ' ' + plural(L.b, 'дом', 'дома', 'домов') + ' · ' + L.f + ' ' + plural(L.f, 'этаж', 'этажа', 'этажей') + (bp.type === 'cot' ? '' : ' · ' + fmt(r.units) + ' ' + unitsWord);
    $('#bldChip').textContent = t.name + ': ' + chip;
    $('#bldTotal').textContent = money(r.total);
    $('#bldSplit').textContent = 'оборудование и материалы ' + money(r.equip) + ', работы NLS ' + money(r.works);
    const facts = [
      ['Срок', r.weeks + ' ' + plural(r.weeks, 'неделя', 'недели', 'недель')],
      ['Оптика', nf.format(Math.round(r.fiberM / 100) / 10) + ' км'],
      ['PON-портов', fmt(r.ports)],
      [bp.type === 'cot' ? 'Домов' : 'Абонентов', fmt(r.units)],
      ['Камер', r.cams ? fmt(r.cams) : 'нет'],
    ];
    $('#bldFacts').innerHTML = facts.map(([k, v]) => '<div><dt>' + k + '</dt><dd>' + v + '</dd></div>').join('');
    let acc = 0;
    $('#bldStages').innerHTML = r.stages.map(([name, frac]) => {
      const o = acc, w0 = Math.round(acc * r.weeks) + 1; acc += frac; const w1 = Math.max(w0, Math.round(acc * r.weeks));
      return '<li style="--o:' + (o * 100).toFixed(1) + '%;--w:' + (frac * 100).toFixed(1) + '%"><span class="sb"></span><b>' + name + '</b><small>' + (w0 === w1 ? w0 + '-я неделя' : 'недели ' + w0 + '–' + w1) + '</small></li>';
    }).join('');
    $('#bom').innerHTML = r.groups.map((g) => '<section class="bom-g"><h4><span>' + esc(g.name) + '</span><b>' + money(g.sum) + '</b></h4><ul>' +
      g.lines.map((l) => '<li><span class="n">' + esc(l.name) + '</span><span class="q">' + esc(qu(l.qty, l.unit)) + '</span><span class="s">' + money(l.sum) + '</span></li>').join('') + '</ul></section>').join('');
    $('#bldAdd').textContent = 'Добавить проект района в заявку · ' + money(r.total);
  }
  $('#bldAdd').addEventListener('click', () => {
    if (!lastBom) return;
    const lines = lastBom.groups.flatMap((g) => g.lines);
    UI.addLines(lines, 'Проект района добавлен: ' + lines.length + ' позиций', 'Проект района: ' + $('#bldChip').textContent + ', срок ' + lastBom.weeks + ' нед.');
  });
  setRanges();
  renderBuild();

  // ---------- разборка сервера ----------
  const steps = D.steps;
  $('#tdPills').innerHTML = steps.map((s, i) => '<button type="button" class="pill" data-step="' + i + '" aria-pressed="false">' + (i + 1) + '. ' + esc(s.short) + '</button>').join('');
  $('#tdPills').addEventListener('click', (e) => { const b = e.target.closest('[data-step]'); if (b && window.TD) TD.go(Number(b.dataset.step)); });
  $('#tdPrev').addEventListener('click', () => window.TD && TD.step(-1));
  $('#tdNext').addEventListener('click', () => window.TD && TD.step(1));
  $$('[data-td-mode]').forEach((b) => b.addEventListener('click', () => window.TD && TD.mode(b.dataset.tdMode)));
  const srv = D.byId.srv2u;
  const stepLines = (i) => steps[i].parts.map(([id, q]) => D.line(id, q)).filter(Boolean);
  let curStep = -1;
  UI.setStep = (i) => {
    curStep = i;
    $$('#tdPills .pill').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.step) === i)));
    const pills = $('#tdPills'), act = pills.querySelector('[aria-pressed="true"]');
    if (act && pills.scrollWidth > pills.clientWidth) pills.scrollTo({ left: act.offsetLeft - (pills.clientWidth - act.offsetWidth) / 2, behavior: reduced ? 'auto' : 'smooth' });
    $('#tdPrev').disabled = i < 0;
    $('#tdNext').disabled = i >= steps.length - 1;
    const card = $('#tdCard');
    if (i < 0) {
      card.innerHTML = '<p class="td-k">Сервер в сборе · 2U</p><h3>' + esc(srv.name) + '</h3><p>' + esc(srv.spec) + '. Девять шагов разборки: от винтов крышки до материнской платы.</p>' +
        '<p class="td-hint">' + ($('#teardown').classList.contains('pinned') ? 'Прокрутите страницу вниз, сервер начнёт разбираться.' : 'Нажмите «Дальше», чтобы снять первую деталь.') + '</p>' +
        '<div class="td-row"><span class="td-price">' + money(srv.price) + '</span><button type="button" class="btn btn-mint" data-add="srv2u">Сервер в проект</button></div>';
      return;
    }
    const s = steps[i], lines = stepLines(i), sum = lines.reduce((a, l) => a + l.sum, 0);
    card.innerHTML = '<p class="td-k">Шаг ' + (i + 1) + ' из ' + steps.length + '</p><h3>' + esc(s.title) + '</h3><p>' + esc(s.text) + '</p>' +
      '<ul class="kit">' + lines.map((l) => '<li><span>' + esc(l.name) + '</span><span>' + fmt(l.qty) + ' × ' + money(l.price) + '</span><b>' + money(l.sum) + '</b></li>').join('') + '</ul>' +
      '<div class="td-row"><span class="td-price">' + money(sum) + '</span><button type="button" class="btn btn-mint" data-step-add="' + i + '">Детали шага в проект</button></div>';
  };
  $('#tdCard').addEventListener('click', (e) => {
    const b = e.target.closest('[data-step-add]');
    if (!b) return;
    const i = Number(b.dataset.stepAdd);
    UI.addLines(stepLines(i), 'Детали шага «' + steps[i].title + '» в проекте');
  });
  if (curStep === -1) UI.setStep(-1);
  const parts = D.serverParts(), partsSum = parts.reduce((s, l) => s + l.sum, 0);
  $('#tdTable').innerHTML = '<thead><tr><th>Шаг</th><th>Деталь</th><th class="r">Кол-во</th><th class="r">Цена</th><th class="r">Сумма</th></tr></thead><tbody>' +
    parts.map((l) => '<tr><td>' + esc(l.step) + '</td><td><b>' + esc(l.name) + '</b><small>' + esc(l.spec) + '</small></td><td class="r">' + fmt(l.qty) + '</td><td class="r">' + money(l.price) + '</td><td class="r">' + money(l.sum) + '</td></tr>').join('') +
    '</tbody><tfoot><tr><td colspan="4">Все детали по отдельности</td><td class="r">' + money(partsSum) + '</td></tr></tfoot>';
  $('#tdSave').textContent = 'Сервер в сборе дешевле деталей на ' + money(partsSum - srv.price) + '.';
  $('#tdAddAll').textContent = 'Все детали в проект · ' + money(partsSum);
  $('#tdAddAll').addEventListener('click', () => UI.addLines(parts.map((l) => D.line(l.id, l.qty)), 'Все детали сервера в проекте'));
  $('#tdBuy').textContent = 'Сервер в сборе · ' + money(srv.price);

  // ---------- каталог ----------
  let cat = 'all', q = '';
  const visible = D.products.filter((p) => !p.hidden);
  const chips = $('#catChips');
  chips.innerHTML = D.cats.map((c) => '<button type="button" class="chip" data-cat="' + c.id + '" aria-pressed="' + (c.id === cat) + '">' + esc(c.name) + ' <span>' + (c.id === 'all' ? visible.length : visible.filter((p) => p.cat === c.id).length) + '</span></button>').join('');
  const setCat = (c) => { cat = c; $$('#catChips .chip').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cat === cat))); renderCatalog(); };
  chips.addEventListener('click', (e) => { const b = e.target.closest('[data-cat]'); if (b) setCat(b.dataset.cat); });
  $('#catSearch').addEventListener('input', (e) => { q = e.target.value.trim().toLowerCase(); renderCatalog(); });
  const thumbs = () => window.THUMBS || {};
  function renderCatalog() {
    const items = visible.filter((p) => (cat === 'all' || p.cat === cat) && (!q || (p.name + ' ' + p.spec).toLowerCase().includes(q)));
    $('#catGrid').innerHTML = items.map((p) => {
      const src = thumbs()[p.model];
      return '<article class="card"><div class="thumb"><img alt="" data-model="' + p.model + '"' + (src ? ' src="' + src + '"' : '') + '></div><div class="cb">' +
        '<p class="cat-n">' + esc(catName[p.cat]) + '</p><h3>' + esc(p.name) + '</h3><p class="spec">' + esc(p.spec) + '</p>' +
        '<div class="cf"><p class="price">' + money(p.price) + ' <small>' + esc(per(p.unit)) + '</small></p><p class="stock">' + esc(p.stock) + '</p></div>' +
        '<button type="button" class="btn btn-line" data-add="' + p.id + '" data-qty="' + p.step + '">В проект' + (p.step > 1 ? ' · ' + esc(qu(p.step, p.unit)) : '') + '</button></div></article>';
    }).join('');
    $('#catEmpty').hidden = items.length > 0;
    $('#catCount').textContent = items.length + ' ' + plural(items.length, 'позиция', 'позиции', 'позиций');
  }
  UI.thumb = (model, url) => { $$('img[data-model="' + model + '"]').forEach((img) => { img.src = url; }); };
  renderCatalog();
  addEventListener('claude:export', (e) => {
    if (!e.detail || !e.detail.setRows) return;
    e.detail.setRows('#catGrid', visible.map((p) => ({ 'Товар': p.name, 'Раздел': catName[p.cat], 'Характеристики': p.spec, 'Цена': money(p.price) + ' ' + per(p.unit), 'Наличие': p.stock })));
  });

  // ---------- услуги ----------
  $('#svcGrid').innerHTML = D.services.map((s) => '<article class="svc"><svg viewBox="0 0 24 24" aria-hidden="true">' + ICON[s.icon] + '</svg><h3>' + esc(s.name) + '</h3><p>' + esc(s.text) + '</p>' +
    '<div class="svc-f"><p class="price">' + (s.deal ? 'Условия по договору' : 'от ' + money(s.price) + ' <small>' + esc(per(s.unit)) + '</small>') + '</p><button type="button" class="btn btn-line" data-add="' + s.id + '">В проект</button></div></article>').join('');

  // ---------- заявка ----------
  const form = $('#reqForm');
  function renderReqSummary() {
    const n = proj.items.length, el = $('#reqSummary');
    if (!el) return;
    el.innerHTML = n
      ? '<p class="rs-k">В заявке</p><p class="rs-v">' + n + ' ' + plural(n, 'позиция', 'позиции', 'позиций') + ' на ' + money(total()) + '</p>' + (proj.notes.length ? '<ul>' + proj.notes.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul>' : '') + '<button type="button" class="btn btn-ghost" data-open-proj>Открыть проект</button>'
      : '<p class="rs-k">Проект пока пуст</p><p>Добавьте оборудование из шагов макета района, проект из конструктора или товары из каталога. Можно отправить и пустую заявку: менеджер NLS соберёт проект с вами.</p>';
  }
  $('#reqSummary').addEventListener('click', (e) => { if (e.target.closest('[data-open-proj]')) openDrawer(); });
  const fields = { rqName: 'Укажите имя', rqPhone: 'Укажите телефон: не меньше 10 цифр', rqEmail: 'Проверьте адрес почты' };
  const check = (id) => {
    const el = $('#' + id), v = el.value.trim();
    let ok = true;
    if (id === 'rqName') ok = v.length > 1;
    if (id === 'rqPhone') ok = v.replace(/\D/g, '').length >= 10;
    if (id === 'rqEmail') ok = !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
    el.setAttribute('aria-invalid', String(!ok));
    $('#err-' + id).textContent = ok ? '' : fields[id];
    return ok;
  };
  Object.keys(fields).forEach((id) => $('#' + id).addEventListener('blur', () => { if ($('#' + id).value) check(id); }));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const bad = Object.keys(fields).filter((id) => !check(id));
    if (bad.length) { $('#' + bad[0]).focus(); return; }
    const val = (id) => $('#' + id).value.trim();
    const n = proj.items.length;
    const rows = [
      ['Источник', 'Маркетплейс NLS'],
      ['Контакт', val('rqName')],
      ['Компания', val('rqCompany') || 'не указана'],
      ['Телефон', val('rqPhone')],
      ['Почта', val('rqEmail') || 'не указана'],
      ['Объект', val('rqObject') || 'не указан'],
      ['Состав проекта', n ? n + ' ' + plural(n, 'позиция', 'позиции', 'позиций') + ' на ' + money(total()) : 'без позиций, собрать с менеджером'],
    ].concat(proj.notes.map((t) => ['Проект', t]));
    if (val('rqComment')) rows.push(['Комментарий', val('rqComment')]);
    const dl = $('#reqLead');
    dl.textContent = '';
    rows.forEach(([k, v]) => { const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = k; dd.textContent = v; dl.append(dt, dd); });
    $('#reqNo').textContent = 'Демо-номер заявки ' + String(Date.now()).slice(-6);
    form.reset();
    form.hidden = true;
    $('#reqDone').hidden = false;
    $('#reqDoneTitle').focus();
  });
  $('#reqAgain').addEventListener('click', () => { $('#reqDone').hidden = true; form.hidden = false; $('#rqName').focus(); });

  renderProject();
})();
