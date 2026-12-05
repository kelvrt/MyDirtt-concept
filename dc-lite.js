/* Tiny renderer for the mockup pages: {{holes}}, <sc-for>, <sc-if>, on* handlers. */
(function () {
  class DCLogic {
    constructor(props) { this.props = props || {}; this.state = {}; }
    setState(p) { const n = typeof p === 'function' ? p(this.state, this.props) : p; Object.assign(this.state, n); if (this.__r) this.__r(); }
    forceUpdate() { if (this.__r) this.__r(); }
  }
  window.DCLogic = DCLogic;
  const HOLE = /\{\{\s*([^}]+?)\s*\}\}/g;
  const WHOLE = /^\s*\{\{\s*([^}]+?)\s*\}\}\s*$/;
  function get(path, scope) {
    path = path.trim();
    if (path === 'true') return true;
    if (path === 'false') return false;
    if (path === 'null') return null;
    if (/^-?\d+(\.\d+)?$/.test(path)) return +path;
    let v = scope;
    for (const p of path.split('.')) { if (v == null) return undefined; v = v[p]; }
    return v;
  }
  const str = (v) => (v == null ? '' : String(v));
  const interp = (s, scope) => s.replace(HOLE, (m, p) => str(get(p, scope)));
  function attrVal(v, scope) { const w = v.match(WHOLE); return w ? get(w[1], scope) : v.includes('{{') ? interp(v, scope) : v; }
  function render(node, scope, out) {
    if (node.nodeType === 3) { const t = node.nodeValue; out.appendChild(document.createTextNode(t.includes('{{') ? interp(t, scope) : t)); return; }
    if (node.nodeType !== 1) return;
    const tag = node.localName;
    if (tag === 'sc-for') {
      const list = attrVal(node.getAttribute('list') || '', scope) || [];
      const as = node.getAttribute('as') || 'item';
      list.forEach((it, i) => { const s = Object.create(scope); s[as] = it; s.$index = i; node.childNodes.forEach((c) => render(c, s, out)); });
      return;
    }
    if (tag === 'sc-if') { if (attrVal(node.getAttribute('value') || '', scope)) node.childNodes.forEach((c) => render(c, scope, out)); return; }
    const el = node.namespaceURI && node.namespaceURI !== 'http://www.w3.org/1999/xhtml' ? document.createElementNS(node.namespaceURI, tag) : document.createElement(tag);
    let valueProp; const events = [];
    for (const a of Array.from(node.attributes)) {
      const n = a.name;
      if (n.startsWith('hint-')) continue;
      if (/^on[a-z]+$/.test(n)) {
        const w = a.value.match(WHOLE); const fn = w ? get(w[1], scope) : null;
        if (typeof fn === 'function') { let ev = n.slice(2); if (ev === 'change' && (tag === 'input' || tag === 'textarea')) ev = 'input'; events.push([ev, fn]); }
        continue;
      }
      const v = attrVal(a.value, scope);
      if (n === 'value' && (tag === 'input' || tag === 'select' || tag === 'textarea')) { valueProp = v; continue; }
      if (v === false || v == null) continue;
      el.setAttribute(n, v === true ? '' : String(v));
    }
    node.childNodes.forEach((c) => render(c, scope, el));
    out.appendChild(el);
    if (valueProp !== undefined) el.value = str(valueProp);
    events.forEach(([ev, fn]) => el.addEventListener(ev, (e) => fn(e)));
  }
  function boot() {
    const tpl = document.getElementById('tpl');
    const src = document.getElementById('logic');
    const app = document.getElementById('app');
    let props = {};
    try { const d = JSON.parse(src.getAttribute('data-props') || '{}'); Object.keys(d).forEach((k) => { if (k[0] !== '$' && d[k] && 'default' in d[k]) props[k] = d[k].default; }); } catch (e) {}
    const Component = new Function('DCLogic', src.textContent + '\n;return Component;')(DCLogic);
    const inst = new Component(props); inst.props = props;
    let queued = false;
    const draw = () => {
      queued = false;
      const act = document.activeElement; const id = act && act.id; let ss = null, se = null;
      try { ss = act.selectionStart; se = act.selectionEnd; } catch (e) {}
      const frag = document.createDocumentFragment();
      const vals = inst.renderVals();
      tpl.content.childNodes.forEach((c) => render(c, vals, frag));
      app.replaceChildren(frag);
      if (id) { const n = document.getElementById(id); if (n && n !== document.activeElement) { n.focus({ preventScroll: true }); try { if (ss != null) n.setSelectionRange(ss, se); } catch (e) {} } }
    };
    inst.__r = () => { if (!queued) { queued = true; Promise.resolve().then(draw); } };
    draw();
    if (inst.componentDidMount) inst.componentDidMount();
    window.addEventListener('pagehide', () => { if (inst.componentWillUnmount) inst.componentWillUnmount(); });
  }
  window.DCLite = { boot };
})();
