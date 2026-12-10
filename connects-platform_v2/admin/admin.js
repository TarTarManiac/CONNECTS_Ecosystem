/* =====================================================================
   CONNECTS admin: editor for the knowledge platform
   Works on a copy of the content in memory. "Publish changes" sends it
   to api.php, which stores it as a new version.
   ===================================================================== */
(() => {
  "use strict";

  const API = "../api.php";
  const PREVIEW_KEY = "connects.preview";
  const $ = (sel) => document.querySelector(sel);

  let csrf = "";
  let me = null;
  let content = null;       // the full content object being edited
  let files = [];           // uploaded documents
  let dirty = false;
  let tab = "maps";
  let roleId = null;        // role whose map is open
  let selectedId = null;    // selected node in the map editor
  const collapsed = new Set();
  const lastLabel = new WeakMap();   // role -> name before the current edit
  const linkModes = new WeakMap();   // node -> link mode picked in the form
  let fieldSeq = 0;

  /* ================================================================
     Small helpers
     ================================================================ */
  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v === null || v === undefined || v === false) continue;
      if (k === "class") el.className = v;
      else if (k === "style") Object.assign(el.style, v);
      else if (k.startsWith("on")) el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === "value") el.value = v;
      else if (k === "checked" || k === "selected" || k === "disabled") el[k] = !!v;
      else el.setAttribute(k, v === true ? "" : v);
    }
    kids.flat(Infinity).forEach((c) => {
      if (c === null || c === undefined || c === false) return;
      el.append(c.nodeType ? c : document.createTextNode(String(c)));
    });
    return el;
  }

  function uid(prefix = "n") {
    const a = new Uint32Array(2);
    crypto.getRandomValues(a);
    return prefix + a[0].toString(36) + a[1].toString(36).slice(0, 3);
  }

  function slug(text) {
    return (text || "role").toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "")
      .trim().replace(/[\s_]+/g, "-").slice(0, 40) || "role";
  }

  function toast(msg, type = "ok") {
    const t = $("#toast");
    t.textContent = msg;
    t.className = `toast toast--${type}`;
    t.hidden = false;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => (t.hidden = true), type === "error" ? 7000 : 3500);
  }

  const bytes = (n) => (n > 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB");
  const when = (iso) => new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
  const fileUrl = (id) => `${API}?action=file&id=${encodeURIComponent(id)}`;
  const isWebLink = (v) => /^(https?:\/\/|mailto:)/i.test((v || "").trim());

  async function api(action, { method = "GET", body, form } = {}) {
    const opts = { method, credentials: "same-origin", headers: {} };
    if (method === "POST") opts.headers["X-CSRF-Token"] = csrf;
    if (body !== undefined) { opts.headers["Content-Type"] = "application/json"; opts.body = JSON.stringify(body); }
    if (form) opts.body = form;
    let res;
    try { res = await fetch(`${API}?action=${action}`, opts); }
    catch (_) { throw new Error("Can't reach the server. Check your internet connection."); }
    let data;
    try { data = await res.json(); }
    catch (_) { throw new Error("The server did not answer as expected. Is PHP enabled on this host?"); }
    if (res.status === 401 && !["login", "changePassword"].includes(action)) {
      showAuth("login", "Your session ended. Log in again; your unsaved changes are kept.");
    }
    if (!res.ok) throw new Error((data && data.error) || `Error ${res.status}`);
    return data;
  }

  /* ================================================================
     Content model helpers
     ================================================================ */
  function normalize(c) {
    c.TEXTS = c.TEXTS || {};
    c.ACTORS = c.ACTORS || [];
    c.MAPS = c.MAPS || {};
    c.CATEGORIES = c.CATEGORIES || {};
    if (!c.CATEGORIES.hub) c.CATEGORIES = { hub: { label: "Theme", color: "#9aa7bd" }, ...c.CATEGORIES };
    c.BOT = c.BOT || {};
    c.BOT.steps = c.BOT.steps || {};
    if (!c.BOT.start || !c.BOT.steps[c.BOT.start]) {
      const first = Object.keys(c.BOT.steps)[0];
      if (first) c.BOT.start = first;
      else { c.BOT.start = "start"; c.BOT.steps.start = { text: "What are you looking for?", options: [] }; }
    }
    const seen = new Set();
    const walk = (n) => {
      if (!n.id || seen.has(n.id)) n.id = uid();
      seen.add(n.id);
      n.children = n.children || [];
      n.children.forEach(walk);
    };
    c.ACTORS.forEach((a) => {
      if (!c.MAPS[a.id]) c.MAPS[a.id] = { title: a.label, children: [] };
      walk(c.MAPS[a.id]);
    });
    return c;
  }

  function find(root, id, parent = null) {
    if (root.id === id) return { node: root, parent };
    for (const child of root.children || []) {
      const hit = find(child, id, root);
      if (hit) return hit;
    }
    return null;
  }
  const countNodes = (n) => 1 + (n.children || []).reduce((s, c) => s + countNodes(c), 0);
  const isInside = (ancestor, id) => !!find(ancestor, id);
  const eachNode = (fn) => content.ACTORS.forEach((a) => {
    const walk = (n, depth) => { fn(n, a, depth); (n.children || []).forEach((c) => walk(c, depth + 1)); };
    if (content.MAPS[a.id]) walk(content.MAPS[a.id], 0);
  });

  function allTags() {
    const tags = new Map();   // tag -> Set of role labels
    eachNode((n, a) => {
      if (!n.topic) return;
      if (!tags.has(n.topic)) tags.set(n.topic, new Set());
      tags.get(n.topic).add(a.label);
    });
    return tags;
  }

  function cloneWithNewIds(node) {
    const copy = JSON.parse(JSON.stringify(node));
    const walk = (n) => { n.id = uid(); (n.children || []).forEach(walk); };
    walk(copy);
    return copy;
  }

  const catColor = (n, depth) => (depth === 0 ? "#2ec4b6" : (content.CATEGORIES[n.category || "hub"] || content.CATEGORIES.hub).color);

  /* ================================================================
     Saving state
     ================================================================ */
  function changed(rerender = false) {
    dirty = true;
    $("#saveStatus").textContent = "Unsaved changes";
    $("#saveStatus").classList.add("is-dirty");
    $("#saveBtn").disabled = false;
    clearTimeout(changed.timer);
    changed.timer = setTimeout(storePreview, 400);
    if (rerender) render();
  }

  function storePreview() {
    try { localStorage.setItem(PREVIEW_KEY, JSON.stringify(content)); } catch (_) { /* storage full or blocked */ }
  }

  function markSaved() {
    dirty = false;
    $("#saveStatus").textContent = "All changes published";
    $("#saveStatus").classList.remove("is-dirty");
    $("#saveBtn").disabled = true;
  }

  async function publish() {
    const problem = checkContent();
    if (problem) return toast(problem, "error");
    $("#saveBtn").disabled = true;
    $("#saveStatus").textContent = "Publishing…";
    try {
      await api("save", { method: "POST", body: { content } });
      markSaved();
      toast("Published. Visitors now see your changes.");
      if (tab === "history") render();
    } catch (e) {
      $("#saveBtn").disabled = false;
      $("#saveStatus").textContent = "Unsaved changes";
      toast(e.message, "error");
    }
  }

  // Catch the common mistakes before the server does, with friendlier wording.
  function checkContent() {
    if (!content.ACTORS.length) return "Add at least one role before publishing.";
    for (const a of content.ACTORS) if (!a.label || !a.label.trim()) return "One of the roles has no name.";
    let bad = null;
    eachNode((n, a) => {
      if (!bad && !(n.title || "").trim()) bad = `A topic in the “${a.label}” map has no title.`;
      if (!bad && n.link && !isWebLink(n.link)) bad = `The link on “${n.title}” (${a.label}) must start with https://`;
    });
    if (bad) return bad;
    for (const [, cat] of Object.entries(content.CATEGORIES)) {
      if (cat.url && !isWebLink(cat.url)) return `The “See all” link for ${cat.label} must start with https://`;
    }
    return null;
  }

  window.addEventListener("beforeunload", (e) => { if (dirty) { e.preventDefault(); e.returnValue = ""; } });
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s" && content) { e.preventDefault(); if (dirty) publish(); }
  });

  /* ================================================================
     Form controls bound to the content
     ================================================================ */
  function bind(obj, key, { multiline = false, rows = 4, placeholder, type = "text", onInput } = {}) {
    const el = multiline ? h("textarea", { rows, placeholder }) : h("input", { type, placeholder });
    el.value = obj[key] ?? "";
    el.addEventListener("input", () => {
      if (el.value === "" && key !== "title" && key !== "label" && key !== "text") delete obj[key];
      else obj[key] = el.value;
      changed();
      if (onInput) onInput(el.value, el);
    });
    return el;
  }

  function field(label, control, hint) {
    const id = `f${++fieldSeq}`;
    control.id = id;
    const hintEl = hint ? h("p", { class: "hint", id: `${id}-hint` }, hint) : null;
    if (hintEl) control.setAttribute("aria-describedby", hintEl.id);
    return h("div", { class: "field" }, h("label", { for: id }, label), control, hintEl);
  }

  function select(options, value, onChange, props = {}) {
    const el = h("select", props, options.map(([v, label]) => h("option", { value: v, selected: v === value }, label)));
    el.addEventListener("change", () => onChange(el.value));
    return el;
  }

  // Drag-and-drop reordering for a simple list (roles, chatbot answers, categories).
  function sortable(listEl, arr, onMoved) {
    let from = null;
    [...listEl.children].forEach((row, i) => {
      // Only a drag that starts on the grip handle moves the row, so text in the fields stays selectable.
      let armed = false;
      row.addEventListener("pointerdown", (e) => { armed = !!e.target.closest(".grip"); row.draggable = armed; });
      row.addEventListener("dragstart", (e) => {
        if (!armed || e.target !== row) { if (e.target === row) e.preventDefault(); return; }
        e.stopPropagation();
        from = i;
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", String(i));
        row.classList.add("is-dragging");
      });
      row.addEventListener("dragend", (e) => { e.stopPropagation(); from = null; armed = false; row.draggable = false; row.classList.remove("is-dragging"); clearMarks(listEl); });
      row.addEventListener("dragover", (e) => {
        if (from === null) return;
        e.preventDefault();
        clearMarks(listEl);
        const r = row.getBoundingClientRect();
        row.classList.add(e.clientY < r.top + r.height / 2 ? "drop-before" : "drop-after");
      });
      row.addEventListener("drop", (e) => {
        e.preventDefault();
        if (from === null) return;
        const r = row.getBoundingClientRect();
        let to = e.clientY < r.top + r.height / 2 ? i : i + 1;
        if (from < to) to--;
        const [item] = arr.splice(from, 1);
        arr.splice(to, 0, item);
        from = null;
        onMoved();
      });
    });
  }
  const clearMarks = (root) => root.querySelectorAll(".drop-before,.drop-after,.drop-inside").forEach((el) => el.classList.remove("drop-before", "drop-after", "drop-inside"));

  function moveButtons(arr, i, onMoved, what) {
    return h("span", { class: "move-btns" },
      h("button", { class: "icon-btn", type: "button", title: "Move up", "aria-label": `Move ${what} up`, disabled: i === 0,
        onClick: () => { [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]]; onMoved(); } }, "↑"),
      h("button", { class: "icon-btn", type: "button", title: "Move down", "aria-label": `Move ${what} down`, disabled: i === arr.length - 1,
        onClick: () => { [arr[i + 1], arr[i]] = [arr[i], arr[i + 1]]; onMoved(); } }, "↓"));
  }

  const grip = () => h("span", { class: "grip", title: "Drag to move", "aria-hidden": "true" }, "⠿");

  /* ================================================================
     Rendering
     ================================================================ */
  function render() {
    const main = $("#main");
    const scroll = render.lastTab === tab ? main.scrollTop : 0;   // keep position within a tab
    render.lastTab = tab;
    main.innerHTML = "";
    document.querySelectorAll(".sidenav button").forEach((b) => b.setAttribute("aria-current", b.dataset.tab === tab ? "page" : "false"));
    ({ maps: renderMaps, roles: renderRoles, bot: renderBot, categories: renderCategories,
       files: renderFiles, admins: renderAdmins, history: renderHistory })[tab](main);
    main.scrollTop = scroll;
  }

  function pageHead(title, text) {
    return h("div", { class: "page-head" }, h("h1", null, title), text ? h("p", { class: "muted" }, text) : null);
  }

  /* ---------------------------------------------------------------- */
  /* Mind maps                                                         */
  /* ---------------------------------------------------------------- */
  let dragId = null;

  function renderMaps(main) {
    if (!content.ACTORS.length) {
      main.append(pageHead("Mind maps"), h("p", { class: "empty" }, "There are no roles yet. Add one under “Opening question & roles”."));
      return;
    }
    if (!roleId || !content.MAPS[roleId]) roleId = content.ACTORS[0].id;
    const root = content.MAPS[roleId];
    if (!selectedId || !find(root, selectedId)) selectedId = root.id;

    main.append(
      pageHead("Mind maps", "Each role has its own map. Drag a topic onto another topic to put it inside, or drop it just above or below a topic to change the order. Click a topic to edit it."),
      h("div", { class: "pills", role: "group", "aria-label": "Role" },
        content.ACTORS.map((a) => h("button", {
          class: "pill" + (a.id === roleId ? " is-active" : ""), "aria-pressed": String(a.id === roleId),
          onClick: () => { roleId = a.id; selectedId = null; render(); }
        }, a.label))),
      h("div", { class: "map-editor" },
        h("section", { class: "card tree-card", "aria-label": "Topics" },
          h("div", { class: "card__head" },
            h("h2", null, `${countNodes(root) - 1} topics`),
            h("span", { class: "card__tools" },
              h("button", { class: "btn btn--small btn--ghost", onClick: () => { collapsed.clear(); render(); } }, "Show all"),
              h("button", { class: "btn btn--small btn--ghost", onClick: () => { const w = (n) => { if (n.children.length && n !== root) collapsed.add(n.id); n.children.forEach(w); }; w(root); render(); } }, "Fold all"))),
          renderTree(root)),
        renderNodeForm(root)));
  }

  function renderTree(root) {
    const tree = h("ul", { class: "tree", role: "tree", "aria-label": "Topics of this map" });
    const row = (node, depth) => {
      const kids = node.children.length;
      const isCollapsed = collapsed.has(node.id);
      const selected = node.id === selectedId;
      const li = h("li", { role: "treeitem", "aria-selected": String(selected), "aria-expanded": kids ? String(!isCollapsed) : null });
      const r = h("div", { class: "tree-row" + (selected ? " is-selected" : "") + (depth === 0 ? " is-root" : ""), style: { paddingLeft: `${depth * 22 + 6}px` }, "data-id": node.id, draggable: depth > 0 ? "true" : null },
        kids ? h("button", { class: "twisty", type: "button", "aria-label": isCollapsed ? `Show ${kids} sub-topics` : "Hide sub-topics",
          onClick: () => { isCollapsed ? collapsed.delete(node.id) : collapsed.add(node.id); render(); } }, isCollapsed ? "▸" : "▾")
          : h("span", { class: "twisty" }),
        depth > 0 ? grip() : null,
        h("span", { class: "dot", style: { background: catColor(node, depth) } }),
        h("button", { class: "tree-title", type: "button", onClick: () => { selectedId = node.id; render(); } }, node.title || "(no title)"),
        (node.link || node.fileId) ? h("span", { class: "tag-link", title: node.fileId ? "Has a document" : "Has a web link" }, node.fileId ? "doc" : "link") : null,
        isCollapsed && kids ? h("span", { class: "count" }, kids) : null,
        h("button", { class: "row-add", type: "button", title: "Add a sub-topic", "aria-label": `Add a sub-topic to ${node.title}`, onClick: () => addChild(node) }, "+"));
      if (depth > 0) {
        r.addEventListener("dragstart", (e) => { dragId = node.id; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", node.id); r.classList.add("is-dragging"); });
        r.addEventListener("dragend", () => { dragId = null; r.classList.remove("is-dragging"); clearMarks(tree); });
      }
      const pos = (e) => {
        if (depth === 0) return "inside";
        const b = r.getBoundingClientRect();
        const y = (e.clientY - b.top) / b.height;
        return y < 0.3 ? "before" : y > 0.7 ? "after" : "inside";
      };
      const allowed = () => {
        if (!dragId || dragId === node.id) return false;
        const dragged = find(root, dragId);
        return dragged && !isInside(dragged.node, node.id);
      };
      r.addEventListener("dragover", (e) => {
        if (!allowed()) return;
        e.preventDefault();
        clearMarks(tree);
        r.classList.add(`drop-${pos(e)}`);
      });
      r.addEventListener("dragleave", () => r.classList.remove("drop-before", "drop-after", "drop-inside"));
      r.addEventListener("drop", (e) => {
        e.preventDefault();
        if (!allowed()) return;
        moveNode(root, dragId, node.id, pos(e));
      });
      li.append(r);
      if (kids && !isCollapsed) li.append(h("ul", { role: "group" }, node.children.map((c) => row(c, depth + 1))));
      return li;
    };
    tree.append(row(root, 0));
    return tree;
  }

  function moveNode(root, id, targetId, where) {
    const src = find(root, id);
    src.parent.children.splice(src.parent.children.indexOf(src.node), 1);
    const tgt = find(root, targetId);
    if (where === "inside") {
      tgt.node.children.push(src.node);
      collapsed.delete(tgt.node.id);
    } else {
      const list = tgt.parent.children;
      list.splice(list.indexOf(tgt.node) + (where === "after" ? 1 : 0), 0, src.node);
    }
    selectedId = id;
    changed(true);
    toast(`Moved “${src.node.title}”.`);
  }

  function addChild(parent) {
    const node = { id: uid(), title: "New topic", category: "resource", children: [] };
    parent.children.push(node);
    collapsed.delete(parent.id);
    selectedId = node.id;
    changed(true);
    requestAnimationFrame(() => { const t = document.querySelector(".node-form input"); if (t) { t.focus(); t.select(); } });
  }

  function renderNodeForm(root) {
    const { node, parent } = find(root, selectedId);
    const isRoot = node === root;
    const updateTitle = (v) => {
      const t = document.querySelector(`.tree-row[data-id="${node.id}"] .tree-title`);
      if (t) t.textContent = v || "(no title)";
    };

    const form = h("section", { class: "card node-form", "aria-label": "Edit topic" },
      h("div", { class: "card__head" }, h("h2", null, isRoot ? "Centre dot of this map" : "Edit topic"),
        isRoot ? null : h("span", { class: "crumbs" }, pathTo(root, node.id).slice(0, -1).map((n) => n.title).join(" › "))),
      isRoot ? h("p", { class: "hint" }, "This is the first dot visitors see. Its text is shown when they open it.") : null,
      field("Title", bind(node, "title", { onInput: updateTitle })),
      isRoot ? null : field("Type", select(
        Object.entries(content.CATEGORIES).map(([k, c]) => [k, c.label]), node.category || "hub",
        (v) => { node.category = v; changed(true); }),
        "Sets the colour of the dot and in which quick-link list it appears."),
      field("Short summary", bind(node, "summary", { placeholder: "One line under the title" })),
      field("Information", bind(node, "body", { multiline: true, rows: 6, placeholder: "The text in the pop-up. Leave an empty line between paragraphs." })),
      renderLinkFields(node),
      field("Chatbot tag", (() => {
        const input = bind(node, "topic", { placeholder: "for example: ethics" });
        input.setAttribute("list", "tagList");
        return input;
      })(), "Optional. Chatbot answers that point to this tag will open this topic."),
      h("datalist", { id: "tagList" }, [...allTags().keys()].map((t) => h("option", { value: t }))),

      h("div", { class: "actions" },
        h("button", { class: "btn", type: "button", onClick: () => addChild(node) }, "+ Add sub-topic"),
        isRoot ? null : h("button", { class: "btn", type: "button", onClick: () => {
          const copy = cloneWithNewIds(node);
          copy.title += " (copy)";
          parent.children.splice(parent.children.indexOf(node) + 1, 0, copy);
          selectedId = copy.id;
          changed(true);
        } }, "Duplicate"),
        isRoot ? null : h("button", { class: "btn btn--danger", type: "button", onClick: () => {
          const n = countNodes(node) - 1;
          if (!confirm(`Delete “${node.title}”${n ? ` and its ${n} sub-topic${n > 1 ? "s" : ""}` : ""}?`)) return;
          parent.children.splice(parent.children.indexOf(node), 1);
          selectedId = parent.id;
          changed(true);
          toast("Deleted. Use History to undo after publishing, or reload to discard unsaved changes.");
        } }, "Delete")),

      isRoot ? null : h("details", { class: "more" },
        h("summary", null, "Move or copy without dragging"),
        h("div", { class: "actions" },
          h("button", { class: "btn btn--small", type: "button", disabled: parent.children[0] === node, onClick: () => shift(parent, node, -1) }, "↑ Up"),
          h("button", { class: "btn btn--small", type: "button", disabled: parent.children[parent.children.length - 1] === node, onClick: () => shift(parent, node, 1) }, "↓ Down"),
          h("button", { class: "btn btn--small", type: "button", disabled: parent === root, onClick: () => outdent(root, parent, node) }, "← Out one level"),
          h("button", { class: "btn btn--small", type: "button", disabled: parent.children[0] === node, onClick: () => indent(parent, node) }, "→ Into the topic above")),
        content.ACTORS.length > 1 ? (() => {
          const others = content.ACTORS.filter((a) => a.id !== roleId);
          const sel = select(others.map((a) => [a.id, a.label]), others[0].id, () => {});
          return h("div", { class: "inline-form" },
            h("label", { for: "copyTarget" }, "Copy this topic (and its sub-topics) to"),
            Object.assign(sel, { id: "copyTarget" }),
            h("button", { class: "btn btn--small", type: "button", onClick: () => {
              content.MAPS[sel.value].children.push(cloneWithNewIds(node));
              changed();
              toast(`Copied to ${content.ACTORS.find((a) => a.id === sel.value).label}.`);
            } }, "Copy"));
        })() : null));
    return form;
  }

  function pathTo(root, id) {
    const out = [];
    const walk = (n) => { out.push(n); if (n.id === id) return true; for (const c of n.children) if (walk(c)) return true; out.pop(); return false; };
    walk(root);
    return out;
  }
  function shift(parent, node, dir) {
    const list = parent.children, i = list.indexOf(node);
    [list[i], list[i + dir]] = [list[i + dir], list[i]];
    changed(true);
  }
  function outdent(root, parent, node) {
    const grand = find(root, parent.id).parent;
    parent.children.splice(parent.children.indexOf(node), 1);
    grand.children.splice(grand.children.indexOf(parent) + 1, 0, node);
    changed(true);
  }
  function indent(parent, node) {
    const i = parent.children.indexOf(node);
    const above = parent.children[i - 1];
    parent.children.splice(i, 1);
    above.children.push(node);
    collapsed.delete(above.id);
    changed(true);
  }

  function renderLinkFields(node) {
    const mode = linkModes.get(node) || (node.fileId ? "file" : node.link ? "web" : "none");
    const setMode = (m) => {
      linkModes.set(node, m);
      if (m === "none") { delete node.link; delete node.fileId; }
      if (m === "web") { delete node.fileId; node.link = node.link || "https://"; }
      if (m === "file") { delete node.link; if (!node.fileId) delete node.fileId; }
      changed(true);
    };
    const radios = h("div", { class: "segmented", role: "radiogroup", "aria-label": "Link" },
      [["none", "No link"], ["web", "Website"], ["file", "Document"]].map(([v, label]) =>
        h("label", { class: mode === v ? "is-active" : "" },
          h("input", { type: "radio", name: "linkmode", value: v, checked: mode === v, onChange: () => setMode(v) }), label)));

    const box = h("fieldset", { class: "linkbox" }, h("legend", null, "Link to the resource"), radios);

    if (mode === "web") {
      const status = h("p", { class: "hint" });
      const check = (v) => {
        const ok = isWebLink(v);
        status.textContent = ok ? "" : "Start the address with https://";
        status.classList.toggle("error", !ok);
      };
      const input = bind(node, "link", { type: "url", placeholder: "https://…", onInput: check });
      box.append(field("Web address", input), status);
      check(node.link);
    }
    if (mode === "file") {
      const fileSel = select([["", files.length ? "Choose a document…" : "No documents uploaded yet"], ...files.map((f) => [f.id, f.original_name])],
        node.fileId || "", (v) => { if (v) node.fileId = v; else delete node.fileId; changed(true); });
      const picker = h("input", { type: "file", class: "visually-hidden", accept: ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.odt,.ods,.odp,.txt,.csv,.png,.jpg,.jpeg,.webp",
        onChange: async (e) => {
          const f = e.target.files[0];
          if (!f) return;
          const up = await upload(f);
          if (up) { node.fileId = up.id; changed(true); }
        } });
      box.append(field("Document", fileSel),
        h("div", { class: "actions" },
          h("button", { class: "btn btn--small", type: "button", onClick: () => picker.click() }, "Upload a new document"), picker,
          node.fileId ? h("a", { class: "btn btn--small btn--ghost", href: fileUrl(node.fileId), target: "_blank", rel: "noopener" }, "Open") : null));
    }
    if (mode !== "none") {
      box.append(field("Button text", bind(node, "linkLabel", { placeholder: mode === "file" ? "Open document" : "Open resource" })));
    }
    return box;
  }

  /* ---------------------------------------------------------------- */
  /* Opening question & roles                                          */
  /* ---------------------------------------------------------------- */
  function renderRoles(main) {
    const t = content.TEXTS;
    const list = h("ol", { class: "sortable" });
    content.ACTORS.forEach((a, i) => {
      list.append(h("li", { class: "card sort-row" },
        h("div", { class: "sort-row__head" }, grip(), h("strong", null, `Option ${i + 1}`),
          moveButtons(content.ACTORS, i, () => changed(true), a.label),
          h("button", { class: "btn btn--small btn--danger", type: "button", onClick: () => {
            if (!confirm(`Delete the role “${a.label}” and its whole mind map (${countNodes(content.MAPS[a.id]) - 1} topics)?`)) return;
            content.ACTORS.splice(i, 1);
            delete content.MAPS[a.id];
            changed(true);
          } }, "Delete")),
        h("div", { class: "grid-2" },
          field("Name", bind(a, "label", { onInput: (v) => {
            // keep the centre dot in sync while it still has the old name
            const root = content.MAPS[a.id];
            if (root && root.title === lastLabel.get(a)) root.title = v;
            lastLabel.set(a, v);
          } })),
          field("Description", bind(a, "description", { multiline: true, rows: 2 })))));
      lastLabel.set(a, a.label);
    });
    sortable(list, content.ACTORS, () => changed(true));

    const newName = h("input", { placeholder: "for example: Student" });
    main.append(
      pageHead("Opening question & roles", "This is the full-screen question visitors see first. Every role gets its own mind map."),
      h("section", { class: "card" }, h("h2", null, "Question text"),
        field("Small heading", bind(t, "eyebrow", { placeholder: "CONNECTS knowledge platform" })),
        field("Question", bind(t, "question", { placeholder: "Which role do you identify with?" })),
        field("Explanation", bind(t, "lead", { multiline: true, rows: 2 }))),
      h("h2", { class: "section-title" }, "Roles (drag to reorder)"),
      list,
      h("form", { class: "card inline-form", onSubmit: (e) => {
        e.preventDefault();
        const label = newName.value.trim();
        if (!label) return newName.focus();
        let id = slug(label), n = 2;
        while (content.MAPS[id] || content.ACTORS.some((a) => a.id === id)) id = `${slug(label)}-${n++}`;
        content.ACTORS.push({ id, label, description: "" });
        content.MAPS[id] = { id: uid(), title: label, summary: "", body: "", children: [] };
        changed(true);
        toast(`Added “${label}”. Its mind map is empty: open Mind maps to fill it.`);
      } },
        h("label", { for: "newRole" }, "Add a role"), Object.assign(newName, { id: "newRole" }),
        h("button", { class: "btn btn--primary", type: "submit" }, "Add role")));
  }

  /* ---------------------------------------------------------------- */
  /* Chatbot                                                           */
  /* ---------------------------------------------------------------- */
  function renderBot(main) {
    const bot = content.BOT;
    const steps = bot.steps;
    const stepIds = Object.keys(steps);
    const stepName = (id) => (steps[id].text || "(empty question)").slice(0, 60);
    const tags = allTags();
    const roles = content.ACTORS.length;
    const tagOptions = [["", "Choose a tag…"], ...[...tags.entries()].map(([t, set]) => [t, `${t}  (${set.size} of ${roles} roles)`])];
    const catOptions = Object.entries(content.CATEGORIES).filter(([, c]) => c.quickLink).map(([k, c]) => [k, c.label]);

    // which questions can be reached
    const reached = new Set([bot.start]);
    stepIds.forEach((id) => steps[id].options.forEach((o) => o.next && reached.add(o.next)));

    main.append(
      pageHead("Chatbot", "The chatbot asks questions with fixed answers. Each answer leads to another question, opens a topic on the map (by its chatbot tag), or opens a quick-link list."),
      h("section", { class: "card" },
        field("Greeting", bind(bot, "greeting", { multiline: true, rows: 2 })),
        field("First question", select(stepIds.map((id) => [id, stepName(id)]), bot.start, (v) => { bot.start = v; changed(true); }))));

    stepIds.forEach((id) => {
      const step = steps[id];
      const options = h("ol", { class: "sortable answers" });
      step.options.forEach((o, i) => {
        const kind = o.next ? "next" : o.category ? "category" : "topic";
        const setKind = (k) => {
          delete o.next; delete o.topic; delete o.category;
          if (k === "next") o.next = stepIds.find((s) => s !== id) || id;
          if (k === "topic") o.topic = [...tags.keys()][0] || "";
          if (k === "category") o.category = (catOptions[0] || [""])[0];
          changed(true);
        };
        let target;
        if (kind === "next") target = select(stepIds.filter((s) => s !== id).map((s) => [s, stepName(s)]), o.next, (v) => { o.next = v; changed(true); }, { "aria-label": "Go to question" });
        if (kind === "topic") {
          target = select(tagOptions, o.topic || "", (v) => { o.topic = v; changed(true); }, { "aria-label": "Topic tag" });
        }
        if (kind === "category") target = select(catOptions, o.category, (v) => { o.category = v; changed(true); }, { "aria-label": "Quick-link list" });
        const missing = kind === "topic" && o.topic && tags.has(o.topic) && tags.get(o.topic).size < roles
          ? h("p", { class: "hint" }, `Not every role has a topic with this tag. Those roles get the fallback below.`) : null;
        options.append(h("li", { class: "sort-row answer" },
          grip(),
          h("div", { class: "answer__fields" },
            h("input", { value: o.label, "aria-label": "Answer text", placeholder: "Answer text", onInput: (e) => { o.label = e.target.value; changed(); } }),
            h("div", { class: "answer__action" },
              select([["next", "Ask another question"], ["topic", "Show a topic on the map"], ["category", "Open a quick-link list"]], kind, setKind, { "aria-label": "What happens" }),
              target),
            missing),
          moveButtons(step.options, i, () => changed(true), "answer"),
          h("button", { class: "icon-btn danger", type: "button", title: "Delete answer", "aria-label": `Delete answer ${o.label}`, onClick: () => { step.options.splice(i, 1); changed(true); } }, "×")));
      });
      sortable(options, step.options, () => changed(true));

      main.append(h("section", { class: "card bot-step" + (reached.has(id) ? "" : " is-orphan") },
        h("div", { class: "card__head" },
          h("h2", null, id === bot.start ? "First question" : "Question"),
          reached.has(id) ? null : h("span", { class: "warn" }, "No answer leads here yet"),
          id === bot.start ? null : h("button", { class: "btn btn--small btn--danger", type: "button", onClick: () => {
            const users = stepIds.filter((s) => steps[s].options.some((o) => o.next === id));
            if (!confirm(users.length ? `Answers in ${users.length} other question(s) lead here. Delete anyway? Those answers will go back to the first question.` : "Delete this question?")) return;
            users.forEach((s) => steps[s].options.forEach((o) => { if (o.next === id) o.next = bot.start; }));
            delete steps[id];
            changed(true);
          } }, "Delete question")),
        field("Question", bind(step, "text")),
        h("h3", null, "Answers"),
        options,
        h("button", { class: "btn btn--small", type: "button", onClick: () => { step.options.push({ label: "New answer", topic: [...tags.keys()][0] || "" }); changed(true); } }, "+ Add answer"),
        field("If a role has no topic with the chosen tag, show",
          select([["", "The centre dot"], ...tagOptions.slice(1)], step.fallbackTopic || "", (v) => { if (v) step.fallbackTopic = v; else delete step.fallbackTopic; changed(); }))));
    });

    main.append(h("button", { class: "btn btn--primary", type: "button", onClick: () => {
      const id = uid("q");
      steps[id] = { text: "New question", options: [] };
      changed(true);
      toast("Question added at the bottom. Link an answer to it so visitors can reach it.");
    } }, "+ Add question"));
  }

  /* ---------------------------------------------------------------- */
  /* Categories / quick links                                          */
  /* ---------------------------------------------------------------- */
  function renderCategories(main) {
    const entries = Object.entries(content.CATEGORIES);
    const usage = {};
    eachNode((n, a, depth) => { if (depth) usage[n.category || "hub"] = (usage[n.category || "hub"] || 0) + 1; });
    const rebuild = (list) => { content.CATEGORIES = Object.fromEntries(list); changed(true); };

    const list = h("ol", { class: "sortable" });
    entries.forEach(([key, cat], i) => {
      list.append(h("li", { class: "card sort-row cat-row" },
        grip(),
        h("input", { type: "color", value: cat.color, "aria-label": `Colour for ${cat.label}`, onInput: (e) => { cat.color = e.target.value; changed(); } }),
        h("div", { class: "cat-row__fields" },
          field("Name", bind(cat, "label")),
          key === "hub" ? h("p", { class: "hint" }, "Used for theme dots that group other topics. Not shown as a quick link.") :
            h("div", null,
              h("label", { class: "check" }, h("input", { type: "checkbox", checked: !!cat.quickLink, onChange: (e) => { if (e.target.checked) cat.quickLink = true; else delete cat.quickLink; changed(); } }), " Show in the quick links (top left)"),
              field("“See all” link", bind(cat, "url", { type: "url", placeholder: "https://connects-research.nl/…" })))),
        h("span", { class: "muted small" }, `${usage[key] || 0} topics`),
        key === "hub" ? null : h("button", { class: "icon-btn danger", type: "button", title: "Delete", "aria-label": `Delete ${cat.label}`, onClick: () => {
          if (usage[key] && !confirm(`${usage[key]} topics use “${cat.label}”. They will become themes. Delete?`)) return;
          eachNode((n) => { if (n.category === key) n.category = "hub"; });
          entries.splice(i, 1);
          rebuild(entries);
        } }, "×")));
    });
    sortable(list, entries, () => rebuild(entries));

    main.append(
      pageHead("Quick links & colours", "Every topic has a type. Types marked as quick links appear in the top-left corner and list all topics of that type for the chosen role. Drag to change the order."),
      list,
      h("button", { class: "btn btn--primary", type: "button", onClick: () => {
        content.CATEGORIES[uid("c")] = { label: "New type", color: "#5aa9e6", quickLink: true };
        changed(true);
      } }, "+ Add type"));
  }

  /* ---------------------------------------------------------------- */
  /* Documents                                                         */
  /* ---------------------------------------------------------------- */
  async function refreshFiles() {
    try { files = (await api("files")).files; } catch (e) { toast(e.message, "error"); }
  }

  async function upload(file) {
    const form = new FormData();
    form.append("file", file);
    toast(`Uploading ${file.name}…`);
    try {
      const res = await api("upload", { method: "POST", form });
      await refreshFiles();
      toast(`Uploaded ${file.name}.`);
      return res.file;
    } catch (e) {
      toast(`${file.name}: ${e.message}`, "error");
      return null;
    }
  }

  function renderFiles(main) {
    const usedBy = {};
    eachNode((n, a) => { if (n.fileId) (usedBy[n.fileId] = usedBy[n.fileId] || []).push(`${n.title} (${a.label})`); });
    const picker = h("input", { type: "file", multiple: true, class: "visually-hidden", id: "filePicker",
      onChange: async (e) => { for (const f of e.target.files) await upload(f); render(); } });
    const drop = h("div", { class: "dropzone", tabindex: "0", role: "button", "aria-label": "Upload documents",
      onClick: () => picker.click(),
      onKeydown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); picker.click(); } },
      onDragover: (e) => { e.preventDefault(); drop.classList.add("is-over"); },
      onDragleave: () => drop.classList.remove("is-over"),
      onDrop: async (e) => { e.preventDefault(); drop.classList.remove("is-over"); for (const f of e.dataTransfer.files) await upload(f); render(); } },
      h("strong", null, "Drop documents here"), h("span", null, " or click to choose files"),
      h("p", { class: "hint" }, "PDF, Word, Excel, PowerPoint, OpenDocument, text, CSV and images. Up to 25 MB each."));

    const table = files.length ? h("table", { class: "table" },
      h("thead", null, h("tr", null, ["Name", "Size", "Uploaded", "Used in", ""].map((t) => h("th", { scope: "col" }, t)))),
      h("tbody", null, files.map((f) => h("tr", null,
        h("td", null, h("a", { href: fileUrl(f.id), target: "_blank", rel: "noopener" }, f.original_name)),
        h("td", null, bytes(f.size)),
        h("td", null, `${when(f.created_at)}`, h("br"), h("span", { class: "muted small" }, f.uploaded_by || "")),
        h("td", null, usedBy[f.id] ? usedBy[f.id].join(", ") : h("span", { class: "muted" }, "Not linked")),
        h("td", null, h("button", { class: "btn btn--small btn--danger", type: "button", onClick: async () => {
          const used = usedBy[f.id];
          if (!confirm(used ? `“${f.original_name}” is linked from ${used.length} topic(s). Delete it anyway? Those links will be removed.` : `Delete “${f.original_name}”?`)) return;
          try {
            await api("deleteFile", { method: "POST", body: { id: f.id } });
            let touched = false;
            eachNode((n) => { if (n.fileId === f.id) { delete n.fileId; touched = true; } });
            await refreshFiles();
            if (touched) changed();
            toast(touched ? "Deleted. Publish to remove the links from the platform." : "Deleted.");
            render();
          } catch (e) { toast(e.message, "error"); }
        } }, "Delete")))))) : h("p", { class: "empty" }, "No documents yet.");

    main.append(pageHead("Documents", "Upload documents here, then link them to a topic in the mind map (choose “Document” under Link)."), drop, picker, table);
  }

  /* ---------------------------------------------------------------- */
  /* Admins                                                            */
  /* ---------------------------------------------------------------- */
  async function renderAdmins(main) {
    main.append(pageHead("Admins", "Everyone listed here can log in and change all content."));
    const listBox = h("section", { class: "card" }, h("p", { class: "muted" }, "Loading…"));
    const user = h("input", { autocomplete: "off" });
    const pass = h("input", { type: "password", autocomplete: "new-password" });
    const cur = h("input", { type: "password", autocomplete: "current-password" });
    const next = h("input", { type: "password", autocomplete: "new-password" });

    main.append(listBox,
      h("form", { class: "card", onSubmit: async (e) => {
        e.preventDefault();
        try {
          await api("addUser", { method: "POST", body: { username: user.value.trim(), password: pass.value } });
          toast(`Added ${user.value.trim()}. Share the password with them privately.`);
          render();
        } catch (err) { toast(err.message, "error"); }
      } },
        h("h2", null, "Add an admin"),
        h("div", { class: "grid-2" }, field("Username", user), field("Temporary password", pass, "At least 10 characters.")),
        h("button", { class: "btn btn--primary", type: "submit" }, "Add admin")),
      h("form", { class: "card", id: "pwForm", onSubmit: async (e) => {
        e.preventDefault();
        try {
          await api("changePassword", { method: "POST", body: { current: cur.value, password: next.value } });
          cur.value = next.value = "";
          toast("Your password has been changed.");
        } catch (err) { toast(err.message, "error"); }
      } },
        h("h2", null, "Change your password"),
        h("div", { class: "grid-2" }, field("Current password", cur), field("New password", next, "At least 10 characters."))),
      );
    $("#pwForm").append(h("button", { class: "btn", type: "submit" }, "Change password"));

    try {
      const { users } = await api("users");
      listBox.innerHTML = "";
      listBox.append(h("h2", null, `${users.length} admin${users.length > 1 ? "s" : ""}`),
        h("ul", { class: "plain-list" }, users.map((u) => h("li", null,
          h("span", null, h("strong", null, u.username), u.id === me.id ? " (you)" : "", h("span", { class: "muted small" }, ` · since ${when(u.created_at)}`)),
          u.id === me.id ? null : h("button", { class: "btn btn--small btn--danger", type: "button", onClick: async () => {
            if (!confirm(`Remove ${u.username} as admin?`)) return;
            try { await api("deleteUser", { method: "POST", body: { id: u.id } }); render(); }
            catch (err) { toast(err.message, "error"); }
          } }, "Remove")))));
    } catch (e) { listBox.textContent = e.message; }
  }

  /* ---------------------------------------------------------------- */
  /* History                                                           */
  /* ---------------------------------------------------------------- */
  async function renderHistory(main) {
    main.append(pageHead("History", "Every time you publish, a version is kept (the last 50). Restoring a version publishes it again."));
    const box = h("section", { class: "card" }, h("p", { class: "muted" }, "Loading…"));
    main.append(box);
    try {
      const { versions } = await api("versions");
      box.innerHTML = "";
      if (!versions.length) { box.append(h("p", { class: "empty" }, "Nothing published yet. The platform shows the starting content.")); return; }
      box.append(h("ul", { class: "plain-list" }, versions.map((v, i) => h("li", null,
        h("span", null, h("strong", null, when(v.created_at)), ` by ${v.author || "unknown"}`, i === 0 ? h("span", { class: "live" }, "live") : null,
          v.note ? h("span", { class: "muted small" }, ` · ${v.note}`) : null),
        i === 0 ? null : h("button", { class: "btn btn--small", type: "button", onClick: async () => {
          if (!confirm(`Restore the version from ${when(v.created_at)}? It becomes live straight away${dirty ? ", and your unsaved changes are discarded" : ""}.`)) return;
          try {
            await api("restore", { method: "POST", body: { id: v.id } });
            content = normalize(await api("draft"));
            storePreview();
            markSaved();
            toast("Version restored and published.");
            render();
          } catch (err) { toast(err.message, "error"); }
        } }, "Restore")))));
    } catch (e) { box.textContent = e.message; }
  }

  /* ================================================================
     Login, setup, start
     ================================================================ */
  let authMode = "login";

  function showAuth(mode, message = "") {
    authMode = mode;
    $("#editorScreen").hidden = true;
    $("#authScreen").hidden = false;
    const setup = mode === "setup";
    $("#authTitle").textContent = setup ? "Create the first admin" : "Log in";
    $("#authIntro").textContent = setup
      ? "Welcome! No admin account exists yet. Enter the setup code, then choose a username and a password of at least 10 characters. You can add more admins later."
      : message || "Log in to edit the knowledge platform.";
    $("#authConfirmField").hidden = !setup;
    $("#authCodeField").hidden = !setup;
    $("#authPass").autocomplete = setup ? "new-password" : "current-password";
    $("#authSubmit").textContent = setup ? "Create account" : "Log in";
    $("#authError").textContent = "";
    (setup ? $("#authCode") : $("#authUser")).focus();
  }

  $("#authForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const username = $("#authUser").value.trim();
    const password = $("#authPass").value;
    $("#authError").textContent = "";
    if (authMode === "setup" && password !== $("#authConfirm").value) {
      $("#authError").textContent = "The two passwords are not the same.";
      return;
    }
    $("#authSubmit").disabled = true;
    try {
      const body = { username, password };
      if (authMode === "setup") body.code = $("#authCode").value;
      const res = await api(authMode === "setup" ? "setup" : "login", { method: "POST", body });
      me = res.user;
      csrf = res.csrf;
      $("#authPass").value = $("#authConfirm").value = "";
      await openEditor();
    } catch (err) {
      $("#authError").textContent = err.message;
    } finally {
      $("#authSubmit").disabled = false;
    }
  });

  async function openEditor() {
    if (!content) {
      content = normalize(await api("draft"));
      markSaved();
    }
    await refreshFiles();
    $("#userName").textContent = me.username;
    $("#authScreen").hidden = true;
    $("#editorScreen").hidden = false;
    render();
  }

  document.querySelectorAll(".sidenav button").forEach((b) =>
    b.addEventListener("click", () => { tab = b.dataset.tab; render(); $("#main").focus(); }));
  document.querySelector("[data-goto=admins]").addEventListener("click", () => {
    tab = "admins"; $(".menu").open = false; render();
  });
  $("#saveBtn").addEventListener("click", publish);
  $("#previewBtn").addEventListener("click", () => { storePreview(); window.open("../index.html?preview", "_blank", "noopener"); });
  $("#logoutBtn").addEventListener("click", async () => {
    if (dirty && !confirm("You have unsaved changes. Log out anyway?")) return;
    try { await api("logout", { method: "POST" }); } catch (_) { /* ignore */ }
    dirty = false;
    location.reload();
  });

  (async function boot() {
    try {
      const s = await api("status");
      csrf = s.csrf;
      if (s.setupNeeded) showAuth("setup");
      else if (s.user) { me = s.user; await openEditor(); }
      else showAuth("login");
    } catch (e) {
      $("#authScreen").hidden = false;
      $("#authTitle").textContent = "The admin area can't start";
      $("#authIntro").textContent = e.message;
      $("#authForm").querySelectorAll(".field, #authSubmit").forEach((el) => (el.hidden = true));
    }
  })();
})();
