/*
 * TDN · мини-рантайм для интерактивных экранов макета (~200 строк, без зависимостей).
 *
 * Зачем он здесь: экраны лежат в .html рядом, каждый как шаблон и класс с состоянием.
 * Рантайм собирает экран и «оживляет» демо-логику (слайдер, калькулятор, счётчики,
 * переключатели) — он берёт шаблон из <template id="tpl-ИМЯ"> и состояние из класса
 * экрана и аккуратно обновляет DOM.
 *
 * В продакшене его не используйте: логику экранов переносите в свой фреймворк
 * (React / Vue / Svelte). Синтаксис шаблона:
 *   {{ путь.к.значению }}               — подстановка значения из renderVals()
 *   <sc-for list="{{items}}" as="it">   — цикл
 *   <sc-if value="{{flag}}">            — условие
 *   <dc-import name="WebHeader" ...>    — вложенный компонент
 *   onClick="{{handler}}"               — обработчик события
 */
(function () {
  'use strict';
  var TDN = (window.TDN = window.TDN || {});

  function Component(props) { this.props = props || {}; this.state = {}; }
  Component.prototype.setState = function (u) {
    var next = typeof u === 'function' ? u(this.state, this.props) : u;
    this.state = Object.assign({}, this.state, next);
    if (this.__schedule) this.__schedule();
  };
  TDN.Component = Component;

  var registry = {}, ctx = null;
  TDN.define = function (name, Cls) {
    registry[name] = { tpl: document.getElementById('tpl-' + name), Cls: Cls || Component };
  };

  var HOLE = /\{\{\s*([^}]+?)\s*\}\}/g;
  var FULL = /^\{\{\s*([^}]+?)\s*\}\}$/;

  function lookup(path, scope) {
    if (path === 'true') return true;
    if (path === 'false') return false;
    if (path === 'null') return null;
    if (/^-?\d+(\.\d+)?$/.test(path)) return +path;
    if (/^(['"]).*\1$/.test(path)) return path.slice(1, -1);
    var parts = path.split('.'), v, found = false;
    for (var s = scope; s; s = s.parent) {
      if (s.vars && Object.prototype.hasOwnProperty.call(s.vars, parts[0])) { v = s.vars[parts[0]]; found = true; break; }
    }
    if (!found) return undefined;
    for (var i = 1; i < parts.length; i++) { if (v == null) return undefined; v = v[parts[i]]; }
    return v;
  }
  function text(v) { return v == null || typeof v === 'boolean' ? '' : String(v); }
  function fill(str, scope) { return str.replace(HOLE, function (m, p) { return text(lookup(p, scope)); }); }

  var BOOL = { checked: 1, disabled: 1, selected: 1, hidden: 1, readonly: 1, required: 1, open: 1, multiple: 1, autofocus: 1 };

  function eventName(attr, el) {
    var e = attr.slice(2).toLowerCase();
    if (e === 'change') {
      var t = (el.getAttribute('type') || '').toLowerCase();
      return el.localName === 'select' || t === 'checkbox' || t === 'radio' ? 'change' : 'input';
    }
    return e;
  }
  function bind(el) {
    if (!el.__h) return;
    el.__bound = el.__bound || {};
    Object.keys(el.__h).forEach(function (evt) {
      if (el.__bound[evt]) return;
      el.__bound[evt] = true;
      el.addEventListener(evt, function (e) { var f = el.__h && el.__h[evt]; if (typeof f === 'function') f(e); });
    });
  }

  function renderInto(tplParent, scope, out) {
    var kids = tplParent.childNodes;
    for (var i = 0; i < kids.length; i++) {
      var n = kids[i];
      if (n.nodeType === 3) { out.appendChild(document.createTextNode(fill(n.data, scope))); continue; }
      if (n.nodeType !== 1) continue;
      var tag = n.localName;
      if (tag === 'sc-for') {
        var list = lookup((FULL.exec(n.getAttribute('list') || '') || [])[1] || '', scope) || [];
        var as = n.getAttribute('as') || 'item';
        for (var j = 0; j < list.length; j++) {
          var vars = {}; vars[as] = list[j]; vars[as + 'Index'] = j;
          renderInto(n, { vars: vars, parent: scope }, out);
        }
        continue;
      }
      if (tag === 'sc-if') {
        if (lookup((FULL.exec(n.getAttribute('value') || '') || [])[1] || '', scope)) renderInto(n, scope, out);
        continue;
      }
      if (tag === 'dc-import') {
        var def = registry[n.getAttribute('name')];
        if (!def || !def.tpl) continue;
        var props = {};
        for (var a = 0; a < n.attributes.length; a++) {
          var at = n.attributes[a];
          if (at.name === 'name' || at.name.indexOf('hint-') === 0) continue;
          var fm = FULL.exec(at.value);
          props[at.name.replace(/-([a-z])/g, function (m, c) { return c.toUpperCase(); })] = fm ? lookup(fm[1], scope) : fill(at.value, scope);
        }
        var slot = ctx.i++, child = ctx.kids[slot];
        if (!child || child.__name !== n.getAttribute('name')) {
          child = ctx.kids[slot] = new def.Cls(props);
          child.__name = n.getAttribute('name');
          child.__schedule = ctx.schedule;
        }
        child.props = props;
        renderInto(def.tpl.content, { vars: child.renderVals ? child.renderVals() : {} }, out);
        continue;
      }
      var el = document.createElementNS(n.namespaceURI, n.localName);
      for (var k = 0; k < n.attributes.length; k++) {
        var att = n.attributes[k], name = att.name, val = att.value, full = FULL.exec(val);
        if (name.indexOf('hint-') === 0) continue;
        if (/^on[a-z]/.test(name) && full) {
          el.__h = el.__h || {};
          el.__h[eventName(name, n)] = lookup(full[1], scope);
          continue;
        }
        if (full) {
          var v = lookup(full[1], scope);
          if (/^(aria|data)-/.test(name)) { el.setAttribute(name, v == null ? '' : String(v)); continue; }
          if (v == null || v === false) continue;
          el.setAttribute(name, v === true ? (BOOL[name] ? '' : 'true') : String(v));
          continue;
        }
        el.setAttribute(name, val.indexOf('{{') < 0 ? val : fill(val, scope));
      }
      bind(el);
      renderInto(n.localName === 'template' ? n.content : n, scope, el);
      el.__p = attrs(el);
      out.appendChild(el);
    }
  }
  function attrs(el) {
    var p = {};
    for (var i = 0; i < el.attributes.length; i++) p[el.attributes[i].name] = el.attributes[i].value;
    return p;
  }

  function same(a, b) {
    return a.nodeType === b.nodeType && (a.nodeType !== 1 || (a.localName === b.localName && a.namespaceURI === b.namespaceURI));
  }
  function morph(a, b) {
    if (a.nodeType !== 1) { if (a.data !== b.data) a.data = b.data; return; }
    // Сравниваем с прошлой отрисовкой, а не с живым элементом: атрибуты, которые
    // поставили скрипты (размер холста, стили сцены), остаются на месте.
    var was = a.__p || attrs(a), now = b.__p || attrs(b), nm;
    for (nm in was) if (!(nm in now)) a.removeAttribute(nm);
    for (nm in now) if (was[nm] !== now[nm]) a.setAttribute(nm, now[nm]);
    a.__p = now;
    if (a.localName === 'input' || a.localName === 'textarea' || a.localName === 'select') {
      if (b.hasAttribute('value') && a.value !== b.getAttribute('value') && document.activeElement !== a) a.value = b.getAttribute('value');
      if (a.localName === 'input') a.checked = b.hasAttribute('checked');
    }
    a.__h = b.__h;
    bind(a);
    if (a.localName !== 'textarea') morphChildren(a, b);
  }
  function morphChildren(a, b) {
    var fresh = Array.prototype.slice.call(b.childNodes), i = 0;
    for (; i < fresh.length; i++) {
      var old = a.childNodes[i], nb = fresh[i];
      if (!old) a.appendChild(nb);
      else if (same(old, nb)) morph(old, nb);
      else a.replaceChild(nb, old);
    }
    while (a.childNodes.length > i) a.removeChild(a.lastChild);
  }

  TDN.mount = function (selector, name, props) {
    var root = document.querySelector(selector), def = registry[name];
    var inst = new def.Cls(props || {}), mounted = false, pending = false;
    var own = { kids: [], i: 0, schedule: function () { inst.__schedule(); } };
    function render() {
      var box = document.createElement('div');
      ctx = own; ctx.i = 0;
      renderInto(def.tpl.content, { vars: inst.renderVals ? inst.renderVals() : {} }, box);
      morphChildren(root, box);
      if (!mounted) { mounted = true; if (inst.componentDidMount) inst.componentDidMount(); }
      else if (inst.componentDidUpdate) inst.componentDidUpdate();
    }
    inst.__schedule = function () {
      if (pending) return;
      pending = true;
      Promise.resolve().then(function () { pending = false; render(); });
    };
    render();
    window.addEventListener('pagehide', function () { if (inst.componentWillUnmount) inst.componentWillUnmount(); });
    return inst;
  };
})();
