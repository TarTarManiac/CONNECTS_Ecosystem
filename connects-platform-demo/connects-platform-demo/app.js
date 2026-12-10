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
  try { if (!window.name) window.name = 'connects-map'; } catch (e) { /* the learning pages open the map in this tab */ }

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
      else if (k === 'style' && typeof v === 'object') for (const [sk, sv] of Object.entries(v)) { if (sk.startsWith('--')) el.style.setProperty(sk, sv); else el.style[sk] = sv; }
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
    pass: 'M3.5 6.5h17v11h-17zM8.5 12.3a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM5.6 16c.5-1.6 1.6-2.4 2.9-2.4s2.4.8 2.9 2.4M13.5 10h4.5M13.5 12.5h4.5M13.5 15h3',
    passCard: 'M3.5 6.5h17v11h-17z',
    route: 'M5 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM19 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM7 17h7a3 3 0 0 0 0-6h-4a3 3 0 0 1 0-6h7',
    help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17h.01',
    play: 'M7 5v14l12-7z',
    home: 'M3 11.5 12 4l9 7.5M5.5 10v10h13V10M10 20v-5h4v5',
    rings: 'M12 12m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0M12 12m-5.5 0a5.5 5.5 0 1 0 11 0a5.5 5.5 0 1 0-11 0M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0-18 0',
    arrow: 'M5 12h14M13 6l6 6-6 6',
    back: 'M19 12H5M11 6l-6 6 6 6',
    page: 'M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5',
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
    overlay: 'community', forYou: true, editMode: false, layerOn: new Set(), showArchived: false,
    filters: { layers: new Set(), types: new Set(), source: '', lifecycle: '', mine: false, archived: false },
    cam: { x: 0, y: 0, k: .5 }, selected: null, hover: null, hoverLink: null, crumbs: [],
    searchHits: null, preview: new Set(), glow: new Set(), personal: new Set(), roleDist: new Map(),
    linkFrom: null, linkDrag: null, undoStack: [], redoStack: [], panel: null, copied: null,
    detail: clamp(+localStorage.getItem('connects.detail') || 1, 1, 3), selAt: 0, groups: [],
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
      n.fx = n.x; n.fy = n.y;   // stored position: absolute for planets, relative to the planet for everything else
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

  /* ================= 3. Planetary layout ================= */
  // The CONNECTS sun sits in the middle and holds the shared knowledge. Every stakeholder role is a planet around it,
  // in the pie slice of its stakeholder group. Each system (the sun or a planet) is drawn as a round Gantt chart:
  //   WHO   a person icon heads each swim lane: one lane per version of the role
  //   WHAT  the steps are bars in those lanes; time runs clockwise from the top
  //   WHEN  milestones sit where a step starts, with a marker line running into the WHAT lanes
  //   WHY   question marks, tied to their steps with curved lines
  //   HOW   bars in lanes of their own just outside, as long as the step they support, with a point in the middle
  const BODY_R = (n) => n && n.id === 'core' ? 84 : 62;
  const PLANET_COLORS = ['#4fd1c5', '#f6ad55', '#b794f4', '#63b3ed', '#f687b3', '#7bd389', '#ffd166', '#ff8a65'];
  const layerById = (id) => S.layers.find(l => l.id === id);
  const layerColor = (id) => id === 'core' ? '#e9eef7' : (layerById(id) || {}).color || '#9aa7bd';
  /** Community contributions have one colour of their own on the map, whatever their layer (the shape still shows the layer). */
  const COMMUNITY_COLOR = '#a3e635';
  const nodeColor = (n) => n.source === 'community' ? COMMUNITY_COLOR : layerColor(n.layer);
  /** Snippets, checklists, full materials and workbooks open in their own learning environment (learn.html) in a new tab. */
  const LEARN_KINDS = { snippet: 'Open the learning snippet', checklist: 'Open the checklist', material: 'Open the full material', workbook: 'Open the workbook' };
  const learnUrl = (n) => 'learn.html?id=' + encodeURIComponent(n.id);
  const learnButton = (n, small) => LEARN_KINDS[n.collection] ? h('a.btn.btn--primary.learn-open' + (small ? '.btn--small' : ''), { href: learnUrl(n), target: '_blank', rel: 'noopener', title: 'Opens in a new tab' }, LEARN_KINDS[n.collection], svg('ext')) : null;
  const typeById = (id) => (S.settings.types || []).find(t => t.id === id) || { id, label: id, icon: 'topic' };
  const linkTypeById = (id) => (S.settings.linkTypes || []).find(t => t.id === id) || { id, label: id, directed: false, style: 'thin' };
  /** A planet: a stakeholder role that does not itself sit on another planet. */
  const isPlanet = (n) => !!n && n.type === 'role' && !n.planet && n.id !== 'core';
  const isBody = (n) => !!n && (n.id === 'core' || isPlanet(n));
  /** The system (sun or planet) a node belongs to. */
  const sysIdOf = (n) => !n ? 'core' : isBody(n) ? n.id : (n.planet && isPlanet(S.nodes.get(n.planet)) ? n.planet : 'core');
  const groupOf = (p) => (S.groups || []).find(g => g.planets.includes(p));
  const planetColor = (n) => {
    if (n.id === 'core') return '#2ec4b6';
    const g = groupOf(n);
    if (g) return g.color || '#4fd1c5';
    return PLANET_COLORS[[...S.nodes.values()].filter(isPlanet).indexOf(n) % PLANET_COLORS.length] || '#4fd1c5';
  };
  const ringList = () => [...new Set(S.layers.map(l => +l.ring))].sort((a, b) => a - b);
  const shortTitle = (n) => (n && (n.short || n.title)) || '';
  let GALAXY_R = 1600;

  const LANE_W = 30, HOW_W = 22, TAU = Math.PI * 2;
  const T0 = -Math.PI / 2 + .14, T1 = Math.PI * 1.5 - .8, HEAD_A = -Math.PI / 2 - .05;   // the timeline, and the column of lane heads at the top
  const SHAPED = new Set(['who', 'what', 'when', 'why', 'how']);
  const GEO = new Map();
  const geoOf = (sid) => GEO.get(sid) || GEO.get('core') || { ext: 400, layerR: {}, ringR: [], lanes: 1, what0: 100, what1: 130, when: 160, why: 210, how0: 250, how1: 272 };
  const polar = (cx, cy, a, r) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  const angIn = (a, a0, a1) => { let d = a - a0; d -= Math.floor(d / TAU) * TAU; return d <= a1 - a0; };
  const intoTimeline = (a) => { let d = a - T0; d -= Math.floor(d / TAU) * TAU; a = T0 + d; if (a > T1) a = (a - T1 < TAU - (a - T0) ? T1 : T0); return a; };
  const linkOn = (l) => l.source !== 'community' || S.overlay === 'community';
  const byAge = (a, b) => (a.createdAt || '').localeCompare(b.createdAt || '') || (a.id < b.id ? -1 : 1);
  /** Angle range and radius of each layer's orbit (still used for layers an administrator adds beyond the five Ws). */
  function sectors(sid) {
    const out = {}, g = geoOf(sid || 'core');
    for (const l of S.layers) out[l.id] = { ring: +l.ring, a0: -Math.PI / 2, a1: Math.PI * 1.5, r: g.layerR[l.id] || 200 };
    return out;
  }
  function neighbours(id) {
    const out = [];
    for (const l of S.links) { if (l.from === id) out.push(l.to); else if (l.to === id) out.push(l.from); }
    return out;
  }
  /** Step order along "leads to" links: returns id -> { slot, lane, lanes }. Steps at the same depth are alternative routes (branches). */
  function pathOrder(list) {
    const ids = new Set(list.map(n => n.id));
    const nexts = S.links.filter(l => l.type === 'next' && ids.has(l.from) && ids.has(l.to) && linkOn(l));
    const depth = new Map(list.map(n => [n.id, 0])), linked = new Set();
    for (const l of nexts) { linked.add(l.from); linked.add(l.to); }
    for (let round = 0; round < list.length; round++) {
      let changed = false;
      for (const l of nexts) { const d = depth.get(l.from) + 1; if (d > depth.get(l.to) && d < list.length) { depth.set(l.to, d); changed = true; } }
      if (!changed) break;
    }
    const chained = list.filter(n => linked.has(n.id)), loose = list.filter(n => !linked.has(n.id)).sort(byAge);
    const levels = [...new Set(chained.map(n => depth.get(n.id)))].sort((a, b) => a - b);
    const res = new Map();
    levels.forEach((d, i) => { const at = chained.filter(n => depth.get(n.id) === d).sort(byAge); at.forEach((n, j) => res.set(n.id, { slot: i, lane: j, lanes: at.length })); });
    loose.forEach((n, j) => res.set(n.id, { slot: levels.length + j, lane: 0, lanes: 1 }));
    res.slots = levels.length + loose.length;
    return res;
  }
  /** Contiguous runs in a sorted list of lane numbers: [0,1,3] -> [[0,1],[3,3]]. */
  function runs(ls) {
    const out = [];
    for (const l of ls) { const last = out[out.length - 1]; if (last && l === last[1] + 1) last[1] = l; else out.push([l, l]); }
    return out;
  }
  /** Builds the round Gantt chart of one system and gives every node on it its shape. */
  function buildGeo(c, list, adj) {
    const B = BODY_R(c), free = list.filter(n => !(n.fixed && n.fx !== null));
    const by = (layer) => free.filter(n => n.layer === layer);
    const who = by('who').sort(byAge), lanes = Math.max(1, who.length);
    const g = { id: c.id, lanes, who, layerR: {}, ringR: [], steps: new Map(), howRows: 1 };
    g.what0 = B + 40; g.what1 = g.what0 + lanes * LANE_W; g.when = g.what1 + 30; g.why = g.when + 52;
    const span = T1 - T0;
    who.forEach((n, i) => { const r = g.what0 + (i + .5) * LANE_W; n.shape = { kind: 'person', am: HEAD_A, rm: r, lane: i }; });
    // WHAT: columns in time, one swim lane per version of the role
    const laneIdx = new Map(who.map((w, i) => [w.id, i]));
    const lanesOf = (n) => {
      const ls = (adj.get(n.id) || []).filter(e => e.type === 'fits' && laneIdx.has(e.other)).map(e => laneIdx.get(e.other));
      return ls.length ? [...new Set(ls)].sort((a, b) => a - b) : [...Array(lanes).keys()];
    };
    const whats = by('what'), o = pathOrder(whats), nSlots = Math.max(1, o.slots || 0), slotW = span / nSlots, cols = [];
    for (const n of whats) { const s = o.get(n.id).slot; (cols[s] = cols[s] || []).push(n); }
    cols.forEach((col, s) => {
      if (!col) return;
      col.sort((a, b) => o.get(a.id).lane - o.get(b.id).lane);
      const ls = col.map(lanesOf);
      const disjoint = ls.every((a, i) => ls.every((b, j) => i >= j || !a.some(x => b.includes(x))));
      col.forEach((n, j) => {
        const parts = disjoint ? 1 : col.length, k = disjoint ? 0 : j;
        const a0 = T0 + slotW * (s + k / parts), a1 = T0 + slotW * (s + (k + 1) / parts), pad = Math.min((a1 - a0) * .18, 4 / g.what0);
        const segs = ls[j].map(l => [g.what0 + l * LANE_W + 3, g.what0 + (l + 1) * LANE_W - 3]);   // a bar in every lane the step belongs to
        n.shape = { kind: 'bar', a0: a0 + pad, a1: a1 - pad, segs, lanes: ls[j], am: (a0 + a1) / 2, rm: (segs[0][0] + segs[segs.length - 1][1]) / 2,
          r0: Math.min(...segs.map(sg => sg[0])), r1: Math.max(...segs.map(sg => sg[1])) };
        g.steps.set(n.id, n.shape);
      });
    });
    const stepsOf = (n) => (adj.get(n.id) || []).map(e => g.steps.get(e.other)).filter(Boolean);
    // WHEN: at the start of the earliest step it belongs to
    const whens = by('when'), wo = pathOrder(whens), placed = [];
    whens.sort((a, b) => wo.get(a.id).slot - wo.get(b.id).slot || byAge(a, b));
    const looseW = whens.filter(n => !stepsOf(n).length);
    for (const n of whens) {
      const st = stepsOf(n);
      let a = st.length ? Math.min(...st.map(s => s.a0)) : T0 + span * (looseW.indexOf(n) + .5) / looseW.length;
      for (let t = 0; t < 20 && placed.some(p => Math.abs(p - a) < 18 / g.when); t++) a += 18 / g.when;
      placed.push(a);
      n.shape = { kind: 'milestone', am: a, rm: g.when, steps: st };
    }
    // WHY: near the steps it explains, spread so the question marks do not overlap
    const whys = by('why').sort(byAge), looseY = whys.filter(n => !stepsOf(n).length);
    const wa = whys.map(n => {
      const st = stepsOf(n); let a;
      if (st.length) { let sx = 0, sy = 0; for (const s of st) { sx += Math.cos(s.am); sy += Math.sin(s.am); } a = intoTimeline(Math.atan2(sy, sx)); }
      else a = T0 + span * (looseY.indexOf(n) + .5) / looseY.length;
      return { n, a, st };
    }).sort((x, y) => x.a - y.a);
    const gap = Math.min(40 / g.why, span / Math.max(1, wa.length));
    for (let i = 1; i < wa.length; i++) wa[i].a = Math.max(wa[i].a, wa[i - 1].a + gap);
    const over = wa.length ? wa[wa.length - 1].a - T1 : 0;
    if (over > 0) { wa[wa.length - 1].a = T1; for (let i = wa.length - 2; i >= 0; i--) wa[i].a = Math.min(wa[i].a, wa[i + 1].a - gap); }
    for (const w of wa) w.n.shape = { kind: 'why', am: w.a, rm: g.why, steps: w.st };
    // HOW: the length of its step, stacked in rows when a step has several
    g.how0 = g.why + 40;
    const per = new Map(), loose = [];
    for (const n of by('how').sort(byAge)) {
      const st = stepsOf(n).sort((a, b) => a.a0 - b.a0)[0];
      if (st) { if (!per.has(st)) per.set(st, []); per.get(st).push(n); } else loose.push(n);
    }
    const stepList = [...g.steps.values()];
    for (const n of loose) {
      if (!stepList.length) break;
      const st = stepList.slice().sort((a, b) => ((per.get(a) || []).length - (per.get(b) || []).length) || a.a0 - b.a0)[0];
      if (!per.has(st)) per.set(st, []); per.get(st).push(n);
    }
    if (!stepList.length && loose.length) loose.forEach((n, i) => { const a0 = T0 + span * i / loose.length, a1 = T0 + span * (i + 1) / loose.length; per.set({ a0: a0 + .02, a1: a1 - .02 }, [n]); });
    for (const [st, ns] of per) {
      const rows = Math.min(3, ns.length), ncol = Math.ceil(ns.length / rows), w = (st.a1 - st.a0) / ncol;
      g.howRows = Math.max(g.howRows, rows);
      ns.forEach((n, i) => {
        const row = i % rows, col = Math.floor(i / rows), a0 = st.a0 + w * col + (col ? 3 / g.how0 : 0), a1 = st.a0 + w * (col + 1);
        n.shape = { kind: 'howbar', a0, a1, row, am: (a0 + a1) / 2, step: st };
      });
    }
    g.how1 = g.how0 + g.howRows * HOW_W;
    for (const n of by('how')) if (n.shape && n.shape.kind === 'howbar') {
      const r0 = g.how0 + n.shape.row * HOW_W + 2, r1 = r0 + HOW_W - 4;
      Object.assign(n.shape, { segs: [[r0, r1]], r0, r1, rm: (r0 + r1) / 2 });
    }
    Object.assign(g.layerR, { who: (g.what0 + g.what1) / 2, what: (g.what0 + g.what1) / 2, when: g.when, why: g.why, how: (g.how0 + g.how1) / 2 });
    const outer = { who: g.what1, what: g.what1, when: g.when + 10, why: g.why + 18, how: g.how1 };
    // layers beyond the five Ws keep round orbits with bubbles
    let r = g.how1 + 60;
    for (const l of S.layers.slice().sort((a, b) => a.ring - b.ring || a.sort - b.sort)) {
      if (SHAPED.has(l.id)) continue;
      g.layerR[l.id] = r; outer[l.id] = r + 20;
      const ls = by(l.id);
      ls.forEach((n, i) => { n.shape = null; n._orbit = { r, a: -Math.PI / 2 + TAU * i / ls.length }; });
      r += 70;
    }
    ringList().forEach((ring, i) => { g.ringR[i] = Math.max(0, ...S.layers.filter(l => +l.ring === ring).map(l => outer[l.id] || 0)); });
    g.ext = Math.max(...Object.values(outer)) + 40;
    return g;
  }
  /** Planets sit in the pie slice of their stakeholder group, far enough apart that their charts never overlap. */
  function placePlanets() {
    const planets = [...S.nodes.values()].filter(isPlanet);
    const groups = (S.settings.groups || []).map(g => ({ ...g, members: g.members || [], planets: [] }));
    const home = new Map(); groups.forEach(g => g.members.forEach(m => { if (!home.has(m)) home.set(m, g); }));
    let other = null;
    for (const p of planets) {
      let g = home.get(p.id);
      if (!g) { if (!other) { other = { id: 'other', label: 'Other roles', color: '#9aa7bd', members: [], planets: [] }; groups.push(other); } g = other; }
      g.planets.push(p);
    }
    groups.forEach(g => g.planets.sort((a, b) => (g.members.indexOf(a.id) + 1 || 99) - (g.members.indexOf(b.id) + 1 || 99) || byAge(a, b)));
    S.groups = groups.filter(g => g.planets.length);
    const span = TAU / Math.max(1, S.groups.length), slots = [];
    S.groups.forEach((g, i) => {
      g.a0 = -Math.PI / 2 - span / 2 + i * span; g.a1 = g.a0 + span;
      g.planets.forEach((p, j) => slots.push({ p, g, a: g.a0 + span * (.03 + .94 * (j + .5) / g.planets.length) }));
    });
    const ext = (p) => geoOf(p.id).ext, maxExt = Math.max(300, ...planets.map(ext));
    let R = geoOf('core').ext + maxExt + 300;
    for (let i = 0; i < slots.length && slots.length > 1; i++) {
      const a = slots[i], b = slots[(i + 1) % slots.length];
      let d = b.a - a.a; if (d <= 0) d += TAU;
      R = Math.max(R, (ext(a.p) + ext(b.p) + 170) / (2 * Math.sin(Math.min(d, Math.PI) / 2)));
    }
    GALAXY_R = R; S.groupOuter = R + maxExt + 160; S.groupInner = geoOf('core').ext + 70;
    for (const s of slots) {
      const p = s.p;
      if (p.fixed && p.fx !== null) { p.x = p.fx; p.y = p.fy; continue; }
      p.x = Math.cos(s.a) * R; p.y = Math.sin(s.a) * R;
    }
  }
  function layout() {
    GEO.clear();
    const adj = new Map(), add = (a, b, type) => { if (!adj.has(a)) adj.set(a, []); adj.get(a).push({ other: b, type }); };
    for (const l of S.links) if (linkOn(l)) { add(l.from, l.to, l.type); add(l.to, l.from, l.type); }
    const members = new Map();
    for (const n of S.nodes.values()) {
      n.shape = null; n._orbit = null;
      if (isBody(n)) continue;
      const sid = sysIdOf(n);
      if (!members.has(sid)) members.set(sid, []);
      members.get(sid).push(n);
    }
    const core = S.nodes.get('core'); if (core) { core.x = 0; core.y = 0; }
    const bodies = [...S.nodes.values()].filter(isBody);
    for (const c of bodies) GEO.set(c.id, buildGeo(c, members.get(c.id) || [], adj));
    placePlanets();
    for (const c of bodies) {
      for (const n of members.get(c.id) || []) {
        if (n.fixed && n.fx !== null) { n.shape = null; n.x = c.x + n.fx; n.y = c.y + n.fy; continue; }
        if (n.shape) { [n.x, n.y] = polar(c.x, c.y, n.shape.am, n.shape.rm); n.px = n.x; n.py = n.y; }
        else if (n._orbit) { [n.x, n.y] = polar(c.x, c.y, n._orbit.a, n._orbit.r); }
        else { n.x = c.x; n.y = c.y; }
      }
    }
    for (const n of S.nodes.values()) {
      if (n.x === null || n.y === null || n.x === undefined) { n.x = 0; n.y = 0; }
      if (n.px === null || n.px === undefined) { n.px = n.x; n.py = n.y; }
    }
  }
  /** Outer edge of a system's chart (or the largest of all). */
  const sysExtent = (id) => id ? geoOf(id).ext : Math.max(300, ...[...GEO.values()].map(g => g.ext));
  /** The system whose orbits contain this world point (or null). */
  function systemAt(x, y) {
    let best = null, bd = Infinity;
    for (const n of S.nodes.values()) {
      if (!isBody(n) || !visible(n)) continue;
      const d = Math.hypot(n.x - x, n.y - y);
      if (d < sysExtent(n.id) + 90 && d < bd) { bd = d; best = n; }
    }
    return best;
  }
  /** How far the orbits are opened up by zooming: 0 = galaxy view (planets only), 1 = orbits and bubbles readable. */
  const expansion = () => clamp((sysExtent() * S.cam.k - 150) / 170, 0, 1);
  /** The system closest to the centre of the view. */
  function currentSys() { const s = systemAt(S.cam.x, S.cam.y); return s ? s.id : null; }

  /* Rings are discovered one by one, so nobody meets all five Ws at once. A planet starts with its first ring (WHO);
     a click on the planet, or on the "+" of the next ring, opens the next one. Edit mode and "Show all rings" show everything. */
  let REVEAL = {};
  try { REVEAL = JSON.parse(localStorage.getItem('connects.reveal') || '{}') || {}; } catch (e) { REVEAL = {}; }
  S.allRings = localStorage.getItem('connects.allRings') === '1';
  S.revealAt = new Map();
  const ringCount = () => Math.max(1, ringList().length);
  const ringIdxOf = (layerId) => { const l = layerById(layerId); return l ? Math.max(0, ringList().indexOf(+l.ring)) : 0; };
  const layersOfRing = (i) => S.layers.filter(l => ringIdxOf(l.id) === i).sort((a, b) => a.sort - b.sort);
  function ringsOpen(sid) {
    if (S.editMode || S.allRings || T.path) return ringCount();   // a goal path shows the whole route
    return clamp(REVEAL[sid] || 1, 1, ringCount());
  }
  const ringShown = (n) => isBody(n) || ringIdxOf(n.layer) < ringsOpen(sysIdOf(n));
  const onMap = (n) => visible(n) && ringShown(n);
  /** Open (or close) rings on one planet. New bubbles fly out from the planet and their ring fades in. */
  function openRings(sid, count) {
    count = clamp(count, 1, ringCount());
    const before = ringsOpen(sid);
    REVEAL[sid] = count;
    try { localStorage.setItem('connects.reveal', JSON.stringify(REVEAL)); } catch (e) { /* private mode */ }
    if (count > before && !S.editMode && !S.allRings) {
      const c = S.nodes.get(sid), now = performance.now();
      for (let i = before; i < count; i++) S.revealAt.set(sid + '|' + i, now + (i - before) * 180);
      if (c && !reduceMotion) for (const n of S.nodes.values()) {
        if (!isBody(n) && !n.shape && sysIdOf(n) === sid) { const ri = ringIdxOf(n.layer); if (ri >= before && ri < count) { n.px = c.x; n.py = c.y; } }
      }
      const names = []; for (let i = before; i < count; i++) names.push(...layersOfRing(i).map(l => l.name));
      announce('Opened the ' + names.join(' and ') + ' ring.');
    }
    dirty(); navKey = '';
  }
  /** Make sure the ring of this node is open (search, goal paths, journeys, links). */
  function revealTo(n) {
    if (!n || isBody(n)) return;
    const sid = sysIdOf(n), need = ringIdxOf(n.layer) + 1;
    if (ringsOpen(sid) < need) openRings(sid, need);
  }
  /** 0..1 while a ring fades in. */
  function revealFx(sid, i, now) {
    const t0 = S.revealAt.get(sid + '|' + i); if (t0 === undefined) return 1;
    const t = (now - t0) / 750;
    if (t >= 1) { S.revealAt.delete(sid + '|' + i); return 1; }
    return t <= 0 ? 0 : ease(t);
  }
  /** How far out the opened rings of a planet reach, including the next ring that is still closed. */
  const openExtent = (sid) => (geoOf(sid).ringR[Math.min(ringsOpen(sid), ringCount() - 1)] || sysExtent(sid) - 40) + 40;
  let navKey = '';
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
      for (const n of S.nodes.values()) if (n.planet === role) S.personal.add(n.id);   // everything on my planet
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
    if (isBody(n)) return BODY_R(n);
    if (n.type === 'role') return 15;
    if (n.type === 'topic') return 13;
    return 11;
  }
  /** Relevance drives size (0.6x to 1.8x) and opacity (35% to 100%). Planets and the sun keep their size. */
  function radius(n) {
    if (n.shape && n !== dragNode) return 12;
    if (isBody(n)) return Math.max(BODY_R(n), (n.id === 'core' ? 24 : 17) / S.cam.k);   // planets stay visible from far away
    let s = 0.6 + 1.2 * (n.score / 100);
    if (n.lifecycle === 'declining') s *= .85;
    return baseRadius(n) * s / 1.2;     // a score of 50 gives the normal size
  }
  function alphaOf(n) {
    if (isBody(n)) return n.archived ? .3 : 1;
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
    if (isBody(n)) return true;
    if (n.id === S.hover || n.id === S.selected || S.preview.has(n.id) || S.glow.has(n.id)) return true;
    if (pathStops().has(n.id) && expansion() > .2) return true;
    if (expansion() < .5) return false;
    if (S.focus && !J.open) return false;
    if (focus) return focus.has(n.id);
    if (S.searchHits && S.searchHits.has(n.id)) return true;
    return true;
  }
  /** Dimming for focus mode, the journey, goal paths, search and previews (1 = full, lower = faded). */
  function dimOf(id) {
    if (S.preview.size) return S.preview.has(id) ? 1 : .2;
    const n = S.nodes.get(id);
    if (I.on) return sysIdOf(n) === I.planet ? (I.hot && !isBody(n) && n.layer !== I.hot ? .45 : 1) : .1;
    if (T.path) { const st = pathStops(); return id === T.current ? 1 : st.has(id) ? .75 : .18; }
    if (J.open) {
      if (id === J.planet) return 1;
      if (sysIdOf(n) !== J.planet) return jLinked().has(id) ? .8 : .08;
      if (id === J.step || id === J.node) return 1;
      if (n.layer !== J.layer) return .22;
      if (J.step && J.layer !== 'what' && J.layer !== 'who') return jLinked().has(id) ? 1 : .4;
      return 1;
    }
    if (S.focus) return id === S.focus.planet ? 1 : .05;
    const focus = focusSet();
    if (focus) return focus.has(id) ? 1 : .28;
    if (S.searchHits) return S.searchHits.has(id) ? 1 : .15;
    return 1;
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
      // A "Prezi" flight zooms out on the way, so you see where you come from and where you go.
      S.cam.k = Math.exp(Math.log(anim.from.k) + (Math.log(anim.to.k) - Math.log(anim.from.k)) * e - (anim.bump || 0) * Math.sin(Math.PI * e));
      if (t >= 1) { const done = anim.done; anim = null; if (done) done(); }
    }
    const hasSparkle = [...S.nodes.values()].some(n => n.lifecycle === 'new' && visible(n));
    if (needsDraw || moving || anim || (S.selected && now - (S.selAt || 0) < 900) || hasSparkle || S.glow.size || S.linkDrag || S.focus || T.path || S.revealAt.size || I.on) render(now);
    needsDraw = false;
    requestAnimationFrame(draw);
  }

  /** How strongly a node's relationships stand out: they grow from faint to clear just after a click. */
  const selRamp = (now) => S.selected ? ease(clamp((now - (S.selAt || 0)) / 750, 0, 1)) : 0;
  /** Point on a cubic curve, for hit testing links. */
  const cubicPts = (p0, p1, p2, p3, n = 14) => { const out = []; for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; out.push([u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]]); } return out; };
  /** A band between two radii and two angles; with arrow = true the end is pointed, like a task bar in a Gantt chart. */
  function bandPath(cx, cy, r0, r1, a0, a1, arrow) {
    const rm = (r0 + r1) / 2, aw = arrow ? Math.min((r1 - r0) * .45 / rm, (a1 - a0) * .4) : 0;
    ctx.beginPath();
    ctx.arc(cx, cy, r1, a0, a1 - aw);
    if (arrow) { const [px, py] = polar(cx, cy, a1, rm); ctx.lineTo(px, py); }
    ctx.arc(cx, cy, r0, a1 - aw, a0, true);
    ctx.closePath();
  }
  function personGlyph(x, y, s, fill, stroke, k) {
    ctx.beginPath(); ctx.arc(x, y, 11 * s, 0, TAU); ctx.fillStyle = hexA(fill, .16); ctx.fill();
    ctx.lineWidth = 1.4 / Math.max(k, .6); ctx.strokeStyle = stroke; ctx.stroke();
    ctx.fillStyle = fill;
    ctx.beginPath(); ctx.arc(x, y - 3.6 * s, 3.4 * s, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x - 6.4 * s, y + 7.2 * s); ctx.quadraticCurveTo(x - 6.4 * s, y + .6 * s, x, y + .6 * s); ctx.quadraticCurveTo(x + 6.4 * s, y + .6 * s, x + 6.4 * s, y + 7.2 * s); ctx.closePath(); ctx.fill();
  }
  /** Where a link meets a shape: bars are met on the edge that faces the other end. */
  function edgePoint(n, toward, c) {
    const sh = n.shape;
    if (!sh) return [n.px, n.py, null, null];
    if (sh.kind === 'bar' || sh.kind === 'howbar') {
      const r = toward > sh.rm ? sh.r1 + 1 : sh.r0 - 1;
      return [...polar(c.px, c.py, sh.am, r), sh.am, r];
    }
    const [x, y] = polar(c.px, c.py, sh.am, sh.rm);
    const off = sh.kind === 'why' ? 13 : sh.kind === 'milestone' ? 8 : 12;
    const r = sh.rm + (toward > sh.rm ? off : -off);
    return [...polar(c.px, c.py, sh.am, r), sh.am, r, x, y];
  }

  function render(now) {
    const k = S.cam.k, E = expansion(), L = S.detail, ramp = selRamp(now);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.fillStyle = PAL.bg; ctx.fillRect(0, 0, W, H);
    drawStars();
    ctx.setTransform(DPR * k, 0, 0, DPR * k, DPR * (W / 2 - S.cam.x * k), DPR * (H / 2 - S.cam.y * k));
    const font = getComputedStyle(document.body).fontFamily;
    const [vx0, vy0] = toWorld(0, 0), [vx1, vy1] = toWorld(W, H);
    const onScreen = (x, y, m) => x + m > vx0 && x - m < vx1 && y + m > vy0 && y - m < vy1;
    const focus = J.open || S.focus || T.path ? null : focusSet();
    const visibleNodes = [...S.nodes.values()].filter(visible);

    if (S.editMode) {
      ctx.strokeStyle = PAL.light ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.035)'; ctx.lineWidth = 1 / k;
      const step = 100;
      ctx.beginPath();
      for (let x = Math.floor(vx0 / step) * step; x < vx1; x += step) { ctx.moveTo(x, vy0); ctx.lineTo(x, vy1); }
      for (let y = Math.floor(vy0 / step) * step; y < vy1; y += step) { ctx.moveTo(vx0, y); ctx.lineTo(vx1, y); }
      ctx.stroke();
    }
    // Stakeholder groups: one pie slice each
    const quiet = J.open || I.on || S.focus;
    for (const g of S.groups || []) {
      const r0 = S.groupInner, r1 = S.groupOuter, col = g.color || '#9aa7bd';
      ctx.save(); ctx.globalAlpha = quiet ? .35 : 1;
      ctx.beginPath(); ctx.arc(0, 0, r1, g.a0 + .004, g.a1 - .004); ctx.arc(0, 0, r0, g.a1 - .004, g.a0 + .004, true); ctx.closePath();
      const grd = ctx.createRadialGradient(0, 0, r0, 0, 0, r1);
      grd.addColorStop(0, hexA(col, PAL.light ? .03 : .025)); grd.addColorStop(.6, hexA(col, PAL.light ? .07 : .06)); grd.addColorStop(1, hexA(col, .015));
      ctx.fillStyle = grd; ctx.fill();
      ctx.strokeStyle = hexA(col, .22 * (1 - .75 * E)); ctx.lineWidth = 1.2 / k; ctx.setLineDash([10 / k, 10 / k]);
      for (const a of [g.a0, g.a1]) { ctx.beginPath(); ctx.moveTo(...polar(0, 0, a, r0)); ctx.lineTo(...polar(0, 0, a, r1)); ctx.stroke(); }
      ctx.setLineDash([]);
      // the group's name on the outer edge of its slice
      const am = (g.a0 + g.a1) / 2, fs = clamp(13 / k, 26, 200);
      const [tx, ty] = polar(0, 0, am, S.groupInner + (GALAXY_R - S.groupInner) * .42);
      ctx.font = `800 ${fs}px ${font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.globalAlpha = (quiet ? .3 : 1) * clamp(1.2 - E * 1.1, .25, 1);
      ctx.fillStyle = col;
      const parts = g.label.toUpperCase().split(/:\s*/);
      parts.forEach((t, i) => ctx.fillText(t, tx, ty + (i - (parts.length - 1) / 2) * fs * 1.2));
      ctx.restore();
    }
    // The planets' path around the sun
    ctx.save(); ctx.strokeStyle = hexA(PAL.muted, .14); ctx.lineWidth = 1 / k; ctx.setLineDash([2 / k, 9 / k]);
    ctx.beginPath(); ctx.arc(0, 0, GALAXY_R, 0, TAU); ctx.stroke(); ctx.restore();

    // Each system's frame: the swim lanes, the milestone line, the question-mark orbit and the HOW lanes
    S.ringBtns = [];
    const systems = visibleNodes.filter(isBody);
    const counts = new Map();
    for (const n of visibleNodes) if (!isBody(n)) { const key = sysIdOf(n) + '|' + n.layer; counts.set(key, (counts.get(key) || 0) + 1); }
    const sysDimOf = (c) => I.on ? (c.id === I.planet ? 1 : .12) : J.open ? (c.id === J.planet ? 1 : .15) : S.focus ? (c.id === S.focus.planet ? .25 : .06) : T.path ? .55 : 1;
    for (const c of systems) {
      const g = geoOf(c.id);
      if (!onScreen(c.px, c.py, g.ext + 60)) continue;
      const sysDim = sysDimOf(c), open = ringsOpen(c.id), cx = c.px, cy = c.py, fade = (.25 + .75 * E);
      for (const l of S.layers) {
        const ri = ringIdxOf(l.id);
        if (ri >= open) continue;
        const on = S.layerOn.has(l.id), col = l.color;
        const hot = (J.open && c.id === J.planet && l.id === J.layer) || (I.on && c.id === I.planet && l.id === I.hot);
        ctx.save();
        ctx.globalAlpha = (on ? 1 : .35) * sysDim * revealFx(c.id, ri, now) * fade;
        ctx.lineWidth = 1 / k;
        if (l.id === 'what') {
          bandPath(cx, cy, g.what0, g.what1, T0 - .02, T1 + .04, false);
          ctx.fillStyle = hexA(col, (PAL.light ? .07 : .05) * (hot ? 2.2 : 1)); ctx.fill();
          ctx.strokeStyle = hexA(col, hot ? .5 : .22);
          for (let i = 0; i <= g.lanes; i++) { ctx.beginPath(); ctx.arc(cx, cy, g.what0 + i * LANE_W, T0 - .02, T1 + .04); ctx.stroke(); }
          // the direction of time
          const [ax, ay] = polar(cx, cy, T1 + .07, g.what1 + 1), s = 7 / Math.max(k, .5), ta = T1 + .07 + Math.PI / 2;
          ctx.fillStyle = hexA(col, .55); ctx.beginPath(); ctx.moveTo(ax + Math.cos(ta) * s, ay + Math.sin(ta) * s);
          ctx.lineTo(ax - Math.cos(ta) * s * .4 + Math.cos(ta - Math.PI / 2) * s * .6, ay - Math.sin(ta) * s * .4 + Math.sin(ta - Math.PI / 2) * s * .6);
          ctx.lineTo(ax - Math.cos(ta) * s * .4 - Math.cos(ta - Math.PI / 2) * s * .6, ay - Math.sin(ta) * s * .4 - Math.sin(ta - Math.PI / 2) * s * .6); ctx.fill();
        } else if (l.id === 'how') {
          bandPath(cx, cy, g.how0, g.how1, T0 - .02, T1 + .04, false);
          ctx.fillStyle = hexA(col, (PAL.light ? .06 : .04) * (hot ? 2.2 : 1)); ctx.fill();
          ctx.strokeStyle = hexA(col, hot ? .45 : .18);
          for (let i = 0; i <= g.howRows; i++) { ctx.beginPath(); ctx.arc(cx, cy, g.how0 + i * HOW_W, T0 - .02, T1 + .04); ctx.stroke(); }
        } else if (l.id === 'when') {
          ctx.strokeStyle = hexA(col, hot ? .6 : .3); ctx.setLineDash([3 / k, 5 / k]);
          ctx.beginPath(); ctx.arc(cx, cy, g.when, T0 - .02, T1 + .04); ctx.stroke(); ctx.setLineDash([]);
        } else if (l.id === 'why') {
          ctx.strokeStyle = hexA(col, hot ? .5 : .16); ctx.setLineDash([1.5 / k, 7 / k]);
          ctx.beginPath(); ctx.arc(cx, cy, g.why, T0 - .02, T1 + .04); ctx.stroke(); ctx.setLineDash([]);
        } else if (l.id !== 'who') {
          ctx.strokeStyle = hexA(col, .25); ctx.setLineDash([4 / k, 6 / k]);
          ctx.beginPath(); ctx.arc(cx, cy, g.layerR[l.id] || 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
        }
        // the layer's name in the column at the top, above the lane heads
        if (E > .3) {
          const tagR = { who: g.what0 - 13, what: g.what1 + 11, when: g.when, why: g.why, how: (g.how0 + g.how1) / 2 }[l.id] || g.layerR[l.id];
          const [tx, ty] = polar(cx, cy, l.id === 'who' || l.id === 'what' ? HEAD_A : HEAD_A, tagR);
          const fs = 10.5 / k, n = counts.get(c.id + '|' + l.id) || 0, label = L >= 2 ? `${l.name} · ${n}` : l.name;
          ctx.font = `800 ${fs}px ${font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.globalAlpha = (on ? 1 : .4) * sysDim * Math.min(1, (E - .3) * 3);
          const tw = ctx.measureText(label).width;
          ctx.fillStyle = hexA(PAL.bg, .85); ctx.fillRect(tx - tw / 2 - 4 / k, ty - 7 / k, tw + 8 / k, 14 / k);
          ctx.fillStyle = col; ctx.fillText(label, tx, ty);
        }
        ctx.restore();
      }
      if (open < ringCount() && E > .3 && !J.open && !I.on) {
        // the next ring, still closed: a faint dotted circle with a "+" to open it (at the bottom)
        const r = g.ringR[open] || g.ext - 40, next = layersOfRing(open), col = (next[0] || {}).color || PAL.muted;
        ctx.save(); ctx.globalAlpha = sysDim * Math.min(1, (E - .3) * 3);
        ctx.strokeStyle = hexA(col, .28); ctx.lineWidth = 1.2 / k; ctx.setLineDash([1.5 / k, 7 / k]);
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
        const n = next.reduce((a, l) => a + (counts.get(c.id + '|' + l.id) || 0), 0);
        const fs = 13 / k; ctx.font = `800 ${fs}px ${font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const text = `+  Open ${next.map(l => l.name).join(' & ')}${n ? ' · ' + n : ''}`, tw = ctx.measureText(text).width, pw = tw + 26 / k, ph = 28 / k;
        const x = cx, y = cy + r, bx = x - pw / 2, by = y - ph / 2;
        ctx.fillStyle = hexA(PAL.bg, .94); ctx.strokeStyle = col; ctx.lineWidth = 1.6 / k;
        ctx.beginPath(); ctx.roundRect ? ctx.roundRect(bx, by, pw, ph, ph / 2) : ctx.rect(bx, by, pw, ph); ctx.fill(); ctx.stroke();
        ctx.fillStyle = col; ctx.fillText(text, x, y + .5 / k);
        ctx.restore();
        if (sysDim > .5) { const [sx0, sy0] = toScreen(bx, by), [sx1, sy1] = toScreen(bx + pw, by + ph); S.ringBtns.push({ id: c.id, box: [sx0, sy0, sx1, sy1] }); }
      }
    }

    // Relationships. Level 1 shows none; level 2 those inside one stakeholder; level 3 also those between stakeholders.
    // They start faint and grow clear when you click (or point at) one of their ends.
    const cur = E > .45 ? (J.open ? J.planet : S.focus ? null : currentSys()) : null;
    const farLabels = [], signs = new Map();
    S.linkGeo = [];
    for (const l of S.links) {
      if (!linkVisible(l) || l.type === 'fits') continue;
      let a = S.nodes.get(l.from), b = S.nodes.get(l.to);
      const sa = sysIdOf(a), sb = sysIdOf(b), cross = sa !== sb, spoke = isBody(a) && isBody(b);
      const ha = ringShown(a), hb = ringShown(b);
      if (!cross && !(ha && hb)) continue;
      const jl = J.open && J.step && (l.from === J.step || l.to === J.step);
      const touchSel = S.selected && (l.from === S.selected || l.to === S.selected);
      const touchHover = S.hover && (l.from === S.hover || l.to === S.hover) && (E > .45 || spoke);
      const strength = Math.max(touchSel ? ramp : 0, touchHover ? .7 : 0, l === S.hoverLink ? 1 : 0, jl ? 1 : 0, S.preview.has(a.id) && S.preview.has(b.id) ? 1 : 0);
      let base = 0, kind = 'line';
      if (spoke) { base = L >= 3 ? (sa === cur || sb === cur ? .22 : .06) : 0; }
      else if (cross) {
        if (!((sa === cur && ha) || (sb === cur && hb) || (ha && hb) || strength)) continue;
        if (J.open && !jl && !(sa === J.planet || sb === J.planet)) continue;
        if (!ha) a = S.nodes.get(sa); if (!hb) b = S.nodes.get(sb);
        const mine = cur && (sa === cur || sb === cur) && sysIdOf(sa === cur ? b : a) !== 'core';
        base = L >= 3 ? (mine ? .2 : .05) * clamp((E - .3) * 3 + .3, 0, 1) : 0;
        if (mine && L >= 3) signs.set(sysIdOf(sa === cur ? b : a), (signs.get(sysIdOf(sa === cur ? b : a)) || 0) + 1);
        kind = 'cross';
      } else {
        if (E < .25 && !strength) continue;
        if (isBody(a) || isBody(b)) { if (!strength) continue; }
        const sk = (a.shape || {}).kind, tk = (b.shape || {}).kind;
        if ((sk === 'person' && tk === 'bar') || (sk === 'bar' && tk === 'person')) continue;   // the swim lane already says it
        if (l.type === 'next' && sk === 'bar' && tk === 'bar') { kind = 'next'; base = .5; }
        else if (sk === 'why' || tk === 'why') { kind = 'curve'; base = .38; }
        else if (sk === 'howbar' || tk === 'howbar') { const hw = sk === 'howbar' ? a : b, st = hw === a ? b : a; kind = 'curve'; base = hw.shape.step === st.shape ? 0 : .16; }
        else if (sk === 'milestone' || tk === 'milestone') { kind = 'curve'; base = 0; }
        else { kind = 'curve'; base = linkTypeById(l.type).style === 'thin' ? .1 : .18; }
        base = L >= 2 ? base * Math.min(1, E * 1.6) : 0;
      }
      const alpha0 = base + (.95 - base) * strength;
      if (alpha0 < .01) continue;
      if (!onScreen((a.px + b.px) / 2, (a.py + b.py) / 2, Math.hypot(a.px - b.px, a.py - b.py) / 2 + 60)) continue;
      const t = linkTypeById(l.type), hot = strength > .5;
      const dim = cross && !spoke ? Math.max(dimOf(a.id), dimOf(b.id)) : Math.min(dimOf(a.id), dimOf(b.id));
      ctx.save();
      ctx.globalAlpha = alpha0 * dim * Math.min(alphaOf(a), alphaOf(b));
      ctx.strokeStyle = hot || kind === 'cross' ? PAL.amber : kind === 'curve' && ((a.shape || {}).kind === 'why' || (b.shape || {}).kind === 'why') ? layerColor('why') : (l.source === 'community' ? PAL.text : PAL.muted);
      ctx.lineWidth = (kind === 'cross' ? 1.4 : spoke ? 1 : 1.3) * (hot ? 1.7 : 1) / k;
      if (l.source === 'community') ctx.setLineDash([6 / k, 5 / k]);
      if (kind === 'cross') ctx.setLineDash([8 / k, 6 / k]);
      if (l.status === 'pending') { ctx.strokeStyle = PAL.amber; ctx.setLineDash([1.5 / k, 4 / k]); }
      let pts;
      if (kind === 'next' || kind === 'curve') {
        const c = S.nodes.get(sa), cx = c.px, cy = c.py;
        let p0, p3, a0, a3, r0, r3;
        if (kind === 'next') {
          const sh0 = a.shape, sh1 = b.shape, lane = sh0.lanes.find(x => sh1.lanes.includes(x));
          r0 = lane !== undefined ? geoOf(sa).what0 + (lane + .5) * LANE_W : sh0.rm;
          r3 = lane !== undefined ? r0 : sh1.rm;
          a0 = sh0.a1; a3 = sh1.a0; p0 = polar(cx, cy, a0, r0); p3 = polar(cx, cy, a3, r3);
          const bow = 14;
          const p1 = polar(cx, cy, a0 + 6 / r0, r0 + bow), p2 = polar(cx, cy, a3 - 6 / r3, r3 + bow);
          pts = cubicPts(p0, p1, p2, p3);
          if (Math.abs(a3 - a0) * r0 < 4) pts = null;
        } else {
          const ea = edgePoint(a, (b.shape ? b.shape.rm : Math.hypot(b.px - cx, b.py - cy)), c), eb = edgePoint(b, (a.shape ? a.shape.rm : Math.hypot(a.px - cx, a.py - cy)), c);
          p0 = [ea[0], ea[1]]; p3 = [eb[0], eb[1]];
          if (ea[2] !== null && eb[2] !== null) {
            a0 = ea[2]; a3 = eb[2]; r0 = ea[3]; r3 = eb[3];
            // follow the rings: the angle turns the short way round while the radius eases from one end to the other
            let da = a3 - a0; da -= Math.round(da / TAU) * TAU;
            const bulge = Math.abs(r3 - r0) < 25 ? 34 : 0;
            pts = [];
            for (let i = 0; i <= 24; i++) { const t = i / 24, e = t * t * (3 - 2 * t); pts.push(polar(cx, cy, a0 + da * t, r0 + (r3 - r0) * e + bulge * Math.sin(Math.PI * t))); }
          } else pts = [p0, p3];
        }
        if (pts) {
          ctx.beginPath(); ctx.moveTo(...pts[0]); for (let i = 1; i < pts.length; i++) ctx.lineTo(...pts[i]); ctx.stroke();
          if (kind === 'next' || (t.directed && hot)) {
            const [x1, y1] = pts[pts.length - 1], [x0, y0] = pts[pts.length - 2], d = Math.hypot(x1 - x0, y1 - y0) || 1, ux = (x1 - x0) / d, uy = (y1 - y0) / d, s = 6 / Math.max(k, .6);
            ctx.setLineDash([]); ctx.fillStyle = ctx.strokeStyle;
            ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 - ux * s - uy * s * .55, y1 - uy * s + ux * s * .55); ctx.lineTo(x1 - ux * s + uy * s * .55, y1 - uy * s - ux * s * .55); ctx.closePath(); ctx.fill();
          }
        }
      } else {
        const ea = edgePoint(a, Infinity, S.nodes.get(sa)), eb = edgePoint(b, Infinity, S.nodes.get(sb));
        const ra = a.shape ? 0 : radius(a), rb = b.shape ? 0 : radius(b);
        const ax0 = a.shape ? ea[0] : a.px, ay0 = a.shape ? ea[1] : a.py, bx0 = b.shape ? eb[0] : b.px, by0 = b.shape ? eb[1] : b.py;
        const dx = bx0 - ax0, dy = by0 - ay0, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
        const x0 = ax0 + ux * ra, y0 = ay0 + uy * ra, x1 = bx0 - ux * rb, y1 = by0 - uy * rb;
        if (kind === 'cross') {
          // a gentle curve, so lines between planets do not run through the sun
          const qx = (x0 + x1) / 2 - uy * d * .18, qy = (y0 + y1) / 2 + ux * d * .18;
          pts = []; for (let i = 0; i <= 16; i++) { const tt = i / 16, u = 1 - tt; pts.push([u * u * x0 + 2 * u * tt * qx + tt * tt * x1, u * u * y0 + 2 * u * tt * qy + tt * tt * y1]); }
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(qx, qy, x1, y1); ctx.stroke();
          const here = sa === cur ? a : b, there = here === a ? b : a, tt = here === a ? .14 : .86;
          const lx = (1 - tt) * (1 - tt) * x0 + 2 * (1 - tt) * tt * qx + tt * tt * x1, ly = (1 - tt) * (1 - tt) * y0 + 2 * (1 - tt) * tt * qy + tt * tt * y1;
          if (hot) farLabels.push({ x: lx, y: ly, text: '↔ ' + S.nodes.get(sysIdOf(there)).title + (isBody(there) ? '' : ': ' + shortTitle(there)), alpha: ctx.globalAlpha });
        } else {
          pts = [[x0, y0], [x1, y1]];
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
        }
      }
      if (pts) S.linkGeo.push({ l, pts });
      if (pts && l === S.hoverLink && k > .35 && !cross) {
        const label = l.label || t.label, [mx, my] = pts[Math.floor(pts.length / 2)];
        ctx.setLineDash([]); ctx.globalAlpha = dim;
        const fs = 11 / k; ctx.font = `600 ${fs}px ${font}`;
        const tw = ctx.measureText(label).width;
        ctx.fillStyle = PAL.bg; ctx.globalAlpha = .85 * dim; ctx.fillRect(mx - tw / 2 - 4 / k, my - 8 / k, tw + 8 / k, 16 / k);
        ctx.globalAlpha = dim; ctx.fillStyle = PAL.amber; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(label, mx, my);
      }
      ctx.restore();
    }
    if (T.path) drawPathTrail(k);
    if (S.linkDrag) {
      const a = S.nodes.get(S.linkDrag.from);
      ctx.save(); ctx.strokeStyle = PAL.amber; ctx.lineWidth = 2 / k; ctx.setLineDash([6 / k, 5 / k]);
      ctx.beginPath(); ctx.moveTo(a.px, a.py); ctx.lineTo(S.linkDrag.x, S.linkDrag.y); ctx.stroke(); ctx.restore();
    }

    // Shapes. Milestone marker lines first, so they run underneath the task bars they point at.
    const order = visibleNodes.filter(n => ringShown(n)).sort((a, b) => (a.id === S.selected) - (b.id === S.selected) || (isBody(a) - isBody(b)) || radius(a) - radius(b));
    const labels = [], shapeLabels = [];
    const nodeAlpha = (n) => alphaOf(n) * dimOf(n.id) * (isBody(n) ? 1 : (.3 + .7 * E) * revealFx(sysIdOf(n), ringIdxOf(n.layer), now));
    for (const n of order) {
      const sh = n.shape; if (!sh || sh.kind !== 'milestone' || n === dragNode) continue;
      const c = S.nodes.get(sysIdOf(n)), g = geoOf(c.id); if (!onScreen(c.px, c.py, g.ext)) continue;
      const col = n.archived ? '#7c8799' : nodeColor(n);
      ctx.save(); ctx.globalAlpha = nodeAlpha(n) * (n.id === S.selected || n.id === S.hover ? .95 : .5);
      ctx.strokeStyle = col; ctx.lineWidth = (n.id === S.selected ? 2.2 : 1.3) / k; ctx.setLineDash([4 / k, 3 / k]);
      ctx.beginPath(); ctx.moveTo(...polar(c.px, c.py, sh.am, sh.rm - 8)); ctx.lineTo(...polar(c.px, c.py, sh.am, g.what0 - 4)); ctx.stroke();
      ctx.restore();
    }
    for (const n of order) {
      const sh = n !== dragNode ? n.shape : null;
      const body = isBody(n), r = radius(n);
      if (!onScreen(n.px, n.py, (sh && sh.segs ? 260 : r * 3) + 40)) continue;
      const color = n.archived ? '#7c8799' : body ? planetColor(n) : nodeColor(n);
      const dim = dimOf(n.id), alpha = nodeAlpha(n);
      const sel = n.id === S.selected, hov = n.id === S.hover, marked = sel || n.id === T.current || (J.open && (n.id === J.step || n.id === J.node));
      ctx.save();
      ctx.globalAlpha = alpha;
      const glowing = S.glow.has(n.id) || S.preview.has(n.id) || (S.forYou && S.personal.has(n.id) && !focus && !J.open && !S.focus && !body);
      const outline = () => {
        const lw = (sel ? 2.6 : 1.3) / Math.max(k, .6);
        ctx.lineWidth = lw;
        if (n.status === 'pending') { ctx.strokeStyle = PAL.amber; ctx.setLineDash([1.5 / Math.max(k, .6), 3 / Math.max(k, .6)]); ctx.lineWidth = 2.2 / Math.max(k, .6); }
        else if (n.source === 'community') { ctx.strokeStyle = color; ctx.setLineDash([4 / Math.max(k, .6), 3 / Math.max(k, .6)]); }
        else ctx.strokeStyle = hexA(PAL.light ? '#000000' : '#ffffff', .3);
        if (sel || hov) ctx.strokeStyle = PAL.text;
        if (marked) { ctx.strokeStyle = PAL.amber; ctx.lineWidth = 2.6 / Math.max(k, .6); }
        ctx.stroke(); ctx.setLineDash([]);
      };
      if (sh) {
        const c = S.nodes.get(sysIdOf(n)), cx = c.px, cy = c.py, g = geoOf(c.id);
        const [x, y] = polar(cx, cy, sh.am, sh.rm);
        if (glowing) {
          const pulse = S.glow.has(n.id) ? .6 + .4 * Math.sin(now / 260) : 1;
          const gr = ctx.createRadialGradient(x, y, 4, x, y, 38); gr.addColorStop(0, hexA(PAL.amber, .45 * pulse)); gr.addColorStop(1, hexA(PAL.amber, 0));
          ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, 38, 0, TAU); ctx.fill();
        }
        if (sh.kind === 'bar' || sh.kind === 'howbar') {
          for (const [r0, r1] of sh.segs) {
            bandPath(cx, cy, r0, r1, sh.a0, sh.a1, sh.kind === 'bar');
            ctx.fillStyle = n.source === 'community' ? hexA(color, sh.kind === 'bar' ? .78 : .55) : hexA(color, sh.kind === 'bar' ? .82 : .5);
            ctx.fill(); outline();
          }
          if (sh.kind === 'howbar') {   // the point in the middle
            for (const [r0, r1] of sh.segs) {
              const [dx, dy] = polar(cx, cy, sh.am, (r0 + r1) / 2), dr = Math.min(4.2, (r1 - r0) * .3);
              ctx.beginPath(); ctx.arc(dx, dy, dr, 0, TAU); ctx.fillStyle = PAL.light ? '#ffffff' : '#0b1220'; ctx.fill();
              ctx.lineWidth = 1.8 / Math.max(k, .6); ctx.strokeStyle = color; ctx.stroke();
            }
          }
        } else if (sh.kind === 'person') {
          personGlyph(x, y, LANE_W / 30, color, sel || hov ? PAL.text : marked ? PAL.amber : hexA(color, .8), k);
          if (marked) { ctx.strokeStyle = PAL.amber; ctx.lineWidth = 2 / k; ctx.beginPath(); ctx.arc(x, y, 14, 0, TAU); ctx.stroke(); }
        } else if (sh.kind === 'milestone') {
          const s = 7.5;
          ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x + s, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s, y); ctx.closePath();
          ctx.fillStyle = n.source === 'community' ? hexA(color, .85) : color; ctx.fill(); outline();
        } else if (sh.kind === 'why') {
          const gr = ctx.createRadialGradient(x, y, 2, x, y, 18); gr.addColorStop(0, hexA(color, .28)); gr.addColorStop(1, hexA(color, 0));
          ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, 18, 0, TAU); ctx.fill();
          ctx.font = `900 26px ${font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.lineWidth = 3.5 / Math.max(k, .6); ctx.strokeStyle = hexA(PAL.bg, .9); ctx.lineJoin = 'round'; ctx.strokeText('?', x, y + 1);
          ctx.fillStyle = color; ctx.fillText('?', x, y + 1);
          if (sel || hov || marked) { ctx.strokeStyle = marked || sel ? PAL.amber : PAL.text; ctx.lineWidth = 1.6 / k; ctx.beginPath(); ctx.arc(x, y, 15, 0, TAU); ctx.stroke(); }
        }
        if (n.lifecycle === 'new' && E > .3) {
          const tw = .5 + .5 * Math.sin(now / 400 + hash(n.id) % 7);
          ctx.save(); ctx.globalAlpha = alpha * tw; ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = 1.4 / k;
          const sx = x + 10, sy = y - 10, ss = 4 / Math.max(k, .5);
          ctx.beginPath(); ctx.moveTo(sx - ss, sy); ctx.lineTo(sx + ss, sy); ctx.moveTo(sx, sy - ss); ctx.lineTo(sx, sy + ss); ctx.stroke(); ctx.restore();
        }
        if (n.suggestions && S.overlay === 'community' && k > .5) {
          ctx.fillStyle = PAL.amber; ctx.beginPath(); ctx.arc(x - 10, y - 10, 5 / k, 0, TAU); ctx.fill();
        }
        shapeLabels.push({ n, sh, c, g, x, y, alpha: Math.max(alpha, dim * .9) });
      } else {
        // bubbles: the sun, the planets, and anything placed by hand or on a layer beyond the five Ws
        if (body || n.lifecycle === 'high' || glowing) {
          const pulse = S.glow.has(n.id) || (S.focus && S.focus.planet === n.id) ? .6 + .4 * Math.sin(now / 260) : 1;
          const g = ctx.createRadialGradient(n.px, n.py, r * .6, n.px, n.py, r * (body ? 2 : 2.6));
          const hc = (glowing && !body) || (S.focus && S.focus.planet === n.id) ? PAL.amber : color;
          g.addColorStop(0, hexA(hc, (body ? .35 : .45) * pulse)); g.addColorStop(1, hexA(hc, 0));
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(n.px, n.py, r * 2.8, 0, TAU); ctx.fill();
        }
        ctx.beginPath(); ctx.arc(n.px, n.py, r, 0, TAU);
        if (body) {
          const g = ctx.createRadialGradient(n.px - r * .35, n.py - r * .4, r * .1, n.px, n.py, r);
          g.addColorStop(0, n.id === 'core' ? '#ffffff' : hexA('#ffffff', .9)); g.addColorStop(.35, n.id === 'core' ? '#7fe7dc' : color); g.addColorStop(1, n.id === 'core' ? '#1f8f86' : hexA(color, .55));
          ctx.fillStyle = g;
        } else ctx.fillStyle = n.source === 'community' ? hexA(color, .8) : color;
        ctx.fill(); outline();
        if (marked) { ctx.strokeStyle = PAL.amber; ctx.lineWidth = 2 / k; ctx.beginPath(); ctx.arc(n.px, n.py, r + 6 / k, 0, TAU); ctx.stroke(); }
        if (body && n.id !== 'core' && r * k > 7) {
          const pass = E > .55 || (S.focus && S.focus.planet === n.id) || (J.open && J.planet === n.id);
          const s = r * (pass ? 1.25 : 1.1) / 24;
          ctx.save(); ctx.translate(n.px - 12 * s, n.py - 12 * s); ctx.scale(s, s);
          ctx.strokeStyle = 'rgba(8,14,26,.82)'; ctx.lineWidth = 1.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
          if (pass) { ctx.fillStyle = 'rgba(255,255,255,.78)'; ctx.fill(path2d('passCard')); }
          ctx.stroke(path2d(pass ? 'pass' : 'person')); ctx.restore();
        } else if (n.id === 'core' && r * k > 7) {
          const s = r * .9 / 24;
          ctx.save(); ctx.translate(n.px - 12 * s, n.py - 12 * s); ctx.scale(s, s);
          ctx.strokeStyle = 'rgba(8,14,26,.7)'; ctx.lineWidth = 1.4; ctx.lineCap = 'round'; ctx.stroke(path2d('hub')); ctx.restore();
        }
        if (!body && r * k > 9) {
          const t = typeById(n.type), s = r * 1.15 / 24;
          ctx.save(); ctx.translate(n.px - r * .575, n.py - r * .575); ctx.scale(s, s);
          ctx.strokeStyle = 'rgba(8,14,26,.85)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
          ctx.stroke(path2d(t.icon)); ctx.restore();
        }
        if (body || L >= 2 || sel || hov || S.preview.has(n.id) || S.glow.has(n.id)) labels.push({ n, alpha: Math.max(alpha, dim * .9), r });
      }
      // edit handles: "+" to draw a relationship
      if (S.editMode && canEdit(n, true) && k > .45 && (hov || sel)) {
        const hx = n.px + (sh ? 16 : r + 9 / k), hy = n.py;
        ctx.globalAlpha = 1; ctx.fillStyle = PAL.amber; ctx.beginPath(); ctx.arc(hx, hy, 7 / k, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#2a1a00'; ctx.lineWidth = 1.6 / k; ctx.beginPath(); ctx.moveTo(hx - 3.5 / k, hy); ctx.lineTo(hx + 3.5 / k, hy); ctx.moveTo(hx, hy - 3.5 / k); ctx.lineTo(hx, hy + 3.5 / k); ctx.stroke();
      }
      ctx.restore();
    }
    drawShapeLabels(shapeLabels, k, font, E);
    drawLabels(labels, k, font);
    // signposts on the rim of the planet you look at: which other stakeholders it connects with (level 3; click to go there)
    S.signs = [];
    const curNode = cur && S.nodes.get(cur);
    for (const [sid, count] of signs) {
      const o = S.nodes.get(sid); if (!o || !curNode) continue;
      const ang = Math.atan2(o.py - curNode.py, o.px - curNode.px), rr = sysExtent(cur) + 26 / k;
      const x = curNode.px + Math.cos(ang) * rr, y = curNode.py + Math.sin(ang) * rr;
      ctx.save(); ctx.globalAlpha = Math.min(1, (E - .45) * 3) * .9;
      const fs = 12 / k; ctx.font = `700 ${fs}px ${font}`;
      const text = `↔ ${o.title} · ${count}`, tw = ctx.measureText(text).width, pw = tw + 20 / k, ph = 22 / k;
      const bx = x - pw / 2, by = y - ph / 2;
      ctx.fillStyle = hexA(PAL.bg, .92); ctx.strokeStyle = hexA(PAL.amber, .7); ctx.lineWidth = 1.2 / k;
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(bx, by, pw, ph, ph / 2) : ctx.rect(bx, by, pw, ph); ctx.fill(); ctx.stroke();
      ctx.fillStyle = PAL.amber; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, x, y + .5 / k);
      ctx.restore();
      const [sx0, sy0] = toScreen(bx, by), [sx1, sy1] = toScreen(bx + pw, by + ph);
      S.signs.push({ id: sid, box: [sx0, sy0, sx1, sy1] });
    }
    const boxes = [];
    for (const f of farLabels) {
      ctx.save(); ctx.globalAlpha = Math.min(1, f.alpha * 1.3);
      const fs = 11 / k; ctx.font = `700 ${fs}px ${font}`;
      const text = f.text.length > 52 ? f.text.slice(0, 50) + '…' : f.text, tw = ctx.measureText(text).width;
      const box = [f.x - tw / 2 - 5 / k, f.y - 9 / k, f.x + tw / 2 + 5 / k, f.y + 9 / k];
      if (boxes.some(b => b[0] < box[2] && box[0] < b[2] && b[1] < box[3] && box[1] < b[3])) { ctx.restore(); continue; }
      boxes.push(box);
      ctx.fillStyle = hexA(PAL.bg, .9); ctx.strokeStyle = hexA(PAL.amber, .7); ctx.lineWidth = 1 / k;
      ctx.beginPath(); ctx.rect(box[0], box[1], box[2] - box[0], box[3] - box[1]); ctx.fill(); ctx.stroke();
      ctx.fillStyle = PAL.amber; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, f.x, f.y);
      ctx.restore();
    }
    if (S.focus && !J.open) {
      const p = S.nodes.get(S.focus.planet);
      if (p) {
        const r = radius(p), pulse = (now / 1400) % 1;
        ctx.save(); ctx.strokeStyle = PAL.amber; ctx.globalAlpha = 1 - pulse; ctx.lineWidth = 2 / k;
        ctx.beginPath(); ctx.arc(p.px, p.py, r * (1.05 + pulse * .6), 0, TAU); ctx.stroke(); ctx.restore();
      }
    }
    drawMini();
    updateNav();
  }
  /** Names next to the shapes. Level 1 only names what you point at or chose; from level 2 every shape has its short name. */
  function drawShapeLabels(list, k, font, E) {
    const L = S.detail, focus = focusSet();
    const prio = (n) => (n.id === S.selected ? 1e6 : 0) + (n.id === S.hover ? 5e5 : 0) + (focus && focus.has(n.id) ? 3e5 : 0) + (S.preview.has(n.id) || S.glow.has(n.id) ? 2e5 : 0)
      + ({ bar: 900, person: 800, milestone: 700, why: 600, howbar: 500 }[n.shape.kind] || 0) + n.score;
    const want = (n) => n.id === S.selected || n.id === S.hover || S.preview.has(n.id) || S.glow.has(n.id) || (pathStops().has(n.id) && E > .2)
      || (L >= 2 && E > .5 && !(S.focus && !J.open) && (!focus || focus.has(n.id)));
    const items = list.filter(it => want(it.n)).sort((a, b) => prio(b.n) - prio(a.n));
    const boxes = [];
    for (const it of items) {
      const { n, sh, c, g } = it;
      const kind = sh.kind, small = kind === 'howbar' || kind === 'milestone' || kind === 'why';
      const fs = kind === 'bar' ? 12 : kind === 'person' ? 11.5 : 10.5;
      ctx.font = `${kind === 'bar' || kind === 'person' ? 700 : 600} ${fs / k}px ${font}`;
      const lines = wrap(shortTitle(n), kind === 'bar' ? 13 : 18);
      const wpx = Math.max(...lines.map(l => ctx.measureText(l).width)) * k, hpx = lines.length * fs * 1.15;
      // anchor and alignment by kind
      let ax, ay, align = 'center', base = 'middle';
      if (kind === 'bar') { [ax, ay] = [it.x, it.y]; }
      else if (kind === 'person') { ax = it.x - 15; ay = it.y; align = 'right'; }
      else if (kind === 'why') { ax = it.x; ay = it.y + 14; base = 'top'; }
      else {
        const rOut = kind === 'howbar' ? g.how1 + 9 + sh.row * 0 : sh.rm + 11, a = sh.am, cs = Math.cos(a), sn = Math.sin(a);
        [ax, ay] = polar(c.px, c.py, a, kind === 'howbar' ? rOut + (sh.row ? sh.row * (fs * 1.2) : 0) : rOut);
        align = cs > .35 ? 'left' : cs < -.35 ? 'right' : 'center';
        base = sn > .35 ? 'top' : sn < -.35 ? 'bottom' : 'middle';
      }
      const [sx, sy] = toScreen(ax, ay);
      const x0 = align === 'left' ? sx : align === 'right' ? sx - wpx : sx - wpx / 2;
      const y0 = base === 'top' ? sy : base === 'bottom' ? sy - hpx : sy - hpx / 2;
      const box = [x0 - 3, y0 - 1, x0 + wpx + 3, y0 + hpx + 1];
      const must = n.id === S.selected || n.id === S.hover;
      if (!must && boxes.some(b => b[0] < box[2] && box[0] < b[2] && b[1] < box[3] && box[1] < b[3])) continue;
      if (box[2] < 0 || box[0] > W || box[3] < 0 || box[1] > H) continue;
      boxes.push(box);
      ctx.save();
      ctx.globalAlpha = it.alpha * (must ? 1 : Math.min(1, (E - .4) * 3 + (L === 1 ? 1 : 0)));
      ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.lineWidth = 3.5 / k; ctx.strokeStyle = hexA(PAL.bg, kind === 'bar' ? .75 : .9); ctx.lineJoin = 'round';
      ctx.fillStyle = n.id === S.selected ? PAL.amber : small ? hexA(PAL.text, .92) : PAL.text;
      const [wx0, wy0] = toWorld(x0, y0);
      lines.forEach((ln, i) => {
        const lw = ctx.measureText(ln).width, maxw = wpx / k;
        const lx = align === 'left' ? wx0 : align === 'right' ? wx0 + maxw - lw : wx0 + (maxw - lw) / 2, ly = wy0 + i * fs * 1.15 / k;
        ctx.strokeText(ln, lx, ly); ctx.fillText(ln, lx, ly);
      });
      ctx.restore();
    }
  }
  /** Labels are placed most important first; a label that would overlap one already placed is left out. */
  function drawLabels(labels, k, font) {
    const focus = focusSet();
    const prio = (n) => (n.id === S.selected ? 1e6 : 0) + (n.id === S.hover ? 5e5 : 0) + (focus && focus.has(n.id) ? 3e5 : 0) + (S.preview.has(n.id) || S.glow.has(n.id) ? 2e5 : 0)
      + (n.id === 'core' ? 1e5 : 0) + (S.forYou && S.personal.has(n.id) ? 2e3 : 0) + (n.type === 'role' ? 1e3 : n.type === 'topic' ? 500 : 0) + n.score;
    labels.sort((a, b) => prio(b.n) - prio(a.n));
    const boxes = [];
    for (const { n, alpha, r } of labels) {
      const fs = isBody(n) ? 17 : (n.type === 'role' ? 14.5 : n.type === 'topic' ? 13.5 : 13);
      ctx.font = `${n.type === 'role' || isBody(n) ? 700 : 600} ${fs / k}px ${font}`;
      const lines = wrap(isBody(n) ? n.title : shortTitle(n), 18);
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
    const ext = GALAXY_R + sysExtent() + 100;
    miniScale = Math.min(mw, mh) / (ext * 2);
    mctx.setTransform(1, 0, 0, 1, 0, 0); mctx.clearRect(0, 0, mw, mh);
    mctx.setTransform(miniScale, 0, 0, miniScale, mw / 2, mh / 2);
    for (const n of S.nodes.values()) {
      if (!onMap(n)) continue;
      mctx.fillStyle = n.archived ? '#7c8799' : isBody(n) ? planetColor(n) : layerColor(n.layer);
      mctx.globalAlpha = S.searchHits && !S.searchHits.has(n.id) ? .25 : .9;
      mctx.beginPath(); mctx.arc(n.px, n.py, isBody(n) ? 110 : 16, 0, Math.PI * 2); mctx.fill();
    }
    mctx.globalAlpha = 1;
    const [x0, y0] = toWorld(0, 0), [x1, y1] = toWorld(W, H);
    mctx.strokeStyle = PAL.amber; mctx.lineWidth = 2 / miniScale; mctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
  }

  /* Camera */
  const K_MIN = .05, K_MAX = 3.5;
  function flyTo(x, y, k, done, { arc = false, dur = 600 } = {}) {
    k = clamp(k || S.cam.k, K_MIN, K_MAX);
    if (reduceMotion) { S.cam = { x, y, k }; dirty(); if (done) done(); return; }
    let bump = 0;
    if (arc) {   // zoom out on the way so both ends are on screen at the midpoint
      const d = Math.hypot(x - S.cam.x, y - S.cam.y), kBoth = Math.min(W, H) / (d * 1.25 + 500);
      bump = Math.max(0, Math.min(Math.log(S.cam.k), Math.log(k)) - Math.log(kBoth));
      dur = Math.max(dur, 900 + Math.min(900, bump * 350));
    }
    anim = { from: { ...S.cam }, to: { x, y, k }, t0: performance.now(), dur, done, bump };
  }
  const galaxyExtent = () => Math.max(GALAXY_R + sysExtent() + 60, (S.groupOuter || 0) + 30);
  function fitAll(animate = true) {
    const k = clamp(Math.min(W, H) * .94 / (galaxyExtent() * 2), K_MIN, 1.2);
    if (animate) flyTo(0, 0, k); else { S.cam = { x: 0, y: 0, k }; dirty(); }
  }
  /** Zoom so one planet (or the sun) with all its orbits fills the view. */
  const systemK = (frac = 1, id = null) => clamp(Math.min(W - jDock(), H) * frac / ((id ? openExtent(id) : sysExtent()) * 2 + 40), .3, 1.35);
  function flyToSystem(id, opts) {
    const c = S.nodes.get(id); if (!c) return;
    const k = systemK(1, id);
    flyTo(c.x - jDock() / 2 / k, c.y, k, null, opts);
  }
  function zoomAt(f, sx = W / 2, sy = H / 2) {
    const [wx, wy] = toWorld(sx, sy);
    const k = clamp(S.cam.k * f, K_MIN, K_MAX);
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
    if (S.focus) exitFocus(true);
    revealTo(n);
    if (isBody(n)) { if (zoom || expansion() < .5) flyToSystem(n.id); }
    else {
      // node view: the node with its planet's orbits around it, zoomed in enough to read
      let k = S.cam.k;
      if (zoom || expansion() < .5) k = clamp(Math.min(W - jDock(), H) / 520, .75, 1.4);
      flyTo(n.x - jDock() / 2 / k, n.y, k);
    }
    if (open) select(id);
  }
  function select(id, { fromHistory = false } = {}) {
    const prev = S.selected;
    S.selected = id;
    if (id !== prev) S.selAt = performance.now();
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
    const [wx, wy] = toWorld(sx, sy), tol = 4 / S.cam.k;
    let best = null, bd = Infinity;
    const small = expansion() < .3;
    for (const n of S.nodes.values()) {
      if (!visible(n) || (small && !isBody(n)) || !ringShown(n)) continue;
      const d = hitDist(n, wx, wy, tol);
      if (d !== null && d < bd) { best = n; bd = d; }
    }
    return best;
  }
  /** Distance from a point to a shape (null when outside it). Small shapes win over the bars they sit on. */
  function hitDist(n, wx, wy, tol) {
    const sh = n.shape;
    if (sh && n !== dragNode) {
      const c = S.nodes.get(sysIdOf(n)), dx = wx - c.px, dy = wy - c.py, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
      if (sh.segs) {
        if (!angIn(a, sh.a0 - tol / r, sh.a1 + tol / r)) return null;
        return sh.segs.some(([r0, r1]) => r >= r0 - tol && r <= r1 + tol) ? 30 : null;
      }
      const [x, y] = polar(c.px, c.py, sh.am, sh.rm), d = Math.hypot(x - wx, y - wy);
      return d < (sh.kind === 'why' ? 15 : 12) + tol ? d : null;
    }
    const d = Math.hypot(n.px - wx, n.py - wy);
    return d < radius(n) + tol ? d : null;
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
    for (const { l, pts } of S.linkGeo || []) {
      for (let i = 1; i < pts.length; i++) {
        const [ax, ay] = pts[i - 1], [bx, by] = pts[i], dx = bx - ax, dy = by - ay, len = dx * dx + dy * dy || 1;
        const t = clamp(((wx - ax) * dx + (wy - ay) * dy) / len, 0, 1), d = Math.hypot(ax + t * dx - wx, ay + t * dy - wy);
        if (d < bd) { best = l; bd = d; }
      }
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
      if (press.moved) {
        dragNode = press.node; const [wx, wy] = toWorld(sx, sy); dragNode.px = wx; dragNode.py = wy;
        if (isPlanet(dragNode)) {   // a planet takes its orbits and everything on them along
          dragNode.fixed = true; dragNode.fx = wx; dragNode.fy = wy; layout();
          for (const m of S.nodes.values()) if (!isBody(m) && sysIdOf(m) === dragNode.id) { m.px = m.x; m.py = m.y; }
        }
        dirty();
      }
      return;
    }
    if (press && press.kind === 'link') { const [wx, wy] = toWorld(sx, sy); S.linkDrag.x = wx; S.linkDrag.y = wy; S.hover = (nodeAt(sx, sy) || {}).id || null; dirty(); return; }
    // hover
    const n = nodeAt(sx, sy);
    const l = n ? null : linkAt(sx, sy);
    const hid = n ? n.id : null;
    if (hid !== S.hover || l !== S.hoverLink) { S.hover = hid; S.hoverLink = l; dirty(); showHover(n, l, sx, sy); }
    else if (n || l) moveHover(sx, sy);
    canvas.classList.toggle('is-pointing', !!(n || l || handleAt(sx, sy) || [...(S.signs || []), ...(S.ringBtns || [])].some(g => sx >= g.box[0] && sx <= g.box[2] && sy >= g.box[1] && sy <= g.box[3])));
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
      let move;
      if (isPlanet(n)) { n.fx = n.x; n.fy = n.y; move = { id: n.id, x: n.x, y: n.y }; }
      else {
        // positions are kept relative to the planet the item was dropped on
        const sys = systemAt(n.x, n.y) || S.nodes.get(sysIdOf(n));
        const before = sysIdOf(n);
        n.planet = sys.id === 'core' ? null : sys.id; n.fx = n.x - sys.x; n.fy = n.y - sys.y;
        move = { id: n.id, x: n.fx, y: n.fy };
        if (sys.id !== before) move.planet = n.planet || '';
      }
      layout();
      try { await api('nodeMove', { moves: [move] }); toast(move.planet !== undefined ? 'Moved to ' + S.nodes.get(n.planet || 'core').title + '.' : 'Position saved.'); }
      catch (err) { toast(err.message, null, true); n.px = p.ox; n.py = p.oy; }
      return;
    }
    dragNode = null;
    if (p.moved) return;
    // a click
    const n = p.node || nodeAt(sx, sy);
    if (!S.editMode && !S.linkFrom) { viewClick(n, sx, sy); return; }
    if (n) { select(n.id); return; }
    const l = linkAt(sx, sy);
    if (l) { select(l.from); return; }
    if (S.selected) select(null);
  };
  /**
   * Exploring (not editing): galaxy > planet with its orbits > tap a bubble: only the stakeholder with its pass >
   * tap the pass: the journey through WHO, WHAT, WHEN, WHY and HOW.
   */
  function viewClick(n, sx, sy) {
    const [wx, wy] = toWorld(sx, sy);
    const inBox = (g) => sx >= g.box[0] && sx <= g.box[2] && sy >= g.box[1] && sy <= g.box[3];
    if (I.on) { if (n && n.id === I.planet) introNext(); return; }
    const ringBtn = !J.open && !S.focus && (S.ringBtns || []).find(inBox);
    if (ringBtn) { openNextRing(ringBtn.id); return; }
    const sign = !n && (S.signs || []).find(inBox);
    if (sign) { if (J.open) openJourney(sign.id, { layer: 'what' }); else { exitFocus(true); flyToSystem(sign.id, { arc: true }); } return; }
    if (T.path) { if (n) { const i = T.path.stops.findIndex(st => (S.redirects[st.node] || st.node) === n.id); if (i >= 0) goStop(i); } return; }
    if (J.open) {
      if (n && sysIdOf(n) === J.planet) { if (n.id !== J.planet) journeyShowNode(n); return; }
      if (n) { openJourney(sysIdOf(n), { node: isBody(n) ? null : n.id }); return; }
      return;
    }
    if (S.focus) {
      if (n && n.id === S.focus.planet) { openJourney(n.id, { node: S.focus.hint, layer: jOrder()[0] }); return; }
      exitFocus(); return;
    }
    if (!n) {
      const sys = systemAt(wx, wy);
      if (sys && expansion() < .5) { flyToSystem(sys.id); return; }
      const l = linkAt(sx, sy);
      if (l) { select(l.from); return; }
      if (S.selected) select(null);
      return;
    }
    const sid = sysIdOf(n);
    if (expansion() < .5) { flyToSystem(sid); return; }
    // a click on an item opens that item: its details on the right, and its relationships grow clear on the map
    if (!isBody(n)) { select(S.selected === n.id ? null : n.id); return; }
    // a click on the planet opens its next ring; once all rings are open it shows the stakeholder with their pass
    if (ringsOpen(sid) < ringCount()) { openNextRing(sid); return; }
    enterFocus(sid, null);
  }
  function openNextRing(sid) {
    openRings(sid, ringsOpen(sid) + 1);
    flyToSystem(sid);
    if (ringsOpen(sid) >= ringCount()) toast('All five rings are open. Tap the planet again to meet the stakeholder and start the journey.');
  }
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
    else if (e.key === 'Escape') { if (J.open) closeJourney(); else if (S.focus) exitFocus(); else select(null); }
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
    if (cmd === 'recentre') goHome();
    if (cmd === 'rings') {
      S.allRings = !S.allRings; localStorage.setItem('connects.allRings', S.allRings ? '1' : '0'); navKey = ''; dirty();
      toast(S.allRings ? 'All rings are shown on every planet.' : 'Rings open one by one again: tap a planet to open its next ring.');
    }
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
    // Legend: core (official) items in their layer colour, community items in their own colour; brightness shows relevance.
    bar.append(h('span.maplegend', { role: 'note', 'aria-label': 'Legend' },
      h('span.maplegend__item', { title: 'Core content from CONNECTS: the colour of its layer, default relevance' }, h('i.maplegend__core'), 'Core'),
      h('button.layerchip.maplegend__item', { type: 'button', 'aria-pressed': String(S.overlay === 'community'), title: 'Added by the community. Brighter means more relevant (from votes). Click to show or hide.',
        onclick: () => setOverlay(S.overlay === 'community' ? 'official' : 'community') }, h('i', { style: { background: COMMUNITY_COLOR } }), 'Community'),
      h('span.maplegend__item.maplegend__rel', { title: 'Brightness shows relevance: faint is low, bright is high' }, h('b', null, h('i', { style: { opacity: .35 } }), h('i', { style: { opacity: .65 } }), h('i')), 'Relevance')));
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
    const systems = [S.nodes.get('core'), ...mainPlanets()].filter(Boolean);
    lv.append(h('div.listview__head', null,
      h('div', null, h('h2', null, 'Browse as a page'), h('p', { style: { color: 'var(--muted)', margin: '0' } }, 'The same content as the map, planet by planet and ring by ring. Choose an item to see it on the map.')),
      h('button.btn', { type: 'button', onclick: toggleList }, svg('back'), 'Back to the map')));
    lv.append(h('nav.listview__jump', { 'aria-label': 'Jump to a planet' }, systems.map(c => h('a', { href: '#lv-' + c.id, onclick: (e) => { e.preventDefault(); const t = document.getElementById('lv-' + c.id); if (t) t.scrollIntoView({ behavior: 'smooth' }); } },
      h('i', { style: { background: planetColor(c) } }), c.id === 'core' ? 'CONNECTS sun' : c.title))));
    for (const c of systems) {
      const sec = h('section.listview__planet', { id: 'lv-' + c.id });
      sec.append(h('h3.listview__ptitle', null, h('i', { style: { background: planetColor(c) } }), c.id === 'core' ? 'CONNECTS sun: what everyone shares' : c.title),
        c.summary ? h('p.listview__psum', null, c.summary) : null);
      for (const l of S.layers.slice().sort((x, y) => ringIdxOf(x.id) - ringIdxOf(y.id) || x.sort - y.sort)) {
        const items = [...S.nodes.values()].filter(n => visible(n) && !isBody(n) && sysIdOf(n) === c.id && n.layer === l.id);
        if (!items.length) continue;
        const ordered = l.id === 'what' ? (() => { const o = pathOrder(items); return items.sort((x, y) => o.get(x.id).slot - o.get(y.id).slot || o.get(x.id).lane - o.get(y.id).lane); })()
          : items.sort((x, y) => y.score - x.score || x.title.localeCompare(y.title));
        sec.append(h('h4', null, h('i', { style: { background: l.color } }), `${l.name} · ${l.description || ''}`));
        sec.append(h('ul', null, ordered.map(n => h('li', null, h('button', { type: 'button', onclick: () => { toggleList(); focusNode(n.id); } },
          n.title, h('small', null, typeById(n.type).label + (n.source === 'community' ? ' · Community' : '') + (n.summary ? ' · ' + n.summary : '')))))));
      }
      lv.append(sec);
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
    if (LEARN_KINDS[n.collection]) body.append(h('div.rp-learn', null, learnButton(n)));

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
    if (!isBody(n)) ed.append(field('Short label on the map (a few words)', txt('short', 'input', { maxlength: 40, placeholder: n.title })));
    if (isPlanet(n) && isAdmin()) {
      const gsel = h('select.input', null, (S.settings.groups || []).map(g => h('option', { value: g.id, selected: (g.members || []).includes(n.id) }, g.label)));
      if (!(S.settings.groups || []).some(g => (g.members || []).includes(n.id))) gsel.prepend(h('option', { value: '', selected: true }, 'Not in a group yet'));
      gsel.addEventListener('change', () => saveSetting('groups', (S.settings.groups || []).map(g => ({ ...g, members: (g.members || []).filter(m => m !== n.id).concat(g.id === gsel.value ? [n.id] : []) }))));
      ed.append(field('Stakeholder group (pie slice)', gsel));
    }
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
      ed.append(h('div.field', null, h('span', null, 'Especially relevant for'), h('div.chips', null, [...S.nodes.values()].filter(isPlanet).map(r =>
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
  /**
   * Add a node. It stays exactly where it was placed: at the double-click / right-click point, next to its parent,
   * or in the middle of the view. Its position is stored relative to the planet it lands on, and nothing else moves.
   */
  function addNodeFlow({ x = null, y = null, parent = null } = {}) {
    if (!requireSignin('Sign in to add to the map.')) return;
    const p = parent ? S.nodes.get(parent) : null;
    if (x === null && p) {
      // next to the parent, a little further out from its planet's centre
      const c = S.nodes.get(sysIdOf(p)), dx = p.x - c.x, dy = p.y - c.y, d = Math.hypot(dx, dy);
      const free = (px, py) => ![...S.nodes.values()].some(m => Math.hypot(m.x - px, m.y - py) < 30);
      for (let i = 0; i < 12; i++) {
        const a = (d > 1 ? Math.atan2(dy, dx) : -Math.PI / 2) + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .35;
        const px = p.x + Math.cos(a) * 52, py = p.y + Math.sin(a) * 52;
        if (free(px, py) || i === 11) { x = px; y = py; break; }
      }
    }
    if (x === null) { x = S.cam.x; y = S.cam.y; }
    const sys = p ? S.nodes.get(sysIdOf(p)) : (systemAt(x, y) || S.nodes.get('core'));
    const guessLayer = p && !isBody(p) ? p.layer : layerFromPoint(x, y, sys);
    const title = h('input.input.big-input', { maxlength: 160, required: true, placeholder: 'Name of the new item' });
    const layer = h('select.input', null, S.layers.map(l => h('option', { value: l.id, selected: l.id === guessLayer }, `${l.name}: ${l.description}`)));
    const type = h('select.input', null, (S.settings.types || []).filter(t => t.id !== 'hub').map(t => h('option', { value: t.id, selected: t.id === ({ who: 'context', what: 'activity', when: 'milestone', why: 'principle', how: 'method' }[guessLayer] || 'topic') }, t.label)));
    const summary = h('textarea.input', { rows: 2, maxlength: 400, placeholder: 'One or two sentences (optional)' });
    const lt = h('select.input', null, (S.settings.linkTypes || []).map(t => h('option', { value: t.id, selected: t.id === (p && p.layer === 'what' && guessLayer === 'what' ? 'next' : 'part') }, t.label)));
    const err = h('p.error');
    const form = h('form', { onsubmit: async (e) => {
      e.preventDefault(); err.textContent = '';
      try {
        const planet = sys && sys.id !== 'core' ? sys.id : '';
        const rx = Math.round((x - sys.x) * 10) / 10, ry = Math.round((y - sys.y) * 10) / 10;
        const r = await api('nodeCreate', { title: title.value, layer: layer.value, type: type.value, summary: summary.value, x: rx, y: ry, planet, parent: parent || '', linkType: lt.value, official: officialFlag() });
        if (r.log) S.undoStack.push(r.log);
        const nn = S.nodes.get(r.id); if (nn) { revealTo(nn); nn.px = nn.x; nn.py = nn.y; }   // appears right where it was placed
        closeModal(); ensureCommunityView();
        toast(officialFlag() ? 'Added to the official map.' : 'Added to the Community layer. An administrator will review it.');
        select(r.id); renderLeft(); dirty();
      } catch (e2) { err.textContent = e2.message; }
    } },
      h('h2', null, p ? `Add a child to “${p.title}”` : 'Add a node'),
      h('p.lead', null, (officialFlag() ? 'This goes straight onto the official map' : 'This goes onto the Community layer with a dashed outline. Administrators review new contributions') + (sys ? `, on ${sys.id === 'core' ? 'the CONNECTS sun' : 'the ' + sys.title + ' planet'}, right where you placed it.` : '.')),
      h('label.field', null, h('span', null, 'Title'), title),
      h('div.row2', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '.5rem' } }, h('label.field', null, h('span', null, 'Layer'), layer), h('label.field', null, h('span', null, 'Type'), type)),
      p ? h('label.field', null, h('span', null, `The new item … “${p.title}”`), lt) : null,
      h('label.field', null, h('span', null, 'Summary'), summary), err,
      h('div.card-actions', null, h('button.btn', { type: 'button', onclick: closeModal }, 'Cancel'), h('button.btn.btn--primary', { type: 'submit' }, 'Add')));
    modal(null, form); title.focus();
  }
  /** Which orbit (layer) of a system a world point is closest to. */
  function layerFromPoint(x, y, sys) {
    sys = sys || systemAt(x, y) || S.nodes.get('core');
    const r = Math.hypot(x - sys.x, y - sys.y), g = geoOf(sys.id); let best = null, bd = Infinity;
    for (const [id, lr] of Object.entries(g.layerR)) { if (id === 'who') continue; const d = Math.abs(r - lr); if (d < bd) { bd = d; best = id; } }
    if (best === 'what' && Math.abs(Math.atan2(y - sys.y, x - sys.x) - HEAD_A) < .12) best = 'who';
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
      const r = await act('nodeDuplicate', { id: S.copied }, 'Pasted.');
      if (r) {
        const sys = systemAt(wx, wy) || S.nodes.get('core'), nn = S.nodes.get(r.id);
        await api('nodeMove', { moves: [{ id: r.id, x: wx - sys.x, y: wy - sys.y, planet: sys.id === 'core' ? '' : sys.id }] });
        if (nn) { nn.planet = sys.id === 'core' ? null : sys.id; nn.fx = wx - sys.x; nn.fy = wy - sys.y; nn.fixed = true; layout(); nn.px = nn.x; nn.py = nn.y; dirty(); }
      }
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
    const paths = S.settings.paths || [];
    if (paths.length) {
      body.append(h('h2.panel-label', { style: { padding: '.2rem .4rem .3rem' } }, 'Goal paths'),
        h('ul.goal-list', null, paths.map(p => h('li', null, h('button.goal', { type: 'button', title: p.summary || '', onclick: () => startPath(p.id) }, svg('route', 'item__icon'), h('span', null, p.title, h('small', null, `${p.stops.length} stops`)))))));
    }
    body.append(h('button.link-button', { type: 'button', style: { margin: '.1rem .4rem .7rem', fontSize: '.84rem' }, onclick: () => startTutorial() }, 'Take the tour: every way to find things'));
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
      if (c.url) tools.append(h('a.icon-button', { href: c.url, target: '_blank', rel: 'noopener', title: /^learn\.html/.test(c.url) ? 'Open all in a new tab' : 'Open the link in a new tab' }, svg('ext')));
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
      label = it.title || n.title; dot = h('span.item__dot', { style: { background: nodeColor(n), opacity: visible(n) ? 1 : .4 } });
      go = () => focusNode(n.id);
    } else if (it.kind === 'view') { label = it.title || 'Saved view'; dot = svg('view', 'item__icon'); go = () => applyView(it.view); }
    else { label = it.title || it.url; dot = svg('ext', 'item__icon'); go = () => window.open(it.url, '_blank', 'noopener'); }
    const li = h('li.item', null, h('button.item__go', { type: 'button', onclick: go,
      onmouseenter: () => { if (it.kind === 'node') { S.preview = new Set([S.redirects[it.node] || it.node]); dirty(); } }, onmouseleave: () => { S.preview = new Set(); dirty(); } }, dot, h('span', null, label)));
    if (it.kind === 'node') { const ln = S.nodes.get(S.redirects[it.node] || it.node); if (LEARN_KINDS[ln.collection]) li.append(h('a.item__open', { href: learnUrl(ln), target: '_blank', rel: 'noopener', title: LEARN_KINDS[ln.collection] + ' in a new tab', 'aria-label': LEARN_KINDS[ln.collection] + ': ' + label }, svg('ext'))); }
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
      const roles = [...S.nodes.values()].filter(n => isPlanet(n) && n.source === 'official').sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));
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
      if (role) { flyToSystem(sysIdOf(role)); select(null); }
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
         ['bin', 'Recycle bin', 'trash'], ['labels', 'Layers and labels', 'topic'], ['guide', 'Guide questions', 'bulb'], ['paths', 'Goal paths', 'route']].map(([id, label, icon]) =>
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
    const roles = [...S.nodes.values()].filter(n => isPlanet(n) && n.source === 'official').sort((a, b) => a.title.localeCompare(b.title));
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
    S.overlay = v; renderTopbar(); renderLeft(); renderLayerBar(); dirty();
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
    if (cmd === 'add') addNodeFlow({});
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
      else if (p === 'paths') renderPathsEditor(body);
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
      (r) => { const s = h('select', null, Object.keys(ICON).filter(k => ['person', 'pass', 'hub', 'topic', 'gear', 'flag', 'star', 'steps', 'book', 'page', 'calendar', 'bulb', 'route'].includes(k)).map(k => h('option', { value: k, selected: k === r.icon }, k))); s.addEventListener('change', () => { r.icon = s.value; }); return s; }],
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

  /* ================= 11. Up close: focus, journeys, goal paths and the tour ================= */
  const EMPTY = new Set();
  const J = { open: false, planet: null, layer: null, step: null, node: null, who: null, whoFor: null, mode: localStorage.getItem('connects.jmode') || '', chooser: false, done: false };
  const T = { path: null, i: 0, current: null, _set: null, _for: null };
  const mobile = () => matchMedia('(max-width: 900px)').matches;
  /** Width of the journey panel docked beside the map (self-exploration), so the camera can centre in the space left. */
  function jDock() { return J.open && J.mode === 'explore' && !J.chooser && !mobile() ? Math.min(440, W * .48) : 0; }
  let jCache = { key: '', set: EMPTY };
  function jLinked() {
    const key = J.step + '|' + S.links.length;
    if (jCache.key !== key) jCache = { key, set: new Set(J.step ? [J.step, ...neighbours(J.step)] : []) };
    return jCache.set;
  }
  function pathStops() {
    if (!T.path) return EMPTY;
    if (T._for !== T.path) { T._for = T.path; T._set = new Set(T.path.stops.map(st => S.redirects[st.node] || st.node)); }
    return T._set;
  }

  /* --- Focus: only the stakeholder, with their pass as the face --- */
  function enterFocus(pid, hint = null) {
    const p = S.nodes.get(pid); if (!p) return;
    S.focus = { planet: pid, hint }; S.hover = null; hideHover();
    flyTo(p.x, p.y, clamp(Math.min(W, H) * .17 / BODY_R(p), .4, K_MAX));
    const fh = $('#focusHint');
    fh.replaceChildren(
      h('div.focus-hint__text', null, h('strong', null, p.title), h('span', null, p.id === 'core' ? 'Tap the sun to see what all stakeholders share.' : (p.summary || '') + ' Tap the pass to start the journey.')),
      h('div.focus-hint__btns', null,
        h('button.btn.btn--primary.btn--small', { type: 'button', onclick: () => openJourney(pid, { node: hint, layer: jOrder()[0] }) }, svg('play'), 'Start the journey'),
        h('button.btn.btn--small', { type: 'button', onclick: () => select(pid) }, 'About'),
        h('button.btn.btn--small', { type: 'button', onclick: () => exitFocus() }, 'Back to the orbits')));
    fh.hidden = false;
    announce(p.title + '. Tap the pass, or press Start the journey.');
    dirty();
  }
  function exitFocus(quiet) {
    const pid = S.focus && S.focus.planet;
    S.focus = null; $('#focusHint').hidden = true;
    if (!quiet && pid) flyToSystem(pid);
    dirty();
  }

  /* --- The journey: WHO > WHAT (the pathway) > WHEN > WHY > HOW --- */
  const J_TITLES = {
    who: ['Who are you?', 'Pick what fits you best. It lights up the steps on the pathway that matter most for you.'],
    what: ['The pathway', 'The steps, in order. Where the path splits you can choose a route. Choose a step to see why it matters and how to do it. Steps marked “Meets” connect to other stakeholders.'],
    when: ['When, and with what in mind', 'When to do each step, and what to keep in mind at that moment.'],
    why: ['Why it matters', 'Why this step is relevant, and the theory behind it.'],
    how: ['How to do it', 'Tools, methods, tips and detailed steps.'],
  };
  const jOrder = () => S.layers.slice().sort((a, b) => a.ring - b.ring || a.sort - b.sort).map(l => l.id);
  const jMembers = (layer) => [...S.nodes.values()].filter(n => visible(n) && !isBody(n) && sysIdOf(n) === J.planet && (!layer || n.layer === layer));
  function jSteps() {
    const list = jMembers('what'), o = pathOrder(list);
    return list.sort((a, b) => o.get(a.id).slot - o.get(b.id).slot || o.get(a.id).lane - o.get(b.id).lane);
  }
  const stepOf = (n) => neighbours(n.id).map(id => S.nodes.get(id)).find(m => m && m.layer === 'what' && visible(m) && sysIdOf(m) === J.planet);
  function openJourney(pid, { node = null, layer = null, mode = null } = {}) {
    if (T.path) stopPath(true);
    if (S.focus) { S.focus = null; $('#focusHint').hidden = true; }
    hideHover();
    const n = node && S.nodes.get(node);
    if (J.whoFor !== pid) { J.who = null; J.whoFor = pid; }
    Object.assign(J, { open: true, planet: pid, node: n ? n.id : null, step: null, done: false });
    if (n && n.layer === 'what') J.step = n.id;
    else if (n) { const st = stepOf(n); if (st) J.step = st.id; }
    if (n && n.layer === 'who') J.who = n.id;
    J.layer = layer || (n ? n.layer : jOrder()[0]);
    if (mode) { J.mode = mode; localStorage.setItem('connects.jmode', mode); }
    J.chooser = !J.mode;
    renderJourney(); jFrame(); dirty();
    announce('Journey of ' + S.nodes.get(pid).title + ' opened.');
  }
  function closeJourney(quiet) {
    if (!J.open) return;
    J.open = false; $('#journey').hidden = true; document.body.classList.remove('journey-open', 'journey-explore');
    if (!quiet) flyToSystem(J.planet);
    dirty();
  }
  function setJMode(m) { J.mode = m; J.chooser = false; localStorage.setItem('connects.jmode', m); renderJourney(); jFrame(); }
  function jFrame() { if (J.open) requestAnimationFrame(() => flyToSystem(J.planet)); }
  function jGo(layer) { J.layer = layer; J.done = false; renderJourney(); dirty(); }
  const afterWhat = () => { const L = jOrder(); return L.includes('why') ? 'why' : L[Math.min(L.length - 1, L.indexOf('what') + 1)]; };
  function chooseStep(id) { J.step = id; J.node = null; jGo(afterWhat()); }
  /** A tap on the planet while the journey is open shows that item in its layer. */
  function journeyShowNode(n) {
    if (n.layer === 'what') { chooseStep(n.id); return; }
    if (n.layer === 'who') J.who = n.id;
    else if (!jLinked().has(n.id)) { const st = stepOf(n); if (st) J.step = st.id; }
    J.layer = n.layer; J.node = n.id; J.done = false;
    renderJourney(); dirty();
  }
  function jNext() {
    const L = jOrder(), i = L.indexOf(J.layer), steps = jSteps();
    if (!J.step && steps.length && i >= L.indexOf('what')) J.step = steps[0].id;
    if (i < L.length - 1) J.layer = L[i + 1];
    else {
      const k = steps.findIndex(s => s.id === J.step);
      if (k >= 0 && k < steps.length - 1) { J.step = steps[k + 1].id; J.layer = afterWhat(); }
      else J.done = true;
    }
    J.node = null; renderJourney(); dirty();
  }
  function jBack() {
    if (J.done) { J.done = false; renderJourney(); return; }
    const L = jOrder(), i = L.indexOf(J.layer), steps = jSteps(), k = steps.findIndex(s => s.id === J.step);
    if (J.layer === afterWhat() && k > 0) { J.step = steps[k - 1].id; J.layer = L[L.length - 1]; }
    else if (i > 0) J.layer = L[i - 1];
    J.node = null; renderJourney(); dirty();
  }
  function jProgress() {
    const L = jOrder(), i = L.indexOf(J.layer), steps = jSteps(), si = Math.max(0, steps.findIndex(s => s.id === J.step));
    const pre = L.includes(afterWhat()) ? L.indexOf(afterWhat()) : L.length, per = L.length - pre;
    const total = pre + Math.max(1, steps.length) * per;
    const pos = J.done ? total : i < pre ? i + 1 : pre + si * per + (i - pre) + 1;
    return { pct: Math.round(pos / total * 100), si, steps, i, L, pre };
  }

  function renderJourney() {
    const box = $('#journey'), p = S.nodes.get(J.planet);
    if (!J.open || !p) { box.hidden = true; return; }
    box.hidden = false;
    // the journey opens the planet's rings as you go, one W at a time
    if (!J.chooser && J.layer && ringsOpen(J.planet) < ringIdxOf(J.layer) + 1) openRings(J.planet, ringIdxOf(J.layer) + 1);
    if (J.node) revealTo(S.nodes.get(J.node));
    document.body.classList.add('journey-open');
    document.body.classList.toggle('journey-explore', J.mode === 'explore' && !J.chooser);
    box.className = 'journey journey--' + (J.chooser ? 'chooser' : J.mode);
    box.replaceChildren();
    box.append(h('header.journey__head', null,
      h('span.journey__planet', { style: { background: planetColor(p) } }, svg(p.id === 'core' ? 'hub' : 'pass')),
      h('div.journey__titles', null, h('span.panel-label', null, p.id === 'core' ? 'What everyone shares' : 'Stakeholder journey'), h('h2', null, p.title)),
      J.chooser ? null : h('div.seg', { role: 'group', 'aria-label': 'How to explore' },
        h('button.seg__btn', { type: 'button', 'aria-pressed': String(J.mode === 'immersive'), onclick: () => setJMode('immersive') }, 'Immersive'),
        h('button.seg__btn', { type: 'button', 'aria-pressed': String(J.mode === 'explore'), onclick: () => setJMode('explore') }, 'Self-explore')),
      h('button.icon-button', { type: 'button', title: 'Close the journey', 'aria-label': 'Close the journey', onclick: () => closeJourney() }, svg('x'))));
    if (J.chooser) {
      box.append(h('div.journey__body', null, h('div.jchooser', null,
        h('p.jchooser__lead', null, `How do you want to explore ${p.title}?`),
        h('div.jchooser__grid', null,
          h('button.jchoice', { type: 'button', onclick: () => setJMode('immersive') }, svg('play'), h('strong', null, 'Immersive'),
            h('span', null, 'I guide you through every part, one screen at a time: who you are, the pathway, when, why and how.')),
          h('button.jchoice', { type: 'button', onclick: () => setJMode('explore') }, svg('view'), h('strong', null, 'Self-exploration'),
            h('span', null, 'The layers sit next to the map. Jump between them freely and tap anything on the planet.'))),
        h('p.empty-hint', null, 'You can switch at any time at the top of the journey.'))));
      box.querySelector('.jchoice').focus();
      return;
    }
    const { L, i, pct, si, steps, pre } = jProgress();
    box.append(h('nav.jstepper', { 'aria-label': 'Journey layers' }, L.map((id, n) => {
      const l = layerById(id);
      return h('button.jstepper__btn', { type: 'button', 'aria-current': J.layer === id && !J.done ? 'step' : null, onclick: () => jGo(id), style: { '--c': l.color } },
        h('span.jstepper__num', null, String(n + 1)), h('span', null, l.name));
    })));
    const body = h('div.journey__body');
    box.append(body);
    if (J.done) renderDone(body, p); else renderJLayer(body, p);
    const nextLabel = J.done ? '' : i < L.length - 1 ? 'Next: ' + layerById(L[i + 1]).name : (si < steps.length - 1 ? 'Next step' : 'Finish');
    box.append(h('footer.journey__foot', null,
      h('button.btn', { type: 'button', onclick: jBack, disabled: i === 0 && !J.done }, '‹ Back'),
      h('div.jprogress', null, h('div.jprogress__bar', null, h('i', { style: { width: pct + '%' } })),
        h('span', null, J.done ? 'Journey complete' : (J.step && i >= pre ? `Step ${si + 1} of ${steps.length} · ` : '') + layerById(J.layer).name)),
      J.done ? h('span') : h('button.btn.btn--primary', { type: 'button', onclick: jNext }, nextLabel, ' ›')));
    const flash = J.node && box.querySelector(`[data-id="${CSS.escape(J.node)}"]`);
    if (flash) { flash.classList.add('is-flash'); setTimeout(() => flash.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' }), 30); }
    else body.scrollTop = 0;
  }
  function crossOf(n) {
    return [...new Set(neighbours(n.id))].map(id => S.nodes.get(id)).filter(m => m && visible(m) && !isBody(m) && sysIdOf(m) !== J.planet && sysIdOf(m) !== 'core');
  }
  function crossChip(m) {
    const sys = S.nodes.get(sysIdOf(m));
    return h('button.jcross', { type: 'button', title: `Go to ${sys.title}: ${m.title}`, onclick: () => openJourney(sys.id, { node: m.id }),
      onmouseenter: () => { S.preview = new Set([m.id, J.step || J.planet].filter(Boolean)); dirty(); }, onmouseleave: () => { S.preview = new Set(); dirty(); } },
      h('i', { style: { background: planetColor(sys) } }), h('b', null, sys.id === 'core' ? 'CONNECTS' : sys.title), ' › ', m.title);
  }
  function bodyText(text) {
    const out = h('div.jcard__body'); let list = null;
    for (const raw of String(text).split('\n')) {
      const line = raw.trim();
      if (!line) { list = null; continue; }
      const m = line.match(/^(\d+[.)]|[-•])\s+(.*)$/);
      if (m) { if (!list) { list = h(/\d/.test(m[1]) ? 'ol' : 'ul'); out.append(list); } list.append(h('li', null, m[2])); }
      else { list = null; out.append(h('p', null, line)); }
    }
    return out;
  }
  function jCard(m) {
    const t = typeById(m.type), sys = S.nodes.get(sysIdOf(m)), other = sys.id !== J.planet;
    const res = (m.resources || []).filter(r => r.source === 'official' || S.overlay === 'community');
    return h('article.jcard' + (m.source === 'community' ? '.is-community' : ''), { 'data-id': m.id, style: { '--c': nodeColor(m) } },
      h('div.jcard__meta', null, svg(t.icon), h('span', null, t.label), other ? h('span.jcard__from', null, 'from ' + (sys.id === 'core' ? 'the CONNECTS sun' : sys.title)) : null),
      h('h4', null, m.title), m.summary ? h('p.jcard__sum', null, m.summary) : null,
      m.body ? bodyText(m.body) : null,
      res.length ? h('div.jcard__res', null, res.map(r => h('a', { href: r.url, target: '_blank', rel: 'noopener' }, svg(r.kind === 'file' ? 'file' : 'ext'), r.title || r.fileName || r.url))) : null,
      LEARN_KINDS[m.collection] ? h('div.jcard__learn', null, learnButton(m, true)) : null,
      h('div.jcard__actions', null,
        h('button.link-button', { type: 'button', onclick: () => select(m.id) }, 'Details'),
        h('button.link-button', { type: 'button', onclick: () => jShowOnMap(m) }, 'Show on the map'),
        S.me ? h('button.link-button', { type: 'button', onclick: () => togglePin(m) }, isPinned(m.id) ? 'Unpin' : 'Pin') : null));
  }
  function jShowOnMap(m) {
    if (J.mode !== 'explore') setJMode('explore');
    setTimeout(() => { const k = Math.max(S.cam.k, .9); flyTo(m.x - jDock() / 2 / k, m.y, k); S.glow = new Set([m.id]); setTimeout(() => { S.glow = new Set(); dirty(); }, 2500); }, 60);
  }
  function renderJLayer(body, p) {
    const l = layerById(J.layer); if (!l) return;
    const [title, lead] = J_TITLES[J.layer] || [l.name, l.description];
    body.append(h('div.jlayer-head', { style: { '--c': l.color } }, h('span.jlayer-tag', null, l.name), h('h3', null, title), h('p', null, lead)));
    if (J.layer === 'who') {
      const list = jMembers('who');
      if (!list.length) body.append(h('p.empty-hint', null, 'Nothing on the WHO orbit of this planet yet.'));
      body.append(h('div.jwho', null, list.map(n => h('button.jwho__opt', { type: 'button', 'data-id': n.id, 'aria-pressed': String(J.who === n.id),
        onclick: () => { J.who = J.who === n.id ? null : n.id; renderJourney(); dirty(); } },
        h('strong', null, n.title), n.summary ? h('span', null, n.summary) : null, J.who === n.id && n.body ? h('small', null, n.body) : null))));
      if (J.who) {
        const rec = neighbours(J.who).map(id => S.nodes.get(id)).filter(m => m && m.layer === 'what' && visible(m));
        if (rec.length) body.append(h('div.jrec', null, h('span.panel-label', null, 'Steps that matter most for you'),
          h('div.chips', null, rec.map(m => h('button.chip.chip--small', { type: 'button', onclick: () => chooseStep(m.id) }, m.title)))));
      }
    } else if (J.layer === 'what') {
      const list = jMembers('what'), o = pathOrder(list), cols = [];
      for (const n of list) { const s = o.get(n.id).slot; (cols[s] = cols[s] || []).push(n); }
      const rec = J.who ? new Set(neighbours(J.who)) : EMPTY;
      const path = h('ol.jpath');
      cols.filter(Boolean).forEach((col, ci) => {
        col.sort((a, b) => o.get(a.id).lane - o.get(b.id).lane);
        const li = h('li.jpath__col' + (col.length > 1 ? '.is-fork' : ''));
        if (col.length > 1) li.append(h('span.jpath__fork', null, 'Choose a route'));
        col.forEach((n, j) => {
          if (j) li.append(h('span.jpath__or', null, 'or'));
          const cross = crossOf(n);
          li.append(h('div.jstep' + (n.id === J.step ? '.is-current' : '') + (rec.has(n.id) ? '.is-rec' : ''), { 'data-id': n.id },
            h('button.jstep__main', { type: 'button', onclick: () => chooseStep(n.id),
              onmouseenter: () => { S.preview = new Set([n.id]); dirty(); }, onmouseleave: () => { S.preview = new Set(); dirty(); } },
              h('span.jstep__num', null, String(ci + 1) + (col.length > 1 ? String.fromCharCode(97 + j) : '')),
              h('span.jstep__title', null, n.title), n.summary ? h('span.jstep__sum', null, n.summary) : null,
              rec.has(n.id) ? h('span.jstep__rec', null, '★ For you') : null),
            cross.length ? h('div.jstep__cross', null, h('span.jstep__meets', null, 'Meets'), cross.map(crossChip)) : null));
        });
        path.append(li);
      });
      if (!list.length) body.append(h('p.empty-hint', null, 'No steps on the WHAT orbit of this planet yet.'));
      body.append(h('div.jpath-wrap', null, path));
    } else if (J.layer === 'when') {
      const list = jMembers('when'), o = pathOrder(list);
      list.sort((a, b) => o.get(a.id).slot - o.get(b.id).slot);
      const step = J.step && S.nodes.get(J.step);
      if (step) body.append(h('p.jnote', null, 'Your step “', h('strong', null, step.title), '” is marked where it happens.'));
      body.append(h('ol.jtimeline', null, list.map(n => {
        const steps = neighbours(n.id).map(id => S.nodes.get(id)).filter(m => m && m.layer === 'what' && visible(m) && sysIdOf(m) === J.planet);
        const here = step && steps.includes(step);
        return h('li.jtime' + (here ? '.is-here' : ''), { 'data-id': n.id },
          h('span.jtime__dot'), h('h4', null, n.title), n.summary ? h('p.jcard__sum', null, n.summary) : null, n.body ? bodyText(n.body) : null,
          steps.length ? h('div.chips', null, steps.map(m => h('button.chip.chip--small' + (m === step ? '.is-on' : ''), { type: 'button', onclick: () => chooseStep(m.id) }, m.title))) : null);
      })));
      if (!list.length) body.append(h('p.empty-hint', null, 'Nothing on the WHEN orbit of this planet yet.'));
    } else {
      const steps = jSteps(), step = J.step && S.nodes.get(J.step), k = steps.indexOf(step);
      let linked = [];
      if (step) {
        const sel = h('select.input', { 'aria-label': 'Step on the pathway' }, steps.map((s, n) => h('option', { value: s.id, selected: s === step }, `${n + 1}. ${s.title}`)));
        sel.addEventListener('change', () => { J.step = sel.value; J.node = null; renderJourney(); dirty(); });
        body.append(h('div.jstepbar', null,
          h('button.icon-button', { type: 'button', title: 'Previous step', disabled: k <= 0, onclick: () => { J.step = steps[k - 1].id; renderJourney(); dirty(); } }, '‹'),
          sel,
          h('button.icon-button', { type: 'button', title: 'Next step', disabled: k >= steps.length - 1, onclick: () => { J.step = steps[k + 1].id; renderJourney(); dirty(); } }, '›')));
        linked = [...new Set(neighbours(step.id))].map(id => S.nodes.get(id)).filter(m => m && visible(m) && !isBody(m) && m.layer === J.layer);
        if (linked.length) body.append(h('div.jcards', null, linked.map(jCard)));
        else body.append(h('p.empty-hint', null, `Nothing on the ${l.name} orbit is linked to this step yet.`));
      } else {
        body.append(h('p.jnote', null, 'Choose a step on the pathway to see what belongs to it. ', h('button.link-button', { type: 'button', onclick: () => jGo('what') }, 'Go to the pathway')));
      }
      const others = jMembers(J.layer).filter(m => !linked.includes(m));
      if (others.length) body.append(h('details.jmore', { open: !step || !!(J.node && others.some(m => m.id === J.node)) },
        h('summary', null, `${step ? 'More' : 'Everything'} on the ${l.name} orbit of ${p.title} (${others.length})`), h('div.jcards', null, others.map(jCard))));
    }
  }
  function renderDone(body, p) {
    body.append(h('div.jdone', null, svg('star'), h('h3', null, `You walked the whole ${p.title} journey.`),
      h('p', null, 'Every step, with why it matters and how to do it. Where next?'),
      h('div.rp-actions', null,
        h('button.btn.btn--primary', { type: 'button', onclick: () => { setJMode('explore'); jGo('what'); } }, 'Explore freely'),
        h('button.btn', { type: 'button', onclick: (e) => openPathsMenu(e.currentTarget) }, svg('route'), 'Goal paths'),
        h('button.btn', { type: 'button', onclick: () => { closeJourney(true); fitAll(); } }, 'Back to the planetary system'))));
  }

  /* --- Goal paths: a presentation that flies from item to item --- */
  function openPathsMenu(anchor) {
    const r = anchor.getBoundingClientRect(), paths = S.settings.paths || [];
    menu(r.left, r.bottom + 6, [{ label: 'Goal paths: pick your goal' },
      ...(paths.length ? paths.map(p => ({ text: p.title, icon: 'route', fn: () => startPath(p.id) })) : [{ label: 'No goal paths yet.' }]),
      ...(isAdmin() ? ['-', { text: 'Edit goal paths…', icon: 'edit', fn: () => { S.adminPanel = 'paths'; renderRight(); } }] : [])]);
  }
  function startPath(idOrPath) {
    const p = typeof idOrPath === 'object' ? idOrPath : (S.settings.paths || []).find(x => x.id === idOrPath);
    if (!p || !p.stops || !p.stops.length) { toast('This goal path has no stops yet.'); return; }
    closeJourney(true); if (S.focus) exitFocus(true); select(null);
    T.path = p; T._for = null; goStop(0);
  }
  function goStop(i) {
    const p = T.path; if (!p) return;
    T.i = clamp(i, 0, p.stops.length - 1);
    const st = p.stops[T.i], n = S.nodes.get(S.redirects[st.node] || st.node);
    T.current = n ? n.id : null;
    if (n) revealTo(n);
    renderPath();
    if (n) {
      if (!visible(n)) { if (n.source === 'community') setOverlay('community', true); S.layerOn.add(n.layer); renderLayerBar(); }
      const k = isBody(n) ? systemK(.85) : clamp(Math.min(W, H) / 560, .7, 1.4);
      flyTo(n.x, n.y + 110 / k, k, null, { arc: true });
      S.glow = new Set([n.id]);
    }
    dirty();
  }
  function stopPath(quiet) {
    if (!T.path) return;
    T.path = null; T.current = null; S.glow = new Set(); $('#pathPlayer').hidden = true; dirty();
    if (!quiet) fitAll();
  }
  function renderPath() {
    const box = $('#pathPlayer'), p = T.path, len = p.stops.length;
    const st = p.stops[T.i], n = S.nodes.get(S.redirects[st.node] || st.node), pct = (T.i + 1) / len * 100;
    box.hidden = false; box.replaceChildren();
    box.append(h('div.pathbar', null,
      h('div.pathbar__top', null, svg('route'), h('strong', null, p.title), h('span.pathbar__count', null, `${T.i + 1} / ${len}`),
        h('button.icon-button', { type: 'button', title: 'Stop the path', 'aria-label': 'Stop the path', onclick: () => stopPath() }, svg('x'))),
      h('div.pathbar__track', { role: 'progressbar', 'aria-label': 'Progress through the path', 'aria-valuemin': '1', 'aria-valuemax': String(len), 'aria-valuenow': String(T.i + 1) },
        h('i', { style: { width: pct + '%' } }),
        p.stops.map((s, i) => h('button.pathbar__stop' + (i <= T.i ? '.is-done' : ''), { type: 'button', title: `Stop ${i + 1}: ${(S.nodes.get(S.redirects[s.node] || s.node) || {}).title || ''}`, style: { left: ((i + 1) / len * 100) + '%' }, onclick: () => goStop(i) })))));
    const where = !n ? '' : isBody(n) ? (n.id === 'core' ? 'The CONNECTS sun' : 'Stakeholder planet') : `${(layerById(n.layer) || {}).name || ''} · ${S.nodes.get(sysIdOf(n)).title}`;
    box.append(h('div.pathcard', { 'aria-live': 'polite' },
      n ? h('div.pathcard__meta', null, h('span.dot', { style: { background: isBody(n) ? planetColor(n) : layerColor(n.layer) } }), where) : null,
      h('h3', null, n ? n.title : 'This item is no longer on the map'),
      st.text ? h('p.pathcard__text', null, st.text) : null,
      n && n.summary ? h('p.pathcard__sum', null, n.summary) : null,
      h('div.pathcard__btns', null,
        h('button.btn', { type: 'button', disabled: T.i === 0, onclick: () => goStop(T.i - 1) }, '‹ Back'),
        n ? h('button.btn.btn--small', { type: 'button', onclick: () => { const id = n.id; stopPath(true); if (isBody(n)) openJourney(id); else openJourney(sysIdOf(n), { node: id }); } }, 'Open in its journey') : null,
        n ? h('button.btn.btn--small', { type: 'button', onclick: () => select(n.id) }, 'Details') : null,
        h('span.spacer'),
        T.i < len - 1 ? h('button.btn.btn--primary', { type: 'button', onclick: () => goStop(T.i + 1) }, 'Next ›')
          : h('button.btn.btn--primary', { type: 'button', onclick: () => { stopPath(); toast('Goal path complete. Every stop is still on the map to explore.'); } }, 'Finish'))));
    const nb = box.querySelector('.pathcard__btns .btn--primary'); if (nb && document.activeElement && !box.contains(document.activeElement)) nb.focus({ preventScroll: true });
  }
  function drawPathTrail(k) {
    const pts = T.path.stops.map(st => S.nodes.get(S.redirects[st.node] || st.node)).filter(Boolean);
    ctx.save(); ctx.lineJoin = 'round'; ctx.lineWidth = 2.4 / k;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      ctx.strokeStyle = PAL.amber; ctx.globalAlpha = i <= T.i ? .85 : .28; ctx.setLineDash(i <= T.i ? [] : [6 / k, 6 / k]);
      ctx.beginPath(); ctx.moveTo(a.px, a.py); ctx.lineTo(b.px, b.py); ctx.stroke();
    }
    ctx.setLineDash([]);
    pts.forEach((n, i) => {
      const r = radius(n), x = n.px + r * .8, y = n.py - r * .8, rr = 9 / k;
      ctx.globalAlpha = 1; ctx.fillStyle = i <= T.i ? PAL.amber : PAL.bg; ctx.strokeStyle = PAL.amber; ctx.lineWidth = 1.5 / k;
      ctx.beginPath(); ctx.arc(x, y, rr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = i <= T.i ? '#2a1a00' : PAL.amber; ctx.font = `800 ${10 / k}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(i + 1), x, y + .5 / k);
    });
    ctx.restore();
  }
  document.addEventListener('keydown', (e) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
    if (typing || !$('#modal').hidden || !$('#ctxMenu').hidden) return;
    if (tutI >= 0) { if (e.key === 'Escape') endTut(); else if (e.key === 'ArrowRight') { tutI++; showTut(); } else if (e.key === 'ArrowLeft' && tutI > 0) { tutI--; showTut(); } return; }
    if (T.path) {
      if (e.key === 'ArrowRight') { e.preventDefault(); goStop(T.i + 1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); goStop(T.i - 1); }
      else if (e.key === 'Escape') stopPath();
      return;
    }
    if (J.open && document.activeElement !== canvas) {
      if (e.key === 'Escape') closeJourney();
      else if (J.mode === 'immersive' && !J.chooser && e.key === 'ArrowRight') jNext();
      else if (J.mode === 'immersive' && !J.chooser && e.key === 'ArrowLeft') jBack();
    } else if (S.focus && e.key === 'Escape' && document.activeElement !== canvas) exitFocus();
  });
  $('#pathsButton').addEventListener('click', (e) => openPathsMenu(e.currentTarget));

  /* --- The tour: every way in, and every feature --- */
  const TUT = [
    { title: 'Welcome to CONNECTS', text: 'CONNECTS brings everyone involved in transdisciplinary, challenge-based education together in one planetary system. This short tour shows every way to find what you need. Use the arrow keys or the buttons.', before: () => { endIntro(true); closeJourney(true); stopPath(true); if (S.focus) exitFocus(true); fitAll(); } },
    { sel: '#map', title: 'The planetary system', text: 'The sun in the middle holds what all stakeholders share. Each planet around it is a stakeholder: course coordinator, programme director, company, NGO, and more. Scroll or pinch to zoom, drag to move around.' },
    { sel: '#map', title: 'Rings open one by one', text: 'Click a planet and you see its first ring, WHO. Click the planet again, or “+ Open” on the next ring, to open WHAT, then WHEN, WHY and HOW. Every bubble is an item; its size shows how relevant people find it. Amber dashed lines lead to the other stakeholders this planet works with.', before: () => flyToSystem('role-course-coordinator') },
    { sel: '#map', title: 'Tap a bubble: meet the stakeholder', text: 'Tapping a bubble zooms into the stakeholder and hides everything else. The face of the planet is their pass: tap it (or “Start the journey”) to begin.', before: () => enterFocus('role-course-coordinator') },
    { sel: '#journey', title: 'The journey', text: 'Who are you? Then the pathway: the WHAT steps in order, with branches where you can choose a route. Then WHEN, and for each step WHY it matters and HOW to do it. “Meets” chips jump to the same moment on another stakeholder’s planet.', before: () => openJourney('role-course-coordinator', { mode: 'explore', layer: 'what' }) },
    { sel: '#journey .seg', title: 'Immersive or self-exploration', text: 'Immersive guides you through every part, one screen at a time, with a progress bar. Self-exploration keeps the layers beside the map, so you can jump around and tap anything on the planet. Switch whenever you like.' },
    { sel: '#pathsButton', title: 'Goal paths', text: 'Have a goal, such as “Redesign my course to be transdisciplinary”? A goal path flies you from item to item across the planets, like a presentation, with a progress bar and a short explanation at every stop.', before: () => closeJourney(true) },
    { sel: '#search', title: 'Search', text: 'Press / or click here. Search forgives typos, groups the results, previews them on the map with the arrow keys and flies there with Enter. “Show all on the map” lights up every match.' },
    { sel: '#filterButton', title: 'Filters', text: 'Narrow your search by layer, type, source and lifecycle, or to your own role and interests.' },
    { sel: '#guideButton', title: 'Guide me', text: 'Not sure what to look for? Answer a few questions and the guide flies you to the right place.' },
    { sel: '#leftPanel', title: 'Quick links', text: 'Resources, learning snippets, checklists, learning materials and workbooks, plus the goal paths. With a profile you can pin items, make your own collections and save views.' },
    { sel: '.topbar__switches .seg', title: 'Official and Community', text: 'See only the curated official map, or add what the community contributed (dashed outlines).' },
    { sel: '#layerBar', title: 'Layers', text: 'Switch the WHO, WHAT, WHEN, WHY and HOW orbits on or off, on every planet at once.' },
    { sel: '#where', title: 'Where you are', text: 'This line always shows where you are, with a Back button to go one step back and “Whole map” to go home.', before: () => flyToSystem('role-course-coordinator') },
    { sel: '.zoombar', title: 'Map controls', text: 'Zoom in and out, Home (the whole map), show all rings at once if you prefer, and “Browse as a page”: everything planet by planet as a plain page. The mini-map at the bottom left shows where you are; click it to jump.', before: () => fitAll() },
    { sel: '#bubble', title: 'Make CONNECTS yours', text: 'With a profile your role and interests are highlighted, you can vote on what is still relevant, pin items and contribute. Administrators edit the map with Edit mode.' },
    { title: 'More ways in', text: 'Hover any bubble for a preview, double-click for its details, right-click for more options, use Tab and the arrow keys on the map, and copy a link to any item. Replay this tour, or the welcome, any time with the ? button at the top.', before: () => fitAll() },
  ];
  let tutI = -1;
  function startTutorial(i = 0) { localStorage.setItem('connects.tour', '1'); closeMenus(); tutI = i; showTut(); }
  function showTut() {
    const st = TUT[tutI];
    if (!st) { endTut(); return; }
    $('#tut').hidden = false;
    if (st.before) st.before();
    setTimeout(() => { if (TUT[tutI] === st) placeTut(st); }, st.before ? 420 : 20);
  }
  function placeTut(st) {
    const box = $('#tut'); box.replaceChildren();
    const el = st.sel && $(st.sel);
    const r = el && el.getClientRects().length ? el.getBoundingClientRect() : null;
    const spot = h('div.tut__spot');
    if (r) Object.assign(spot.style, { left: r.left - 6 + 'px', top: r.top - 6 + 'px', width: r.width + 12 + 'px', height: r.height + 12 + 'px' });
    else spot.classList.add('is-none');
    const last = tutI === TUT.length - 1;
    const card = h('div.tut__card', { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'tutTitle' },
      h('span.panel-label', null, `Tour · ${tutI + 1} of ${TUT.length}`), h('h2', { id: 'tutTitle' }, st.title), h('p', null, st.text),
      h('div.tut__bar', null, h('i', { style: { width: ((tutI + 1) / TUT.length * 100) + '%' } })),
      h('div.card-actions', null, h('button.link-button', { type: 'button', onclick: endTut }, last ? 'Close' : 'Skip the tour'), h('span.spacer'),
        tutI ? h('button.btn', { type: 'button', onclick: () => { tutI--; showTut(); } }, 'Back') : null,
        h('button.btn.btn--primary', { type: 'button', onclick: () => { tutI++; showTut(); } }, last ? 'Done' : 'Next')));
    box.append(spot, card);
    const cw = Math.min(380, innerWidth - 24); card.style.width = cw + 'px';
    const ch = card.offsetHeight;
    let x, y;
    if (!r) { x = (innerWidth - cw) / 2; y = (innerHeight - ch) / 2; }
    else if (r.width > innerWidth * .5 && r.height > innerHeight * .5) { x = r.left + (r.width - cw) / 2; y = r.bottom - ch - 24; }
    else {
      x = clamp(r.left + r.width / 2 - cw / 2, 12, innerWidth - cw - 12);
      y = r.bottom + 16 + ch < innerHeight ? r.bottom + 16 : r.top - ch - 16;
      if (y < 12) { y = clamp(r.top, 12, innerHeight - ch - 12); x = r.right + 16 + cw < innerWidth ? r.right + 16 : Math.max(12, r.left - cw - 16); }
    }
    card.style.left = x + 'px'; card.style.top = y + 'px';
    card.querySelector('.btn--primary').focus({ preventScroll: true });
  }
  function endTut() { tutI = -1; $('#tut').hidden = true; $('#tut').replaceChildren(); }
  window.addEventListener('resize', () => { if (tutI >= 0) placeTut(TUT[tutI]); });

  /* --- Admin: goal paths editor --- */
  function renderPathsEditor(body) {
    panelHead(body, 'Goal paths', 'Presentations for a goal: they fly from item to item, across planets, with your text at every stop and a progress bar.');
    const paths = JSON.parse(JSON.stringify(S.settings.paths || []));
    const groups = [...S.nodes.values()].filter(isBody).map(b => [b, [b, ...[...S.nodes.values()].filter(n => !isBody(n) && sysIdOf(n) === b.id)
      .sort((x, y) => jOrderIdx(x.layer) - jOrderIdx(y.layer) || x.title.localeCompare(y.title))]]);
    const nodeSelect = (value) => h('select', { 'aria-label': 'Item at this stop' }, groups.map(([b, list]) => h('optgroup', { label: b.title },
      list.map(n => h('option', { value: n.id, selected: n.id === value }, (isBody(n) ? '● ' : ((layerById(n.layer) || {}).name || '') + ' · ') + n.title)))));
    const wrap = h('div');
    const draw = () => {
      wrap.replaceChildren();
      paths.forEach((p, pi) => {
        const t = h('input.input', { value: p.title, placeholder: 'The goal, e.g. Redesign my course…', 'aria-label': 'Goal' }); t.addEventListener('input', () => { p.title = t.value; });
        const sm = h('input.input', { value: p.summary || '', placeholder: 'For whom, in one line', 'aria-label': 'Summary' }); sm.addEventListener('input', () => { p.summary = sm.value; });
        const box = h('div.bot-step', null, h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } }, h('strong', { style: { fontSize: '.8rem', color: 'var(--muted)' } }, `Path ${pi + 1}`),
          h('button.icon-button', { type: 'button', title: 'Delete path', onclick: () => { paths.splice(pi, 1); draw(); } }, svg('trash'))), t, h('div', { style: { height: '.3rem' } }), sm);
        const stops = h('div.list-editor', { style: { marginTop: '.4rem' } });
        p.stops.forEach((st, si) => {
          const sel = nodeSelect(st.node); sel.addEventListener('change', () => { st.node = sel.value; });
          const tx = h('textarea.input', { rows: 2, placeholder: 'What to tell at this stop', 'aria-label': 'Text at this stop' }); tx.value = st.text || ''; tx.addEventListener('input', () => { st.text = tx.value; });
          stops.append(h('div.path-stop', null, h('div.le-row', null, h('span.path-stop__n', null, String(si + 1)), sel,
            h('button.icon-button', { type: 'button', title: 'Move up', disabled: !si, onclick: () => { [p.stops[si - 1], p.stops[si]] = [p.stops[si], p.stops[si - 1]]; draw(); } }, '↑'),
            h('button.icon-button', { type: 'button', title: 'Remove stop', onclick: () => { p.stops.splice(si, 1); draw(); } }, svg('x'))), tx));
        });
        box.append(stops, h('div', { style: { display: 'flex', gap: '.8rem', marginTop: '.4rem' } },
          h('button.link-button', { type: 'button', style: { fontSize: '.82rem' }, onclick: () => { p.stops.push({ node: S.selected || 'core', text: '' }); draw(); } }, '+ Add stop' + (S.selected ? ' (selected item)' : '')),
          h('button.link-button', { type: 'button', style: { fontSize: '.82rem' }, onclick: () => startPath(p) }, 'Preview')));
        wrap.append(box);
      });
    };
    draw();
    body.append(wrap, h('div', { style: { display: 'flex', gap: '.4rem' } },
      h('button.btn.btn--small', { type: 'button', onclick: () => { paths.push({ id: '', title: 'New goal path', summary: '', stops: [] }); draw(); } }, '+ Add path'),
      h('button.btn.btn--small.btn--primary', { type: 'button', onclick: () => saveSetting('paths', paths) }, 'Save paths')));
  }
  const jOrderIdx = (id) => { const i = jOrder().indexOf(id); return i < 0 ? 99 : i; };


  /* ================= 12. A gentle entrance: welcome, role chooser, guided fly-in, navigation ================= */
  const I = { on: false, planet: null, i: 0, hot: null };
  const RING_TEXT = {
    who: 'The inner ring describes you: the kind of organisation you work in and how much experience you bring. It decides which steps matter most for you.',
    what: 'The pathway: the steps you take, in order. Where the path splits you choose a route. Amber lines lead to the other stakeholders you meet on the way.',
    when: 'When to do each step, and what to keep in mind at that moment.',
    why: 'Why each step matters, with the theory behind it.',
    how: 'Tools, methods, tips and detailed steps.',
  };
  const mainPlanets = () => {
    const count = new Map();
    for (const n of S.nodes.values()) if (!isBody(n) && visible(n)) count.set(sysIdOf(n), (count.get(sysIdOf(n)) || 0) + 1);
    return [...S.nodes.values()].filter(n => isPlanet(n) && visible(n)).sort((a, b) => (count.get(b.id) || 0) - (count.get(a.id) || 0));
  };
  function openWelcome(screen = 'landing') {
    closeJourney(true); stopPath(true); if (S.focus) exitFocus(true); endIntro(true); if (!$('#tut').hidden) endTut();
    if (S.selected) select(null);
    fitAll();
    $('#welcome').hidden = false; document.body.classList.add('welcome-open');
    renderWelcome(screen);
  }
  function closeWelcome() {
    $('#welcome').hidden = true; document.body.classList.remove('welcome-open');
    localStorage.setItem('connects.welcomed', '1'); localStorage.setItem('connects.seen', '1');
  }
  function skipWelcome() {
    closeWelcome(); fitAll();
    toast('Tap a planet to open it, one ring at a time. The ? button at the top brings back the home page.', null, false, 7000);
  }
  function renderWelcome(screen) {
    const w = $('#welcome'); w.replaceChildren(); w.classList.remove('welcome--home');
    if (screen === 'landing') { renderHome(w); return; }
    if (screen === 'old-landing') {
      w.append(h('div.welcome__inner', null,
        h('p.welcome__kicker', null, 'CONNECTS ecosystem'),
        h('h1.welcome__title', null, 'Find your way in transdisciplinary education'),
        h('p.welcome__lead', null, 'Students, teachers, companies, NGOs and public bodies work together on real challenges. This map shows who does what, when, why and how.'),
        h('p.welcome__soft', null, 'It holds a lot, so we open it one step at a time.'),
        h('button.btn.btn--primary.welcome__go', { type: 'button', onclick: () => renderWelcome('roles') }, 'Start exploring', svg('arrow')),
        h('button.link-button.welcome__skip', { type: 'button', onclick: skipWelcome }, 'Skip, show me the whole map')));
    } else {
      const list = mainPlanets(), big = list.slice(0, 5), rest = list.slice(5);
      const card = (p) => h('button.rolecard', { type: 'button', onclick: () => { closeWelcome(); localStorage.setItem('connects.myPlanet', p.id); startIntro(p.id); } },
        h('span.rolecard__planet', { style: { background: planetColor(p) } }, svg('person')),
        h('strong', null, p.title),
        h('span', null, (p.summary || '').length > 110 ? p.summary.slice(0, 108) + '…' : (p.summary || '')));
      w.append(h('div.welcome__inner.welcome__inner--wide', null,
        h('p.welcome__kicker', null, 'Step 1 of 2'),
        h('h2.welcome__title', null, 'Who are you?'),
        h('p.welcome__lead', null, 'Pick the role closest to yours. We fly you to your planet and show you around. You can visit every other planet later.'),
        h('div.rolecards', null, big.map(card)),
        rest.length ? h('div.rolechips', null, h('span', null, 'Other roles:'), rest.map(p => h('button.rolechip', { type: 'button', onclick: () => { closeWelcome(); localStorage.setItem('connects.myPlanet', p.id); startIntro(p.id); } },
          h('i', { style: { background: planetColor(p) } }), p.title))) : null,
        h('div.welcome__foot', null,
          h('button.btn', { type: 'button', onclick: () => renderWelcome('landing') }, svg('back'), 'Back'),
          h('button.link-button', { type: 'button', onclick: skipWelcome }, 'I’m just looking around'))));
    }
    const first = w.querySelector('.welcome__go, .rolecard'); if (first) first.focus();
  }

  /* --- The home page: what CONNECTS is, why the map looks the way it does, and the way in --- */
  const LEGEND_SVG = {
    slice: '<svg viewBox="0 0 64 64"><path d="M32 32 L32 4 A28 28 0 0 1 58.6 23.3 Z" fill="#4fd1c5" fill-opacity=".25" stroke="#4fd1c5" stroke-dasharray="3 3"/><path d="M32 32 L58.6 23.3 A28 28 0 0 1 48.5 54.7 Z" fill="#f687b3" fill-opacity=".18" stroke="#f687b3" stroke-dasharray="3 3"/><circle cx="32" cy="32" r="6" fill="#2ec4b6"/></svg>',
    planet: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="22" fill="#4fd1c5"/><circle cx="32" cy="32" r="22" fill="url(#g)" opacity=".5"/><path d="M22 26h20v13H22z" fill="#fff" fill-opacity=".8" stroke="#0b1220" stroke-width="1.6"/><circle cx="28" cy="31" r="2.4" fill="none" stroke="#0b1220" stroke-width="1.6"/><path d="M33 30h6M33 34h5" stroke="#0b1220" stroke-width="1.6"/></svg>',
    who: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="16" fill="#4fd1c5" fill-opacity=".18" stroke="#4fd1c5" stroke-width="2"/><circle cx="32" cy="26.5" r="5" fill="#4fd1c5"/><path d="M22.5 43c0-9 19-9 19 0z" fill="#4fd1c5"/></svg>',
    what: '<svg viewBox="0 0 64 64"><path d="M6 18h30l6 6-6 6H6z" fill="#f6ad55"/><path d="M20 36h30l6 6-6 6H20z" fill="#f6ad55" fill-opacity=".85"/><path d="M4 33h56" stroke="#f6ad55" stroke-opacity=".35"/></svg>',
    when: '<svg viewBox="0 0 64 64"><path d="M20 6l7 7-7 7-7-7z" fill="#f687b3"/><path d="M20 20v38" stroke="#f687b3" stroke-width="2" stroke-dasharray="4 3"/><path d="M20 38h32l5 5-5 5H20z" fill="#f6ad55"/></svg>',
    why: '<svg viewBox="0 0 64 64"><text x="18" y="30" font-size="30" font-weight="900" fill="#b794f4" font-family="Inter, sans-serif">?</text><path d="M26 32 C 30 46, 44 40, 48 50" fill="none" stroke="#b794f4" stroke-width="2"/><path d="M30 50h26l5 5-5 5H30z" fill="#f6ad55"/></svg>',
    community: '<svg viewBox="0 0 64 64"><path d="M6 14h46l5 5-5 5H6z" fill="#f6ad55"/><rect x="6" y="32" width="24" height="12" rx="2" fill="#a3e635" fill-opacity=".25" stroke="#a3e635" stroke-dasharray="3 2"/><rect x="33" y="32" width="24" height="12" rx="2" fill="#a3e635" fill-opacity=".8" stroke="#a3e635" stroke-dasharray="3 2"/><path d="M10 54h44" stroke="#a3e635" stroke-width="2" stroke-opacity=".5"/><text x="10" y="62" font-size="7" fill="#9fb0cb" font-family="Inter, sans-serif">low</text><text x="44" y="62" font-size="7" fill="#9fb0cb" font-family="Inter, sans-serif">high</text></svg>',
    how: '<svg viewBox="0 0 64 64"><path d="M6 14h46l5 5-5 5H6z" fill="#f6ad55"/><rect x="6" y="34" width="51" height="14" rx="2" fill="#63b3ed" fill-opacity=".55" stroke="#63b3ed"/><circle cx="31.5" cy="41" r="4" fill="#0b1220" stroke="#63b3ed" stroke-width="2"/></svg>',
  };
  function heroSvg() {
    const gs = (S.groups || []).length ? S.groups : [{ color: '#4fd1c5', planets: [1] }];
    const span = TAU / gs.length, R = 150, cx = 200, cy = 200, f = (v) => v.toFixed(1);
    let out = '<svg class="home__orbit" viewBox="0 0 400 400" aria-hidden="true"><defs><radialGradient id="hsun" cx=".38" cy=".35"><stop offset="0" stop-color="#fff"/><stop offset=".4" stop-color="#7fe7dc"/><stop offset="1" stop-color="#1f8f86"/></radialGradient></defs>';
    gs.forEach((g, i) => {
      const a0 = -Math.PI / 2 - span / 2 + i * span, a1 = a0 + span, col = /^#[0-9a-f]{6}$/i.test(g.color || '') ? g.color : '#9aa7bd';
      out += `<path d="M${f(cx + Math.cos(a0) * 56)} ${f(cy + Math.sin(a0) * 56)} L${f(cx + Math.cos(a0) * 196)} ${f(cy + Math.sin(a0) * 196)} A196 196 0 0 1 ${f(cx + Math.cos(a1) * 196)} ${f(cy + Math.sin(a1) * 196)} L${f(cx + Math.cos(a1) * 56)} ${f(cy + Math.sin(a1) * 56)} A56 56 0 0 0 ${f(cx + Math.cos(a0) * 56)} ${f(cy + Math.sin(a0) * 56)}Z" fill="${col}" fill-opacity=".09" stroke="${col}" stroke-opacity=".35" stroke-dasharray="4 5"/>`;
      const m = g.planets.length || 1;
      for (let j = 0; j < m; j++) {
        const a = a0 + span * (j + .5) / m, x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R;
        out += `<g class="home__planet" style="animation-delay:${(i * 3 + j) * .25}s"><circle cx="${f(x)}" cy="${f(y)}" r="22" fill="none" stroke="${col}" stroke-opacity=".35" stroke-width="5" stroke-dasharray="9 4"/><circle cx="${f(x)}" cy="${f(y)}" r="11" fill="${col}"/></g>`;
      }
    });
    out += `<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="#9fb0cb" stroke-opacity=".25" stroke-dasharray="2 7"/><circle cx="${cx}" cy="${cy}" r="26" fill="url(#hsun)"/></svg>`;
    return out;
  }
  function renderHome(w) {
    w.classList.add('welcome--home');
    const legend = [
      ['slice', 'Pie slices', 'The five stakeholder groups: teaching, governance, external stakeholders, students and support staff.'],
      ['planet', 'Planets', 'Each role is a planet in its group. Tap it to open its rings, one at a time.'],
      ['who', 'WHO · people', 'A person icon heads each swim lane: one lane for each version of the role.'],
      ['what', 'WHAT · swim lanes', 'The steps, as bars in a Gantt chart. Time runs clockwise. Arrows point to what comes next.'],
      ['when', 'WHEN · milestones', 'A diamond marks when a step should start; its line runs into the step it opens.'],
      ['why', 'WHY · question marks', 'Why a step matters, tied to its steps by curved lines.'],
      ['how', 'HOW · method lanes', 'Tools and methods, as long as the step they support, with a point in the middle.'],
      ['community', 'Community · lime green', 'Added by people who use the map. Same shapes, own colour; the brighter, the more relevant by votes. Core items keep their layer colour.'],
    ];
    const benefits = [
      ['See relationships, not lists', 'A concept map puts related ideas side by side and draws the links between them, so you see how a step, its reason and its tools belong together instead of reading about it page by page.', 'Novak & Cañas, 2008'],
      ['Remember more, apply it better', 'Across 55 studies, learners who used concept and knowledge maps retained and transferred more than those who read text, lists or outlines; a later analysis of 142 comparisons found the same moderate, positive effect.', 'Nesbit & Adesope, 2006; Schroeder et al., 2018'],
      ['Let your eyes do the work', 'In a good diagram, information that belongs together is in one place, so you find it by looking rather than by searching and remembering.', 'Larkin & Simon, 1987'],
      ['Words and pictures together', 'Shapes, positions and colours add a second, visual route to the words, which makes the material easier to understand and recall.', 'Paivio, 1986; Mayer, 2009'],
      ['Overview first, details on demand', 'You start from the clean overview and add labels and relationships only when you need them. That keeps the load on working memory low.', 'Shneiderman, 1996; Sweller, 1988'],
    ];
    const start = () => renderWelcome('roles');
    w.append(h('div.home', null,
      h('section.home__hero', null,
        h('div.home__intro', null,
          h('p.welcome__kicker', null, 'CONNECTS'),
          h('h1.home__title', null, 'Education that connects with society'),
          h('p.home__lead', null, 'CONNECTS brings higher education and society together on real challenges. Teachers, programme leaders, students, support staff, companies, NGOs and public bodies each play a part, and each part depends on the others.'),
          h('p.home__lead.home__lead--soft', null, 'This site shows all of it on one map: who is involved, what they do, when, why and how, so everyone can find their own way and see where they meet the rest.'),
          h('div.home__ctas', null,
            h('button.btn.btn--primary.welcome__go', { type: 'button', onclick: start }, 'Find your way in', svg('arrow')),
            h('button.btn.home__ghost', { type: 'button', onclick: skipWelcome }, 'Show me the whole map'))),
        h('div.home__art', { html: heroSvg() })),
      h('section.home__section', null,
        h('h2.home__h2', null, 'Our mission'),
        h('div.home__cards', null,
          h('article.home__card', null, h('strong', null, 'Connect'), h('p', null, 'Make it easy for universities and partners outside them to find each other and work on challenges that matter to someone.')),
          h('article.home__card', null, h('strong', null, 'Make it visible'), h('p', null, 'Show every role and every step in one shared picture, so nobody has to piece it together from scattered documents.')),
          h('article.home__card', null, h('strong', null, 'Keep it alive'), h('p', null, 'Let the people who do the work add, vote and improve, so the map stays current as practice changes.')))),
      h('section.home__section', null,
        h('h2.home__h2', null, 'How to read the map'),
        h('p.home__sub', null, 'Every kind of information has its own shape, so you can tell what something is before you read a word.'),
        h('div.home__legend', null, legend.map(([key, title, text]) => h('div.home__legenditem', null, h('span.home__glyph', { html: LEGEND_SVG[key] }), h('div', null, h('strong', null, title), h('p', null, text))))),
        h('div.home__gauge', null,
          h('div.home__gaugeart', { 'aria-hidden': 'true' }, [1, 2, 3].map(i => h('span', null, h('b', null, [1, 2, 3].map(j => h('i', { class: j <= i ? 'is-on' : '' }))), DETAIL[i - 1][0]))),
          h('p', null, 'Too much at once? The detail gauge at the top right of the map has three steps: ', h('strong', null, 'shapes'), ' and the names of the stakeholders, then ', h('strong', null, 'labels'), ' and the relationships inside one stakeholder, then the ', h('strong', null, 'links'), ' between stakeholders. ', h('strong', null, 'Clean view'), ' always brings you back to the tidy overview.'))),
      h('section.home__section', null,
        h('h2.home__h2', null, 'Why a map?'),
        h('p.home__sub', null, 'Collaboration between education and society is a web of people, steps and reasons. A web is easier to understand when you can see it.'),
        h('div.home__benefits', null, benefits.map(([t, p, src]) => h('article.home__benefit', null, h('strong', null, t), h('p', null, p), h('small', null, src))))),
      h('section.home__section.home__end', null,
        h('h2.home__h2', null, 'Start with your own role'),
        h('p.home__sub', null, 'Pick the role closest to yours and we show you around your planet. Every other planet is one click away.'),
        h('div.home__ctas', null,
          h('button.btn.btn--primary.welcome__go', { type: 'button', onclick: start }, 'Find your way in', svg('arrow')),
          h('button.btn.home__ghost', { type: 'button', onclick: skipWelcome }, 'Show me the whole map')))));
    w.scrollTop = 0;
  }

  /* --- The detail gauge and the clean view --- */
  const DETAIL = [['Shapes', 'Only the shapes and the names of the stakeholders'], ['Labels', 'Names on every shape, and the relationships inside one stakeholder'], ['Links', 'Also the relationships between stakeholders']];
  function renderGauge() {
    const g = $('#gauge'); if (!g) return;
    g.replaceChildren(
      h('span.gauge__label', null, 'Detail'),
      h('div.gauge__steps', null, [1, 2, 3].map(i => h('button.gauge__step', { type: 'button', 'aria-pressed': String(S.detail === i), title: DETAIL[i - 1][1], onclick: () => setDetail(i) },
        h('span.gauge__bars', { 'aria-hidden': 'true' }, [1, 2, 3].map(j => h('i', { class: j <= i ? 'is-on' : '' }))), h('span', null, DETAIL[i - 1][0])))),
      h('button.gauge__clean', { type: 'button', title: 'Back to the clean overview of the whole map', onclick: cleanView }, svg('home'), h('span', null, 'Clean view')));
  }
  function setDetail(i) {
    S.detail = clamp(i, 1, 3); localStorage.setItem('connects.detail', String(S.detail));
    renderGauge(); navKey = ''; dirty();
    announce('Detail level ' + S.detail + ': ' + DETAIL[S.detail - 1][1] + '.');
  }
  function cleanView() {
    if (!$('#listView').hidden) toggleList();
    S.preview = new Set(); S.glow = new Set(); S.searchHits = null;
    goHome(); setDetail(1);
  }

  /* The guided fly-in: your planet, its first ring, then the second; the rest is yours to discover. */
  function introSteps() {
    const p = S.nodes.get(I.planet), N = ringCount(), r0 = layersOfRing(0), r1 = layersOfRing(1);
    const nm = (ls) => ls.map(l => l.name).join(' & ');
    const steps = [{ rings: 1, hot: null, title: `This is your planet: ${p.title}`,
      text: `Everything for a ${p.title.toLowerCase()} orbits around it. The other planets are dimmed for now, so you can take it in one step at a time.` }];
    if (r0.length) steps.push({ rings: 1, hot: r0[0].id, title: `Ring 1 · ${nm(r0)}: ${r0[0].id === 'who' ? 'who you are' : (r0[0].description || '').toLowerCase()}`, text: RING_TEXT[r0[0].id] || r0[0].description || '' });
    if (r1.length) steps.push({ rings: 2, hot: r1[0].id, title: `Ring 2 · ${nm(r1)}: ${r1[0].id === 'what' ? 'the pathway' : (r1[0].description || '').toLowerCase()}`, text: RING_TEXT[r1[0].id] || r1[0].description || '' });
    if (N > 2) {
      const rest = []; for (let i = 2; i < N; i++) rest.push(nm(layersOfRing(i)));
      steps.push({ rings: 2, hot: null, last: true, title: `${N - 2} more rings to discover`,
        text: `${rest.join(', ').replace(/, ([^,]*)$/, ' and $1')} open one at a time. Tap the planet, or “+ Open” on the next ring, whenever you are ready. Prefer to be guided? Start the journey and we take you through all of them.` });
    } else steps[steps.length - 1].last = true;
    return steps;
  }
  function startIntro(pid) {
    const p = S.nodes.get(pid); if (!p) return;
    closeJourney(true); stopPath(true); if (S.focus) exitFocus(true); if (S.selected) select(null);
    I.on = true; I.planet = pid; I.i = 0;
    showIntro(true);
  }
  function showIntro(first) {
    const steps = introSteps(), st = steps[I.i], p = S.nodes.get(I.planet);
    if (!st || !p) { endIntro(); return; }
    openRings(I.planet, st.rings); I.hot = st.hot;
    const k = systemK(.8, I.planet);
    flyTo(p.x, p.y + 70 / k, k, null, first ? { arc: true } : {});
    const card = $('#introCard'); card.replaceChildren();
    card.append(
      h('div.intro-card__top', null, h('span.panel-label', null, `Getting started · ${I.i + 1} of ${steps.length}`),
        h('button.link-button', { type: 'button', onclick: () => endIntro() }, 'Skip')),
      h('div.intro-card__bar', null, steps.map((_, i) => h('i', { class: i <= I.i ? 'is-on' : '' }))),
      h('strong.intro-card__title', null, st.title),
      h('p', null, st.text),
      h('div.focus-hint__btns', null,
        I.i > 0 ? h('button.btn.btn--small', { type: 'button', onclick: introPrev }, '‹ Back') : null,
        h('span', { style: { flex: '1' } }),
        st.last ? [
          h('button.btn.btn--small', { type: 'button', onclick: () => endIntro() }, 'I’ll explore on my own'),
          h('button.btn.btn--primary.btn--small', { type: 'button', onclick: () => { const pid = I.planet; endIntro(true); openJourney(pid, { layer: jOrder()[0] }); } }, svg('play'), 'Start the journey'),
        ] : h('button.btn.btn--primary.btn--small', { type: 'button', onclick: introNext }, steps[I.i + 1] && steps[I.i + 1].rings > st.rings ? 'Open the next ring ›' : 'Next ›')));
    card.hidden = false;
    navKey = ''; dirty();
    const b = card.querySelector('.btn--primary'); if (b) b.focus({ preventScroll: true });
    announce(st.title + '. ' + st.text);
  }
  function introNext() { if (!I.on) return; if (I.i >= introSteps().length - 1) { endIntro(); return; } I.i++; showIntro(); }
  function introPrev() { if (!I.on || I.i === 0) return; I.i--; showIntro(); }
  function endIntro(quiet) {
    if (!I.on) return;
    const pid = I.planet;
    I.on = false; I.hot = null; $('#introCard').hidden = true; navKey = ''; dirty();
    if (!quiet) { flyToSystem(pid); toast('Tap the planet to open the next ring. The ? button brings back the home page any time.', null, false, 6000); }
  }

  /* Where you are, a Back button, and the bar of the planet you look at */
  function navState() {
    const E = expansion(), cur = currentSys();
    if (I.on) return { level: 2, sys: I.planet, label: 'Getting started' };
    if (T.path) return { level: 3, sys: null, label: 'Goal path: ' + T.path.title };
    if (J.open) return { level: 3, sys: J.planet, label: 'Journey · ' + ((layerById(J.layer) || {}).name || '') };
    if (S.focus) return { level: 2, sys: S.focus.planet, label: 'Meet the stakeholder' };
    if (cur && E > .5) return { level: 1, sys: cur };
    return { level: 0 };
  }
  function goBack() {
    if (I.on) { if (I.i > 0) introPrev(); else { endIntro(true); openWelcome('roles'); } return; }
    if (T.path) { stopPath(); return; }
    if (J.open) { closeJourney(); return; }
    if (S.focus) { exitFocus(); return; }
    if (S.selected) select(null);
    fitAll();
  }
  function goHome() {
    if (I.on) endIntro(true);
    closeJourney(true); stopPath(true); if (S.focus) exitFocus(true); if (S.selected) select(null);
    fitAll();
  }
  function updateNav() {
    const st = navState();
    const key = JSON.stringify(st) + '|' + (st.sys ? ringsOpen(st.sys) : '') + '|' + S.editMode + '|' + S.allRings + '|' + !$('#listView').hidden;
    if (key === navKey) return;
    navKey = key;
    const where = $('#where'); where.replaceChildren();
    where.hidden = !!T.path;
    if (st.level > 0) where.append(h('button.where__back', { type: 'button', title: 'Back one step', onclick: goBack }, svg('back'), 'Back'));
    where.append(h('button.where__part', { type: 'button', 'aria-current': st.level === 0 ? 'location' : null, onclick: goHome }, svg('home'), 'Whole map'));
    const sys = st.sys && S.nodes.get(st.sys);
    if (sys) where.append(h('span.sep', { 'aria-hidden': 'true' }, '›'),
      h('button.where__part', { type: 'button', 'aria-current': st.level === 1 ? 'location' : null, onclick: () => { if (I.on) return; closeJourney(true); stopPath(true); if (S.focus) exitFocus(true); flyToSystem(sys.id); } },
        h('i', { style: { background: planetColor(sys) } }), sys.id === 'core' ? 'CONNECTS sun' : sys.title));
    if (st.label) where.append(h('span.sep', { 'aria-hidden': 'true' }, '›'), h('span.where__here', null, st.label));
    // the bar of the planet you look at: how many rings are open, the next one, the journey
    const bar = $('#planetBar'); bar.replaceChildren();
    if (st.level === 1 && sys && !S.editMode) {
      const open = ringsOpen(sys.id), N = ringCount();
      const shown = []; for (let i = 0; i < open; i++) shown.push(...layersOfRing(i));
      bar.append(h('div.planetbar__rings', { 'aria-label': `${open} of ${N} rings open` },
        ringList().map((_, i) => { const ls = layersOfRing(i); return h('i', { class: i < open ? 'is-on' : '', style: { '--c': (ls[0] || {}).color || '#888' }, title: ls.map(l => l.name).join(' & ') }); })),
        h('span.planetbar__text', null, open < N ? `${open} of ${N} rings open` : 'All rings open'));
      if (open > 1 && !S.allRings) bar.append(h('button.btn.btn--small', { type: 'button', title: 'Close the outer ring', onclick: () => { openRings(sys.id, open - 1); flyToSystem(sys.id); } }, '−'));
      if (open < N) bar.append(h('button.btn.btn--small', { type: 'button', onclick: () => openNextRing(sys.id) }, '+ Open ' + layersOfRing(open).map(l => l.name).join(' & ')));
      if (sys.id !== 'core') bar.append(h('button.btn.btn--primary.btn--small', { type: 'button', onclick: () => openJourney(sys.id, { layer: jOrder()[0] }) }, svg('play'), 'Start the journey'));
      bar.hidden = false;
    } else bar.hidden = true;
    const rb = $('.zoombar [data-cmd="rings"]'); if (rb) rb.setAttribute('aria-pressed', String(S.allRings));
  }
  $('#helpButton').addEventListener('click', (e) => {
    const r = e.currentTarget.getBoundingClientRect(), mine = localStorage.getItem('connects.myPlanet');
    menu(r.left, r.bottom + 6, [{ label: 'Help' },
      { text: 'CONNECTS home page', icon: 'home', fn: () => openWelcome('landing') },
      ...(mine && S.nodes.has(mine) ? [{ text: 'Show me around my planet again', icon: 'person', fn: () => startIntro(mine) }] : []),
      { text: 'Tour of every feature', icon: 'help', fn: () => startTutorial() },
      { text: 'Browse everything as a page', icon: 'page', fn: () => { if ($('#listView').hidden) toggleList(); } }]);
  });
  document.addEventListener('keydown', (e) => {
    if (!I.on) return;
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
    if (typing) return;
    if (e.key === 'Escape') { e.stopImmediatePropagation(); endIntro(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); introNext(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); introPrev(); }
  }, true);

  /* Boot */
  function applyStartView(prefs) {
    if (prefs.overlay) S.overlay = prefs.overlay;
    if (typeof prefs.forYou === 'boolean') S.forYou = prefs.forYou;
    if (Array.isArray(prefs.layers) && prefs.layers.length) S.layerOn = new Set(prefs.layers.filter(id => layerById(id)));
    if (!S.layerOn.size) S.layerOn = new Set(S.layers.map(l => l.id));
    renderTopbar(); renderLayerBar(); renderLeft();
    const role = S.me && S.me.role && S.nodes.get(S.me.role);
    if (prefs.last && prefs.last.cam && S.me) flyTo(prefs.last.cam.x, prefs.last.cam.y, prefs.last.cam.k);
    else if (role) flyToSystem(sysIdOf(role));
    else if (!S.me && S.nodes.has(localStorage.getItem('connects.myPlanet') || '')) flyToSystem(localStorage.getItem('connects.myPlanet'));
    dirty();
  }
  async function boot() {
    if (localStorage.getItem('connects.theme') === 'light') document.documentElement.dataset.theme = 'light';
    readPalette();
    if (localStorage.getItem('connects.left') === '0' && !matchMedia('(max-width: 900px)').matches) { $('#leftPanel').classList.add('is-collapsed'); document.body.classList.add('left-collapsed'); }
    resize(); new ResizeObserver(resize).observe(canvas);
    renderGauge();
    $('.brand').addEventListener('click', (e) => { e.preventDefault(); openWelcome('landing'); });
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
    else if (!S.me && !localStorage.getItem('connects.welcomed')) openWelcome('landing');
    if (S.me && wiz.step > 2 && wiz.step <= 5 && !S.me.role && !S.me.experience) openCard('wizard');
    renderRight();
    setInterval(() => { if (S.me && isAdmin() && !document.hidden) api('me').catch(() => {}); }, 60000);
  }
  function fatal(msg) { document.body.append(h('p.fatal', null, msg)); }
  window.addEventListener('hashchange', () => { if (location.hash.startsWith('#node=')) { const id = decodeURIComponent(location.hash.slice(6)); if (id !== S.selected) focusNode(id); } });
  window.addEventListener('beforeunload', () => { if (S.me) { savePrefs(); } });
  if (P.has('debug')) window.CONNECTS = { S, toScreen, api, renderRight, openRight, addNodeFlow, select, flyToSystem, setDetail, focusNode, openRings, geoOf };   // for automated tests: ?debug
  // Demo kiosk hook (connects-platform-demo only): lets kiosk/kiosk.js drive the guided tour.
  window.CONNECTS_KIOSK = { S, canvas, toScreen, fitAll, flyToSystem, enterFocus, exitFocus, openJourney, closeJourney, stopPath, endIntro, endTut, openRings, ringCount, setDetail, cleanView, goHome, select, closeRight, closeMenus, dirty, signOut: () => api('signout', {}).catch(() => {}) };
  boot();
})();
