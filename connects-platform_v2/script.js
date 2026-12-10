/* =====================================================================
   CONNECTS knowledge platform: behaviour
   Content is loaded from api.php (edited in the admin area at /admin/).
   If the server is not available (for example when you open index.html
   straight from your computer), content.js is used as a fallback.
   ===================================================================== */
(() => {
  "use strict";

  let C = window.CONNECTS_CONTENT;   // replaced by the server copy in boot()
  const SVGNS = "http://www.w3.org/2000/svg";
  const STORAGE_KEY = "connects.actor";
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (id) => document.getElementById(id);

  const els = {
    actorScreen: $("actorScreen"), actorOptions: $("actorOptions"), app: $("app"),
    actorName: $("actorName"), changeActor: $("changeActor"), quickLinks: $("quickLinks"),
    corner: $("corner"), cornerToggle: $("cornerToggle"), legend: $("legend"), hint: $("hint"),
    svg: $("graph"), viewport: $("viewport"), edges: $("edges"), nodes: $("nodes"),
    nodeDialog: $("nodeDialog"), listDialog: $("listDialog"), announcer: $("announcer"),
    botPanel: $("botPanel"), botLauncher: $("botLauncher"), botClose: $("botClose"),
    botLog: $("botLog"), botOptions: $("botOptions")
  };

  const state = {
    actor: null,        // actor object from C.ACTORS
    root: null,         // root node of the current map
    byId: new Map(),    // id -> node
    visible: [],        // nodes currently drawn
    view: { x: 0, y: 0, k: 1 },
    alpha: 0,           // simulation "temperature"
    raf: 0,
    highlighted: null,
    dialogNode: null
  };

  /* ================================================================
     Helpers
     ================================================================ */
  const svgEl = (tag, attrs = {}) => {
    const el = document.createElementNS(SVGNS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    return el;
  };
  const category = (node) => C.CATEGORIES[node.category] || C.CATEGORIES.hub;
  const colorOf = (node) => (node.depth === 0 ? "var(--accent)" : category(node).color);
  const radiusOf = (node) => (node.depth === 0 ? 16 : node.children.length ? 10 : 7);
  const announce = (msg) => { els.announcer.textContent = ""; setTimeout(() => (els.announcer.textContent = msg), 30); };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const ancestors = (node) => { const out = []; for (let n = node; n; n = n.parent) out.unshift(n); return out; };
  const allNodes = () => [...state.byId.values()];
  // Only allow web, mail and document links (never javascript: and the like).
  const safeUrl = (url) => (typeof url === "string" && /^(https?:\/\/|mailto:|api\.php\?action=file&id=|\/|#)/i.test(url.trim()) ? url.trim() : null);
  const linkOf = (node) => (node.fileId ? `api.php?action=file&id=${encodeURIComponent(node.fileId)}` : safeUrl(node.link));

  /* ================================================================
     1. Opening question
     ================================================================ */
  function renderActorOptions() {
    const last = localStorage.getItem(STORAGE_KEY);
    els.actorOptions.innerHTML = "";
    C.ACTORS.forEach((actor) => {
      const item = document.createElement("div");
      item.setAttribute("role", "listitem");
      const btn = document.createElement("button");
      btn.className = "actor-card";
      btn.innerHTML = `
        <span class="actor-card__dot" aria-hidden="true"></span>
        <span class="actor-card__title"></span>
        <span class="actor-card__desc"></span>
        ${actor.id === last ? '<span class="actor-card__last">Last time</span>' : ""}`;
      btn.querySelector(".actor-card__title").textContent = actor.label;
      btn.querySelector(".actor-card__desc").textContent = actor.description;
      btn.addEventListener("click", () => chooseActor(actor.id));
      item.appendChild(btn);
      els.actorOptions.appendChild(item);
    });
  }

  function showActorScreen() {
    renderActorOptions();
    els.app.hidden = true;
    els.actorScreen.hidden = false;
    const last = localStorage.getItem(STORAGE_KEY);
    const idx = Math.max(0, C.ACTORS.findIndex((a) => a.id === last));
    els.actorOptions.querySelectorAll("button")[idx]?.focus();
  }

  function chooseActor(id) {
    const actor = C.ACTORS.find((a) => a.id === id);
    if (!actor || !C.MAPS[id]) return;
    try { localStorage.setItem(STORAGE_KEY, id); } catch (_) { /* private mode */ }
    state.actor = actor;
    els.actorScreen.hidden = true;
    els.app.hidden = false;
    els.actorName.textContent = actor.label;
    loadMap(id);
    renderQuickLinks();
    botReset();
    announce(`Showing the knowledge map for ${actor.label}. Press Enter on the dot to start.`);
    requestAnimationFrame(() => state.root.el?.focus({ preventScroll: true }));
  }

  els.changeActor.addEventListener("click", showActorScreen);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !els.actorScreen.hidden && state.actor) {
      els.actorScreen.hidden = true;
      els.app.hidden = false;
    }
  });

  /* ================================================================
     2. Map data
     ================================================================ */
  function buildTree(actorId) {
    const byId = new Map();
    const walk = (raw, parent, id, depth) => {
      const node = {
        ...raw, id, parent, depth,
        category: raw.category || "hub",
        children: [], expanded: false,
        x: 0, y: 0, vx: 0, vy: 0, fixed: depth === 0,
        el: null, edgeEl: null
      };
      byId.set(id, node);
      (raw.children || []).forEach((child, i) => node.children.push(walk(child, node, `${id}-${i + 1}`, depth + 1)));
      return node;
    };
    const root = walk(C.MAPS[actorId], null, actorId, 0);
    return { root, byId };
  }

  function loadMap(actorId) {
    cancelAnimationFrame(state.raf);
    state.raf = 0;
    els.nodes.innerHTML = "";
    els.edges.innerHTML = "";
    const { root, byId } = buildTree(actorId);
    state.root = root;
    state.byId = byId;
    state.highlighted = null;
    els.hint.hidden = false;
    resetView(false);
    sync();
    render();
  }

  function computeVisible() {
    const out = [];
    const walk = (n) => { out.push(n); if (n.expanded) n.children.forEach(walk); };
    walk(state.root);
    state.visible = out;
  }

  /* ================================================================
     3. Expanding and folding
     ================================================================ */
  function expand(node, { quiet = false } = {}) {
    if (!node.children.length || node.expanded) return;
    node.expanded = true;
    els.hint.hidden = true;
    const n = node.children.length;
    const base = node.parent ? Math.atan2(node.y - node.parent.y, node.x - node.parent.x) : -Math.PI / 2;
    const spread = node.parent ? Math.min(Math.PI * 1.1, n * 0.65) : Math.PI * 2;
    node.children.forEach((child, i) => {
      const angle = node.parent
        ? base - spread / 2 + (spread * (i + 0.5)) / n
        : base + (spread * i) / n;
      const dist = reduceMotion ? 90 : 24;
      child.x = node.x + Math.cos(angle) * dist;
      child.y = node.y + Math.sin(angle) * dist;
      child.vx = child.vy = 0;
    });
    sync();
    reheat(0.9);
    if (!quiet) announce(`Unfolded ${node.title}: ${n} sub-topic${n > 1 ? "s" : ""}.`);
  }

  function collapse(node, { quiet = false } = {}) {
    if (!node.expanded) return;
    const fold = (n) => { n.expanded = false; n.children.forEach(fold); };
    fold(node);
    sync();
    if (state.highlighted && !state.visibleSet.has(state.highlighted)) clearHighlight();
    reheat(0.5);
    if (!quiet) announce(`Folded ${node.title}.`);
  }

  const toggle = (node) => (node.expanded ? collapse(node) : expand(node));

  function expandAll() {
    allNodes().forEach((n) => { if (n.children.length && !n.expanded) expand(n, { quiet: true }); });
    announce("Unfolded the whole map.");
    settleThen(() => fitView(true));
  }

  function collapseAll() {
    collapse(state.root, { quiet: true });
    clearHighlight();
    resetView(true);
    announce("Folded the map back to the start.");
  }

  /* ================================================================
     4. Drawing (SVG)
     ================================================================ */
  function createNodeEl(node) {
    const r = radiusOf(node);
    const hasKids = node.children.length > 0;
    const g = svgEl("g", { class: `node${node.depth === 0 ? " node--root" : ""}`, tabindex: "0", role: "button", "data-id": node.id });
    g.style.color = colorOf(node);
    g.appendChild(svgEl("circle", { class: "node__halo", r: r + 10 }));
    if (hasKids) g.appendChild(svgEl("circle", { class: "node__ring", r: r + 5 }));
    g.appendChild(svgEl("circle", { class: "node__dot", r }));
    if (hasKids) {
      const info = svgEl("g", { class: "node__info", transform: `translate(${r + 7},${-r - 5})` });
      info.appendChild(svgEl("circle", { r: 8 }));
      const t = svgEl("text", { y: 3 });
      t.textContent = "i";
      info.appendChild(t);
      const title = svgEl("title");
      title.textContent = `Details: ${node.title}`;
      info.appendChild(title);
      g.appendChild(info);
    }
    const label = svgEl("text", { class: "node__label", y: r + 17 });
    wrapLabel(label, node.title);
    g.appendChild(label);
    g.addEventListener("keydown", (e) => onNodeKey(e, node));
    g.addEventListener("dblclick", (e) => { e.preventDefault(); openDetails(node); });
    node.el = g;
    updateNodeA11y(node);
    return g;
  }

  function wrapLabel(textEl, title) {
    const words = title.split(" ");
    const lines = [];
    let line = "";
    words.forEach((w) => {
      if ((line + " " + w).trim().length > 20 && line) { lines.push(line); line = w; }
      else line = (line + " " + w).trim();
    });
    lines.push(line);
    lines.forEach((l, i) => {
      const ts = svgEl("tspan", { x: 0, dy: i ? "1.15em" : 0 });
      ts.textContent = l;
      textEl.appendChild(ts);
    });
  }

  function updateNodeA11y(node) {
    const g = node.el;
    if (!g) return;
    const cat = node.depth === 0 ? "start" : category(node).label;
    if (node.children.length) {
      g.setAttribute("aria-expanded", String(node.expanded));
      g.classList.toggle("is-expanded", node.expanded);
      g.setAttribute("aria-label",
        `${node.title}, ${cat}, ${node.children.length} sub-topics, ${node.expanded ? "unfolded" : "folded"}. Enter to ${node.expanded ? "fold" : "unfold"}, I for details.`);
    } else {
      g.setAttribute("aria-label", `${node.title}, ${cat}. Enter for details.`);
    }
  }

  // Make the DOM match state.visible (add new elements, drop hidden ones).
  function sync() {
    computeVisible();
    const keep = new Set(state.visible);
    state.visibleSet = keep;
    allNodes().forEach((n) => {
      if (!keep.has(n)) {
        n.el?.remove(); n.el = null;
        n.edgeEl?.remove(); n.edgeEl = null;
      }
    });
    state.visible.forEach((n) => {
      if (n.parent && !n.edgeEl) {
        n.edgeEl = svgEl("line", { class: "edge" });
        els.edges.appendChild(n.edgeEl);
      }
      if (!n.el) els.nodes.appendChild(createNodeEl(n));
      updateNodeA11y(n);
    });
    applyHighlight();
  }

  function render() {
    state.visible.forEach((n) => {
      n.el?.setAttribute("transform", `translate(${n.x.toFixed(1)},${n.y.toFixed(1)})`);
      if (n.edgeEl) {
        n.edgeEl.setAttribute("x1", n.parent.x.toFixed(1));
        n.edgeEl.setAttribute("y1", n.parent.y.toFixed(1));
        n.edgeEl.setAttribute("x2", n.x.toFixed(1));
        n.edgeEl.setAttribute("y2", n.y.toFixed(1));
      }
    });
    const { x, y, k } = state.view;
    els.viewport.setAttribute("transform", `translate(${x},${y}) scale(${k})`);
  }

  /* ================================================================
     5. Force simulation (small, dependency-free)
     ================================================================ */
  const SIM = { charge: 900, linkRoot: 150, link: 95, spring: 0.25, decay: 0.55, cooling: 0.965 };

  function tick() {
    const nodes = state.visible;
    const a = state.alpha;
    // repulsion between every pair
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const p = nodes[i], q = nodes[j];
        let dx = q.x - p.x, dy = q.y - p.y;
        let d2 = dx * dx + dy * dy;
        if (d2 < 1) { dx = Math.random() - 0.5; dy = Math.random() - 0.5; d2 = 1; }
        if (d2 > 400 * 400) continue;
        const f = (SIM.charge * a) / d2;
        p.vx -= dx * f; p.vy -= dy * f;
        q.vx += dx * f; q.vy += dy * f;
      }
    }
    // springs along the edges
    nodes.forEach((n) => {
      if (!n.parent) return;
      const p = n.parent;
      const dx = n.x - p.x, dy = n.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      const target = p.depth === 0 ? SIM.linkRoot : SIM.link;
      const s = ((d - target) / d) * SIM.spring * a;
      n.vx -= dx * s * 0.8; n.vy -= dy * s * 0.8;
      p.vx += dx * s * 0.2; p.vy += dy * s * 0.2;
    });
    nodes.forEach((n) => {
      if (n.fixed) { n.vx = n.vy = 0; return; }
      n.vx *= SIM.decay; n.vy *= SIM.decay;
      n.x += clamp(n.vx, -40, 40);
      n.y += clamp(n.vy, -40, 40);
    });
    state.alpha *= SIM.cooling;
  }

  function reheat(alpha = 1) {
    state.alpha = Math.max(state.alpha, alpha);
    if (reduceMotion) {                       // jump straight to the end result
      while (state.alpha > 0.01) tick();
      render();
      return;
    }
    if (!state.raf) state.raf = requestAnimationFrame(loop);
  }

  function loop() {
    tick();
    render();
    state.raf = state.alpha > 0.01 ? requestAnimationFrame(loop) : 0;
  }

  // Run a callback once the layout has (mostly) settled.
  function settleThen(fn) {
    if (reduceMotion) return fn();
    const start = performance.now();
    const check = () => (state.alpha < 0.08 || performance.now() - start > 1200 ? fn() : requestAnimationFrame(check));
    requestAnimationFrame(check);
  }

  /* ================================================================
     6. Pan, zoom and drag
     ================================================================ */
  const size = () => els.svg.getBoundingClientRect();

  function resetView(animate) {
    const { width, height } = size();
    const k = width < 720 ? 0.7 : 1;
    setView({ x: width / 2, y: height / 2, k }, animate);
  }

  function setView(target, animate = true) {
    if (!animate || reduceMotion) { state.view = target; render(); return; }
    const from = { ...state.view };
    const t0 = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - t0) / 450);
      const e = 1 - Math.pow(1 - t, 3);
      state.view = {
        x: from.x + (target.x - from.x) * e,
        y: from.y + (target.y - from.y) * e,
        k: from.k + (target.k - from.k) * e
      };
      render();
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function zoomBy(factor, cx, cy) {
    const { width, height } = size();
    cx ??= width / 2; cy ??= height / 2;
    const v = state.view;
    const k = clamp(v.k * factor, 0.25, 3);
    const wx = (cx - v.x) / v.k, wy = (cy - v.y) / v.k;
    state.view = { x: cx - wx * k, y: cy - wy * k, k };
    render();
  }

  function fitView(animate) {
    const nodes = state.visible;
    const { width: w, height } = size();
    // Leave room for the corner card (left) and an open guide (right) on wide screens.
    const left = w > 900 ? 330 : 0;
    const right = w > 900 && !els.botPanel.hidden ? 400 : 0;
    const width = w - left - right;
    const xs = nodes.map((n) => n.x), ys = nodes.map((n) => n.y);
    const minX = Math.min(...xs) - 90, maxX = Math.max(...xs) + 90;
    const minY = Math.min(...ys) - 60, maxY = Math.max(...ys) + 80;
    const k = clamp(Math.min(width / (maxX - minX), height / (maxY - minY)), 0.3, 1.4);
    setView({ x: left + width / 2 - ((minX + maxX) / 2) * k, y: height / 2 - ((minY + maxY) / 2) * k, k }, animate);
  }

  function centerOn(node) {
    const { width, height } = size();
    const k = Math.max(state.view.k, 1);
    // On small screens the open guide covers the lower half, so aim higher.
    const ty = !els.botPanel.hidden && width <= 720 ? height * 0.3 : height / 2;
    setView({ x: width / 2 - node.x * k, y: ty - node.y * k, k });
  }

  const toWorld = (cx, cy) => {
    const r = size();
    return { x: (cx - r.left - state.view.x) / state.view.k, y: (cy - r.top - state.view.y) / state.view.k };
  };

  const pointers = new Map();
  let gesture = null;

  els.svg.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    els.svg.setPointerCapture(e.pointerId);
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      gesture = { type: "pinch", dist: Math.hypot(a.x - b.x, a.y - b.y), k: state.view.k };
      return;
    }
    const g = e.target.closest(".node");
    gesture = {
      type: g ? "node" : "pan",
      node: g ? state.byId.get(g.dataset.id) : null,
      info: !!e.target.closest(".node__info"),
      sx: e.clientX, sy: e.clientY, vx: state.view.x, vy: state.view.y, moved: false
    };
  });

  els.svg.addEventListener("pointermove", (e) => {
    if (!pointers.has(e.pointerId) || !gesture) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (gesture.type === "pinch" && pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const r = size();
      const factor = (gesture.k * Math.hypot(a.x - b.x, a.y - b.y) / gesture.dist) / state.view.k;
      zoomBy(factor, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
      return;
    }
    const dx = e.clientX - gesture.sx, dy = e.clientY - gesture.sy;
    if (!gesture.moved && Math.hypot(dx, dy) < 5) return;
    gesture.moved = true;
    if (gesture.type === "pan") {
      els.svg.classList.add("is-panning");
      state.view.x = gesture.vx + dx;
      state.view.y = gesture.vy + dy;
      render();
    } else if (gesture.type === "node" && gesture.node.depth > 0) {
      const w = toWorld(e.clientX, e.clientY);
      Object.assign(gesture.node, { x: w.x, y: w.y, fixed: true });
      reheat(0.3);
      render();
    }
  });

  const endPointer = (e) => {
    pointers.delete(e.pointerId);
    els.svg.classList.remove("is-panning");
    if (!gesture) return;
    if (gesture.type === "node" && gesture.node.depth > 0) gesture.node.fixed = false;
    if (e.type === "pointerup" && !gesture.moved) {
      if (gesture.type === "node") activate(gesture.node, gesture.info);
      else if (gesture.type === "pan") clearHighlight();
    }
    if (pointers.size === 0) gesture = null;
  };
  els.svg.addEventListener("pointerup", endPointer);
  els.svg.addEventListener("pointercancel", endPointer);

  els.svg.addEventListener("wheel", (e) => {
    e.preventDefault();
    const r = size();
    zoomBy(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top);
  }, { passive: false });

  document.querySelector(".toolbar").addEventListener("click", (e) => {
    const action = e.target.closest("button")?.dataset.action;
    if (action === "zoom-in") zoomBy(1.25);
    if (action === "zoom-out") zoomBy(0.8);
    if (action === "fit") fitView(true);
    if (action === "expand") expandAll();
    if (action === "collapse") collapseAll();
  });

  /* ================================================================
     7. Node interaction
     ================================================================ */
  // Click / Enter: theme nodes unfold or fold, end nodes open their details.
  function activate(node, wantsDetails = false) {
    if (wantsDetails || !node.children.length) openDetails(node);
    else toggle(node);
  }

  function onNodeKey(e, node) {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); activate(node); }
    else if (e.key.toLowerCase() === "i") { e.preventDefault(); openDetails(node); }
    else if (e.key === "ArrowRight" && node.children.length && !node.expanded) { e.preventDefault(); expand(node); }
    else if (e.key === "ArrowLeft") {
      e.preventDefault();
      if (node.expanded) collapse(node);
      else if (node.parent) node.parent.el?.focus();
    }
  }

  function openDetails(node) {
    const d = els.nodeDialog;
    const cat = category(node);
    state.dialogNode = node;
    $("dialogTag").textContent = node.depth === 0 ? "Start" : cat.label;
    $("dialogTag").style.color = colorOf(node);
    $("dialogTitle").textContent = node.title;
    $("dialogSummary").textContent = node.summary || "";
    const body = $("dialogBody");
    body.innerHTML = "";
    (node.body || "").split(/\n\s*\n/).filter(Boolean).forEach((para) => {
      const p = document.createElement("p");
      p.textContent = para;
      body.appendChild(p);
    });
    $("dialogPath").textContent = ancestors(node).map((n) => n.title).join("  ›  ");
    const link = $("dialogLink");
    const href = linkOf(node);
    link.hidden = !href;
    if (href) {
      link.href = href;
      link.textContent = node.linkLabel || (node.fileId ? "Open document" : "Open resource");
    }
    const exp = $("dialogExpand");
    exp.hidden = !node.children.length;
    exp.textContent = node.expanded ? "Fold sub-topics" : `Unfold ${node.children.length} sub-topics`;
    if (!d.open) d.showModal();
  }

  $("dialogExpand").addEventListener("click", () => {
    const node = state.dialogNode;
    els.nodeDialog.close();
    if (node) toggle(node);
  });
  els.nodeDialog.addEventListener("close", () => state.dialogNode?.el?.focus({ preventScroll: true }));

  /* ================================================================
     8. Highlight + reveal (used by quick links and the chatbot)
     ================================================================ */
  function applyHighlight() {
    els.nodes.querySelectorAll(".is-highlighted").forEach((el) => el.classList.remove("is-highlighted"));
    els.edges.querySelectorAll(".is-path").forEach((el) => el.classList.remove("is-path"));
    const h = state.highlighted;
    if (!h) return;
    h.el?.classList.add("is-highlighted");
    ancestors(h).forEach((n) => n.edgeEl?.classList.add("is-path"));
  }

  function clearHighlight() { state.highlighted = null; applyHighlight(); }

  function reveal(node, { open = false } = {}) {
    ancestors(node).slice(0, -1).forEach((n) => expand(n, { quiet: true }));
    state.highlighted = node;
    applyHighlight();
    // Make sure the node is in the DOM before restarting its pulse.
    if (node.el) { node.el.classList.remove("is-highlighted"); void node.el.getBBox(); node.el.classList.add("is-highlighted"); }
    announce(`Highlighted ${node.title} on the map.`);
    settleThen(() => {
      centerOn(node);
      if (open) openDetails(node);
    });
  }

  function findByTopic(topic) {
    return allNodes().find((n) => n.topic === topic) || null;
  }

  /* ================================================================
     9. Corner: quick links + legend
     ================================================================ */
  function renderQuickLinks() {
    els.quickLinks.innerHTML = "";
    els.legend.innerHTML = "";
    Object.entries(C.CATEGORIES).forEach(([key, cat]) => {
      const li = document.createElement("li");
      li.innerHTML = `<span class="swatch" aria-hidden="true"></span><span></span>`;
      li.querySelector(".swatch").style.background = cat.color;
      li.lastChild.textContent = cat.label;
      els.legend.appendChild(li);
      if (!cat.quickLink) return;
      const count = allNodes().filter((n) => n.category === key).length;
      const item = document.createElement("li");
      const btn = document.createElement("button");
      btn.innerHTML = `<span class="swatch" aria-hidden="true"></span><span class="ql-label"></span><span class="count"></span>`;
      btn.querySelector(".swatch").style.background = cat.color;
      btn.querySelector(".ql-label").textContent = cat.label;
      btn.querySelector(".count").textContent = count;
      btn.setAttribute("aria-label", `${cat.label}, ${count} for your role`);
      btn.addEventListener("click", () => openList(key));
      item.appendChild(btn);
      els.quickLinks.appendChild(item);
    });
  }

  function openList(key) {
    const cat = C.CATEGORIES[key];
    const items = allNodes().filter((n) => n.category === key);
    $("listTag").textContent = state.actor.label;
    $("listTag").style.color = cat.color;
    $("listTitle").textContent = cat.label;
    const ul = $("listItems");
    ul.innerHTML = "";
    if (!items.length) {
      ul.innerHTML = `<li class="empty">Nothing in this category for your role yet.</li>`;
    }
    items.forEach((node) => {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.innerHTML = "<strong></strong><span></span>";
      btn.querySelector("strong").textContent = node.title;
      btn.querySelector("span").textContent = node.summary || "";
      btn.addEventListener("click", () => {
        els.listDialog.close();
        reveal(node, { open: true });
      });
      li.appendChild(btn);
      ul.appendChild(li);
    });
    const all = $("listAll");
    const catUrl = safeUrl(cat.url);
    all.hidden = !catUrl;
    if (catUrl) all.href = catUrl;
    if (!els.listDialog.open) els.listDialog.showModal();
  }

  // Collapsible corner on small screens
  function setCorner(collapsed) {
    els.corner.dataset.collapsed = String(collapsed);
    els.cornerToggle.setAttribute("aria-expanded", String(!collapsed));
  }
  els.cornerToggle.addEventListener("click", () => setCorner(els.corner.dataset.collapsed !== "true"));
  setCorner(window.innerWidth <= 720);

  /* ================================================================
     10. Chatbot (decision tree)
     ================================================================ */
  let BOT = null;   // set in boot()

  function botSay(text, action) {
    const li = document.createElement("li");
    li.className = "msg msg--bot";
    li.textContent = text;
    if (action) {
      const b = document.createElement("button");
      b.className = "link-button";
      b.textContent = action.label;
      b.addEventListener("click", action.run);
      li.appendChild(document.createElement("br"));
      li.appendChild(b);
    }
    els.botLog.appendChild(li);
    els.botLog.scrollTop = els.botLog.scrollHeight;
  }

  function userSay(text) {
    const li = document.createElement("li");
    li.className = "msg msg--user";
    li.textContent = text;
    els.botLog.appendChild(li);
  }

  function setOptions(options) {
    els.botOptions.innerHTML = "";
    options.forEach((o) => {
      const b = document.createElement("button");
      b.className = `chip${o.ghost ? " chip--ghost" : ""}`;
      b.textContent = o.label;
      b.addEventListener("click", o.run);
      els.botOptions.appendChild(b);
    });
  }

  function showStep(id, say = true) {
    const step = BOT.steps[id] || BOT.steps[BOT.start];
    if (!step) return setOptions([]);
    if (say) botSay(step.text);
    const opts = step.options.map((o) => ({ label: o.label, run: () => choose(o, step) }));
    if (id !== BOT.start) opts.push({ label: "Back to start", ghost: true, run: () => { userSay("Back to start"); showStep(BOT.start); } });
    setOptions(opts);
  }

  function choose(option, step) {
    userSay(option.label);
    if (option.next) return showStep(option.next);
    step = step || {};

    if (option.category) {
      const cat = C.CATEGORIES[option.category];
      if (!cat) return showStep(BOT.start);
      botSay(`Here are the ${cat.label.toLowerCase()} for ${state.actor.label.toLowerCase()}s. Pick one to see it on the map.`);
      openList(option.category);
      return afterAnswer();
    }

    let node = findByTopic(option.topic);
    if (!node) {
      node = findByTopic(step.fallbackTopic) || state.root;
      botSay(`There's no specific node on that for your role, so I've highlighted the closest theme: “${node.title}”.`,
        { label: "Read details", run: () => openDetails(node) });
    } else {
      botSay(`I've highlighted “${node.title}” on the map. ${node.summary || ""}`,
        { label: "Read details", run: () => openDetails(node) });
    }
    reveal(node);
    afterAnswer();
  }

  function afterAnswer() {
    setOptions([
      { label: "Find something else", run: () => { userSay("Find something else"); showStep(BOT.start); } },
      { label: "Change my role", ghost: true, run: () => { closeBot(); showActorScreen(); } }
    ]);
  }

  function botReset() {
    els.botLog.innerHTML = "";
    botSay(BOT.greeting);
    showStep(BOT.start, false);
  }

  function openBot() {
    els.botPanel.hidden = false;
    els.botLauncher.setAttribute("aria-expanded", "true");
    els.botOptions.querySelector("button")?.focus();
  }
  function closeBot() {
    els.botPanel.hidden = true;
    els.botLauncher.setAttribute("aria-expanded", "false");
    els.botLauncher.focus();
  }
  els.botLauncher.addEventListener("click", () => (els.botPanel.hidden ? openBot() : closeBot()));
  els.botClose.addEventListener("click", closeBot);
  els.botPanel.addEventListener("keydown", (e) => { if (e.key === "Escape") closeBot(); });

  /* ================================================================
     Start
     ================================================================ */
  window.addEventListener("resize", () => { if (state.root) render(); });

  async function loadContent() {
    // ?preview shows the unsaved changes from the admin area (same browser only).
    if (new URLSearchParams(location.search).has("preview")) {
      try {
        const draft = JSON.parse(localStorage.getItem("connects.preview") || "null");
        if (draft && draft.ACTORS) return draft;
      } catch (_) { /* fall through */ }
    }
    try {
      const res = await fetch("api.php?action=content", { cache: "no-cache" });
      if (res.ok) {
        const data = await res.json();
        if (data && Array.isArray(data.ACTORS) && data.ACTORS.length) return data;
      }
    } catch (_) { /* no server: use the bundled copy */ }
    return window.CONNECTS_CONTENT;
  }

  function applyTexts() {
    const t = C.TEXTS || {};
    const eyebrow = document.querySelector("#actorScreen .eyebrow");
    if (t.eyebrow) eyebrow.lastChild.textContent = t.eyebrow;
    if (t.question) $("actorHeading").textContent = t.question;
    if (t.lead) document.querySelector(".actor-screen__lead").textContent = t.lead;
  }

  (async function boot() {
    C = await loadContent();
    if (!C) {
      $("actorHeading").textContent = "The content could not be loaded.";
      return;
    }
    BOT = C.BOT;
    applyTexts();
    showActorScreen();
  })();
})();
