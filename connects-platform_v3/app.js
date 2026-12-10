/* =====================================================================
   CONNECTS ecosystem: the map, panels and editing (no libraries)
   ---------------------------------------------------------------------
   1. Helpers and state          6. Right panel: details, editing
   2. Talking to api.php         7. Left panel: quick links
   3. Orbital layout             8. Search and the guide
   4. Drawing the map (canvas)   9. Profile bubble and sign-up
   5. Mouse, touch, keyboard    10. Admin panels, boot
   ===================================================================== */
(function () {
  'use strict';

  /* ================= 1. Helpers and state ================= */
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Let append() skip empty values, so optional parts can be written inline as `cond ? el : null`.
  for (const proto of [Element.prototype, DocumentFragment.prototype]) {
    const orig = proto.append;
    proto.append = function (...kids) { return orig.apply(this, kids.filter(k => k !== null && k !== undefined && k !== false)); };
  }

  /** Small DOM builder: h('div.a.b', {attrs}, children...) */
  function h(tag, attrs, ...kids) {
    const [name, ...classes] = tag.split('.');
    const el = document.createElement(name || 'div');
    if (classes.length) el.className = classes.join(' ');
    if (attrs) for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'html') el.innerHTML = v;            // only ever used with our own static SVG strings
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k in el && typeof v !== 'string') el[k] = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat(Infinity)) if (kid !== null && kid !== undefined && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    return el;
  }
  const ICON = {
    person: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.6-6 8-6s8 2 8 6',
    hub: 'M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
    topic: 'M14.5 5.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM7.5 17.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM21.5 17.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM10.7 7.6 6.2 15.3M13.3 7.6l4.5 7.7M7.5 17.5h9',
    gear: 'M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1',
    flag: 'M5 21V4M5 4h12l-2.5 4.5L17 13H5',
    star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z',
    steps: 'M4 6h3M4 12h3M4 18h3M10 6h10M10 12h10M10 18h10',
    book: 'M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5zM4 20.5V5.5M20 18v3H6.5',
    page: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7',
    calendar: 'M4 6h16v15H4zM4 10h16M8 3v5M16 3v5',
    bulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3z',
    pin: 'M9 4h6l-1 6 3 3v2H7v-2l3-3zM12 15v6',
    plus: 'M12 5v14M5 12h14',
    x: 'M6 6l12 12M18 6 6 18',
    up: 'M7 10v10H4V10zM7 10l4-7a2 2 0 0 1 3 2l-1 5h6a2 2 0 0 1 2 2.3l-1.3 6A2 2 0 0 1 17.7 20H7',
    down: 'M7 14V4H4v10zM7 14l4 7a2 2 0 0 0 3-2l-1-5h6a2 2 0 0 0 2-2.3l-1.3-6A2 2 0 0 0 17.7 4H7',
    share: 'M8.6 13.5l6.8 4M15.4 6.5l-6.8 4M21 5a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM9 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM21 19a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
    edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
    trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
    link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
    file: 'M6 3h9l4 4v14H6zM14 3v5h5',
    ext: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
    eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
    chev: 'M6 9l6 6 6-6',
    folder: 'M3 7h7l2 2h9v10H3z',
    view: 'M3 7V4h3M21 7V4h-3M3 17v3h3M21 17v3h-3M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
    flagOut: 'M5 21V4M5 4h12l-2.5 4.5L17 13H5M3 3l18 18',
    lightbulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3z',
    copy: 'M8 8h12v12H8zM4 16V4h12',
    merge: 'M6 3v6a6 6 0 0 0 6 6h6M18 15l-3-3M18 15l-3 3M6 21v-6',
    archive: 'M3 4h18v4H3zM5 8v12h14V8M10 12h4',
    sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4',
  };
  const svg = (name, cls = '') => {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); if (cls) s.setAttribute('class', cls);
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', ICON[name] || ICON.topic); s.append(p);
    return s;
  };
  const PATHS = {};
  const path2d = (name) => PATHS[name] || (PATHS[name] = new Path2D(ICON[name] || ICON.topic));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const initials = (name) => (name || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
  const fmtDate = (iso) => { try { return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return iso; } };
  const announce = (msg) => { const a = $('#announcer'); a.textContent = ''; setTimeout(() => { a.textContent = msg; }, 30); };
  const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

  const LIFECYCLE = { new: 'New', active: 'Active', high: 'High value', declining: 'Declining', archived: 'Archived' };
  const EXPERIENCE = [
    ['beginner', 'Beginner', 'New to working with partners'],
    ['intermediate', 'Intermediate', 'Done it once or twice'],
    ['advanced', 'Advanced', 'Do it regularly'],
    ['expert', 'Expert', 'Help others do it'],
  ];

  const S = {
    layers: [], settings: {}, nodes: new Map(), links: [], redirects: {},
    me: null, csrf: '', local: false, needsAdmin: false, collections: [], votes: {}, queueCount: 0, contributions: [], mySuggestions: [],
    overlay: 'official', forYou: true, editMode: false, layerOn: new Set(), showArchived: false,
    filters: { layers: new Set(), types: new Set(), source: '', lifecycle: '', mine: false, archived: false },
    cam: { x: 0, y: 0, k: .5 }, selected: null, hover: null, hoverLink: null, crumbs: [],
    searchHits: null, preview: new Set(), glow: new Set(), personal: new Set(), roleDist: new Map(),
    linkFrom: null, linkDrag: null, undoStack: [], redoStack: [], panel: null, copied: null,
  };
  const P = new URLSearchParams(location.search);

  /* ================= 2. Talking to api.php ================= */
  const GET_ACTIONS = new Set(['boot', 'graph', 'me', 'node', 'queue', 'history', 'bin', 'users', 'files', 'setupInfo']);
  async function api(action, data) {
    const isGet = GET_ACTIONS.has(action);
    const url = 'api.php?action=' + encodeURIComponent(action) + (isGet && data ? '&' + new URLSearchParams(data) : '');
    let res;
    try {
      res = await fetch(url, isGet ? { credentials: 'same-origin' } : {
        method: 'POST', credentials: 'same-origin',
        headers: data instanceof FormData ? { 'X-CSRF-Token': S.csrf } : { 'Content-Type': 'application/json', 'X-CSRF-Token': S.csrf },
        body: data instanceof FormData ? data : JSON.stringify(data),
      });
    } catch (e) { throw new Error('Could not reach the server. Is it still running?'); }
    let json = null;
    try { json = await res.json(); } catch (e) { /* not JSON */ }
    if (!res.ok || !json) throw new Error((json && json.error) || 'The server answered with an error (' + res.status + ').');
    if (json.nodes) applyGraph(json);
    if ('me' in json) applyMe(json);
    if ('queueCount' in json) { S.queueCount = json.queueCount; renderBadges(); }
    return json;
  }
  /** Run an edit; show errors as toasts; offer Undo when the server logged a change. */
  async function act(action, data, okMsg) {
    try {
      const r = await api(action, data);
      if (r.log) { S.undoStack.push(r.log); S.redoStack = []; }
      if (okMsg) toast(okMsg, r.log ? { label: 'Undo', fn: () => undo(r.log) } : null);
      afterChange();
      return r;
    } catch (e) { toast(e.message, null, true); return null; }
  }
  async function undo(id) {
    id = id || S.undoStack.pop();
    if (!id) { toast('Nothing to undo.'); return; }
    S.undoStack = S.undoStack.filter(x => x !== id);
    try { const r = await api('undo', { id }); if (r.log) S.redoStack.push(r.log); toast('Undone.'); afterChange(); }
    catch (e) { toast(e.message, null, true); }
  }
  async function redo() {
    const id = S.redoStack.pop();
    if (!id) { toast('Nothing to redo.'); return; }
    try { const r = await api('undo', { id }); if (r.log) S.undoStack.push(r.log); toast('Redone.'); afterChange(); }
    catch (e) { toast(e.message, null, true); }
  }
  function afterChange() { if (S.selected && !S.nodes.has(S.selected)) S.selected = null; renderRight(); renderLeft(); dirty(); }

  function applyGraph(g) {
    S.layers = g.layers; S.settings = g.settings; S.redirects = g.redirects || {};
    const old = S.nodes; S.nodes = new Map();
    for (const n of g.nodes) {
      const prev = old.get(n.id);
      n.px = prev ? prev.px : null; n.py = prev ? prev.py : null;  // displayed position (animates towards x, y)
      S.nodes.set(n.id, n);
    }
    S.links = g.links;
    if (!S.layerOn.size || old.size === 0) S.layerOn = new Set(S.layers.map(l => l.id));
    for (const l of S.layers) if (![...S.layerOn].length) S.layerOn.add(l.id);
    layout();
    computePersonal();
    renderLayerBar();
    if (S.panel === 'list') renderListView();
  }
  function applyMe(r) {
    S.me = r.me; S.csrf = r.csrf || S.csrf; S.local = !!r.local; S.needsAdmin = !!r.needsAdmin;
    S.collections = r.collections || []; S.votes = r.votes || {}; S.contributions = r.contributions || []; S.mySuggestions = r.mySuggestions || [];
    if ('queueCount' in r) S.queueCount = r.queueCount;
    if (!S.me) { S.editMode = false; }
    computePersonal();
    renderTopbar();
    renderLeft();
    renderBadges();
  }

  /* ================= 3. Orbital layout ================= */
  const RING = (r) => 300 + 380 * (r - 1);
  const layerById = (id) => S.layers.find(l => l.id === id);
  const layerColor = (id) => id === 'core' ? '#e9eef7' : (layerById(id) || {}).color || '#9aa7bd';
  const typeById = (id) => (S.settings.types || []).find(t => t.id === id) || { id, label: id, icon: 'topic' };
  const linkTypeById = (id) => (S.settings.linkTypes || []).find(t => t.id === id) || { id, label: id, directed: false, style: 'thin' };
  /** Angle range of each layer: layers that share a ring split it evenly, starting at the top. */
  function sectors() {
    const out = {};
    const rings = {};
    for (const l of S.layers) (rings[l.ring] = rings[l.ring] || []).push(l);
    for (const [ring, ls] of Object.entries(rings)) {
      ls.sort((a, b) => a.sort - b.sort);
      const span = Math.PI * 2 / ls.length;
      ls.forEach((l, i) => { out[l.id] = { ring: +ring, a0: -Math.PI / 2 + i * span, a1: -Math.PI / 2 + (i + 1) * span, r: RING(+ring) }; });
    }
    return out;
  }
  function neighbours(id) {
    const out = [];
    for (const l of S.links) { if (l.from === id) out.push(l.to); else if (l.to === id) out.push(l.from); }
    return out;
  }
  function layout() {
    const sec = sectors();
    const angle = new Map();
    const placed = (n) => angle.has(n.id);
    const core = S.nodes.get('core'); if (core) { core.x = 0; core.y = 0; }
    for (const n of S.nodes.values()) if (n.fixed && n.x !== null) angle.set(n.id, Math.atan2(n.y, n.x));
    const ringsOrder = [...new Set(S.layers.map(l => l.ring))].sort((a, b) => a - b);
    for (const ring of ringsOrder) {
      for (const l of S.layers.filter(l => l.ring === ring)) {
        const s = sec[l.id];
        const free = [...S.nodes.values()].filter(n => n.layer === l.id && !(n.fixed && n.x !== null));
        if (!free.length) continue;
        // Wish: the average direction of already placed neighbours, so related items sit near each other.
        const span = s.a1 - s.a0;
        for (const n of free) {
          let sx = 0, sy = 0, c = 0;
          for (const m of neighbours(n.id)) if (angle.has(m) && m !== 'core') { const a = angle.get(m); sx += Math.cos(a); sy += Math.sin(a); c++; }
          let wish = c ? Math.atan2(sy, sx) : null;
          if (wish !== null) { while (wish < s.a0) wish += Math.PI * 2; while (wish > s.a0 + Math.PI * 2) wish -= Math.PI * 2; if (wish > s.a1) wish = (wish - s.a1 < s.a0 + Math.PI * 2 - wish) ? s.a1 : s.a0; }
          n._wish = wish === null ? s.a0 + span * (hash(n.id) % 1000) / 1000 : wish;
        }
        free.sort((a, b) => a._wish - b._wish || (a.id < b.id ? -1 : 1));
        const pad = span >= Math.PI * 2 - .01 ? 0 : span * .06;
        const count = free.length;
        const arc = (span - 2 * pad) * s.r;
        const bands = arc / count < 46 ? 3 : arc / count < 80 ? 2 : 1;
        free.forEach((n, i) => {
          const even = s.a0 + pad + (span - 2 * pad) * (span >= Math.PI * 2 - .01 ? i / count : (i + .5) / count);
          const a = even * .75 + n._wish * .25;
          const r = s.r + (bands > 1 ? ((i % bands) - (bands - 1) / 2) * 62 : 0);
          n.x = Math.cos(a) * r; n.y = Math.sin(a) * r;
          angle.set(n.id, a);
        });
      }
    }
    for (const n of S.nodes.values()) {
      if (n.x === null || n.y === null) { n.x = 0; n.y = 0; }
      if (n.px === null) { n.px = n.x; n.py = n.y; }
    }
  }
  function hash(s) { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; }

  /** Which nodes matter to this person: their role, its neighbours, items for that role, and items with their interests. */
  function computePersonal() {
    S.personal = new Set(); S.roleDist = new Map();
    if (!S.me) return;
    const role = S.me.role && S.nodes.has(S.me.role) ? S.me.role : null;
    const interests = new Set((S.me.interests || []).map(norm));
    if (role) {
      S.personal.add(role);
      // distance from the role, used to rank search results
      const q = [role]; S.roleDist.set(role, 0);
      while (q.length) { const id = q.shift(); const d = S.roleDist.get(id); if (d > 4) continue; for (const m of neighbours(id)) if (!S.roleDist.has(m)) { S.roleDist.set(m, d + 1); q.push(m); } }
      for (const m of neighbours(role)) if (m !== 'core') S.personal.add(m);
    }
    for (const n of S.nodes.values()) {
      if (role && (n.audience || []).includes(role)) S.personal.add(n.id);
      if (interests.size && (n.tags || []).some(t => interests.has(norm(t)))) S.personal.add(n.id);
    }
  }

  /* ================= 4. Drawing the map (canvas) ================= */
  const canvas = $('#map'), ctx = canvas.getContext('2d');
  const mini = $('#minimap'), mctx = mini.getContext('2d');
  let W = 0, H = 0, DPR = 1, needsDraw = true, anim = null, stars = null;
  const dirty = () => { needsDraw = true; };
  let PAL = {};
  function readPalette() {
    const cs = getComputedStyle(document.documentElement);
    const v = (n) => cs.getPropertyValue(n).trim();
    PAL = { bg: v('--bg'), text: v('--text'), muted: v('--muted'), line: v('--line'), amber: v('--amber'), accent: v('--accent'), light: document.documentElement.dataset.theme === 'light' };
    stars = null; dirty();
  }
  function resize() {
    const r = canvas.getBoundingClientRect();
    DPR = Math.min(2, window.devicePixelRatio || 1);
    W = r.width; H = r.height;
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    stars = null; dirty();
  }
  const toScreen = (x, y) => [(x - S.cam.x) * S.cam.k + W / 2, (y - S.cam.y) * S.cam.k + H / 2];
  const toWorld = (sx, sy) => [(sx - W / 2) / S.cam.k + S.cam.x, (sy - H / 2) / S.cam.k + S.cam.y];

  /** Is a node drawn at all, given the toggles and filters? */
  function visible(n) {
    if (!n) return false;
    if (n.id === 'core') return true;
    if (n.status === 'rejected') return false;
    if (n.source === 'community' && S.overlay !== 'community') return false;
    if (n.archived && !S.showArchived) return false;
    if (!S.layerOn.has(n.layer) && !(n.layers || []).some(l => S.layerOn.has(l))) return false;
    return true;
  }
  const linkVisible = (l) => (l.source !== 'community' || S.overlay === 'community') && visible(S.nodes.get(l.from)) && visible(S.nodes.get(l.to));
  function baseRadius(n) {
    if (n.type === 'hub') return 30;
    if (n.type === 'role') return 13;
    if (n.type === 'topic') return 10.5;
    return 7.5;
  }
  /** Relevance drives size (0.6x to 1.8x) and opacity (35% to 100%). */
  function radius(n) {
    if (n.type === 'hub') return 30;
    let s = 0.6 + 1.2 * (n.score / 100);
    if (n.lifecycle === 'declining') s *= .85;
    return baseRadius(n) * s / 1.2;     // a score of 50 gives the normal size
  }
  function alphaOf(n) {
    if (n.id === 'core') return 1;
    if (n.archived) return .25;
    let a = n.score >= 50 ? .85 + .15 * (n.score - 50) / 50 : .35 + .5 * n.score / 50;
    if (n.lifecycle === 'declining') a *= .8;
    return a;
  }
  function focusSet() {
    if (!S.selected) return null;
    return new Set([S.selected, ...neighbours(S.selected)]);
  }
  function labelled(n, k, focus, top) {
    if (n.id === 'core') return true;
    if (n.id === S.hover || n.id === S.selected || S.preview.has(n.id) || S.glow.has(n.id)) return true;
    if (focus) return focus.has(n.id) && k > .3;
    if (S.searchHits && S.searchHits.has(n.id)) return true;
    const expert = S.me && S.me.experience === 'expert';
    if (k < .42) return top.has(n.id) || n.type === 'role' && k > .3;
    if (k < .75) return n.type === 'role' || n.type === 'topic' || top.has(n.id) || (expert && k > .6);
    return true;
  }

  function draw(now) {
    // Animate displayed positions towards their target positions.
    let moving = false;
    for (const n of S.nodes.values()) {
      if (n === dragNode) continue;
      const dx = n.x - n.px, dy = n.y - n.py;
      if (Math.abs(dx) > .3 || Math.abs(dy) > .3) { n.px += dx * (reduceMotion ? 1 : .16); n.py += dy * (reduceMotion ? 1 : .16); moving = true; }
      else { n.px = n.x; n.py = n.y; }
    }
    if (anim) {
      const t = clamp((now - anim.t0) / anim.dur, 0, 1), e = ease(t);
      S.cam.x = anim.from.x + (anim.to.x - anim.from.x) * e;
      S.cam.y = anim.from.y + (anim.to.y - anim.from.y) * e;
      S.cam.k = Math.exp(Math.log(anim.from.k) + (Math.log(anim.to.k) - Math.log(anim.from.k)) * e);
      if (t >= 1) { const done = anim.done; anim = null; if (done) done(); }
    }
    const hasSparkle = [...S.nodes.values()].some(n => n.lifecycle === 'new' && visible(n));
    if (needsDraw || moving || anim || hasSparkle || S.glow.size || S.linkDrag) render(now);
    needsDraw = false;
    requestAnimationFrame(draw);
  }

  function render(now) {
    const k = S.cam.k;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.fillStyle = PAL.bg; ctx.fillRect(0, 0, W, H);
    drawStars();
    ctx.setTransform(DPR * k, 0, 0, DPR * k, DPR * (W / 2 - S.cam.x * k), DPR * (H / 2 - S.cam.y * k));

    const focus = focusSet();
    const visibleNodes = [...S.nodes.values()].filter(visible);
    const top = new Set(visibleNodes.filter(n => n.id !== 'core').sort((a, b) => b.score - a.score || (a.type === 'role' ? -1 : 1)).slice(0, 20).map(n => n.id));
    const dimOf = (id) => {
      if (S.preview.size) return S.preview.has(id) ? 1 : .2;
      if (focus) return focus.has(id) ? 1 : .15;
      if (S.searchHits) return S.searchHits.has(id) ? 1 : .15;
      return 1;
    };

    // Orbits with their layer names, and in edit mode a faint grid
    const sec = sectors();
    if (S.editMode) {
      ctx.strokeStyle = PAL.light ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.035)'; ctx.lineWidth = 1 / k;
      const [x0, y0] = toWorld(0, 0), [x1, y1] = toWorld(W, H), step = 100;
      ctx.beginPath();
      for (let x = Math.floor(x0 / step) * step; x < x1; x += step) { ctx.moveTo(x, y0); ctx.lineTo(x, y1); }
      for (let y = Math.floor(y0 / step) * step; y < y1; y += step) { ctx.moveTo(x0, y); ctx.lineTo(x1, y); }
      ctx.stroke();
    }
    const counts = {};
    for (const n of visibleNodes) counts[n.layer] = (counts[n.layer] || 0) + 1;
    for (const l of S.layers) {
      const s = sec[l.id]; if (!s) continue;
      const on = S.layerOn.has(l.id);
      ctx.save();
      ctx.globalAlpha = on ? 1 : .35;
      // a soft band for the orbit zone
      ctx.strokeStyle = hexA(l.color, PAL.light ? .10 : .07); ctx.lineWidth = 150;
      ctx.beginPath(); ctx.arc(0, 0, s.r, s.a0 + .01, s.a1 - .01); ctx.stroke();
      ctx.strokeStyle = hexA(l.color, .38); ctx.lineWidth = 1.2 / k; ctx.setLineDash([4 / k, 6 / k]);
      ctx.beginPath(); ctx.arc(0, 0, s.r, s.a0 + .01, s.a1 - .01); ctx.stroke();
      ctx.setLineDash([]);
      // name on the ring
      const mid = (s.a0 + s.a1) / 2 + (s.a1 - s.a0 > 6 ? -Math.PI / 2 * 0 : 0);
      const la = s.a1 - s.a0 > 6 ? -Math.PI / 2 - .22 : mid;
      const lx = Math.cos(la) * (s.r + 95), ly = Math.sin(la) * (s.r + 95);
      const fs = clamp(15 / k, 13, 60);
      ctx.font = `800 ${fs}px ${getComputedStyle(document.body).fontFamily}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = hexA(l.color, .9);
      ctx.fillText(k < .42 ? `${l.name} · ${counts[l.id] || 0}` : l.name, lx, ly);
      ctx.restore();
    }

    // Relationships
    const lt = (id) => linkTypeById(id);
    const showLabels = (S.me && S.me.experience === 'expert') ? k > .9 : false;
    for (const l of S.links) {
      if (!linkVisible(l)) continue;
      const a = S.nodes.get(l.from), b = S.nodes.get(l.to);
      if (k < .42 && !(labelled(a, k, focus, top) && labelled(b, k, focus, top)) && !(focus && focus.has(a.id) && focus.has(b.id))) continue;
      const t = lt(l.type);
      const dim = Math.min(dimOf(a.id), dimOf(b.id));
      const inFocus = focus && (l.from === S.selected || l.to === S.selected);
      const hot = l === S.hoverLink || inFocus;
      ctx.save();
      ctx.globalAlpha = (hot ? .95 : (t.style === 'thin' ? .2 : .42)) * dim * Math.min(alphaOf(a), alphaOf(b)) * (k < .42 ? .7 : 1);
      ctx.strokeStyle = hot ? PAL.amber : (l.source === 'community' ? PAL.text : PAL.muted);
      const w = (t.style === 'thin' ? .8 : 1.4) * (hot ? 1.6 : 1);
      ctx.lineWidth = w / k;
      if (l.source === 'community') ctx.setLineDash([6 / k, 5 / k]);
      if (l.status === 'pending') { ctx.strokeStyle = PAL.amber; ctx.setLineDash([1.5 / k, 4 / k]); }
      const ra = radius(a), rb = radius(b);
      const dx = b.px - a.px, dy = b.py - a.py, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
      const x0 = a.px + ux * ra, y0 = a.py + uy * ra, x1 = b.px - ux * rb, y1 = b.py - uy * rb;
      if (t.style === 'double') {
        const ox = -uy * 2.2 / k, oy = ux * 2.2 / k;
        ctx.beginPath(); ctx.moveTo(x0 + ox, y0 + oy); ctx.lineTo(x1 + ox, y1 + oy); ctx.moveTo(x0 - ox, y0 - oy); ctx.lineTo(x1 - ox, y1 - oy); ctx.stroke();
      } else { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); }
      if (t.directed && (t.style === 'arrow' || hot || k > .7)) {
        const s = (t.style === 'arrow' ? 9 : 6) / Math.max(k, .5);
        ctx.setLineDash([]); ctx.fillStyle = ctx.strokeStyle;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 - ux * s - uy * s * .55, y1 - uy * s + ux * s * .55); ctx.lineTo(x1 - ux * s + uy * s * .55, y1 - uy * s - ux * s * .55); ctx.closePath(); ctx.fill();
      }
      if ((hot && k > .35) || (showLabels && dim === 1)) {
        const label = l.label || t.label;
        ctx.setLineDash([]); ctx.globalAlpha = dim;
        const fs = 11 / k; ctx.font = `600 ${fs}px ${getComputedStyle(document.body).fontFamily}`;
        const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, tw = ctx.measureText(label).width;
        ctx.fillStyle = PAL.bg; ctx.globalAlpha = .85 * dim; ctx.fillRect(mx - tw / 2 - 4 / k, my - 8 / k, tw + 8 / k, 16 / k);
        ctx.globalAlpha = dim; ctx.fillStyle = hot ? PAL.amber : PAL.muted; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(label, mx, my);
      }
      ctx.restore();
    }
    // A relationship being drawn
    if (S.linkDrag) {
      const a = S.nodes.get(S.linkDrag.from);
      ctx.save(); ctx.strokeStyle = PAL.amber; ctx.lineWidth = 2 / k; ctx.setLineDash([6 / k, 5 / k]);
      ctx.beginPath(); ctx.moveTo(a.px, a.py); ctx.lineTo(S.linkDrag.x, S.linkDrag.y); ctx.stroke(); ctx.restore();
    }

    // Nodes
    const order = visibleNodes.slice().sort((a, b) => (a.id === S.selected) - (b.id === S.selected) || radius(a) - radius(b));
    const font = getComputedStyle(document.body).fontFamily;
    const labels = [];
    for (const n of order) {
      const r = radius(n), color = n.archived ? '#7c8799' : layerColor(n.layer);
      const dim = dimOf(n.id);
      const alpha = alphaOf(n) * dim;
      ctx.save();
      ctx.globalAlpha = alpha;
      // halo: personal relevance, search preview, guide glow, high value
      const personal = S.forYou && S.personal.has(n.id) && !focus;
      if (n.lifecycle === 'high' || personal || S.glow.has(n.id) || S.preview.has(n.id) || n.id === 'core') {
        const pulse = S.glow.has(n.id) ? .6 + .4 * Math.sin(now / 260) : 1;
        const g = ctx.createRadialGradient(n.px, n.py, r * .6, n.px, n.py, r * (personal || S.glow.has(n.id) ? 2.8 : 2.2));
        const hc = personal || S.glow.has(n.id) || S.preview.has(n.id) ? PAL.amber : color;
        g.addColorStop(0, hexA(hc, .45 * pulse)); g.addColorStop(1, hexA(hc, 0));
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(n.px, n.py, r * 2.8, 0, Math.PI * 2); ctx.fill();
      }
      // body
      ctx.beginPath(); ctx.arc(n.px, n.py, r, 0, Math.PI * 2);
      if (n.id === 'core') {
        const g = ctx.createRadialGradient(n.px - 8, n.py - 8, 4, n.px, n.py, r);
        g.addColorStop(0, '#ffffff'); g.addColorStop(.5, '#7fe7dc'); g.addColorStop(1, '#2ec4b6');
        ctx.fillStyle = g;
      } else ctx.fillStyle = n.source === 'community' ? hexA(color, .28) : color;
      ctx.fill();
      // outline: solid official, dashed community, dotted amber pending
      ctx.lineWidth = (n.id === S.selected ? 3 : 1.6) / Math.max(k, .6);
      if (n.status === 'pending') { ctx.strokeStyle = PAL.amber; ctx.setLineDash([1.5 / Math.max(k, .6), 3 / Math.max(k, .6)]); ctx.lineWidth = 2.2 / Math.max(k, .6); }
      else if (n.source === 'community') { ctx.strokeStyle = color; ctx.setLineDash([4 / Math.max(k, .6), 3 / Math.max(k, .6)]); }
      else ctx.strokeStyle = n.id === S.selected ? PAL.text : hexA(PAL.light ? '#000000' : '#ffffff', .35);
      if (n.id === S.selected || n.id === S.hover) ctx.strokeStyle = PAL.text;
      ctx.stroke(); ctx.setLineDash([]);
      if (n.id === S.selected) { ctx.strokeStyle = PAL.amber; ctx.lineWidth = 2 / k; ctx.beginPath(); ctx.arc(n.px, n.py, r + 6 / k, 0, Math.PI * 2); ctx.stroke(); }
      // type icon when zoomed in enough
      if (r * k > 9 && n.id !== 'core') {
        const t = typeById(n.type), s = r * 1.15 / 24;
        ctx.save(); ctx.translate(n.px - r * .575, n.py - r * .575); ctx.scale(s, s);
        ctx.strokeStyle = n.source === 'community' ? color : 'rgba(8,14,26,.85)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.stroke(path2d(t.icon)); ctx.restore();
      }
      // secondary layers: small dots on the edge
      (n.layers || []).forEach((lid, i) => {
        const a = -Math.PI / 2 + .55 * (i + 1);
        ctx.beginPath(); ctx.arc(n.px + Math.cos(a) * r, n.py + Math.sin(a) * r, Math.max(2.4, r * .26), 0, Math.PI * 2);
        ctx.fillStyle = layerColor(lid); ctx.fill(); ctx.lineWidth = 1 / k; ctx.strokeStyle = PAL.bg; ctx.stroke();
      });
      // "new" sparkle
      if (n.lifecycle === 'new' && k > .3) {
        const tw = .5 + .5 * Math.sin(now / 400 + hash(n.id) % 7);
        ctx.save(); ctx.globalAlpha = alpha * tw; ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = 1.4 / k;
        const sx = n.px + r * .85, sy = n.py - r * .85, ss = 4 / Math.max(k, .5);
        ctx.beginPath(); ctx.moveTo(sx - ss, sy); ctx.lineTo(sx + ss, sy); ctx.moveTo(sx, sy - ss); ctx.lineTo(sx, sy + ss); ctx.stroke(); ctx.restore();
      }
      // pending suggestions badge (community view only)
      if (n.suggestions && S.overlay === 'community' && k > .5) {
        ctx.fillStyle = PAL.amber; ctx.beginPath(); ctx.arc(n.px - r * .8, n.py - r * .8, 5 / k, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#2a1a00'; ctx.font = `800 ${7 / k}px ${font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(n.suggestions), n.px - r * .8, n.py - r * .8 + .3 / k);
      }
      // edit handles: "+" to draw a relationship
      if (S.editMode && canEdit(n, true) && k > .45 && (n.id === S.hover || n.id === S.selected)) {
        const hx = n.px + r + 9 / k, hy = n.py;
        ctx.globalAlpha = 1; ctx.fillStyle = PAL.amber; ctx.beginPath(); ctx.arc(hx, hy, 7 / k, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#2a1a00'; ctx.lineWidth = 1.6 / k; ctx.beginPath(); ctx.moveTo(hx - 3.5 / k, hy); ctx.lineTo(hx + 3.5 / k, hy); ctx.moveTo(hx, hy - 3.5 / k); ctx.lineTo(hx, hy + 3.5 / k); ctx.stroke();
      }
      if (labelled(n, k, focus, top)) labels.push({ n, alpha: Math.max(alpha, dim * .9), r });
      ctx.restore();
    }
    drawLabels(labels, k, font);
    drawMini();
  }
  /** Labels are placed most important first; a label that would overlap one already placed is left out. */
  function drawLabels(labels, k, font) {
    const focus = focusSet();
    const prio = (n) => (n.id === S.selected ? 1e6 : 0) + (n.id === S.hover ? 5e5 : 0) + (focus && focus.has(n.id) ? 3e5 : 0) + (S.preview.has(n.id) || S.glow.has(n.id) ? 2e5 : 0)
      + (n.id === 'core' ? 1e5 : 0) + (S.forYou && S.personal.has(n.id) ? 2e3 : 0) + (n.type === 'role' ? 1e3 : n.type === 'topic' ? 500 : 0) + n.score;
    labels.sort((a, b) => prio(b.n) - prio(a.n));
    const boxes = [];
    for (const { n, alpha, r } of labels) {
      const fs = n.id === 'core' ? 15 : (n.type === 'role' ? 13 : n.type === 'topic' ? 12 : 11.5);
      ctx.font = `${n.type === 'role' || n.id === 'core' ? 700 : 600} ${fs / k}px ${font}`;
      const lines = wrap(n.title, 18);
      const wpx = Math.max(...lines.map(l => ctx.measureText(l).width)) * k;
      const [sx, sy] = toScreen(n.px, n.py);
      const top = sy + r * k + 4, hpx = lines.length * fs * 1.15;
      const box = [sx - wpx / 2 - 3, top - 1, sx + wpx / 2 + 3, top + hpx + 1];
      const must = n.id === S.selected || n.id === S.hover;
      if (!must && boxes.some(b => b[0] < box[2] && box[0] < b[2] && b[1] < box[3] && box[1] < b[3])) continue;
      if (box[2] < 0 || box[0] > W || box[3] < 0 || box[1] > H) continue;
      boxes.push(box);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.lineWidth = 3.5 / k; ctx.strokeStyle = hexA(PAL.bg, .9); ctx.lineJoin = 'round';
      ctx.fillStyle = n.id === S.selected ? PAL.amber : PAL.text;
      const y0 = n.py + r + 4 / k;
      lines.forEach((ln, i) => { ctx.strokeText(ln, n.px, y0 + i * fs * 1.15 / k); ctx.fillText(ln, n.px, y0 + i * fs * 1.15 / k); });
      ctx.restore();
    }
  }
  function wrap(text, max) {
    const words = String(text).split(/\s+/); const lines = []; let cur = '';
    for (const w of words) { if ((cur + ' ' + w).trim().length > max && cur) { lines.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); }
    if (cur) lines.push(cur);
    return lines.length > 3 ? [...lines.slice(0, 2), lines[2] + '…'] : lines;
  }
  function hexA(hex, a) {
    if (!hex || hex[0] !== '#') return `rgba(150,160,180,${a})`;
    let h6 = hex.slice(1); if (h6.length === 3) h6 = h6.split('').map(c => c + c).join('');
    const n = parseInt(h6, 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`;
  }
  function drawStars() {
    if (!stars) {
      stars = document.createElement('canvas'); stars.width = canvas.width; stars.height = canvas.height;
      const c = stars.getContext('2d'); const rnd = mulberry(7);
      if (!PAL.light) for (let i = 0; i < (W * H) / 2600; i++) {
        c.fillStyle = `rgba(200,215,255,${.15 + rnd() * .45})`;
        c.beginPath(); c.arc(rnd() * stars.width, rnd() * stars.height, rnd() * 1.1 * DPR + .2, 0, Math.PI * 2); c.fill();
      }
      const g = c.createRadialGradient(stars.width / 2, stars.height / 2, 0, stars.width / 2, stars.height / 2, Math.max(stars.width, stars.height) * .6);
      g.addColorStop(0, PAL.light ? 'rgba(46,196,182,.06)' : 'rgba(46,196,182,.08)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.fillRect(0, 0, stars.width, stars.height);
    }
    ctx.drawImage(stars, 0, 0, W, H);
  }
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  /* Mini-map: where the current view sits in the whole galaxy */
  let miniScale = 1;
  function drawMini() {
    const mw = mini.width, mh = mini.height;
    const ext = (RING(Math.max(1, ...S.layers.map(l => l.ring))) + 200);
    miniScale = Math.min(mw, mh) / (ext * 2);
    mctx.setTransform(1, 0, 0, 1, 0, 0); mctx.clearRect(0, 0, mw, mh);
    mctx.setTransform(miniScale, 0, 0, miniScale, mw / 2, mh / 2);
    for (const n of S.nodes.values()) {
      if (!visible(n)) continue;
      mctx.fillStyle = n.archived ? '#7c8799' : layerColor(n.layer);
      mctx.globalAlpha = S.searchHits && !S.searchHits.has(n.id) ? .25 : .9;
      mctx.beginPath(); mctx.arc(n.px, n.py, n.id === 'core' ? 40 : 14, 0, Math.PI * 2); mctx.fill();
    }
    mctx.globalAlpha = 1;
    const [x0, y0] = toWorld(0, 0), [x1, y1] = toWorld(W, H);
    mctx.strokeStyle = PAL.amber; mctx.lineWidth = 2 / miniScale; mctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
  }

  /* Camera */
  function flyTo(x, y, k, done) {
    k = clamp(k || S.cam.k, .12, 3.5);
    if (reduceMotion) { S.cam = { x, y, k }; dirty(); if (done) done(); return; }
    anim = { from: { ...S.cam }, to: { x, y, k }, t0: performance.now(), dur: 600, done };
  }
  function fitAll(animate = true) {
    const ext = RING(Math.max(1, ...S.layers.map(l => l.ring))) + 160;
    const k = clamp(Math.min(W, H) / (ext * 2), .12, 1.2);
    if (animate) flyTo(0, 0, k); else { S.cam = { x: 0, y: 0, k }; dirty(); }
  }
  function zoomAt(f, sx = W / 2, sy = H / 2) {
    const [wx, wy] = toWorld(sx, sy);
    const k = clamp(S.cam.k * f, .12, 3.5);
    S.cam.k = k; S.cam.x = wx - (sx - W / 2) / k; S.cam.y = wy - (sy - H / 2) / k;
    anim = null; dirty();
  }
  function focusNode(id, { open = true, zoom = true } = {}) {
    id = S.redirects[id] || id;
    const n = S.nodes.get(id); if (!n) return;
    if (!visible(n)) {   // make sure it can be seen
      if (n.source === 'community') setOverlay('community');
      if (n.archived) S.showArchived = true;
      S.layerOn.add(n.layer); renderLayerBar();
    }
    // node view: zoom so the node and its direct neighbours fit
    let k = S.cam.k;
    if (zoom) {
      let ext = 120;
      for (const id of neighbours(n.id)) { const m = S.nodes.get(id); if (m && id !== 'core' && visible(m)) ext = Math.max(ext, Math.abs(m.x - n.x), Math.abs(m.y - n.y)); }
      const w = W - (document.body.classList.contains('right-open') || !open ? 0 : 360);
      k = clamp(Math.min(w, H) / (ext * 2 + 160), .32, 1.3);
    }
    flyTo(n.x, n.y, k);
    if (open) select(id);
  }
  function select(id, { fromHistory = false } = {}) {
    const prev = S.selected;
    S.selected = id;
    if (id && !fromHistory) {
      S.crumbs = [id, ...S.crumbs.filter(x => x !== id)].slice(0, 5);
      renderCrumbs();
      api('visit', { node: id }).catch(() => {});
      history.replaceState(null, '', '#node=' + encodeURIComponent(id));
    }
    if (!id && location.hash.startsWith('#node=')) history.replaceState(null, '', location.pathname + location.search);
    if (prev && prev !== id) releaseLock(prev);
    renderRight();
    dirty();
    if (id) announce(S.nodes.get(id).title + ' selected. ' + neighbours(id).length + ' relationships.');
  }
  function renderCrumbs() {
    const c = $('#crumbs'); c.replaceChildren();
    const list = S.crumbs.filter(id => S.nodes.has(id)).reverse();
    if (!list.length) return;
    c.append(h('span.panel-label', null, 'Recent'));
    list.forEach((id, i) => {
      if (i) c.append(h('span.sep', { 'aria-hidden': 'true' }, '›'));
      c.append(h('button', { type: 'button', onclick: () => focusNode(id) }, S.nodes.get(id).title));
    });
  }

  /* ================= 5. Mouse, touch, keyboard ================= */
  let dragNode = null;
  const pointers = new Map();
  let press = null;   // what the current press started on
  function nodeAt(sx, sy) {
    const [wx, wy] = toWorld(sx, sy);
    let best = null, bd = Infinity;
    for (const n of S.nodes.values()) {
      if (!visible(n)) continue;
      const d = Math.hypot(n.px - wx, n.py - wy), r = radius(n) + 4 / S.cam.k;
      if (d < r && d < bd) { best = n; bd = d; }
    }
    return best;
  }
  function handleAt(sx, sy) {
    if (!S.editMode) return null;
    const [wx, wy] = toWorld(sx, sy);
    for (const id of [S.hover, S.selected]) {
      const n = S.nodes.get(id); if (!n || !canEdit(n, true)) continue;
      if (Math.hypot(n.px + radius(n) + 9 / S.cam.k - wx, n.py - wy) < 9 / S.cam.k) return n;
    }
    return null;
  }
  function linkAt(sx, sy) {
    const [wx, wy] = toWorld(sx, sy);
    let best = null, bd = 6 / S.cam.k;
    for (const l of S.links) {
      if (!linkVisible(l)) continue;
      const a = S.nodes.get(l.from), b = S.nodes.get(l.to);
      const dx = b.px - a.px, dy = b.py - a.py, len = dx * dx + dy * dy || 1;
      const t = clamp(((wx - a.px) * dx + (wy - a.py) * dy) / len, 0, 1);
      const d = Math.hypot(a.px + t * dx - wx, a.py + t * dy - wy);
      if (d < bd) { best = l; bd = d; }
    }
    return best;
  }
  const local = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };

  canvas.addEventListener('pointerdown', (e) => {
    closeMenus();
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, local(e));
    if (pointers.size === 2) { press = { kind: 'pinch', d: pinchDist(), k: S.cam.k }; return; }
    if (e.button !== 0) return;
    const [sx, sy] = local(e);
    const handle = handleAt(sx, sy);
    if (handle) { S.linkDrag = { from: handle.id, x: handle.px, y: handle.py }; press = { kind: 'link', sx, sy }; canvas.classList.add('is-linking'); return; }
    const n = nodeAt(sx, sy);
    if (S.linkFrom) { press = { kind: 'pickTarget', node: n, sx, sy }; return; }
    if (n && S.editMode && canEdit(n, true) && n.id !== 'core') press = { kind: 'drag', node: n, sx, sy, moved: false, ox: n.px, oy: n.py };
    else press = { kind: 'pan', node: n, sx, sy, cx: S.cam.x, cy: S.cam.y, moved: false };
    anim = null;
  });
  canvas.addEventListener('pointermove', (e) => {
    const [sx, sy] = local(e);
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, [sx, sy]);
    if (press && press.kind === 'pinch' && pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      zoomAt(press.k * pinchDist() / press.d / S.cam.k, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); return;
    }
    if (press && press.kind === 'pan') {
      if (Math.hypot(sx - press.sx, sy - press.sy) > 4) { press.moved = true; canvas.classList.add('is-panning'); }
      if (press.moved) { S.cam.x = press.cx - (sx - press.sx) / S.cam.k; S.cam.y = press.cy - (sy - press.sy) / S.cam.k; dirty(); }
      return;
    }
    if (press && press.kind === 'drag') {
      if (Math.hypot(sx - press.sx, sy - press.sy) > 4) press.moved = true;
      if (press.moved) { dragNode = press.node; const [wx, wy] = toWorld(sx, sy); dragNode.px = wx; dragNode.py = wy; dirty(); }
      return;
    }
    if (press && press.kind === 'link') { const [wx, wy] = toWorld(sx, sy); S.linkDrag.x = wx; S.linkDrag.y = wy; S.hover = (nodeAt(sx, sy) || {}).id || null; dirty(); return; }
    // hover
    const n = nodeAt(sx, sy);
    const l = n ? null : linkAt(sx, sy);
    const hid = n ? n.id : null;
    if (hid !== S.hover || l !== S.hoverLink) { S.hover = hid; S.hoverLink = l; dirty(); showHover(n, l, sx, sy); }
    else if (n || l) moveHover(sx, sy);
    canvas.classList.toggle('is-pointing', !!(n || l || handleAt(sx, sy)));
  });
  canvas.addEventListener('pointerleave', () => { if (!press) { S.hover = null; S.hoverLink = null; hideHover(); dirty(); } });
  const endPress = async (e) => {
    pointers.delete(e.pointerId);
    canvas.classList.remove('is-panning', 'is-linking');
    const p = press; press = null;
    if (!p) return;
    const [sx, sy] = local(e);
    if (p.kind === 'pinch') return;
    if (p.kind === 'link') {
      const from = S.linkDrag.from; S.linkDrag = null; dirty();
      const target = nodeAt(sx, sy);
      if (target && target.id !== from) chooseLinkType(from, target.id, e.clientX, e.clientY);
      return;
    }
    if (p.kind === 'pickTarget') {
      const from = S.linkFrom; S.linkFrom = null; canvas.classList.remove('is-linking'); toastClear();
      if (p.node && p.node.id !== from) chooseLinkType(from, p.node.id, e.clientX, e.clientY);
      return;
    }
    if (p.kind === 'drag' && p.moved) {
      const n = p.node; dragNode = null;
      n.x = n.px; n.y = n.py; n.fixed = true;
      try { await api('nodeMove', { moves: [{ id: n.id, x: n.x, y: n.y }] }); toast('Position saved.'); }
      catch (err) { toast(err.message, null, true); n.px = p.ox; n.py = p.oy; }
      return;
    }
    dragNode = null;
    if (p.moved) return;
    // a click
    const n = p.node || nodeAt(sx, sy);
    if (n) { select(n.id === S.selected && !S.editMode ? n.id : n.id); return; }
    const l = linkAt(sx, sy);
    if (l) { select(l.from); return; }
    if (S.selected) select(null);
  };
  canvas.addEventListener('pointerup', endPress);
  canvas.addEventListener('pointercancel', (e) => { pointers.delete(e.pointerId); press = null; dragNode = null; S.linkDrag = null; });
  const pinchDist = () => { const [a, b] = [...pointers.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; };
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const [sx, sy] = local(e);
    zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0015)), sx, sy);
  }, { passive: false });
  canvas.addEventListener('dblclick', (e) => {
    const [sx, sy] = local(e);
    const n = nodeAt(sx, sy);
    if (n) { focusNode(n.id); return; }
    const [wx, wy] = toWorld(sx, sy);
    addNodeFlow({ x: wx, y: wy });
  });
  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    const [sx, sy] = local(e);
    const n = nodeAt(sx, sy), l = n ? null : linkAt(sx, sy);
    if (n) nodeMenu(n, e.clientX, e.clientY);
    else if (l) linkMenu(l, e.clientX, e.clientY);
    else emptyMenu(toWorld(sx, sy), e.clientX, e.clientY);
  });

  /* Hover card: a quick preview; clicking commits */
  function showHover(n, l, sx, sy) {
    const c = $('#hovercard');
    if (!n && !l) { hideHover(); return; }
    c.replaceChildren();
    if (n) {
      const t = typeById(n.type), layer = layerById(n.layer);
      c.append(h('strong', null, n.title),
        h('div.meta', null, h('span', null, t.label), layer ? h('span', { style: { color: layer.color } }, layer.name) : null,
          n.source === 'community' ? h('span', null, (n.status === 'pending' ? 'Community, awaiting review' : 'Community') + (n.author ? ' · by ' + n.author : '')) : null,
          n.lifecycle !== 'active' ? h('span', null, LIFECYCLE[n.lifecycle]) : null),
        n.summary ? h('p', null, n.summary.length > 140 ? n.summary.slice(0, 140) + '…' : n.summary) : null);
    } else {
      const a = S.nodes.get(l.from), b = S.nodes.get(l.to), t = linkTypeById(l.type);
      c.append(h('strong', null, `${a.title} ${l.label || t.label} ${b.title}`),
        h('div.meta', null, h('span', null, l.source === 'community' ? 'Community relationship' + (l.author ? ' by ' + l.author : '') : 'Official relationship')));
    }
    c.hidden = false; moveHover(sx, sy);
  }
  function moveHover(sx, sy) {
    const c = $('#hovercard'); if (c.hidden) return;
    const w = c.offsetWidth, hh = c.offsetHeight;
    c.style.left = clamp(sx + 16, 8, W - w - 8) + 'px'; c.style.top = clamp(sy + 16, 8, H - hh - 8) + 'px';
  }
  function hideHover() { $('#hovercard').hidden = true; }

  /* Keyboard on the map: Tab through items by relevance, arrows follow relationships, Enter opens */
  canvas.addEventListener('keydown', (e) => {
    const order = [...S.nodes.values()].filter(visible).sort((a, b) => (b.id === 'core') - (a.id === 'core') || b.score - a.score || a.title.localeCompare(b.title));
    const cur = S.selected ? S.nodes.get(S.selected) : null;
    if (e.key === 'Tab' && !e.altKey) {
      const i = cur ? order.indexOf(cur) : -1;
      const j = i + (e.shiftKey ? -1 : 1);
      if (j < 0 || j >= order.length) return;   // let focus leave the map
      e.preventDefault(); focusNode(order[j].id, { open: true, zoom: false });
    } else if (e.key.startsWith('Arrow') && cur) {
      e.preventDefault();
      const dir = { ArrowRight: 0, ArrowDown: Math.PI / 2, ArrowLeft: Math.PI, ArrowUp: -Math.PI / 2 }[e.key];
      let best = null, bs = Infinity;
      for (const id of neighbours(cur.id)) {
        const m = S.nodes.get(id); if (!visible(m)) continue;
        const a = Math.atan2(m.y - cur.y, m.x - cur.x); let d = Math.abs(a - dir); if (d > Math.PI) d = Math.PI * 2 - d;
        if (d < bs) { bs = d; best = m; }
      }
      if (best) focusNode(best.id, { zoom: false });
    } else if (e.key.startsWith('Arrow')) {
      e.preventDefault();
      const step = 80 / S.cam.k;
      if (e.key === 'ArrowLeft') S.cam.x -= step; if (e.key === 'ArrowRight') S.cam.x += step;
      if (e.key === 'ArrowUp') S.cam.y -= step; if (e.key === 'ArrowDown') S.cam.y += step; dirty();
    } else if (e.key === 'Enter' && cur) { e.preventDefault(); openRight(); $('#rightBody').focus(); }
    else if (e.key === '+' || e.key === '=') zoomAt(1.25);
    else if (e.key === '-') zoomAt(.8);
    else if (e.key === 'Escape') select(null);
    else if ((e.key === 'Delete' || e.key === 'Backspace') && cur && S.editMode && canEdit(cur)) deleteFlow(cur);
  });
  document.addEventListener('keydown', (e) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
    if (e.key === '/' && !typing) { e.preventDefault(); $('#searchInput').focus(); return; }
    if (e.key === 'Escape') {
      if (!$('#modal').hidden) { closeModal(); return; }
      if (!$('#ctxMenu').hidden) { closeMenus(); return; }
      if (!$('#profileCard').hidden) { closeCard(); return; }
      if (S.linkFrom) { S.linkFrom = null; canvas.classList.remove('is-linking'); toastClear(); return; }
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !typing && S.me) { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y' && !typing && S.me) { e.preventDefault(); redo(); }
  });

  /* Map controls */
  $('.zoombar').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const cmd = b.dataset.cmd;
    if (cmd === 'zoom-in') zoomAt(1.3);
    if (cmd === 'zoom-out') zoomAt(1 / 1.3);
    if (cmd === 'recentre') { select(null); if (S.me && S.me.role && S.nodes.has(S.me.role) && S.forYou) focusNode(S.me.role, { open: false }); else fitAll(); }
    if (cmd === 'list') toggleList();
  });
  mini.addEventListener('pointerdown', (e) => {
    const go = (ev) => { const r = mini.getBoundingClientRect(); S.cam.x = (ev.clientX - r.left - mini.width / 2) / miniScale; S.cam.y = (ev.clientY - r.top - mini.height / 2) / miniScale; anim = null; dirty(); };
    go(e); mini.setPointerCapture(e.pointerId);
    mini.onpointermove = go; mini.onpointerup = () => { mini.onpointermove = null; };
  });
  function renderLayerBar() {
    const bar = $('#layerBar'); bar.replaceChildren();
    for (const l of S.layers) {
      bar.append(h('button.layerchip', { type: 'button', 'aria-pressed': String(S.layerOn.has(l.id)), title: l.description,
        onclick: () => { if (S.layerOn.has(l.id)) S.layerOn.delete(l.id); else S.layerOn.add(l.id); renderLayerBar(); dirty(); savePrefs(); } },
        h('i', { style: { background: l.color } }), l.name));
    }
    bar.append(h('button.layerchip', { type: 'button', 'aria-pressed': String(S.showArchived), title: 'Show archived items',
      onclick: () => { S.showArchived = !S.showArchived; renderLayerBar(); dirty(); } }, h('i', { style: { background: '#7c8799' } }), 'Archived'));
  }
  function toggleList() {
    const on = $('#listView').hidden;
    $('#listView').hidden = !on; $('#listToggle').setAttribute('aria-pressed', String(on));
    S.panel = on ? 'list' : null;
    if (on) { renderListView(); $('#listView').focus(); }
  }
  /** Plain list of the same content, for screen readers, keyboards and very small screens. */
  function renderListView() {
    const lv = $('#listView'); lv.replaceChildren();
    lv.tabIndex = -1;
    lv.append(h('h2', null, 'Everything on the map'), h('p', { style: { color: 'var(--muted)', margin: '0' } }, 'The same items as the map, grouped by layer and ordered by relevance. Choose one to fly to it.'));
    for (const l of S.layers) {
      const items = [...S.nodes.values()].filter(n => visible(n) && n.layer === l.id).sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));
      lv.append(h('h3', null, h('i', { style: { background: l.color } }), `${l.name} · ${l.description || ''}`));
      lv.append(h('ul', null, items.map(n => h('li', null, h('button', { type: 'button', onclick: () => { toggleList(); focusNode(n.id); } },
        n.title, h('small', null, typeById(n.type).label + (n.source === 'community' ? ' · Community' : '') + (n.summary ? ' · ' + n.summary : '')))))));
    }
  }

  /* ================= 6. Right panel: details, editing ================= */
  const isAdmin = () => !!(S.me && S.me.isAdmin);
  /** Can the signed-in person change this node? Admins: everything. Users: their own contributions until reviewed. */
  function canEdit(n, forMove = false) {
    if (!S.me || !n || n.id === 'core' && forMove) return false;
    if (S.me.isAdmin) return true;
    return n.source === 'community' && n.createdBy === S.me.id && n.status === 'pending';
  }
  const canEditLink = (l) => S.me && (S.me.isAdmin || (l.source === 'community' && l.createdBy === S.me.id && l.status === 'pending'));
  function requireSignin(why) {
    if (S.me) return true;
    openCard('signup', why);
    return false;
  }
  function openRight() { $('#rightPanel').hidden = false; document.body.classList.add('right-open'); requestAnimationFrame(resize); }
  function closeRight() { $('#rightPanel').hidden = true; document.body.classList.remove('right-open'); requestAnimationFrame(resize); }
  $('#rightClose').addEventListener('click', () => { if (S.selected) select(null); S.adminPanel = null; closeRight(); });

  let lockTimer = null;
  function releaseLock(id) { if (lockTimer) { clearInterval(lockTimer); lockTimer = null; } if (isAdmin() && id) api('lock', { id, release: true }).catch(() => {}); }

  function renderRight() {
    const body = $('#rightBody');
    if (S.adminPanel) { openRight(); renderAdminPanel(body); return; }
    const n = S.selected && S.nodes.get(S.selected);
    if (n) { openRight(); if (S.editMode && canEdit(n)) renderEditor(body, n); else renderDetail(body, n); return; }
    if (S.me) { openRight(); renderProfile(body); return; }
    closeRight();
  }

  function layerDots(n) {
    return h('span.layerdots', { title: [n.layer, ...(n.layers || [])].map(id => (layerById(id) || { name: id }).name).join(', ') },
      [n.layer, ...(n.layers || [])].filter(id => id !== 'core').map(id => h('i', { style: { background: layerColor(id) } })));
  }
  function sourceBadge(n) {
    if (n.status === 'pending') return h('span.badge.badge--pending', null, 'Community · awaiting review' + (n.author ? ' · ' + n.author : ''));
    if (n.source === 'community') return h('span.badge.badge--community', null, 'Community' + (n.author ? ' · by ' + n.author : ''));
    return h('span.badge.badge--official', null, 'Official');
  }
  function relevanceText(n) {
    if (n.score >= 75) return 'Highly relevant';
    if (n.score >= 55) return 'Mostly relevant';
    if (n.score >= 45) return n.votes ? 'Mixed opinions' : 'Not rated yet';
    if (n.score >= 30) return 'Partly outdated';
    return 'Mostly outdated';
  }

  async function renderDetail(body, n) {
    body.replaceChildren();
    const t = typeById(n.type), layer = layerById(n.layer);
    body.append(h('div.rp-head', null, layerDots(n), svg(t.icon, 'type-icon'), h('span', { style: { color: 'var(--muted)', fontSize: '.85rem' } }, t.label + (layer ? ' · ' + layer.name : '')),
      sourceBadge(n), n.lifecycle !== 'active' ? h(`span.badge.badge--${n.lifecycle}`, null, LIFECYCLE[n.lifecycle]) : null));
    body.append(h('h2.rp-title', { tabindex: '-1' }, n.title));

    // Relevance and votes
    const my = S.votes[n.id] ? S.votes[n.id].value : 0;
    const rel = h('div.rp-relevance', null,
      h('div.relbar', null, h('div.relbar__track', null, h('div.relbar__fill', { style: { width: n.score + '%' } })), h('span', { style: { fontSize: '.82rem', color: 'var(--muted)', whiteSpace: 'nowrap' } }, relevanceText(n) + (isAdmin() ? ` (${Math.round(n.score)}${n.override !== null ? ', set by admin' : ''})` : ''))),
      h('div.vote-row', null,
        h('button.btn.btn--small.up', { type: 'button', 'aria-pressed': String(my === 1), onclick: () => vote(n, my === 1 ? 0 : 1) }, svg('up'), 'Still relevant'),
        h('button.btn.btn--small.down', { type: 'button', 'aria-pressed': String(my === -1), onclick: () => vote(n, my === -1 ? 0 : -1) }, svg('down'), 'Outdated')));
    if (my && S.votes[n.id]) {
      const inp = h('input.input', { type: 'text', maxlength: 200, placeholder: 'Why? (optional, one line)', value: S.votes[n.id].reason || '', 'aria-label': 'Reason for your vote' });
      inp.addEventListener('change', () => vote(n, my, inp.value, true));
      rel.append(h('div', { style: { marginTop: '.45rem' } }, inp));
    }
    body.append(rel);

    if (n.summary) body.append(h('p.rp-summary', null, n.summary));
    if (n.body) {
      const collapse = n.body.length > 280 && (!S.me || ['beginner', 'intermediate', null, undefined].includes(S.me.experience));
      const b = h('p.rp-body' + (collapse ? '.is-collapsed' : ''), null, n.body);
      body.append(b);
      if (collapse) body.append(h('button.link-button', { type: 'button', onclick: (e) => { b.classList.remove('is-collapsed'); e.target.remove(); } }, 'Read more'));
    }
    if (n.tags && n.tags.length) body.append(h('div.chips', { style: { marginTop: '.6rem' } }, n.tags.map(tg => h('span.chip.chip--small', null, tg))));

    // Actions
    const pinned = isPinned(n.id);
    body.append(h('div.rp-actions', null,
      h('button.btn.btn--small', { type: 'button', 'aria-pressed': String(pinned), onclick: () => togglePin(n) }, svg('pin'), pinned ? 'Unpin' : 'Pin'),
      h('button.btn.btn--small', { type: 'button', onclick: (e) => addToCollectionMenu(n, e.currentTarget) }, svg('folder'), 'Add to collection'),
      h('button.btn.btn--small', { type: 'button', onclick: () => shareLink(n) }, svg('share'), 'Share link'),
      n.source === 'official' && n.id !== 'core' ? h('button.btn.btn--small', { type: 'button', onclick: () => suggestFlow(n) }, svg('lightbulb'), 'Suggest improvement') : null,
      canEdit(n) ? h('button.btn.btn--small', { type: 'button', onclick: () => { setEditMode(true); } }, svg('edit'), 'Edit') : null,
      S.me && !isAdmin() && n.source === 'official' && n.id !== 'core' ? h('button.btn.btn--small', { type: 'button', onclick: () => flagFlow(n) }, svg('flagOut'), 'Flag as outdated') : null));

    // Resources
    const res = (n.resources || []).filter(r => r.source === 'official' || S.overlay === 'community' || (S.me && r.createdBy === S.me.id));
    const resSec = h('section.rp-section', null, h('h3', null, 'Resources',
      S.me ? h('button.link-button', { type: 'button', onclick: () => resourceFlow(n) }, '+ Add') : null));
    if (res.length) resSec.append(h('ul.res-list', null, res.map(r => h('li' + (r.source === 'community' ? '.is-community' : ''), null, resourceLink(r)))));
    else resSec.append(h('p.empty-hint', null, 'No resources yet.'));
    body.append(resSec);

    // Relationships
    body.append(relationshipsSection(n, false));

    // Details loaded on demand: suggestions, votes, history
    const extra = h('div'); body.append(extra);
    try {
      const d = await api('node', { id: n.id });
      if (S.selected !== n.id) return;
      if (d.suggestions.length && (S.overlay === 'community' || isAdmin())) {
        const sec = h('section.rp-section', null, h('h3', null, `Community suggestions (${d.suggestions.length})`));
        for (const s of d.suggestions) sec.append(suggestionCard(n, s));
        extra.append(sec);
      }
      if (d.voteDetail && d.voteDetail.length) {
        const up = d.voteDetail.filter(v => v.value > 0).length, down = d.voteDetail.length - up;
        extra.append(h('section.rp-section', null, h('h3', null, `Votes: ${up} relevant, ${down} outdated`),
          h('ul.plain-list.hist', null, d.voteDetail.slice(0, 30).map(v => h('li', null, h('span', null, (v.value > 0 ? '👍 ' : '👎 ') + v.author + (v.reason ? ': ' + v.reason : '')), h('span', null, fmtDate(v.at)))))));
      }
      if (d.history && d.history.length) extra.append(historySection(d.history));
    } catch (e) { /* details are optional */ }
  }
  function resourceLink(r) {
    const isFile = r.kind === 'file';
    return h('a', { href: r.url, target: '_blank', rel: 'noopener' }, svg(isFile ? 'file' : 'ext'), h('span', null, r.title || r.fileName || r.url),
      isFile && r.ext ? h('span.ext', null, r.ext) : null, r.source === 'community' ? h('span.ext', null, r.status === 'pending' ? 'review' : 'community') : null);
  }
  function relationshipsSection(n, editable) {
    const sec = h('section.rp-section', null, h('h3', null, 'Relationships',
      S.me ? h('button.link-button', { type: 'button', onclick: () => startLinkFrom(n.id) }, '+ Add') : null));
    const groups = new Map();
    for (const l of S.links) {
      if (l.from !== n.id && l.to !== n.id) continue;
      if (l.source === 'community' && S.overlay !== 'community' && !editable) continue;
      const out = l.from === n.id, other = S.nodes.get(out ? l.to : l.from), t = linkTypeById(l.type);
      if (!other) continue;
      const label = l.label || t.label;
      const key = t.directed ? (out ? `This ${label} …` : `… ${label} this`) : `This ${label} …`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push({ l, other });
    }
    if (!groups.size) { sec.append(h('p.empty-hint', null, 'No relationships yet.')); return sec; }
    for (const [key, list] of groups) {
      sec.append(h('div.rel-group', null, h('h4', null, key), h('ul.rel-list', null, list.sort((a, b) => a.other.title.localeCompare(b.other.title)).map(({ l, other }) =>
        h('li' + (l.source === 'community' ? '.is-community' : ''), null,
          h('button.go', { type: 'button', onclick: () => focusNode(other.id), onmouseenter: () => { S.preview = new Set([other.id, n.id]); dirty(); }, onmouseleave: () => { S.preview = new Set(); dirty(); } },
            h('span.dot', { style: { background: layerColor(other.layer) } }), other.title),
          editable && canEditLink(l) ? linkEditControls(l) : null)))));
    }
    return sec;
  }
  function linkEditControls(l) {
    const sel = h('select.input', { 'aria-label': 'Relationship type', style: { width: 'auto', padding: '.2rem .3rem', fontSize: '.78rem' } },
      (S.settings.linkTypes || []).map(t => h('option', { value: t.id, selected: t.id === l.type }, t.label)));
    sel.addEventListener('change', () => act('linkUpdate', { id: l.id, type: sel.value }, 'Relationship changed.'));
    return h('span', { style: { display: 'flex', gap: '.15rem' } }, sel,
      h('button.icon-button', { type: 'button', title: 'Reverse direction', onclick: () => act('linkUpdate', { id: l.id, reverse: true }, 'Direction reversed.') }, h('span', { 'aria-hidden': 'true' }, '⇄')),
      h('button.icon-button', { type: 'button', title: 'Delete relationship', onclick: () => act('linkDelete', { id: l.id }, 'Relationship deleted.') }, svg('trash')));
  }
  function suggestionCard(n, s) {
    const fieldName = { title: 'title', summary: 'summary', body: 'description', other: 'other', flag: 'flag' }[s.field];
    const card = h('div.sugg', null, h('small', null, `${s.author} · ${fmtDate(s.createdAt)} · ${s.field === 'flag' ? 'flagged as outdated' : 'suggests a new ' + fieldName}`),
      s.value ? h('p', null, s.value) : null, s.note ? h('p', { style: { color: 'var(--muted)' } }, s.note) : null);
    const btns = h('div', { style: { display: 'flex', gap: '.3rem', marginTop: '.4rem' } });
    if (isAdmin()) {
      btns.append(h('button.btn.btn--small', { type: 'button', onclick: () => review('suggestion', s.id, 'accept') }, s.field === 'flag' ? 'Archive the item' : (s.field === 'other' ? 'Mark as handled' : 'Accept')),
        h('button.btn.btn--small', { type: 'button', onclick: () => rejectFlow('suggestion', s.id) }, 'Reject'));
    } else if (s.mine) btns.append(h('button.btn.btn--small', { type: 'button', onclick: () => act('suggestionWithdraw', { id: s.id }, 'Suggestion withdrawn.') }, 'Withdraw'));
    if (btns.childNodes.length) card.append(btns);
    return card;
  }
  function historySection(hist) {
    return h('section.rp-section', null, h('h3', null, 'History'),
      h('ul.plain-list.hist', null, hist.map(e => h('li', null, h('span', null, `${e.user_name}: ${describeChange(e)}`),
        h('span', null, fmtDate(e.at), ' ', !e.undone && e.action !== 'undo' ? h('button.link-button', { type: 'button', onclick: () => undo(e.id) }, 'Undo') : h('em', null, e.undone ? 'undone' : ''))))));
  }
  function describeChange(e) {
    const what = { nodes: 'item', links: 'relationship', resources: 'resource', suggestions: 'suggestion', settings: 'labels' }[e.tbl] || e.tbl;
    const verb = { create: 'added', edit: 'edited', move: 'moved', delete: 'deleted', archive: 'archived', unarchive: 'restored', restore: 'restored', merge: 'merged', undo: 'undid a change to', reconnect: 'reconnected', suggest: 'suggested', arrange: 're-arranged', settings: 'changed', 'accept-suggestion': 'accepted a suggestion for' }[e.action] || e.action.replace('review-', 'review: ');
    return `${verb} ${what}${e.title ? ' “' + e.title + '”' : ''}`;
  }

  async function vote(n, value, reason = '', quiet = false) {
    if (!requireSignin('Sign in to vote on what is still relevant.')) return;
    try {
      const r = await api('vote', { node: n.id, value, reason });
      Object.assign(n, { relevance: r.relevance, score: r.score, votes: r.votes, lifecycle: r.lifecycle });
      if (value) S.votes[n.id] = { value, reason }; else delete S.votes[n.id];
      if (!quiet) { toast(value ? 'Thanks for voting.' : 'Vote withdrawn.'); renderRight(); }
      dirty();
    } catch (e) { toast(e.message, null, true); }
  }
  function shareLink(n) {
    const url = location.origin + location.pathname + '#node=' + encodeURIComponent(n.id);
    (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => toast('Link copied.'), () => modal('Share this item', h('p.lead', null, 'Copy this link:'), h('input.input', { value: url, readonly: true, onfocus: (e) => e.target.select() })));
  }

  /* --- The editor (edit mode) --- */
  async function renderEditor(body, n) {
    body.replaceChildren();
    let readOnly = false;
    if (isAdmin()) {
      try { const r = await api('lock', { id: n.id }); if (r.lockedBy) readOnly = r.lockedBy; } catch (e) { /* ignore */ }
      if (S.selected !== n.id) return;
      if (!readOnly) { if (lockTimer) clearInterval(lockTimer); lockTimer = setInterval(() => api('lock', { id: n.id }).catch(() => {}), 45000); }
    }
    if (readOnly) {
      renderDetail(body, n).then(() => body.prepend(h('div.locked', null, `${readOnly} is editing this item. The panel is read-only until they leave it.`)));
      return;
    }
    const save = async (fields, el) => {
      try {
        const r = await api('nodeUpdate', { id: n.id, fields });
        if (r.log) { S.undoStack.push(r.log); S.redoStack = []; }
        toast('Saved.', r.log ? { label: 'Undo', fn: () => undo(r.log) } : null);
        if (el) { el.classList.remove('saved-flash'); void el.offsetWidth; el.classList.add('saved-flash'); }
        renderLeft(); dirty();
      } catch (e) { toast(e.message, null, true); }
    };
    const field = (label, el) => h('label.field', null, h('span', null, label), el);
    const txt = (key, tag = 'input', attrs = {}) => {
      const el = h(tag + '.input', Object.assign({ value: n[key] || '' }, attrs));
      if (tag === 'textarea') el.value = n[key] || '';
      el.addEventListener('change', () => save({ [key]: el.value }, el));
      return el;
    };
    const sel = (key, options, value) => {
      const el = h('select.input', null, options.map(([v, l]) => h('option', { value: v, selected: v === value }, l)));
      el.addEventListener('change', () => save({ [key]: el.value }, el).then(() => renderRight()));
      return el;
    };
    const ed = h('div.ed');
    ed.append(h('div.rp-head', null, h('span.edit-flag', null, svg('edit'), n.source === 'official' ? 'Editing official content' : 'Editing your contribution'), sourceBadge(n)));
    ed.append(field('Title', txt('title', 'input', { maxlength: 160, class: 'input ed-title' })));
    ed.append(field('Summary (one or two sentences)', txt('summary', 'textarea', { maxlength: 400, rows: 2 })));
    ed.append(field('Description', txt('body', 'textarea', { maxlength: 8000, rows: 6 })));
    ed.append(h('div.row2', null,
      field('Type', sel('type', (S.settings.types || []).filter(t => t.id !== 'hub' || n.type === 'hub').map(t => [t.id, t.label]), n.type)),
      n.id === 'core' ? h('span') : field('Main layer (ring)', sel('layer', S.layers.map(l => [l.id, `${l.name}`]), n.layer))));
    if (n.id !== 'core') {
      const sec = new Set(n.layers || []);
      ed.append(h('div.field', null, h('span', null, 'Also belongs to'), h('div.chips', null, S.layers.filter(l => l.id !== n.layer).map(l =>
        h('button.chip.chip--small', { type: 'button', 'aria-pressed': String(sec.has(l.id)), onclick: (e) => { if (sec.has(l.id)) sec.delete(l.id); else sec.add(l.id); e.currentTarget.setAttribute('aria-pressed', String(sec.has(l.id))); save({ layers: [...sec] }); } },
          h('i', { style: { width: '8px', height: '8px', borderRadius: '50%', background: l.color, display: 'inline-block' } }), l.name)))));
      const tagIn = h('input.input', { value: (n.tags || []).join(', '), placeholder: 'e.g. Assessment, Partnerships' });
      tagIn.addEventListener('change', () => save({ tags: tagIn.value.split(',').map(s => s.trim()).filter(Boolean) }, tagIn));
      ed.append(field('Interest tags (comma separated)', tagIn),
        h('p.empty-hint', { style: { marginTop: '-.4rem' } }, 'Known interests: ' + (S.settings.interests || []).join(', ')));
      const aud = new Set(n.audience || []);
      ed.append(h('div.field', null, h('span', null, 'Especially relevant for'), h('div.chips', null, [...S.nodes.values()].filter(r => r.layer === 'who' && r.type === 'role').map(r =>
        h('button.chip.chip--small', { type: 'button', 'aria-pressed': String(aud.has(r.id)), onclick: (e) => { if (aud.has(r.id)) aud.delete(r.id); else aud.add(r.id); e.currentTarget.setAttribute('aria-pressed', String(aud.has(r.id))); save({ audience: [...aud] }); } }, r.title)))));
      ed.append(field('Quick-link collection', sel('collection', [['', 'None'], ...(S.settings.collections || []).map(c => [c.id, c.label])], n.collection || '')));
    }
    if (isAdmin() && n.id !== 'core') {
      ed.append(h('div.row2', null,
        field('Lifecycle', sel('lifecycle', [['auto', 'Automatic (' + LIFECYCLE[n.lifecycleLocked ? 'active' : n.lifecycle] + ')'], ['new', 'New'], ['active', 'Active'], ['high', 'High value'], ['declining', 'Declining'], ['archived', 'Archived']],
          n.archived ? 'archived' : (n.lifecycleLocked ? n.lifecycle : 'auto'))),
        (() => {
          const o = h('input.input', { type: 'number', min: 0, max: 100, step: 5, value: n.override === null ? '' : n.override, placeholder: `Votes: ${Math.round(n.relevance)}` });
          o.addEventListener('change', () => save({ override: o.value === '' ? null : +o.value }, o));
          return field('Relevance override (0–100, empty = votes)', o);
        })()));
      ed.append(field('Guide tag (used by “Guide me” answers)', txt('topic', 'input', { maxlength: 60, placeholder: 'e.g. assessment' })));
    }
    body.append(ed);

    // Resources
    const resSec = h('section.rp-section', null, h('h3', null, 'Resources', h('button.link-button', { type: 'button', onclick: () => resourceFlow(n) }, '+ Add link' + (isAdmin() ? ' or document' : ''))));
    const res = n.resources || [];
    if (res.length) resSec.append(h('ul.res-list', null, res.map(r => h('li' + (r.source === 'community' ? '.is-community' : ''), null, resourceLink(r),
      (isAdmin() || (r.createdBy === S.me.id && r.status === 'pending')) ? h('button.icon-button', { type: 'button', title: 'Remove resource', onclick: () => act('resourceDelete', { id: r.id }, 'Resource removed.') }, svg('trash')) : null))));
    else resSec.append(h('p.empty-hint', null, 'No resources yet.'));
    body.append(resSec);
    body.append(relationshipsSection(n, true));

    if (n.id !== 'core') {
      const actions = h('section.rp-section', null, h('h3', null, 'More'));
      const row = h('div.rp-actions');
      row.append(h('button.btn.btn--small', { type: 'button', onclick: () => addNodeFlow({ parent: n.id }) }, svg('plus'), 'Add child'));
      if (isAdmin()) {
        row.append(h('button.btn.btn--small', { type: 'button', onclick: () => act('nodeDuplicate', { id: n.id }, 'Duplicated.').then(r => r && select(r.id)) }, svg('copy'), 'Duplicate'),
          h('button.btn.btn--small', { type: 'button', onclick: () => mergeFlow(n) }, svg('merge'), 'Merge into…'),
          h('button.btn.btn--small', { type: 'button', onclick: () => act('nodeArchive', { id: n.id, archived: !n.archived }, n.archived ? 'Restored from the archive.' : 'Archived.') }, svg('archive'), n.archived ? 'Unarchive' : 'Archive'));
        if (n.fixed) row.append(h('button.btn.btn--small', { type: 'button', onclick: () => act('arrange', { ids: [n.id] }, 'Placed automatically again.') }, 'Auto-place'));
      }
      row.append(h('button.btn.btn--small.btn--danger', { type: 'button', onclick: () => deleteFlow(n) }, svg('trash'), 'Delete'));
      actions.append(row);
      body.append(actions);
    }
    if (isAdmin()) {
      try { const d = await api('node', { id: n.id }); if (S.selected === n.id && d.suggestions.length) { const sec = h('section.rp-section', null, h('h3', null, `Community suggestions (${d.suggestions.length})`)); d.suggestions.forEach(s => sec.append(suggestionCard(n, s))); body.append(sec); }
        if (S.selected === n.id && d.history && d.history.length) body.append(historySection(d.history)); } catch (e) { /* optional */ }
    }
  }

  /* --- Flows: add, link, delete, merge, suggest --- */
  function officialFlag() { return isAdmin() && S.editMode; }
  function ensureCommunityView() {
    if (!officialFlag() && S.overlay !== 'community') { setOverlay('community'); toast('Switched to Official + Community, so you can see your contribution.'); }
  }
  function addNodeFlow({ x = null, y = null, parent = null } = {}) {
    if (!requireSignin('Sign in to add to the map.')) return;
    const p = parent ? S.nodes.get(parent) : null;
    const guessLayer = x !== null ? layerFromPoint(x, y) : (p ? p.layer : 'what');
    const title = h('input.input.big-input', { maxlength: 160, required: true, placeholder: 'Name of the new item' });
    const layer = h('select.input', null, S.layers.map(l => h('option', { value: l.id, selected: l.id === guessLayer }, `${l.name}: ${l.description}`)));
    const type = h('select.input', null, (S.settings.types || []).filter(t => t.id !== 'hub').map(t => h('option', { value: t.id, selected: t.id === (guessLayer === 'who' ? 'role' : 'topic') }, t.label)));
    const summary = h('textarea.input', { rows: 2, maxlength: 400, placeholder: 'One or two sentences (optional)' });
    const lt = h('select.input', null, (S.settings.linkTypes || []).map(t => h('option', { value: t.id, selected: t.id === 'part' }, t.label)));
    const err = h('p.error');
    const form = h('form', { onsubmit: async (e) => {
      e.preventDefault(); err.textContent = '';
      try {
        const r = await api('nodeCreate', { title: title.value, layer: layer.value, type: type.value, summary: summary.value, x, y, parent: parent || '', linkType: lt.value, official: officialFlag() });
        if (r.log) S.undoStack.push(r.log);
        closeModal(); ensureCommunityView();
        toast(officialFlag() ? 'Added to the official map.' : 'Added to the Community layer. An administrator will review it.');
        focusNode(r.id, { zoom: false }); renderLeft();
      } catch (e2) { err.textContent = e2.message; }
    } },
      h('h2', null, p ? `Add a child to “${p.title}”` : 'Add a node'),
      h('p.lead', null, officialFlag() ? 'This goes straight onto the official map.' : 'This goes onto the Community layer with a dashed outline. Administrators review new contributions.'),
      h('label.field', null, h('span', null, 'Title'), title),
      h('div.row2', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '.5rem' } }, h('label.field', null, h('span', null, 'Layer'), layer), h('label.field', null, h('span', null, 'Type'), type)),
      p ? h('label.field', null, h('span', null, `The new item … “${p.title}”`), lt) : null,
      h('label.field', null, h('span', null, 'Summary'), summary), err,
      h('div.card-actions', null, h('button.btn', { type: 'button', onclick: closeModal }, 'Cancel'), h('button.btn.btn--primary', { type: 'submit' }, 'Add')));
    modal(null, form); title.focus();
  }
  function layerFromPoint(x, y) {
    const r = Math.hypot(x, y); let a = Math.atan2(y, x);
    const sec = sectors(); let best = null, bd = Infinity;
    for (const [id, s] of Object.entries(sec)) {
      let aa = a; while (aa < s.a0) aa += Math.PI * 2; while (aa >= s.a0 + Math.PI * 2) aa -= Math.PI * 2;
      if (aa > s.a1) continue;
      const d = Math.abs(r - s.r); if (d < bd) { bd = d; best = id; }
    }
    return best || 'what';
  }
  function startLinkFrom(id) {
    if (!requireSignin('Sign in to add relationships.')) return;
    S.linkFrom = id; canvas.classList.add('is-linking');
    toast('Now click the item to connect “' + S.nodes.get(id).title + '” to. Press Esc to cancel.', null, false, 0);
    canvas.focus();
  }
  function chooseLinkType(from, to, x, y) {
    if (!requireSignin('Sign in to add relationships.')) return;
    const a = S.nodes.get(from), b = S.nodes.get(to);
    menu(x, y, [{ label: `${a.title} …` }, ...(S.settings.linkTypes || []).map(t => ({ text: `${t.label} “${b.title}”`, fn: async () => {
      const r = await act('linkCreate', { from, to, type: t.id, official: officialFlag() }, officialFlag() ? 'Relationship added.' : 'Relationship suggested on the Community layer.');
      if (r) ensureCommunityView();
    } }))]);
  }
  function deleteFlow(n) {
    const hasKids = S.links.some(l => l.to === n.id && l.type === 'part');
    modal('Delete “' + n.title + '”?',
      h('p.lead', null, isAdmin() ? 'It disappears from the map at once. You can restore it from the Recycle bin for 30 days.' : 'Your contribution will be removed.'),
      h('div', { style: { display: 'grid', gap: '.5rem' } },
        h('button.btn.btn--danger', { type: 'button', onclick: async () => { closeModal(); const r = await act('nodeDelete', { id: n.id, mode: 'delete' }, 'Deleted.'); if (r) select(null); } }, 'Delete it and its relationships'),
        hasKids ? h('button.btn', { type: 'button', onclick: async () => { closeModal(); const r = await act('nodeDelete', { id: n.id, mode: 'reconnect' }, 'Deleted; its sub-items now hang from its parent.'); if (r) select(null); } }, 'Delete it, and reconnect its sub-items to its parent') : null,
        h('button.btn', { type: 'button', onclick: closeModal }, 'Cancel')));
  }
  function pickerField(onPick, exclude) {
    const input = h('input.input', { placeholder: 'Type to find an item…', 'aria-label': 'Find an item' });
    const list = h('ul.picker-results');
    const run = () => { list.replaceChildren(); for (const hit of searchNodes(input.value, { limit: 8 }).filter(x => x.n.id !== exclude)) list.append(h('li', null, h('button', { type: 'button', onclick: () => onPick(hit.n) }, h('span.result__dot', { style: { background: layerColor(hit.n.layer) } }), hit.n.title, h('small', { style: { color: 'var(--muted)' } }, ' · ' + typeById(hit.n.type).label)))); };
    input.addEventListener('input', run);
    return [input, list];
  }
  function mergeFlow(n) {
    const [input, list] = pickerField((target) => {
      modal('Merge into “' + target.title + '”?', h('p.lead', null, `“${n.title}” will be folded into “${target.title}”. Its relationships, votes, pins and resources move over, and old links to it keep working.`),
        h('div.card-actions', null, h('button.btn', { type: 'button', onclick: closeModal }, 'Cancel'),
          h('button.btn.btn--primary', { type: 'button', onclick: async () => { closeModal(); const r = await act('nodeMerge', { id: n.id, into: target.id }, 'Merged.'); if (r) select(target.id); } }, 'Merge')));
    }, n.id);
    modal('Merge “' + n.title + '” into…', h('p.lead', null, 'Choose the item that stays.'), input, list);
    input.focus();
  }
  function suggestFlow(n) {
    if (!requireSignin('Sign in to suggest improvements.')) return;
    const fields = [['summary', 'Summary'], ['body', 'Description'], ['title', 'Title'], ['other', 'Something else (a missing link, resource, …)']];
    const f = h('select.input', null, fields.map(([v, l]) => h('option', { value: v }, l)));
    const current = h('div.current');
    const proposal = h('textarea.input', { rows: 7, maxlength: 8000 });
    const note = h('input.input', { maxlength: 400, placeholder: 'Why this change? (optional)' });
    const sync = () => { const v = f.value; current.textContent = v === 'other' ? '—' : (n[v] || '(empty)'); proposal.value = v === 'other' ? '' : (n[v] || ''); };
    f.addEventListener('change', sync); sync();
    const err = h('p.error');
    modal('Suggest an improvement', h('p.lead', null, 'The official text stays as it is. Administrators see your suggestion next to it and decide.'),
      h('label.field', null, h('span', null, 'What do you want to improve?'), f),
      h('div.side-by-side', null, h('div.field', null, h('span', null, 'Now'), current), h('label.field', null, h('span', null, 'Your suggestion'), proposal)),
      h('label.field', null, h('span', null, 'Note'), note), err,
      h('div.card-actions', null, h('button.btn', { type: 'button', onclick: closeModal }, 'Cancel'),
        h('button.btn.btn--primary', { type: 'button', onclick: async () => {
          try { await api('suggest', { node: n.id, field: f.value, value: proposal.value, note: note.value }); closeModal(); toast('Thanks! Your suggestion is waiting for review.'); renderRight(); }
          catch (e) { err.textContent = e.message; }
        } }, 'Send suggestion')));
  }
  function flagFlow(n) {
    const note = h('input.input', { maxlength: 400, placeholder: 'What is outdated? (optional)' });
    modal('Flag “' + n.title + '” as outdated?', h('p.lead', null, 'Administrators decide whether to archive it.'), note,
      h('div.card-actions', null, h('button.btn', { type: 'button', onclick: closeModal }, 'Cancel'),
        h('button.btn.btn--primary', { type: 'button', onclick: async () => { try { await api('suggest', { node: n.id, field: 'flag', note: note.value }); closeModal(); toast('Flag sent to the administrators.'); } catch (e) { toast(e.message, null, true); } } }, 'Flag')));
  }
  function resourceFlow(n) {
    if (!requireSignin('Sign in to add resources.')) return;
    const url = h('input.input', { type: 'url', placeholder: 'https://…' });
    const title = h('input.input', { maxlength: 120, placeholder: 'What is it? e.g. “Rubric template”' });
    const file = h('input', { type: 'file', accept: '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.odt,.ods,.odp,.txt,.csv,.png,.jpg,.jpeg,.webp' });
    const err = h('p.error');
    modal('Add a resource to “' + n.title + '”',
      h('p.lead', null, officialFlag() ? 'Added to the official item.' : 'Shown on the Community layer until an administrator reviews it.'),
      h('label.field', null, h('span', null, 'Web address'), url),
      isAdmin() ? h('label.field', null, h('span', null, '…or upload a document (max 25 MB)'), file) : null,
      h('label.field', null, h('span', null, 'Title'), title), err,
      h('div.card-actions', null, h('button.btn', { type: 'button', onclick: closeModal }, 'Cancel'),
        h('button.btn.btn--primary', { type: 'button', onclick: async (e) => {
          err.textContent = ''; e.target.disabled = true;
          try {
            if (file.files && file.files[0]) {
              const fd = new FormData(); fd.append('file', file.files[0]);
              const up = await api('upload', fd);
              await api('resourceAdd', { node: n.id, kind: 'file', file: up.file.id, title: title.value || up.file.original_name, official: officialFlag() });
            } else await api('resourceAdd', { node: n.id, kind: 'url', url: url.value.trim(), title: title.value, official: officialFlag() });
            closeModal(); toast('Resource added.'); if (!officialFlag()) ensureCommunityView(); renderRight();
          } catch (e2) { err.textContent = e2.message; e.target.disabled = false; }
        } }, 'Add')));
    url.focus();
  }

  /* --- Context menus --- */
  function menu(x, y, items) {
    const m = $('#ctxMenu'); m.replaceChildren();
    for (const it of items) {
      if (it === '-') { m.append(h('hr')); continue; }
      if (it.label) { m.append(h('div.label', null, it.label)); continue; }
      m.append(h('button' + (it.danger ? '.danger' : ''), { type: 'button', role: 'menuitem', onclick: () => { closeMenus(); it.fn(); } }, it.icon ? svg(it.icon) : null, it.text));
    }
    m.hidden = false;
    const r = m.getBoundingClientRect();
    m.style.left = clamp(x, 8, innerWidth - r.width - 8) + 'px'; m.style.top = clamp(y, 8, innerHeight - r.height - 8) + 'px';
    const first = m.querySelector('button'); if (first) first.focus();
  }
  function closeMenus() { $('#ctxMenu').hidden = true; }
  document.addEventListener('pointerdown', (e) => { if (!e.target.closest('#ctxMenu')) closeMenus(); });
  $('#ctxMenu').addEventListener('keydown', (e) => {
    const btns = $$('#ctxMenu button'); const i = btns.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); (btns[i + 1] || btns[0]).focus(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); (btns[i - 1] || btns[btns.length - 1]).focus(); }
  });
  function nodeMenu(n, x, y) {
    const items = [{ label: n.title }, { text: 'Open', icon: 'eye', fn: () => focusNode(n.id) },
      { text: isPinned(n.id) ? 'Unpin' : 'Pin to quick links', icon: 'pin', fn: () => togglePin(n) },
      { text: 'Copy link', icon: 'share', fn: () => shareLink(n) }];
    if (S.me) {
      items.push('-', { text: 'Add child', icon: 'plus', fn: () => addNodeFlow({ parent: n.id }) }, { text: 'Add relationship', icon: 'link', fn: () => startLinkFrom(n.id) });
      if (n.source === 'official' && n.id !== 'core') items.push({ text: 'Suggest an improvement', icon: 'lightbulb', fn: () => suggestFlow(n) });
    }
    if (canEdit(n) && n.id !== 'core') {
      items.push('-', { text: 'Edit', icon: 'edit', fn: () => { setEditMode(true); select(n.id); } });
      if (isAdmin()) {
        items.push({ text: 'Move to layer…', icon: 'view', fn: () => menu(x, y, [{ label: 'Move to layer' }, ...S.layers.filter(l => l.id !== n.layer).map(l => ({ text: l.name, fn: () => act('nodeUpdate', { id: n.id, fields: { layer: l.id } }, `Moved to ${l.name}.`) }))]) },
          { text: 'Duplicate', icon: 'copy', fn: () => act('nodeDuplicate', { id: n.id }, 'Duplicated.') },
          { text: 'Copy (to paste elsewhere)', icon: 'copy', fn: () => { S.copied = n.id; toast('Copied. Right-click empty space and choose Paste.'); } },
          { text: 'Merge into…', icon: 'merge', fn: () => mergeFlow(n) },
          { text: n.archived ? 'Unarchive' : 'Archive', icon: 'archive', fn: () => act('nodeArchive', { id: n.id, archived: !n.archived }, n.archived ? 'Restored.' : 'Archived.') });
      }
      items.push({ text: 'Delete', icon: 'trash', danger: true, fn: () => deleteFlow(n) });
    }
    menu(x, y, items);
  }
  function linkMenu(l, x, y) {
    const a = S.nodes.get(l.from), b = S.nodes.get(l.to), t = linkTypeById(l.type);
    const items = [{ label: `${a.title} ${t.label} ${b.title}` }, { text: 'Open “' + a.title + '”', fn: () => focusNode(a.id) }, { text: 'Open “' + b.title + '”', fn: () => focusNode(b.id) }];
    if (canEditLink(l)) items.push('-', { text: 'Change type…', icon: 'edit', fn: () => menu(x, y, [{ label: 'Change type' }, ...(S.settings.linkTypes || []).map(tt => ({ text: tt.label, fn: () => act('linkUpdate', { id: l.id, type: tt.id }, 'Relationship changed.') }))]) },
      { text: 'Reverse direction', fn: () => act('linkUpdate', { id: l.id, reverse: true }, 'Direction reversed.') },
      { text: 'Delete relationship', icon: 'trash', danger: true, fn: () => act('linkDelete', { id: l.id }, 'Relationship deleted.') });
    menu(x, y, items);
  }
  function emptyMenu([wx, wy], x, y) {
    const items = [{ text: 'Add node here', icon: 'plus', fn: () => addNodeFlow({ x: wx, y: wy }) }];
    if (isAdmin() && S.copied && S.nodes.has(S.copied)) items.push({ text: 'Paste “' + S.nodes.get(S.copied).title + '”', icon: 'copy', fn: async () => {
      const r = await act('nodeDuplicate', { id: S.copied }, 'Pasted.'); if (r) { await api('nodeMove', { moves: [{ id: r.id, x: wx, y: wy }] }); const nn = S.nodes.get(r.id); if (nn) { nn.x = wx; nn.y = wy; nn.fixed = true; dirty(); } }
    } });
    if (isAdmin()) items.push({ text: 'Arrange this region', icon: 'view', fn: () => arrangeRegion(wx, wy) });
    if (S.me) items.push({ text: 'Save current view', icon: 'view', fn: saveViewFlow });
    items.push('-', { text: 'Recentre', fn: () => fitAll() });
    menu(x, y, items);
  }
  function arrangeRegion(wx, wy) {
    const r = Math.max(W, H) / S.cam.k / 2;
    const ids = [...S.nodes.values()].filter(n => n.fixed && Math.hypot(n.x - wx, n.y - wy) < r).map(n => n.id);
    if (!ids.length) { toast('Everything here is already placed automatically.'); return; }
    act('arrange', { ids }, `Re-arranged ${ids.length} item${ids.length > 1 ? 's' : ''}.`);
  }

  /* ================= 7. Left panel: quick links ================= */
  const pinnedColl = () => S.collections.find(c => c.kind === 'pinned');
  const viewsColl = () => S.collections.find(c => c.kind === 'views');
  const isPinned = (id) => !!(pinnedColl() && pinnedColl().items.some(i => i.node === id));
  const openColls = new Set(JSON.parse(localStorage.getItem('connects.open') || '["pinned","views"]'));
  const saveOpen = () => localStorage.setItem('connects.open', JSON.stringify([...openColls]));
  async function togglePin(n) {
    if (!requireSignin('Sign in to pin items to your quick links.')) return;
    try {
      if (isPinned(n.id)) { await api('item', { op: 'unpin', node: n.id }); toast('Unpinned.'); }
      else { await api('item', { op: 'add', collection: 'pinned', kind: 'node', node: n.id }); toast('Pinned to your quick links.'); openColls.add('pinned'); saveOpen(); }
      renderLeft(); if (S.selected === n.id) renderRight();
    } catch (e) { toast(e.message, null, true); }
  }
  function addToCollectionMenu(n, anchor) {
    if (!requireSignin('Sign in to make your own collections.')) return;
    const r = anchor.getBoundingClientRect();
    const custom = S.collections.filter(c => c.kind === 'custom');
    menu(r.left, r.bottom + 4, [{ label: 'Add to collection' }, ...custom.map(c => ({ text: c.name, icon: 'folder', fn: async () => {
      try { await api('item', { op: 'add', collection: c.id, kind: 'node', node: n.id }); openColls.add(String(c.id)); saveOpen(); toast(`Added to “${c.name}”.`); } catch (e) { toast(e.message, null, true); }
    } })), '-', { text: '+ New collection…', icon: 'plus', fn: () => newCollectionFlow([{ kind: 'node', node: n.id }]) }]);
  }
  function newCollectionFlow(items = []) {
    if (!requireSignin('Sign in to make your own collections.')) return;
    const name = h('input.input', { maxlength: 60, placeholder: 'e.g. My semester prep' });
    const go = async () => { try { const r = await api('collection', { op: 'create', name: name.value, items }); closeModal(); const c = r.collections[r.collections.length - 1]; if (c) openColls.add(String(c.id)); saveOpen(); toast('Collection created.'); } catch (e) { toast(e.message, null, true); } };
    modal('New collection', h('form', { onsubmit: (e) => { e.preventDefault(); go(); } }, h('label.field', null, h('span', null, 'Name'), name),
      h('div.card-actions', null, h('button.btn', { type: 'button', onclick: closeModal }, 'Cancel'), h('button.btn.btn--primary', { type: 'submit' }, 'Create'))));
    name.focus();
  }
  function currentView() {
    return { cam: { x: Math.round(S.cam.x), y: Math.round(S.cam.y), k: +S.cam.k.toFixed(3) }, overlay: S.overlay, layers: [...S.layerOn], archived: S.showArchived, selected: S.selected || null };
  }
  function applyView(v) {
    if (!v) return;
    if (v.overlay) setOverlay(v.overlay, true);
    if (v.layers) S.layerOn = new Set(v.layers.filter(id => layerById(id)));
    S.showArchived = !!v.archived; renderLayerBar();
    if (v.cam) flyTo(v.cam.x, v.cam.y, v.cam.k);
    if (v.selected && S.nodes.has(v.selected)) select(v.selected); else select(null);
  }
  function saveViewFlow() {
    if (!requireSignin('Sign in to save views.')) return;
    const offLayers = S.layers.filter(l => !S.layerOn.has(l.id)).length;
    const suggested = [S.selected ? S.nodes.get(S.selected).title : 'My view', S.overlay === 'official' ? 'Official only' : 'with Community', offLayers ? 'some layers hidden' : ''].filter(Boolean).join(', ');
    const name = h('input.input', { maxlength: 120, value: suggested });
    const go = async () => { try { await api('item', { op: 'add', collection: 'views', kind: 'view', view: currentView(), title: name.value || 'Saved view' }); closeModal(); openColls.add('views'); saveOpen(); toast('View saved in your quick links.'); } catch (e) { toast(e.message, null, true); } };
    modal('Save current view', h('p.lead', null, 'Saves where you are looking, which layers are on and Official / Community, so you can come back with one click.'),
      h('form', { onsubmit: (e) => { e.preventDefault(); go(); } }, h('label.field', null, h('span', null, 'Name'), name),
        h('div.card-actions', null, h('button.btn', { type: 'button', onclick: closeModal }, 'Cancel'), h('button.btn.btn--primary', { type: 'submit' }, 'Save'))));
    name.select();
  }

  let dragItem = null;
  function renderLeft() {
    const body = $('#leftBody'); if (!body) return;
    body.replaceChildren();
    if (S.me && ['beginner', 'intermediate'].includes(S.me.experience)) {
      const start = [...S.nodes.values()].find(n => n.topic === 'getting-started' && (!S.me.role || (n.audience || []).includes(S.me.role))) || [...S.nodes.values()].find(n => n.topic === 'getting-started');
      if (start) body.append(h('button.start-here', { type: 'button', onclick: () => focusNode(start.id) }, svg('flag', 'item__icon'), h('span', null, 'Start here', h('small', null, start.title))));
    }
    if (S.me) {
      for (const c of S.collections) body.append(collectionBlock(c));
      body.append(h('div.left-actions', null,
        h('button.btn.btn--small', { type: 'button', onclick: () => newCollectionFlow() }, svg('plus'), 'New collection'),
        h('button.btn.btn--small', { type: 'button', onclick: saveViewFlow }, svg('view'), 'Save current view')));
    } else {
      body.append(h('p.empty-hint', { style: { padding: '.2rem .4rem .6rem' } }, 'Pin items, make collections and save views: ', h('button.link-button', { type: 'button', onclick: () => openCard('signup') }, 'make CONNECTS yours'), '.'));
    }
    // Default collections (from the content types). Users may hide or copy them, not edit them.
    const hidden = new Set((S.me && S.me.prefs && S.me.prefs.hiddenCollections) || []);
    const defaults = (S.settings.collections || []).filter(c => c.quickLink && !hidden.has(c.id));
    if (defaults.length) body.append(h('h2.panel-label', { style: { padding: '.8rem .4rem .2rem' } }, 'CONNECTS collections'));
    for (const c of defaults) {
      const items = [...S.nodes.values()].filter(n => n.collection === c.id && visible(n)).sort((a, b) => a.title.localeCompare(b.title));
      body.append(collectionBlock({ id: 'd-' + c.id, name: c.label, kind: 'default', color: c.color, url: c.url, items: items.map(n => ({ kind: 'node', node: n.id })), def: c }));
    }
    if (hidden.size && S.me) body.append(h('button.link-button', { type: 'button', style: { margin: '.4rem', fontSize: '.82rem' }, onclick: () => savePrefs({ hiddenCollections: [] }).then(renderLeft) }, `Show ${hidden.size} hidden collection${hidden.size > 1 ? 's' : ''}`));
  }
  function collectionBlock(c) {
    const key = String(c.kind === 'pinned' || c.kind === 'views' ? c.kind : c.id);
    const open = openColls.has(key);
    const items = (c.items || []).filter(i => i.kind !== 'node' || S.nodes.has(S.redirects[i.node] || i.node));
    const block = h('section.coll');
    const tools = h('div.coll__tools');
    if (c.kind === 'custom') tools.append(
      h('button.icon-button', { type: 'button', title: 'Rename', onclick: () => renameFlow(c) }, svg('edit')),
      h('button.icon-button', { type: 'button', title: 'Delete collection', onclick: () => modal(`Delete “${c.name}”?`, h('p.lead', null, 'The items stay on the map; only this list goes.'), h('div.card-actions', null, h('button.btn', { type: 'button', onclick: closeModal }, 'Cancel'), h('button.btn.btn--danger', { type: 'button', onclick: async () => { closeModal(); try { await api('collection', { op: 'delete', id: c.id }); } catch (e) { toast(e.message, null, true); } } }, 'Delete'))) }, svg('trash')));
    if (c.kind === 'default') {
      if (c.url) tools.append(h('a.icon-button', { href: c.url, target: '_blank', rel: 'noopener', title: 'See all on connects-research.nl' }, svg('ext')));
      tools.append(h('button.icon-button', { type: 'button', title: 'Show these on the map', onclick: () => showOnMap(items.map(i => i.node), c.name) }, svg('eye')));
      if (S.me) tools.append(
        h('button.icon-button', { type: 'button', title: 'Copy into my own collection', onclick: async () => { try { await api('collection', { op: 'create', name: c.name + ' (my copy)', items: items.map(i => ({ kind: 'node', node: i.node })) }); toast('Copied into your collections. You can change the copy.'); } catch (e) { toast(e.message, null, true); } } }, svg('copy')),
        h('button.icon-button', { type: 'button', title: 'Hide this collection', onclick: () => { const hid = new Set((S.me.prefs && S.me.prefs.hiddenCollections) || []); hid.add(c.def.id); savePrefs({ hiddenCollections: [...hid] }).then(renderLeft); } }, svg('x')));
    }
    const head = h('div.coll__head', null,
      h('button.coll__toggle', { type: 'button', 'aria-expanded': String(open), onclick: () => { if (openColls.has(key)) openColls.delete(key); else openColls.add(key); saveOpen(); renderLeft(); } },
        svg('chev'), c.color ? h('span.coll__swatch', { style: { background: c.color } }) : (c.kind === 'pinned' ? svg('pin', 'item__icon') : c.kind === 'views' ? svg('view', 'item__icon') : svg('folder', 'item__icon')),
        h('span.coll__name', null, c.name), h('span.coll__count', null, String(items.length))), tools);
    // drag target: drop an item on the heading to move it here
    if (c.kind !== 'default') {
      head.addEventListener('dragover', (e) => { if (dragItem) { e.preventDefault(); head.classList.add('drop-into'); } });
      head.addEventListener('dragleave', () => head.classList.remove('drop-into'));
      head.addEventListener('drop', (e) => { e.preventDefault(); head.classList.remove('drop-into'); moveItem(dragItem, c, items.length); });
      if (c.kind === 'custom') {
        head.draggable = true;
        head.addEventListener('dragstart', (e) => { dragItem = { collection: c.id }; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', c.name); });
        head.addEventListener('dragend', () => { dragItem = null; });
      }
    }
    block.append(head);
    if (open) {
      const ul = h('ul.coll__items');
      if (!items.length) ul.append(h('li.empty-hint', null, c.kind === 'pinned' ? 'Use the pin on any item to keep it here.' : c.kind === 'views' ? 'Use “Save current view” below.' : c.kind === 'custom' ? 'Drag items here, or use “Add to collection” on an item.' : 'Nothing visible right now.'));
      items.forEach((it, idx) => ul.append(itemRow(it, c, idx)));
      block.append(ul);
    }
    return block;
  }
  function itemRow(it, c, idx) {
    let label, dot = null, go;
    if (it.kind === 'node') {
      const n = S.nodes.get(S.redirects[it.node] || it.node);
      label = it.title || n.title; dot = h('span.item__dot', { style: { background: layerColor(n.layer), opacity: visible(n) ? 1 : .4 } });
      go = () => focusNode(n.id);
    } else if (it.kind === 'view') { label = it.title || 'Saved view'; dot = svg('view', 'item__icon'); go = () => applyView(it.view); }
    else { label = it.title || it.url; dot = svg('ext', 'item__icon'); go = () => window.open(it.url, '_blank', 'noopener'); }
    const li = h('li.item', null, h('button.item__go', { type: 'button', onclick: go,
      onmouseenter: () => { if (it.kind === 'node') { S.preview = new Set([S.redirects[it.node] || it.node]); dirty(); } }, onmouseleave: () => { S.preview = new Set(); dirty(); } }, dot, h('span', null, label)));
    if (c.kind !== 'default') {
      li.append(h('button.item__x', { type: 'button', title: 'Remove', 'aria-label': 'Remove ' + label, onclick: async () => { try { await api('item', { op: 'remove', id: it.id }); } catch (e) { toast(e.message, null, true); } } }, svg('x')));
      li.draggable = true;
      li.addEventListener('dragstart', (e) => { dragItem = { item: it.id, kind: it.kind }; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', label); });
      li.addEventListener('dragend', () => { dragItem = null; $$('.drop-before').forEach(x => x.classList.remove('drop-before')); });
      li.addEventListener('dragover', (e) => { if (dragItem && dragItem.item) { e.preventDefault(); li.classList.add('drop-before'); } });
      li.addEventListener('dragleave', () => li.classList.remove('drop-before'));
      li.addEventListener('drop', (e) => { e.preventDefault(); e.stopPropagation(); li.classList.remove('drop-before'); moveItem(dragItem, c, idx); });
    } else if (S.me) {
      li.draggable = true;   // default items can be dragged into my own collections (a copy)
      li.addEventListener('dragstart', (e) => { dragItem = { node: it.node }; e.dataTransfer.setData('text/plain', label); });
      li.addEventListener('dragend', () => { dragItem = null; });
    }
    return li;
  }
  async function moveItem(d, c, index) {
    if (!d) return;
    try {
      if (d.collection) {   // reorder collections
        const order = S.collections.filter(x => x.kind === 'custom').map(x => x.id).filter(id => id !== d.collection);
        const at = order.indexOf(c.id); order.splice(at < 0 ? order.length : at, 0, d.collection);
        await api('collectionOrder', { order });
      } else if (d.node) await api('item', { op: 'add', collection: c.kind === 'pinned' ? 'pinned' : c.id, kind: 'node', node: d.node });
      else await api('item', { op: 'move', id: d.item, collection: c.id, index });
      openColls.add(String(c.kind === 'custom' ? c.id : c.kind)); saveOpen();
    } catch (e) { toast(e.message, null, true); }
    dragItem = null;
  }
  function renameFlow(c) {
    const name = h('input.input', { maxlength: 60, value: c.name });
    const go = async () => { try { await api('collection', { op: 'rename', id: c.id, name: name.value }); closeModal(); } catch (e) { toast(e.message, null, true); } };
    modal('Rename collection', h('form', { onsubmit: (e) => { e.preventDefault(); go(); } }, h('label.field', null, h('span', null, 'Name'), name),
      h('div.card-actions', null, h('button.btn', { type: 'button', onclick: closeModal }, 'Cancel'), h('button.btn.btn--primary', { type: 'submit' }, 'Rename'))));
    name.select();
  }
  function showOnMap(ids, label) {
    S.searchHits = new Set(ids); select(null); fitAll(); dirty();
    toast(`Showing ${ids.length} item${ids.length === 1 ? '' : 's'}: ${label}.`, { label: 'Clear', fn: () => { S.searchHits = null; dirty(); } }, false, 8000);
  }
  $('#leftCollapse').addEventListener('click', () => {
    const lp = $('#leftPanel');
    if (matchMedia('(max-width: 900px)').matches) { lp.classList.toggle('is-open-sheet'); return; }
    const c = !lp.classList.contains('is-collapsed');
    lp.classList.toggle('is-collapsed', c); document.body.classList.toggle('left-collapsed', c);
    $('#leftCollapse').setAttribute('aria-expanded', String(!c));
    localStorage.setItem('connects.left', c ? '0' : '1');
    setTimeout(resize, 220);
  });

  /* Modal and toasts */
  function modal(title, ...content) {
    const box = $('#modalBox'); box.replaceChildren();
    if (title) box.append(h('h2', { id: 'modalTitle' }, title));
    box.append(...content.filter(Boolean));
    box.setAttribute('aria-labelledby', 'modalTitle');
    $('#modal').hidden = false;
    const f = box.querySelector('input, select, textarea, button'); if (f) setTimeout(() => f.focus(), 20);
  }
  function closeModal() { $('#modal').hidden = true; }
  $('#modal').addEventListener('pointerdown', (e) => { if (e.target.id === 'modal') closeModal(); });
  let stickyToast = null;
  function toast(msg, action = null, error = false, ms = 4500) {
    const t = h('div.toast' + (error ? '.is-error' : ''), { role: error ? 'alert' : 'status' }, h('span', null, msg));
    if (action) t.append(h('button', { type: 'button', onclick: () => { t.remove(); action.fn(); } }, action.label));
    $('#toasts').append(t);
    while ($('#toasts').children.length > 3) $('#toasts').firstChild.remove();
    if (ms) setTimeout(() => t.remove(), error ? 7000 : ms); else { toastClear(); stickyToast = t; }
  }
  function toastClear() { if (stickyToast) { stickyToast.remove(); stickyToast = null; } }

  /* ================= 8. Search and the guide ================= */
  function lev(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i]; let best = i;
      for (let j = 1; j <= b.length; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cur[j] = Math.min(cur[j], prev[j - 2] + 1);
        best = Math.min(best, cur[j]);
      }
      if (best > max) return max + 1;
      prev = cur;
    }
    return prev[b.length];
  }
  function matchToken(tok, text) {
    if (!text) return 0;
    const i = text.indexOf(tok);
    if (i >= 0) return (i === 0 || /\W/.test(text[i - 1])) ? 1 : .75;
    if (tok.length < 4) return 0;
    const max = tok.length >= 7 ? 2 : 1;
    for (const w of text.split(/[^a-z0-9]+/)) {
      if (w.length < 3) continue;
      if (lev(tok, w.slice(0, tok.length + 1), max) <= max || lev(tok, w, max) <= max) return .6;
    }
    return 0;
  }
  function passesFilters(n) {
    const f = S.filters;
    if (n.status === 'rejected') return false;
    if (n.source === 'community' && S.overlay !== 'community') return false;   // search respects the toggle
    if (n.archived && !f.archived && !S.showArchived) return false;
    if (f.layers.size && !f.layers.has(n.layer) && !(n.layers || []).some(l => f.layers.has(l))) return false;
    if (f.types.size && !f.types.has(n.type)) return false;
    if (f.source && n.source !== f.source) return false;
    if (f.lifecycle && n.lifecycle !== f.lifecycle) return false;
    if (f.mine && !S.personal.has(n.id)) return false;
    return true;
  }
  function searchNodes(q, { limit = 60 } = {}) {
    const toks = norm(q).trim().split(/\s+/).filter(Boolean);
    if (!toks.length) return [];
    const hits = [];
    for (const n of S.nodes.values()) {
      if (!passesFilters(n)) continue;
      const fields = [
        [norm(n.title), 10], [norm((n.tags || []).join(' ')), 6], [norm(n.summary), 3], [norm(n.body), 1],
        [norm((n.resources || []).map(r => (r.title || '') + ' ' + (r.fileName || '')).join(' ')), 4], [norm(n.author || ''), 3], [norm(typeById(n.type).label), 2],
      ];
      let total = 0, ok = true, inDocs = false;
      for (const t of toks) {
        let best = 0;
        fields.forEach(([txt, w], i) => { const m = matchToken(t, txt) * w; if (m > best) { best = m; if (i === 4) inDocs = true; } });
        if (!best) { ok = false; break; }
        total += best;
      }
      if (!ok) continue;
      if (norm(n.title) === toks.join(' ')) total += 10;
      const dist = S.roleDist.has(n.id) ? S.roleDist.get(n.id) : 6;
      hits.push({ n, text: total, rank: total + n.score / 50 - dist * .25, inDocs });
    }
    hits.sort((a, b) => b.rank - a.rank);
    return hits.slice(0, limit);
  }
  function searchLinks(q) {
    const toks = norm(q).trim().split(/\s+/).filter(Boolean);
    if (!toks.length) return [];
    const out = [];
    for (const l of S.links) {
      if (l.source === 'community' && S.overlay !== 'community') continue;
      const a = S.nodes.get(l.from), b = S.nodes.get(l.to); if (!a || !b || !passesFilters(a) || !passesFilters(b)) continue;
      const lbl = norm((l.label || '') + ' ' + linkTypeById(l.type).label);
      const sentence = norm(a.title) + ' ' + lbl + ' ' + norm(b.title);
      if (!toks.some(t => matchToken(t, lbl))) continue;
      if (!toks.every(t => matchToken(t, sentence))) continue;
      out.push(l);
      if (out.length >= 6) break;
    }
    return out;
  }
  const GROUPS = [
    ['Roles', (n) => n.type === 'role'],
    ['Processes', (n) => ['activity', 'topic', 'deliverable', 'milestone', 'hub'].includes(n.type)],
    ['Concepts', (n) => ['principle', 'method'].includes(n.type)],
    ['Documents', (n, hit) => n.type === 'document' || hit.inDocs],
    ['Resources', () => true],
  ];
  let results = [], active = -1;
  const sInput = $('#searchInput'), sBox = $('#searchResults');
  function runSearch() {
    const q = sInput.value.trim();
    results = []; active = -1;
    if (q.length < 2) { sBox.hidden = true; sInput.setAttribute('aria-expanded', 'false'); S.preview = new Set(); dirty(); return; }
    const hits = searchNodes(q);
    const links = searchLinks(q);
    sBox.replaceChildren();
    const groups = new Map([...GROUPS.map(g => [g[0], []]), ['Relationships', []], ['Community', []]]);
    for (const hit of hits) {
      if (hit.n.source === 'community') { groups.get('Community').push(hit); continue; }
      const g = GROUPS.find(([, f]) => f(hit.n, hit)); groups.get(g[0]).push(hit);
    }
    groups.set('Relationships', links.map(l => ({ link: l })));
    let count = 0;
    for (const [name, list] of groups) {
      if (!list.length) continue;
      sBox.append(h('div.results__group', { role: 'presentation' }, name));
      for (const hit of list.slice(0, name === 'Resources' ? 8 : 6)) {
        const idx = results.length; results.push(hit); count++;
        let row;
        if (hit.link) {
          const a = S.nodes.get(hit.link.from), b = S.nodes.get(hit.link.to);
          row = h('button.result', { type: 'button', role: 'option', id: 'res-' + idx, 'aria-selected': 'false' }, h('span.result__dot', { style: { background: PAL.amber } }),
            h('span.result__main', null, h('span.result__title', null, `${a.title} → ${b.title}`), h('span.result__sub', null, hit.link.label || linkTypeById(hit.link.type).label)));
        } else {
          const n = hit.n, layer = layerById(n.layer);
          row = h('button.result', { type: 'button', role: 'option', id: 'res-' + idx, 'aria-selected': 'false' }, h('span.result__dot', { style: { background: layerColor(n.layer) } }),
            h('span.result__main', null, h('span.result__title', null, highlight(n.title, q)), h('span.result__sub', null, [typeById(n.type).label, layer ? layer.name : '', n.summary].filter(Boolean).join(' · '))),
            n.source === 'community' ? h('span.result__badge', null, 'community') : null, n.archived ? h('span.result__badge', null, 'archived') : null);
        }
        row.addEventListener('mouseenter', () => setActive(idx));
        row.addEventListener('mousedown', (e) => e.preventDefault());
        row.addEventListener('click', () => choose(idx));
        sBox.append(row);
      }
    }
    if (!count) sBox.append(h('div.results__empty', null, 'Nothing found. Try another word, check the filters, or ', h('button.link-button', { type: 'button', onclick: openBot }, 'let the guide help'), '.'));
    sBox.append(h('div.results__footer', null,
      hits.length ? h('button.link-button', { type: 'button', onmousedown: (e) => e.preventDefault(), onclick: () => { showOnMap(hits.map(x => x.n.id), `“${q}”`); closeSearch(); } }, `Show all ${hits.length} on the map`) : h('span'),
      h('button.link-button', { type: 'button', onmousedown: (e) => e.preventDefault(), onclick: () => { closeSearch(); openBot(); } }, 'Guide me')));
    sBox.hidden = false; sInput.setAttribute('aria-expanded', 'true');
    announce(count ? `${count} results. Use the arrow keys to preview.` : 'No results.');
  }
  function highlight(text, q) {
    const toks = norm(q).split(/\s+/).filter(t => t.length > 1);
    const nt = norm(text); const frag = document.createDocumentFragment(); let i = 0;
    const marks = [];
    for (const t of toks) { const j = nt.indexOf(t); if (j >= 0) marks.push([j, j + t.length]); }
    marks.sort((a, b) => a[0] - b[0]);
    for (const [a, b] of marks) { if (a < i) continue; frag.append(text.slice(i, a), h('mark', null, text.slice(a, b))); i = b; }
    frag.append(text.slice(i));
    return frag;
  }
  function setActive(i) {
    active = i;
    $$('.result', sBox).forEach(b => b.setAttribute('aria-selected', String(b.id === 'res-' + i)));
    const hit = results[i];
    S.preview = new Set(hit ? (hit.link ? [hit.link.from, hit.link.to] : [hit.n.id]) : []);
    if (hit) sInput.setAttribute('aria-activedescendant', 'res-' + i);
    const el = $('#res-' + i); if (el) el.scrollIntoView({ block: 'nearest' });
    dirty();
  }
  function choose(i) {
    const hit = results[i]; if (!hit) return;
    closeSearch();
    if (hit.link) {
      const a = S.nodes.get(hit.link.from), b = S.nodes.get(hit.link.to);
      flyTo((a.x + b.x) / 2, (a.y + b.y) / 2, clamp(Math.min(W, H) / (Math.hypot(a.x - b.x, a.y - b.y) + 260), .3, 1.4));
      select(a.id); S.hoverLink = hit.link; dirty();
    } else focusNode(hit.n.id);
  }
  function closeSearch() { sBox.hidden = true; sInput.setAttribute('aria-expanded', 'false'); S.preview = new Set(); dirty(); }
  sInput.addEventListener('input', runSearch);
  sInput.addEventListener('focus', () => { if (sInput.value.trim().length >= 2) runSearch(); });
  sInput.addEventListener('blur', () => setTimeout(closeSearch, 150));
  sInput.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); if (results.length) setActive((active + 1) % results.length); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); if (results.length) setActive((active - 1 + results.length) % results.length); }
    else if (e.key === 'Enter') { e.preventDefault(); choose(active >= 0 ? active : 0); }
    else if (e.key === 'Escape') { sInput.value = ''; closeSearch(); S.searchHits = null; dirty(); sInput.blur(); }
  });
  $('#guideButton').addEventListener('click', openBot);

  /* Filters next to the search field */
  $('#filterButton').addEventListener('click', () => {
    const p = $('#filterPanel'); const open = p.hidden;
    p.hidden = !open; $('#filterButton').setAttribute('aria-expanded', String(open));
    if (open) renderFilters();
  });
  document.addEventListener('pointerdown', (e) => { if (!e.target.closest('#filterPanel, #filterButton')) { $('#filterPanel').hidden = true; $('#filterButton').setAttribute('aria-expanded', 'false'); } });
  function renderFilters() {
    const f = S.filters, p = $('#filterPanel'); p.replaceChildren();
    const changed = () => { $('#filterBadge').hidden = !(f.layers.size || f.types.size || f.source || f.lifecycle || f.mine || f.archived); runSearch(); };
    const chipSet = (set, list) => h('div.chips', null, list.map(([id, label, color]) => h('button.chip.chip--small', { type: 'button', 'aria-pressed': String(set.has(id)),
      onclick: (e) => { if (set.has(id)) set.delete(id); else set.add(id); e.currentTarget.setAttribute('aria-pressed', String(set.has(id))); changed(); } },
      color ? h('i', { style: { width: '8px', height: '8px', borderRadius: '50%', background: color, display: 'inline-block' } }) : null, label)));
    const select = (value, opts, onch) => { const s = h('select.input', null, opts.map(([v, l]) => h('option', { value: v, selected: v === value }, l))); s.addEventListener('change', () => { onch(s.value); changed(); }); return s; };
    p.append(
      h('fieldset', null, h('legend', null, 'Layer'), chipSet(f.layers, S.layers.map(l => [l.id, l.name, l.color]))),
      h('fieldset', null, h('legend', null, 'Type'), chipSet(f.types, (S.settings.types || []).filter(t => t.id !== 'hub').map(t => [t.id, t.label]))),
      h('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '.6rem' } },
        h('fieldset', null, h('legend', null, 'Source'), select(f.source, [['', 'Any'], ['official', 'Official'], ['community', 'Community']], (v) => { f.source = v; if (v === 'community') setOverlay('community'); })),
        h('fieldset', null, h('legend', null, 'Lifecycle'), select(f.lifecycle, [['', 'Any'], ...Object.entries(LIFECYCLE)], (v) => { f.lifecycle = v; if (v === 'archived') f.archived = true; }))),
      h('label.check', null, h('input', { type: 'checkbox', checked: f.mine, disabled: !S.me, onchange: (e) => { f.mine = e.target.checked; changed(); } }), S.me ? 'Only my role and interests' : 'Only my role and interests (sign in first)'),
      h('label.check', null, h('input', { type: 'checkbox', checked: f.archived, onchange: (e) => { f.archived = e.target.checked; changed(); } }), 'Include archived items'),
      h('div', null, h('button.link-button', { type: 'button', onclick: () => { Object.assign(f, { layers: new Set(), types: new Set(), source: '', lifecycle: '', mine: false, archived: false }); renderFilters(); changed(); } }, 'Clear filters')));
  }

  /* The guide: the old decision-tree chatbot, now flying to nodes on the shared map */
  const bot = { log: $('#botLog'), opts: $('#botOptions') };
  function openBot() {
    const b = S.settings.bot; if (!b || !b.steps) { toast('The guide has no questions yet.'); return; }
    $('#bot').hidden = false; bot.log.replaceChildren();
    botSay(b.greeting || 'Hi! What are you looking for?');
    showStep(b.start, false);
  }
  $('#botClose').addEventListener('click', () => { $('#bot').hidden = true; S.glow = new Set(); dirty(); });
  function botSay(text, extra) { bot.log.append(h('li.from-bot', null, text, extra ? h('div', { style: { marginTop: '.3rem' } }, extra) : null)); bot.log.scrollTop = bot.log.scrollHeight; }
  function showStep(id, say = true) {
    const step = S.settings.bot.steps[id]; if (!step) return;
    if (say) botSay(step.text);
    bot.opts.replaceChildren(...(step.options || []).map(o => h('button.chip', { type: 'button', onclick: () => answer(o, step) }, o.label)));
  }
  function nodeForTopic(topic) {
    const all = [...S.nodes.values()].filter(n => n.topic === topic && visible(n));
    const role = S.me && S.me.role;
    return all.find(n => role && (n.audience || []).includes(role)) || all.sort((a, b) => (b.type === 'topic') - (a.type === 'topic') || b.score - a.score)[0];
  }
  function answer(o, step) {
    bot.log.append(h('li.from-user', null, o.label));
    if (o.next) { showStep(o.next); return; }
    if (o.topic) {
      const n = o.topic === 'overview' ? S.nodes.get((S.me && S.me.role) || 'core') || S.nodes.get('core') : (nodeForTopic(o.topic) || nodeForTopic(step.fallbackTopic));
      if (n) {
        const related = [...S.nodes.values()].filter(m => m.topic === o.topic && visible(m)).map(m => m.id);
        S.glow = new Set([n.id, ...related]); setTimeout(() => { S.glow = new Set(); dirty(); }, 6000);
        focusNode(n.id);
        botSay(`I've flown you to “${n.title}”.` + (related.length > 1 ? ` The glowing items are about the same subject for other roles.` : ''), h('button.link-button', { type: 'button', onclick: () => showStep(S.settings.bot.start) }, 'Find something else'));
      } else botSay('I could not find that on the map right now.');
    } else if (o.category) {
      const c = (S.settings.collections || []).find(x => x.id === o.category);
      const ids = [...S.nodes.values()].filter(n => n.collection === o.category && visible(n)).map(n => n.id);
      openColls.add('d-' + o.category); saveOpen(); renderLeft();
      showOnMap(ids, c ? c.label : o.category);
      botSay(`I've lit up all ${c ? c.label.toLowerCase() : 'items'} on the map and opened the list on the left.`, h('button.link-button', { type: 'button', onclick: () => showStep(S.settings.bot.start) }, 'Find something else'));
    }
    bot.opts.replaceChildren(h('button.chip', { type: 'button', onclick: () => { bot.log.replaceChildren(); showStep(S.settings.bot.start); } }, 'Start over'));
  }

  /* ================= 9. Profile bubble and sign-up ================= */
  const card = $('#profileCard'), bubble = $('#bubble');
  let wiz = JSON.parse(localStorage.getItem('connects.wizard') || 'null') || { step: 1, name: '', email: '', consent: false, role: '', roleOther: '', experience: '', interests: [] };
  const saveWiz = () => localStorage.setItem('connects.wizard', JSON.stringify(wiz));
  let cardMode = 'signup', cardWhy = '';
  bubble.addEventListener('click', () => {
    if (!card.hidden) { closeCard(); return; }
    if (S.me && !(wiz.step > 2 && wiz.step <= 5)) { S.adminPanel = null; if (S.selected) select(null); else renderRight(); openRight(); $('#rightBody').scrollTop = 0; return; }
    openCard(S.me ? 'wizard' : 'signup');
  });
  function openCard(mode, why = '') {
    cardMode = mode; cardWhy = why;
    if (S.me && mode === 'signup') { cardMode = 'wizard'; if (wiz.step < 3) wiz.step = 3; }
    card.hidden = false; card.classList.remove('is-closing'); bubble.setAttribute('aria-expanded', 'true');
    renderCard();
  }
  function closeCard(cb) {
    card.classList.add('is-closing'); S.preview = new Set(); S.glow = new Set(); dirty();
    setTimeout(() => { card.hidden = true; card.classList.remove('is-closing'); bubble.setAttribute('aria-expanded', 'false'); if (cb) cb(); }, reduceMotion ? 0 : 420);
  }
  document.addEventListener('pointerdown', (e) => { if (!card.hidden && !e.target.closest('.bubble-wrap') && !e.target.closest('#modal')) closeCard(); });

  function renderCard() {
    card.replaceChildren();
    const close = h('button.icon-button', { type: 'button', 'aria-label': 'Close', style: { position: 'absolute', top: '.6rem', right: '.6rem' }, onclick: () => closeCard() }, svg('x'));
    card.append(close);
    if (cardMode === 'signin') return renderSignin();
    const step = S.me ? Math.max(3, wiz.step) : wiz.step;
    card.append(h('h2', { id: 'cardTitle' }, (S.settings.texts && S.settings.texts.bubble) || 'Make CONNECTS yours'));
    if (cardWhy) card.append(h('p.notice', null, cardWhy));
    card.append(h('div.dots', { 'aria-label': `Step ${step} of 5` }, [1, 2, 3, 4, 5].map(i => h('span' + (i === step ? '.on' : i < step ? '.done' : '')))));
    const err = h('p.error', { role: 'alert' });
    const next = async () => {
      err.textContent = '';
      try {
        if (step === 1) { if (!wiz.name.trim()) throw new Error('Please tell us your name.'); wiz.step = 2; }
        else if (step === 2) {
          await api('signup', { name: wiz.name, email: wiz.email, consent: wiz.consent });
          wiz.step = 3; toast('Your profile is created. Welcome, ' + wiz.name.split(' ')[0] + '!');
          if (!S.local && S.me && !S.me.emailConfirmed) toast('We sent you an email to confirm your address. You can explore, pin and vote already.');
        }
        else if (step === 3) { await api('profile', { role: wiz.role, roleOther: wiz.roleOther }); wiz.step = 4; }
        else if (step === 4) { await api('profile', { experience: wiz.experience }); wiz.step = 5; }
        else if (step === 5) { await api('profile', { interests: wiz.interests }); return finishWizard(); }
        saveWiz(); renderCard();
      } catch (e) { err.textContent = e.message; if (/already a profile/.test(e.message)) err.append(' ', h('button.link-button', { type: 'button', onclick: () => { cardMode = 'signin'; renderCard(); } }, 'Sign in')); }
    };
    const back = step > 1 && !(S.me && step === 3) ? h('button.btn', { type: 'button', onclick: () => { wiz.step = step - 1; saveWiz(); renderCard(); } }, 'Back') : h('span');
    const skip = step >= 3 ? h('button.link-button', { type: 'button', onclick: () => { if (step === 5) finishWizard(); else { wiz.step = step + 1; saveWiz(); renderCard(); } } }, 'Skip') : null;
    const nextBtn = h('button.btn.btn--primary', { type: 'submit' }, step === 5 ? 'Enter the ecosystem' : step === 2 ? 'Create my profile' : 'Next');
    const form = h('form', { onsubmit: (e) => { e.preventDefault(); next(); } });

    if (step === 1) {
      const inp = h('input.input.big-input', { value: wiz.name, maxlength: 80, autocomplete: 'name', placeholder: 'Your name', 'aria-label': 'Your name', oninput: (e) => { wiz.name = e.target.value; saveWiz(); } });
      form.append(h('p.lead', null, 'Step 1 of 5. What should we call you?'), inp);
      setTimeout(() => inp.focus(), 30);
    } else if (step === 2) {
      const inp = h('input.input.big-input', { type: 'email', value: wiz.email, maxlength: 160, autocomplete: 'email', placeholder: 'you@example.org', 'aria-label': 'Email address', oninput: (e) => { wiz.email = e.target.value; saveWiz(); } });
      form.append(h('p.lead', null, 'Step 2 of 5. Your email address, so you can sign in again on any device. We never show it to others.'), inp,
        h('label.check', { style: { marginTop: '.7rem' } }, h('input', { type: 'checkbox', checked: wiz.consent, onchange: (e) => { wiz.consent = e.target.checked; saveWiz(); } }),
          h('span', null, 'I agree that CONNECTS keeps my name, email, role and interests to personalise the map. I can download or delete my data at any time from my profile.')));
      setTimeout(() => inp.focus(), 30);
    } else if (step === 3) {
      const roles = [...S.nodes.values()].filter(n => n.layer === 'who' && n.type === 'role' && n.source === 'official').sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));
      const other = h('input.input', { value: wiz.roleOther, maxlength: 80, placeholder: 'Your role', hidden: wiz.role !== '' || !wiz.roleOther && wiz.role !== '' , oninput: (e) => { wiz.roleOther = e.target.value; saveWiz(); } });
      other.hidden = !(wiz.role === '' && wiz.roleOther !== null && wiz.roleOtherOpen);
      form.append(h('p.lead', null, 'Step 3 of 5. Which role fits you best? Hover to see it light up on the map.'),
        h('div.chips', null, roles.map(r => h('button.chip', { type: 'button', 'aria-pressed': String(wiz.role === r.id),
          onmouseenter: () => { S.preview = new Set([r.id, ...neighbours(r.id).filter(id => id !== 'core')]); dirty(); }, onmouseleave: () => { S.preview = wiz.role ? new Set([wiz.role]) : new Set(); dirty(); },
          onclick: () => { wiz.role = r.id; wiz.roleOther = ''; wiz.roleOtherOpen = false; saveWiz(); renderCard(); S.preview = new Set([r.id]); dirty(); } }, r.title)),
          h('button.chip', { type: 'button', 'aria-pressed': String(!!wiz.roleOtherOpen), onclick: () => { wiz.role = ''; wiz.roleOtherOpen = true; saveWiz(); renderCard(); } }, 'Other…')),
        h('div', { style: { marginTop: '.6rem' } }, other));
      if (wiz.role) { S.preview = new Set([wiz.role]); dirty(); }
    } else if (step === 4) {
      form.append(h('p.lead', null, 'Step 4 of 5. How experienced are you with education in collaboration with partners?'),
        h('div.chips', null, EXPERIENCE.map(([id, label, hint]) => h('button.chip.chip--tall', { type: 'button', 'aria-pressed': String(wiz.experience === id), onclick: () => { wiz.experience = id; saveWiz(); renderCard(); } }, label, h('small', null, hint)))));
      S.preview = new Set(); dirty();
    } else if (step === 5) {
      const sel = new Set(wiz.interests);
      const glow = () => { const set = new Set(sel.size ? [...S.nodes.values()].filter(n => (n.tags || []).some(t => sel.has(t))).map(n => n.id) : []); S.glow = set; dirty(); };
      form.append(h('p.lead', null, 'Step 5 of 5. What are you interested in? Pick as many as you like; matching items start to glow.'),
        h('div.chips', null, (S.settings.interests || []).map(t => h('button.chip', { type: 'button', 'aria-pressed': String(sel.has(t)),
          onclick: (e) => { if (sel.has(t)) sel.delete(t); else sel.add(t); wiz.interests = [...sel]; saveWiz(); e.currentTarget.setAttribute('aria-pressed', String(sel.has(t))); glow(); } }, t))));
      glow();
    }
    form.append(err, h('div.card-actions', null, back, h('span.spacer'), skip, nextBtn));
    card.append(form);
    if (!S.me && step <= 2) card.append(h('p', { style: { margin: '.8rem 0 0', fontSize: '.85rem', color: 'var(--muted)' } }, 'Already have a profile? ', h('button.link-button', { type: 'button', onclick: () => { cardMode = 'signin'; renderCard(); } }, 'Sign in')));
  }
  function finishWizard() {
    localStorage.removeItem('connects.wizard');
    wiz = { step: 1, name: '', email: '', consent: false, role: '', roleOther: '', experience: '', interests: [] };
    closeCard(() => {
      computePersonal(); S.forYou = true; renderTopbar(); renderLeft();
      const role = S.me && S.me.role && S.nodes.get(S.me.role);
      if (role) { flyTo(role.x, role.y, .85); select(null); }
      else fitAll();
      renderRight();
      toast('Welcome to the ecosystem! Items for your role and interests have a warm glow.');
    });
  }
  function renderSignin() {
    card.append(h('h2', { id: 'cardTitle' }, 'Sign in'));
    if (cardWhy) card.append(h('p.notice', null, cardWhy));
    const email = h('input.input.big-input', { type: 'text', autocomplete: 'username', placeholder: 'Your email address', 'aria-label': 'Email address or username' });
    const pw = h('input.input', { type: 'password', autocomplete: 'current-password', placeholder: 'Password', 'aria-label': 'Password', hidden: true });
    const err = h('p.error', { role: 'alert' });
    const out = h('div');
    const form = h('form', { onsubmit: async (e) => {
      e.preventDefault(); err.textContent = ''; out.replaceChildren();
      try {
        const r = await api('signin', { email: email.value.trim(), password: pw.hidden ? '' : pw.value });
        if (r.me) { closeCard(() => { const s = loadPrefs(); applyStartView(s); renderRight(); }); toast('Welcome back, ' + r.me.name.split(' ')[0] + '!'); return; }
        if (r.devLink) out.append(h('div.notice.notice--amber', null, 'This site runs on your own computer, so no email is sent. Use this sign-in link instead: ', h('a', { href: r.devLink }, 'Sign me in')));
        else if (r.devNote) out.append(h('div.notice', null, r.devNote));
        else out.append(h('div.notice', null, 'If a profile uses this address, we have emailed a sign-in link to it. The link works for one hour.'));
      } catch (e2) { err.textContent = e2.message; }
    } }, h('p.lead', null, 'We email you a link to sign in: no password to remember. Administrators can also use a password.'), email, pw,
      h('label.check', { style: { marginTop: '.6rem' } }, h('input', { type: 'checkbox', onchange: (e) => { pw.hidden = !e.target.checked; if (!pw.hidden) pw.focus(); } }), 'I have a password'),
      err, out, h('div.card-actions', null, h('button.link-button', { type: 'button', onclick: () => { cardMode = 'signup'; renderCard(); } }, 'Create a profile instead'), h('button.btn.btn--primary', { type: 'submit' }, 'Sign in')));
    card.append(form);
    setTimeout(() => email.focus(), 30);
  }

  function whatsNew() {
    if (!S.me || !S.me.prevSeen) return [];
    return [...S.nodes.values()].filter(n => n.updatedAt > S.me.prevSeen && n.createdBy !== S.me.id && visible(n) && (S.personal.has(n.id) || !S.personal.size))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 12);
  }
  function renderBadges() {
    const b = $('#bubbleBadge');
    const n = (isAdmin() ? S.queueCount : 0) + whatsNew().length;
    b.hidden = !S.me || !n; b.textContent = n > 99 ? '99+' : String(n);
    b.title = isAdmin() ? `${S.queueCount} to review, ${whatsNew().length} new` : `${n} new`;
    $('#queueCount').textContent = String(S.queueCount);
  }
  function avatarColor(name) { return ['#2ec4b6', '#ffb347', '#a78bfa', '#7bd389', '#ff7a85', '#63b3ed'][hash(name || '') % 6]; }

  function renderProfile(body) {
    const me = S.me; body.replaceChildren();
    const role = me.role && S.nodes.get(me.role);
    body.append(h('div.profile-head', null, h('div.avatar', { style: { background: avatarColor(me.name) } }, initials(me.name)),
      h('div', null, h('h2', null, me.name), h('p', null, [role ? role.title : me.roleOther, me.experience ? EXPERIENCE.find(e => e[0] === me.experience)[1] : null, me.isAdmin ? 'Administrator' : null].filter(Boolean).join(' · ') || 'Profile not finished yet'))));
    if (me.interests && me.interests.length) body.append(h('div.chips', null, me.interests.map(t => h('span.chip.chip--small', null, t))));
    body.append(h('div.rp-actions', null,
      h('button.btn.btn--small', { type: 'button', onclick: () => editProfileFlow() }, svg('edit'), 'Edit profile'),
      role ? h('button.btn.btn--small', { type: 'button', onclick: () => focusNode(role.id) }, svg('person'), 'Go to my role') : null));
    if (!me.emailConfirmed && !S.local) body.append(h('div.notice.notice--amber', null, 'Please confirm your email address to add to the Community layer. ', h('button.link-button', { type: 'button', onclick: async () => { try { await api('resendConfirm', {}); toast('Confirmation email sent.'); } catch (e) { toast(e.message, null, true); } } }, 'Send the email again')));
    if (S.needsAdmin) body.append(adminClaimBox());

    if (me.isAdmin) {
      body.append(h('section.rp-section', null, h('h3', null, 'Administration'), h('div.admin-tools', null,
        [['queue', `Review queue (${S.queueCount})`, 'steps'], ['users', 'People and admins', 'person'], ['files', 'Documents', 'file'], ['history', 'History', 'calendar'],
         ['bin', 'Recycle bin', 'trash'], ['labels', 'Layers and labels', 'topic'], ['guide', 'Guide questions', 'bulb']].map(([id, label, icon]) =>
          h('button.btn.btn--small', { type: 'button', onclick: () => { S.adminPanel = id; renderRight(); } }, svg(icon), label)),
        h('a.btn.btn--small', { href: 'api.php?action=backup', download: '' }, svg('archive'), 'Download backup'))));
    }
    const news = whatsNew();
    body.append(h('section.rp-section.whatsnew', null, h('h3', null, `What's new since your last visit`),
      news.length ? h('ul.plain-list', null, news.map(n => h('li', null, h('button', { type: 'button', onclick: () => focusNode(n.id) }, n.title, h('small', null, `${n.createdAt > S.me.prevSeen ? 'New' : 'Changed'} · ${fmtDate(n.updatedAt)}`)))))
        : h('p.empty-hint', null, 'Nothing new near your interests.')));
    if (S.contributions.length || S.mySuggestions.length) {
      body.append(h('section.rp-section', null, h('h3', null, 'My contributions'), h('ul.plain-list.hist', null,
        S.contributions.map(c => h('li', null, h('button.link-button', { type: 'button', onclick: () => S.nodes.has(c.id) && focusNode(c.id) }, c.title),
          h('span', null, c.status === 'pending' ? 'awaiting review' : c.status === 'rejected' ? 'not accepted' + (c.review_note ? ': ' + c.review_note : '') : c.source === 'official' ? 'now official' : 'reviewed'))),
        S.mySuggestions.map(s => h('li', null, h('span', null, `Suggestion for “${s.title || '?'}”`), h('span', null, s.status === 'pending' ? 'awaiting review' : s.status + (s.review_note ? ': ' + s.review_note : '')))))));
    }
    body.append(h('section.rp-section', null, h('h3', null, 'Account and privacy'), h('div.rp-actions', null,
      h('button.btn.btn--small', { type: 'button', onclick: toggleTheme }, svg('sun'), document.documentElement.dataset.theme === 'light' ? 'Dark theme' : 'Light theme'),
      h('button.btn.btn--small', { type: 'button', onclick: passwordFlow }, me.hasPassword ? 'Change password' : 'Set a password'),
      h('a.btn.btn--small', { href: 'api.php?action=export', download: 'my-connects-data.json' }, 'Download my data'),
      h('button.btn.btn--small', { type: 'button', onclick: async () => { await api('signout', {}); S.editMode = false; select(null); closeRight(); toast('Signed out.'); renderTopbar(); dirty(); } }, 'Sign out'),
      h('button.btn.btn--small.btn--danger', { type: 'button', onclick: deleteMeFlow }, 'Delete my profile')),
      h('p.empty-hint', null, `Signed in as ${me.email || me.username}. Your email is never shown to other people.`)));
  }
  function adminClaimBox() {
    const code = h('input.input', { placeholder: 'Setup code', 'aria-label': 'Setup code' });
    const box = h('div.notice.notice--amber', null, h('strong', null, 'No administrator yet. '), 'The first person to enter the setup code becomes the administrator. You find the code in the file ', h('code', null, 'storage/setup-code.txt'), '.',
      h('form', { style: { display: 'flex', gap: '.4rem', marginTop: '.5rem' }, onsubmit: async (e) => { e.preventDefault(); try { await api('claimAdmin', { code: code.value }); toast('You are now an administrator. Switch on Edit mode at the top to change the map.'); renderRight(); } catch (e2) { toast(e2.message, null, true); } } }, code, h('button.btn.btn--small.btn--primary', { type: 'submit' }, 'Become admin')));
    if (S.local) api('setupInfo').then(r => { if (r.code) { code.value = r.code; box.append(h('p', { style: { margin: '.4rem 0 0', fontSize: '.8rem' } }, 'Because this runs on your own computer, the code is filled in for you.')); } }).catch(() => {});
    return box;
  }
  function editProfileFlow() {
    const me = S.me;
    const name = h('input.input', { value: me.name, maxlength: 80 });
    const roles = [...S.nodes.values()].filter(n => n.layer === 'who' && n.type === 'role' && n.source === 'official').sort((a, b) => a.title.localeCompare(b.title));
    const role = h('select.input', null, h('option', { value: '' }, 'Other / none'), roles.map(r => h('option', { value: r.id, selected: r.id === me.role }, r.title)));
    const other = h('input.input', { value: me.roleOther || '', maxlength: 80, placeholder: 'If other: your role' });
    const exp = h('select.input', null, h('option', { value: '' }, '—'), EXPERIENCE.map(([id, l]) => h('option', { value: id, selected: id === me.experience }, l)));
    const sel = new Set(me.interests || []);
    const chips = h('div.chips', null, (S.settings.interests || []).map(t => h('button.chip.chip--small', { type: 'button', 'aria-pressed': String(sel.has(t)), onclick: (e) => { if (sel.has(t)) sel.delete(t); else sel.add(t); e.currentTarget.setAttribute('aria-pressed', String(sel.has(t))); } }, t)));
    const err = h('p.error');
    modal('Edit profile', h('label.field', null, h('span', null, 'Name'), name), h('label.field', null, h('span', null, 'Primary role'), role), h('label.field', null, h('span', null, 'Other role'), other),
      h('label.field', null, h('span', null, 'Experience'), exp), h('div.field', null, h('span', null, 'Interests'), chips), err,
      h('div.card-actions', null, h('button.btn', { type: 'button', onclick: closeModal }, 'Cancel'), h('button.btn.btn--primary', { type: 'button', onclick: async () => {
        try { await api('profile', { name: name.value, role: role.value, roleOther: other.value, experience: exp.value, interests: [...sel] }); closeModal(); toast('Profile saved.'); renderRight(); dirty(); } catch (e) { err.textContent = e.message; }
      } }, 'Save')));
  }
  function passwordFlow() {
    const cur = h('input.input', { type: 'password', autocomplete: 'current-password' });
    const pw = h('input.input', { type: 'password', autocomplete: 'new-password', minlength: 10 });
    const err = h('p.error');
    modal(S.me.hasPassword ? 'Change password' : 'Set a password', h('p.lead', null, 'Optional. With a password you can sign in without waiting for an email. At least 10 characters.'),
      S.me.hasPassword ? h('label.field', null, h('span', null, 'Current password'), cur) : null, h('label.field', null, h('span', null, 'New password'), pw), err,
      h('div.card-actions', null, h('button.btn', { type: 'button', onclick: closeModal }, 'Cancel'), h('button.btn.btn--primary', { type: 'button', onclick: async () => {
        try { await api('setPassword', { current: cur.value, password: pw.value }); S.me.hasPassword = true; closeModal(); toast('Password saved.'); } catch (e) { err.textContent = e.message; }
      } }, 'Save')));
  }
  function deleteMeFlow() {
    modal('Delete your profile?', h('p.lead', null, 'Your profile, pins, collections and votes are deleted. Items you added that were already reviewed stay on the map, shown as by a “Former member”. This cannot be undone.'),
      h('div.card-actions', null, h('button.btn', { type: 'button', onclick: closeModal }, 'Cancel'), h('button.btn.btn--danger', { type: 'button', onclick: async () => {
        try { await api('deleteMe', {}); closeModal(); select(null); closeRight(); toast('Your profile has been deleted.'); } catch (e) { toast(e.message, null, true); }
      } }, 'Delete my profile')));
  }
  function toggleTheme() {
    const light = document.documentElement.dataset.theme !== 'light';
    if (light) document.documentElement.dataset.theme = 'light'; else delete document.documentElement.dataset.theme;
    localStorage.setItem('connects.theme', light ? 'light' : 'dark');
    readPalette(); renderRight();
  }

  /* Top bar switches */
  function setOverlay(v, quiet) {
    S.overlay = v; renderTopbar(); renderLeft(); dirty();
    if (S.selected) renderRight();
    if (!quiet) { savePrefs(); announce(v === 'community' ? 'Showing official and community content.' : 'Showing official content only.'); }
  }
  function setEditMode(on) {
    if (on && !S.me) return;
    S.editMode = on; document.body.classList.toggle('edit-on', on);
    $('#editToolbar').hidden = !on;
    $$('#editToolbar [data-admin]').forEach(b => { b.hidden = !isAdmin(); });
    if (on && !isAdmin() && S.overlay !== 'community') setOverlay('community');
    renderTopbar(); renderRight(); dirty();
    announce(on ? 'Edit mode on.' : 'Edit mode off.');
  }
  $$('.seg__btn[data-overlay]').forEach(b => b.addEventListener('click', () => setOverlay(b.dataset.overlay)));
  $$('.seg__btn[data-foryou]').forEach(b => b.addEventListener('click', () => { S.forYou = b.dataset.foryou === '1'; renderTopbar(); dirty(); savePrefs(); }));
  $('#editToggle').addEventListener('click', () => setEditMode(!S.editMode));
  $('#editToolbar').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const cmd = b.dataset.edit;
    if (cmd === 'add') addNodeFlow(S.selected ? { parent: null } : {});
    if (cmd === 'link') { if (S.selected) startLinkFrom(S.selected); else toast('Click an item first, or drag from the + next to an item.'); }
    if (cmd === 'arrange') arrangeRegion(S.cam.x, S.cam.y);
    if (cmd === 'undo') undo();
    if (cmd === 'redo') redo();
    if (cmd === 'queue') { S.adminPanel = 'queue'; renderRight(); }
  });
  function renderTopbar() {
    $$('.seg__btn[data-overlay]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.overlay === S.overlay)));
    $$('.seg__btn[data-foryou]').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.foryou === '1') === S.forYou)));
    $('#forYouSwitch').hidden = !S.me;
    const et = $('#editToggle'); et.hidden = !S.me; et.setAttribute('aria-pressed', String(S.editMode));
    et.querySelector('span').textContent = isAdmin() ? 'Edit mode' : 'Contribute';
    et.title = isAdmin() ? 'Edit the map directly' : 'Move and edit your own community items';
    bubble.classList.toggle('is-user', !!S.me);
    $('#bubbleLabel').hidden = !!S.me;
    $('#bubbleLabel').textContent = (S.settings.texts && S.settings.texts.bubble) || 'Make CONNECTS yours';
    const av = $('#bubbleAvatar'); av.hidden = !S.me;
    if (S.me) { av.textContent = initials(S.me.name); bubble.style.background = avatarColor(S.me.name); bubble.style.color = '#062a27'; bubble.setAttribute('aria-label', 'Your profile: ' + S.me.name); }
    else { bubble.style.background = ''; bubble.style.color = ''; bubble.removeAttribute('aria-label'); }
    if (!S.me && S.editMode) setEditMode(false);
  }
  function loadPrefs() { return (S.me && S.me.prefs) || JSON.parse(localStorage.getItem('connects.prefs') || '{}'); }
  let prefTimer = null;
  function savePrefs(patch = {}) {
    const prefs = Object.assign({}, loadPrefs(), { overlay: S.overlay, forYou: S.forYou, layers: [...S.layerOn], last: currentView() }, patch);
    localStorage.setItem('connects.prefs', JSON.stringify(prefs));
    if (!S.me) return Promise.resolve();
    S.me.prefs = prefs;
    clearTimeout(prefTimer);
    return new Promise(res => { prefTimer = setTimeout(() => api('profile', { prefs }).catch(() => {}).then(res), Object.keys(patch).length ? 0 : 800); });
  }

  /* ================= 10. Admin panels, boot ================= */
  async function review(kind, id, decision, extra = {}) {
    try { await api('review', Object.assign({ kind, id, decision }, extra)); toast({ promote: 'Promoted to Official.', keep: 'Kept on the Community layer.', reject: 'Rejected.', accept: 'Suggestion applied.' }[decision] || 'Done.'); renderRight(); dirty(); }
    catch (e) { toast(e.message, null, true); }
  }
  function rejectFlow(kind, id) {
    const note = h('input.input', { maxlength: 400, placeholder: 'A short reason for the author (optional)' });
    modal('Reject this contribution?', h('p.lead', null, 'It is archived and the author sees your reason in their profile.'), note,
      h('div.card-actions', null, h('button.btn', { type: 'button', onclick: closeModal }, 'Cancel'), h('button.btn.btn--danger', { type: 'button', onclick: () => { closeModal(); review(kind, id, 'reject', { note: note.value }); } }, 'Reject')));
  }
  function panelHead(body, title, lead) {
    body.append(h('button.link-button', { type: 'button', style: { fontSize: '.85rem' }, onclick: () => { S.adminPanel = null; renderRight(); } }, '‹ Back to profile'),
      h('h2.rp-title', null, title), lead ? h('p.empty-hint', { style: { padding: 0 } }, lead) : null);
  }
  async function renderAdminPanel(body) {
    body.replaceChildren();
    const p = S.adminPanel;
    try {
      if (p === 'queue') {
        panelHead(body, 'Review queue', 'New community items, newest first. Selecting one flies the map to it.');
        const { items } = await api('queue');
        if (!items.length) body.append(h('p.empty-hint', null, 'Nothing to review. 🎉'));
        for (const it of items) {
          const btns = h('div.btns');
          if (it.kind === 'suggestion') {
            const valIn = it.field !== 'flag' && it.field !== 'other' ? h('textarea.input', { rows: 3 }) : null;
            if (valIn) valIn.value = it.value;
            btns.append(h('button.btn.btn--small.btn--primary', { type: 'button', onclick: () => review('suggestion', it.id, 'accept', valIn ? { value: valIn.value } : {}) }, it.field === 'flag' ? 'Archive the item' : it.field === 'other' ? 'Mark as handled' : 'Accept'),
              h('button.btn.btn--small', { type: 'button', onclick: () => rejectFlow('suggestion', it.id) }, 'Reject'));
            body.append(h('div.queue-item', null, h('h4', null, it.title), h('small', null, `${it.detail} · ${it.author} · ${fmtDate(it.at)}`),
              valIn ? h('label.field', { style: { marginTop: '.4rem' } }, h('span', null, 'Proposed text (you can edit before accepting)'), valIn) : (it.value ? h('pre', null, it.value) : null),
              it.note ? h('pre', null, 'Note: ' + it.note) : null, btns));
          } else {
            btns.append(h('button.btn.btn--small.btn--primary', { type: 'button', onclick: () => review(it.kind, it.id, 'promote') }, 'Approve as official'),
              it.kind === 'node' ? h('button.btn.btn--small', { type: 'button', onclick: () => { setEditMode(true); S.adminPanel = null; focusNode(it.node); } }, 'Edit, then approve') : null,
              h('button.btn.btn--small', { type: 'button', onclick: () => review(it.kind, it.id, 'keep') }, 'Keep as community'),
              it.kind === 'node' && S.nodes.has(it.node) ? h('button.btn.btn--small', { type: 'button', onclick: () => mergeFlow(S.nodes.get(it.node)) }, 'Merge into…') : null,
              h('button.btn.btn--small.btn--danger', { type: 'button', onclick: () => rejectFlow(it.kind, it.id) }, 'Reject'));
            body.append(h('div.queue-item', null, h('h4', null, h('button.link-button', { type: 'button', onclick: () => { if (S.nodes.has(it.node)) { setOverlay('community', true); flyTo(S.nodes.get(it.node).x, S.nodes.get(it.node).y, 1.1); S.preview = new Set([it.node]); dirty(); setTimeout(() => { S.preview = new Set(); dirty(); }, 2500); } } }, it.title)),
              h('small', null, `${it.detail} · by ${it.author} · ${fmtDate(it.at)}${it.votes ? ' · votes ' + it.votes : ''}`), btns));
          }
        }
      } else if (p === 'users') {
        panelHead(body, 'People and admins', 'Everyone with a profile. Admins can edit the official map.');
        const { users } = await api('users');
        body.append(h('table.table', null, h('tr', null, h('th', null, 'Name'), h('th', null, 'Admin'), h('th')), users.map(u => h('tr', null,
          h('td', null, u.name, h('br'), h('small', { style: { color: 'var(--muted)' } }, u.email + (u.confirmed ? '' : ' (not confirmed)'))),
          h('td', null, h('input', { type: 'checkbox', checked: u.isAdmin, 'aria-label': 'Administrator', onchange: async (e) => { try { await api('userAdmin', { id: u.id, admin: e.target.checked }); toast(e.target.checked ? `${u.name} is now an admin.` : `${u.name} is no longer an admin.`); } catch (err) { e.target.checked = !e.target.checked; toast(err.message, null, true); } } })),
          h('td', null, u.id !== S.me.id ? h('button.icon-button', { type: 'button', title: 'Delete profile', onclick: () => modal(`Delete ${u.name}'s profile?`, h('p.lead', null, 'Their pins, votes and collections are removed. Reviewed contributions stay.'),
            h('div.card-actions', null, h('button.btn', { type: 'button', onclick: closeModal }, 'Cancel'), h('button.btn.btn--danger', { type: 'button', onclick: async () => { closeModal(); try { await api('userDelete', { id: u.id }); renderRight(); } catch (e) { toast(e.message, null, true); } } }, 'Delete'))) }, svg('trash')) : null)))));
      } else if (p === 'files') {
        panelHead(body, 'Documents', 'Uploaded files. Attach them to items with “+ Add link or document” in the editor.');
        const drop = h('label.notice', { style: { display: 'block', textAlign: 'center', cursor: 'pointer', borderStyle: 'dashed' } }, 'Drop files here or click to upload', h('input', { type: 'file', multiple: true, hidden: true, onchange: (e) => upload([...e.target.files]) }));
        drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.style.borderColor = 'var(--accent)'; });
        drop.addEventListener('drop', (e) => { e.preventDefault(); upload([...e.dataTransfer.files]); });
        const upload = async (files) => { for (const f of files) { const fd = new FormData(); fd.append('file', f); try { await api('upload', fd); toast('Uploaded ' + f.name); } catch (e) { toast(f.name + ': ' + e.message, null, true); } } renderRight(); };
        body.append(drop);
        const { files } = await api('files');
        body.append(h('table.table', null, h('tr', null, h('th', null, 'File'), h('th', null, 'Used by'), h('th')), files.map(f => h('tr', null,
          h('td', null, h('a', { href: 'api.php?action=file&id=' + f.id, target: '_blank', rel: 'noopener' }, f.original_name), h('br'), h('small', { style: { color: 'var(--muted)' } }, `${Math.round(f.size / 1024)} KB · ${fmtDate(f.created_at)}`)),
          h('td', null, f.usedBy.length ? f.usedBy.map(u => h('button.link-button', { type: 'button', style: { display: 'block' }, onclick: () => focusNode(u.id) }, u.title)) : h('small', { style: { color: 'var(--muted)' } }, 'not used')),
          h('td', null, h('button.icon-button', { type: 'button', title: 'Delete file', onclick: () => modal(`Delete ${f.original_name}?`, h('p.lead', null, f.usedBy.length ? 'It is removed from the items that use it.' : 'Nothing uses it.'),
            h('div.card-actions', null, h('button.btn', { type: 'button', onclick: closeModal }, 'Cancel'), h('button.btn.btn--danger', { type: 'button', onclick: async () => { closeModal(); try { await api('deleteFile', { id: f.id }); await api('graph'); renderRight(); } catch (e) { toast(e.message, null, true); } } }, 'Delete'))) }, svg('trash')))))));
      } else if (p === 'history') {
        panelHead(body, 'History', 'The latest 200 changes by anyone. Undo takes a change back (and everything done with it in one go).');
        const { entries } = await api('history');
        body.append(h('ul.plain-list.hist', null, entries.map(e => h('li', null, h('span', null, h('strong', null, e.user_name), ' ', describeChange(e), e.node_id && S.nodes.has(e.node_id) ? h('button.link-button', { type: 'button', style: { marginLeft: '.3rem' }, onclick: () => focusNode(e.node_id) }, 'show') : null),
          h('span', { style: { whiteSpace: 'nowrap' } }, fmtDate(e.at), ' ', e.undone ? h('em', null, 'undone') : e.tbl !== 'settings' ? h('button.link-button', { type: 'button', onclick: async () => { await undo(e.id); renderRight(); } }, 'Undo') : null)))));
      } else if (p === 'bin') {
        panelHead(body, 'Recycle bin', 'Deleted items stay here for 30 days, then they are removed for good.');
        const { deleted: nodes } = await api('bin');
        if (!nodes.length) body.append(h('p.empty-hint', null, 'The recycle bin is empty.'));
        body.append(h('ul.plain-list.hist', null, nodes.map(n => h('li', null, h('span', null, n.title, h('small', { style: { display: 'block' } }, 'Deleted ' + fmtDate(n.deleted_at))),
          h('button.btn.btn--small', { type: 'button', onclick: async () => { const r = await act('nodeRestore', { id: n.id }, 'Restored.'); if (r) { S.adminPanel = 'bin'; renderRight(); } } }, 'Restore')))));
      } else if (p === 'labels') renderLabels(body);
      else if (p === 'guide') renderGuideEditor(body);
    } catch (e) { body.append(h('p.error', null, e.message)); }
  }

  function listEditor(rows, cols, onSave, { addLabel = '+ Add', newRow }) {
    const wrap = h('div.list-editor');
    const draw = () => {
      wrap.replaceChildren();
      rows.forEach((r, i) => wrap.append(h('div.le-row', null, cols.map(c => c(r, i)),
        h('button.icon-button', { type: 'button', title: 'Move up', disabled: i === 0, onclick: () => { [rows[i - 1], rows[i]] = [rows[i], rows[i - 1]]; draw(); } }, '↑'),
        h('button.icon-button', { type: 'button', title: 'Remove', onclick: () => { rows.splice(i, 1); draw(); } }, svg('trash')))));
      wrap.append(h('div', { style: { display: 'flex', gap: '.4rem', marginTop: '.3rem' } }, h('button.btn.btn--small', { type: 'button', onclick: () => { rows.push(newRow()); draw(); } }, addLabel),
        h('button.btn.btn--small.btn--primary', { type: 'button', onclick: () => onSave(rows) }, 'Save')));
    };
    draw();
    return wrap;
  }
  const textCol = (key, ph) => (r) => { const i = h('input', { type: 'text', value: r[key] || '', placeholder: ph }); i.addEventListener('input', () => { r[key] = i.value; }); return i; };
  async function saveSetting(key, value) { try { await api('settings', { key, value }); toast('Saved.'); renderRight(); renderLeft(); dirty(); } catch (e) { toast(e.message, null, true); } }
  function renderLabels(body) {
    panelHead(body, 'Layers and labels', 'Change every name on the map. Changes apply for everyone straight away.');
    // Layers
    const sec = h('section.rp-section', null, h('h3', null, 'Layers (orbits)'));
    for (const l of S.layers) {
      const name = h('input', { type: 'text', value: l.name, maxlength: 20, style: { width: '5.5rem' } });
      const ring = h('select', null, [1, 2, 3, 4, 5].map(r => h('option', { value: r, selected: r === +l.ring }, ['', 'Inner', 'Middle', 'Outer', 'Outer 2', 'Outer 3'][r])));
      const color = h('input', { type: 'color', value: l.color });
      const desc = h('input', { type: 'text', value: l.description, maxlength: 200, placeholder: 'What it holds' });
      sec.append(h('div.list-editor', { style: { marginBottom: '.4rem' } }, h('div.le-row', null, name, ring, color,
        h('button.btn.btn--small', { type: 'button', onclick: async () => { try { await api('layerSave', { id: l.id, name: name.value, ring: +ring.value, color: color.value, description: desc.value, sort: l.sort }); toast('Layer saved.'); renderRight(); dirty(); } catch (e) { toast(e.message, null, true); } } }, 'Save'),
        h('button.icon-button', { type: 'button', title: 'Delete layer', onclick: async () => { try { await api('layerDelete', { id: l.id }); toast('Layer deleted.'); renderRight(); } catch (e) { toast(e.message, null, true); } } }, svg('trash'))),
        h('div.le-row', null, desc)));
    }
    const nn = h('input', { type: 'text', placeholder: 'e.g. WHERE', maxlength: 20, style: { width: '7rem' } });
    const nr = h('select', null, [1, 2, 3, 4].map(r => h('option', { value: r, selected: r === 3 }, ['', 'Inner', 'Middle', 'Outer', 'Outer 2'][r])));
    const nc = h('input', { type: 'color', value: '#9ae6b4' });
    sec.append(h('div.list-editor', null, h('div.le-row', null, nn, nr, nc, h('button.btn.btn--small', { type: 'button', onclick: async () => { try { await api('layerSave', { name: nn.value, ring: +nr.value, color: nc.value }); toast('Layer added.'); renderRight(); } catch (e) { toast(e.message, null, true); } } }, '+ Add layer'))));
    body.append(sec);

    const types = JSON.parse(JSON.stringify(S.settings.types || []));
    body.append(h('section.rp-section', null, h('h3', null, 'Node types'), listEditor(types, [textCol('label', 'Name'),
      (r) => { const s = h('select', null, Object.keys(ICON).filter(k => ['person', 'hub', 'topic', 'gear', 'flag', 'star', 'steps', 'book', 'page', 'calendar', 'bulb'].includes(k)).map(k => h('option', { value: k, selected: k === r.icon }, k))); s.addEventListener('change', () => { r.icon = s.value; }); return s; }],
    (rows) => saveSetting('types', rows), { addLabel: '+ Add type', newRow: () => ({ id: '', label: 'New type', icon: 'topic' }) })));
    const lts = JSON.parse(JSON.stringify(S.settings.linkTypes || []));
    body.append(h('section.rp-section', null, h('h3', null, 'Relationship types'), listEditor(lts, [textCol('label', 'e.g. is responsible for'),
      (r) => { const s = h('select', null, [['solid', 'Solid'], ['double', 'Double'], ['arrow', 'Arrow'], ['thin', 'Thin']].map(([v, l]) => h('option', { value: v, selected: v === r.style }, l))); s.addEventListener('change', () => { r.style = s.value; }); return s; },
      (r) => h('label.check', { title: 'Has a direction' }, h('input', { type: 'checkbox', checked: !!r.directed, onchange: (e) => { r.directed = e.target.checked; } }), '→')],
    (rows) => saveSetting('linkTypes', rows), { addLabel: '+ Add relationship type', newRow: () => ({ id: '', label: 'new relationship', style: 'solid', directed: true }) })));
    const ints = (S.settings.interests || []).map(t => ({ t }));
    body.append(h('section.rp-section', null, h('h3', null, 'Interest tags (profile step 5)'), listEditor(ints, [textCol('t', 'Interest')],
      (rows) => saveSetting('interests', rows.map(r => r.t).filter(Boolean)), { addLabel: '+ Add interest', newRow: () => ({ t: '' }) })));
    const cols = JSON.parse(JSON.stringify(S.settings.collections || []));
    body.append(h('section.rp-section', null, h('h3', null, 'Default collections (quick links)'), listEditor(cols, [textCol('label', 'Name'),
      (r) => { const c = h('input', { type: 'color', value: r.color || '#9aa7bd' }); c.addEventListener('input', () => { r.color = c.value; }); return c; },
      (r) => h('label.check', { title: 'Show in quick links' }, h('input', { type: 'checkbox', checked: !!r.quickLink, onchange: (e) => { r.quickLink = e.target.checked; } }), 'show'),
      textCol('url', '“See all” link')],
    (rows) => saveSetting('collections', rows), { addLabel: '+ Add collection', newRow: () => ({ id: '', label: 'New collection', color: '#9aa7bd', quickLink: true, url: '' }) })));
    const texts = Object.assign({ bubble: 'Make CONNECTS yours', tagline: '' }, S.settings.texts || {});
    const bub = h('input.input', { value: texts.bubble, maxlength: 60 }), tag = h('input.input', { value: texts.tagline, maxlength: 200 });
    body.append(h('section.rp-section', null, h('h3', null, 'Texts'), h('label.field', null, h('span', null, 'Corner bubble'), bub), h('label.field', null, h('span', null, 'Welcome line for first visitors'), tag),
      h('button.btn.btn--small.btn--primary', { type: 'button', onclick: () => saveSetting('texts', Object.assign(texts, { bubble: bub.value, tagline: tag.value })) }, 'Save texts')));
    body.append(h('section.rp-section', null, h('h3', null, 'Layout'), h('p.empty-hint', { style: { padding: 0 } }, 'Items you dragged keep their place. This lets the automatic orbit layout place everything again.'),
      h('button.btn.btn--small', { type: 'button', onclick: () => modal('Re-arrange the whole map?', h('p.lead', null, 'All hand-placed positions are forgotten.'), h('div.card-actions', null, h('button.btn', { type: 'button', onclick: closeModal }, 'Cancel'), h('button.btn.btn--primary', { type: 'button', onclick: async () => { closeModal(); try { await api('resetLayout', {}); toast('Re-arranged.'); } catch (e) { toast(e.message, null, true); } } }, 'Re-arrange'))) }, 'Re-arrange everything')));
  }
  function renderGuideEditor(body) {
    panelHead(body, 'Guide questions', '“Guide me” asks these questions. An answer leads to another question, flies to items with a guide tag, or lights up a collection.');
    const bot = JSON.parse(JSON.stringify(S.settings.bot || { greeting: 'Hi!', start: 'start', steps: { start: { text: 'What are you looking for?', options: [] } } }));
    const greet = h('input.input', { value: bot.greeting || '' }); greet.addEventListener('input', () => { bot.greeting = greet.value; });
    body.append(h('label.field', null, h('span', null, 'Greeting'), greet));
    const topics = [...new Set([...S.nodes.values()].map(n => n.topic).filter(Boolean))].sort();
    const stepsWrap = h('div');
    const draw = () => {
      stepsWrap.replaceChildren();
      for (const [sid, st] of Object.entries(bot.steps)) {
        const q = h('input.input', { value: st.text || '' }); q.addEventListener('input', () => { st.text = q.value; });
        const box = h('div.bot-step', null, h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } }, h('strong', { style: { fontSize: '.8rem', color: 'var(--muted)' } }, sid === bot.start ? 'First question' : 'Question “' + sid + '”'),
          sid !== bot.start ? h('button.icon-button', { type: 'button', title: 'Delete question', onclick: () => { delete bot.steps[sid]; draw(); } }, svg('trash')) : null), q);
        (st.options = st.options || []).forEach((o, i) => {
          const lab = h('input', { type: 'text', value: o.label || '', placeholder: 'Answer' }); lab.addEventListener('input', () => { o.label = lab.value; });
          const kind = o.next ? 'next' : o.category ? 'category' : 'topic';
          const target = h('select', null,
            h('optgroup', { label: 'Go to question' }, Object.keys(bot.steps).filter(k => k !== sid).map(k => h('option', { value: 'next:' + k, selected: kind === 'next' && o.next === k }, '→ ' + (bot.steps[k].text || k).slice(0, 30)))),
            h('optgroup', { label: 'Fly to items tagged' }, topics.map(t => h('option', { value: 'topic:' + t, selected: kind === 'topic' && o.topic === t }, '◎ ' + t))),
            h('optgroup', { label: 'Light up a collection' }, (S.settings.collections || []).map(c => h('option', { value: 'category:' + c.id, selected: kind === 'category' && o.category === c.id }, '▤ ' + c.label))));
          target.addEventListener('change', () => { const [k, v] = target.value.split(':'); delete o.next; delete o.topic; delete o.category; o[k] = v; });
          if (!o.next && !o.topic && !o.category && target.value) { const [k, v] = target.value.split(':'); o[k] = v; }
          box.append(h('div.list-editor', { style: { marginTop: '.35rem' } }, h('div.le-row', null, lab, target, h('button.icon-button', { type: 'button', title: 'Remove answer', onclick: () => { st.options.splice(i, 1); draw(); } }, svg('x')))));
        });
        box.append(h('button.link-button', { type: 'button', style: { fontSize: '.82rem', marginTop: '.3rem' }, onclick: () => { st.options.push({ label: '', topic: topics[0] }); draw(); } }, '+ Add answer'));
        stepsWrap.append(box);
      }
    };
    draw();
    body.append(stepsWrap, h('div', { style: { display: 'flex', gap: '.4rem' } },
      h('button.btn.btn--small', { type: 'button', onclick: () => { const id = 'q' + Date.now().toString(36); bot.steps[id] = { text: 'New question', options: [] }; draw(); } }, '+ Add question'),
      h('button.btn.btn--small.btn--primary', { type: 'button', onclick: () => saveSetting('bot', bot) }, 'Save guide'),
      h('button.btn.btn--small', { type: 'button', onclick: openBot }, 'Try it')));
  }

  /* Boot */
  function applyStartView(prefs) {
    if (prefs.overlay) S.overlay = prefs.overlay;
    if (typeof prefs.forYou === 'boolean') S.forYou = prefs.forYou;
    if (Array.isArray(prefs.layers) && prefs.layers.length) S.layerOn = new Set(prefs.layers.filter(id => layerById(id)));
    if (!S.layerOn.size) S.layerOn = new Set(S.layers.map(l => l.id));
    renderTopbar(); renderLayerBar(); renderLeft();
    const role = S.me && S.me.role && S.nodes.get(S.me.role);
    if (prefs.last && prefs.last.cam && S.me) flyTo(prefs.last.cam.x, prefs.last.cam.y, prefs.last.cam.k);
    else if (role) flyTo(role.x, role.y, .8);
    dirty();
  }
  async function boot() {
    if (localStorage.getItem('connects.theme') === 'light') document.documentElement.dataset.theme = 'light';
    readPalette();
    if (localStorage.getItem('connects.left') === '0' && !matchMedia('(max-width: 900px)').matches) { $('#leftPanel').classList.add('is-collapsed'); document.body.classList.add('left-collapsed'); }
    resize(); new ResizeObserver(resize).observe(canvas);
    requestAnimationFrame(draw);
    if (location.protocol === 'file:') { fatal('Start the site with PHP first (see README.md): run “php -S localhost:8000” in this folder, then open http://localhost:8000'); return; }
    try { await api('boot'); }
    catch (e) { fatal('The map could not load: ' + e.message + ' Check that PHP is running (see README.md).'); return; }
    fitAll(false);
    const prefs = loadPrefs();
    applyStartView(prefs);
    const hash = location.hash;
    if (hash.startsWith('#node=')) { const id = decodeURIComponent(hash.slice(6)); setTimeout(() => focusNode(S.redirects[id] || id), 300); }
    else if (hash === '#signin=ok') { history.replaceState(null, '', location.pathname); toast(S.me ? `You're signed in. Welcome, ${S.me.name.split(' ')[0]}!` : 'Signed in.'); if (S.me && !S.me.role && !S.me.experience) { wiz.step = 3; openCard('wizard'); } }
    else if (hash === '#signin=expired') { history.replaceState(null, '', location.pathname); openCard('signin', 'That sign-in link has expired or was already used. Ask for a new one below.'); }
    else if (!S.me && !localStorage.getItem('connects.seen')) {
      localStorage.setItem('connects.seen', '1');
      const t = S.settings.texts || {};
      toast((t.tagline || 'Welcome to the CONNECTS ecosystem.') + ' Scroll to zoom, drag to move, click anything to read more.', null, false, 9000);
    }
    if (S.me && wiz.step > 2 && wiz.step <= 5 && !S.me.role && !S.me.experience) openCard('wizard');
    renderRight();
    setInterval(() => { if (S.me && isAdmin() && !document.hidden) api('me').catch(() => {}); }, 60000);
  }
  function fatal(msg) { document.body.append(h('p.fatal', null, msg)); }
  window.addEventListener('hashchange', () => { if (location.hash.startsWith('#node=')) { const id = decodeURIComponent(location.hash.slice(6)); if (id !== S.selected) focusNode(id); } });
  window.addEventListener('beforeunload', () => { if (S.me) { savePrefs(); } });
  if (P.has('debug')) window.CONNECTS = { S, toScreen, api };   // for automated tests: ?debug
  boot();
})();
