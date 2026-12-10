/* CONNECTS learning environment.
   learn.html?id=<item>   opens one learning snippet (LXP with mini-games and a quiz), checklist, full material or workbook.
   learn.html?c=<kind>    lists all items of one kind (snippet, checklist, material, workbook, resource).
   Content: map items come from api.php (the same data as the map); the lessons, games, quizzes, checklist steps,
   material texts and sources come from learn-content.js. Progress is kept in this browser only. */
(() => {
  'use strict';
  const LEARN = window.LEARN || {}, REFS = window.REFS || {};
  const P = new URLSearchParams(location.search);
  const $ = (s, r = document) => r.querySelector(s);
  const COMMUNITY = '#a3e635';
  const KIND = {
    snippet: { label: 'Learning snippets', one: 'Learning snippet', intro: 'Short, playful units: a few lesson cards, a mini-game, a quiz and a reflection. Earn XP as you go.' },
    checklist: { label: 'Checklists', one: 'Checklist', intro: 'Step-by-step lists with checkboxes. Every step explains why it matters and how to do it, linked to the map.' },
    material: { label: 'Full materials', one: 'Full learning material', intro: 'Longer pages on one topic, with the research behind it.' },
    workbook: { label: 'Workbooks', one: 'Workbook', intro: 'Printable worksheets that follow a planet’s steps in order, with room for your own notes.' },
    resource: { label: 'Resources', one: 'Resource', intro: 'Tools, guides and links to outside resources.' },
  };

  /* ---------- tiny DOM helper (text is always set as text, never as HTML) ---------- */
  function h(tag, attrs, ...kids) {
    const m = tag.split(/(?=[.#])/); const el = document.createElement(m[0] || 'div');
    for (const p of m.slice(1)) { if (p[0] === '.') el.classList.add(p.slice(1)); else el.id = p.slice(1); }
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'style' && typeof v === 'object') { for (const [sk, sv] of Object.entries(v)) if (sk.startsWith('--')) el.style.setProperty(sk, sv); else el.style[sk] = sv; }
      else if (k === 'html') el.innerHTML = v;   // only used for our own static SVG
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const c of kids.flat(Infinity)) if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(String(c)));
    return el;
  }
  const ICON = {
    ext: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
    map: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="8" stroke-dasharray="3 3"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg>',
    star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/></svg>',
    print: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 9V3h10v6M7 17H4v-7h16v7h-3M7 14h10v7H7z"/></svg>',
  };
  const put = (...kids) => $('#main').replaceChildren(...kids.flat().filter(x => x != null && x !== false));
  const icon = (k) => h('span.lx-ic', { html: ICON[k], 'aria-hidden': 'true' });

  /* ---------- progress, kept in this browser ---------- */
  const store = (() => { try { return JSON.parse(localStorage.getItem('connects.learn') || '{}') || {}; } catch (e) { return {}; } })();
  const save = () => { try { localStorage.setItem('connects.learn', JSON.stringify(store)); } catch (e) { /* private mode */ } };
  const prog = (id) => (store[id] = store[id] || {});
  const totalXp = () => Object.values(store).reduce((a, p) => a + (p.xp || 0), 0);
  function showXp() { const x = $('#xp'); const v = totalXp(); x.hidden = !v; x.replaceChildren(icon('star'), v + ' XP'); }
  function announce(t) { const a = $('#lxAnnounce') || document.body.appendChild(h('p#lxAnnounce.visually-hidden', { 'aria-live': 'polite' })); a.textContent = t; }

  /* ---------- the map data ---------- */
  let G = null, N = new Map(), OUT = new Map(), IN = new Map();
  async function load() {
    const r = await fetch('api.php?action=graph', { credentials: 'same-origin' });
    if (!r.ok) throw new Error('The map data could not be loaded (' + r.status + ').');
    G = await r.json();
    for (const n of G.nodes) if (!n.archived) N.set(n.id, n);
    for (const l of G.links) {
      if (!N.has(l.from) || !N.has(l.to) || l.status === 'rejected') continue;
      (OUT.get(l.from) || OUT.set(l.from, []).get(l.from)).push(l);
      (IN.get(l.to) || IN.set(l.to, []).get(l.to)).push(l);
    }
  }
  const outs = (id, type) => (OUT.get(id) || []).filter(l => !type || l.type === type).map(l => N.get(l.to));
  const ins = (id, type) => (IN.get(id) || []).filter(l => !type || l.type === type).map(l => N.get(l.from));
  const planetOf = (n) => N.get(n.planet) || null;
  function groupColor(planetId) {
    const g = ((G.settings || {}).groups || []).find(x => (x.members || []).includes(planetId));
    return g && /^#[0-9a-f]{6}$/i.test(g.color || '') ? g.color : '#2ec4b6';
  }
  const layerColor = (id) => ((G.layers || []).find(l => l.id === id) || {}).color || '#9fb0cb';
  const mapHref = (id) => './#node=' + encodeURIComponent(id);
  const learnHref = (id) => 'learn.html?id=' + encodeURIComponent(id);
  const hasEnv = (n) => n && ['snippet', 'checklist', 'material', 'workbook'].includes(n.collection);
  /** The WHAT steps that use an item (as HOW) or are explained by it (as WHY). */
  const usedBy = (n) => [...new Set([...ins(n.id, 'uses'), ...ins(n.id, 'purpose')].filter(x => x.layer === 'what'))];
  /** A planet's WHAT steps in the order of their "next" arrows (branches follow their parent). */
  function planetSteps(pid) {
    const steps = [...N.values()].filter(n => n.planet === pid && n.layer === 'what' && n.source === 'official');
    const ids = new Set(steps.map(s => s.id));
    const starts = steps.filter(s => !ins(s.id, 'next').some(p => ids.has(p.id)));
    const order = [], seen = new Set();
    const visit = (s) => { if (seen.has(s.id)) return; seen.add(s.id); order.push(s); outs(s.id, 'next').filter(x => ids.has(x.id)).forEach(visit); };
    (starts.length ? starts : steps).forEach(visit); steps.forEach(visit);
    return order;
  }
  /** Community contributions around an item: tips added to the steps it belongs to. */
  function communityAround(n) {
    const steps = usedBy(n); const out = new Map();
    for (const s of steps) for (const l of (OUT.get(s.id) || [])) { const m = N.get(l.to); if (m && m.source === 'community') out.set(m.id, m); }
    return [...out.values()].sort((a, b) => b.score - a.score);
  }

  /* ---------- shared page parts ---------- */
  function setTitle(t) { document.title = t + ' · CONNECTS learning'; }
  function crumbs(n, kind) {
    const p = n && planetOf(n);
    return h('nav.lx-crumbs', { 'aria-label': 'Where you are' },
      h('a', { href: './', target: 'connects-map' }, 'Map'), ' › ',
      p ? [h('a', { href: mapHref(p.id), target: 'connects-map' }, p.title), ' › '] : null,
      h('a', { href: 'learn.html?c=' + kind }, KIND[kind].label), n ? [' › ', h('span', { 'aria-current': 'page' }, n.short || n.title)] : null);
  }
  function hero(n, kind, extra) {
    const p = planetOf(n), col = p ? groupColor(p.id) : '#2ec4b6';
    return h('section.lx-hero', { style: { '--pc': col } },
      crumbs(n, kind),
      h('p.lx-kicker', null, KIND[kind].one, p ? ' · ' + p.title : ''),
      h('h1', null, n.title),
      n.summary ? h('p.lx-lead', null, n.summary) : null,
      extra || null,
      h('div.lx-hero__actions', null,
        h('a.lx-btn.lx-btn--ghost', { href: mapHref(n.id), target: 'connects-map' }, icon('map'), 'Show on the map'),
        usedBy(n).length ? h('span.lx-used', null, 'Supports: ', usedBy(n).map((s, i) => [i ? ', ' : '', h('a', { href: mapHref(s.id), target: 'connects-map' }, s.short || s.title)])) : null));
  }
  function refItem(key, finding) {
    const r = REFS[key]; if (!r) return null;
    return h('li.lx-ref' + (r.c ? '.is-consortium' : ''), null,
      h('span.lx-ref__badge', null, r.c ? 'CONNECTS consortium' : 'Other research'),
      finding ? h('p.lx-ref__finding', null, finding) : null,
      h('p.lx-ref__cite', null, r.cite, ' ', r.url ? h('a', { href: r.url, target: '_blank', rel: 'noopener' }, 'Open source', icon('ext')) : h('em', null, '(no open link)')),
      r.chk ? h('p.lx-ref__chk', null, 'Checked: ' + r.chk) : null);
  }
  function sources(keys, title) {
    const ks = [...new Set(keys || [])].filter(k => REFS[k]);
    if (!ks.length) return null;
    return h('section.lx-sources', null, h('h2', null, title || 'Sources'), h('ul.lx-refs', null, ks.map(k => refItem(k))));
  }
  function mapCard(n, note) {
    if (!n) return null;
    const env = hasEnv(n) && n.id !== P.get('id');
    return h('div.lx-mapcard' + (n.source === 'community' ? '.is-community' : ''), { style: { '--lc': n.source === 'community' ? COMMUNITY : layerColor(n.layer) } },
      h('span.lx-mapcard__layer', null, n.source === 'community' ? 'Community · ' + n.layer.toUpperCase() : n.layer.toUpperCase()),
      h('strong', null, n.title), n.summary ? h('p', null, n.summary) : null, note ? h('p.lx-mapcard__note', null, note) : null,
      h('div.lx-mapcard__links', null,
        env ? h('a', { href: learnHref(n.id), target: '_blank', rel: 'noopener' }, 'Open ' + (KIND[n.collection] || {}).one.toLowerCase(), icon('ext')) : null,
        h('a', { href: mapHref(n.id), target: 'connects-map' }, 'On the map', icon('map'))));
  }
  function communityBlock(n) {
    const items = communityAround(n);
    if (!items.length) return null;
    return h('section.lx-community', null,
      h('h2', null, 'From the community'),
      h('p.lx-muted', null, 'Tips that people added to these steps on the map. Brighter bars mean more relevant, from votes.'),
      h('ul.lx-community__list', null, items.map(m => h('li', null,
        h('div.lx-relbar', { title: 'Relevance ' + Math.round(m.score) + ' of 100', role: 'img', 'aria-label': 'Relevance ' + Math.round(m.score) + ' of 100' }, h('i', { style: { width: Math.round(m.score) + '%', opacity: .35 + .65 * m.score / 100 } })),
        h('strong', null, m.title), m.body ? h('p', null, m.body) : null,
        h('small', null, (m.author ? 'by ' + m.author + ' · ' : '') + 'relevance ' + Math.round(m.score) + (m.votes ? ' from ' + m.votes + ' votes' : ''))))));
  }
  function tabs(active) {
    $('#tabs').replaceChildren(...['snippet', 'checklist', 'material', 'workbook', 'resource'].map(k =>
      h('a' + (k === active ? '.is-on' : ''), { href: 'learn.html?c=' + k, 'aria-current': k === active ? 'page' : null }, KIND[k].label)));
  }
  const shuffle = (a, seed = 7) => { a = a.slice(); let s = seed; for (let i = a.length - 1; i > 0; i--) { s = (s * 9301 + 49297) % 233280; const j = Math.floor(s / 233280 * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const hash = (t) => [...t].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

  /* ======================================================================
     Catalogue: all items of one kind
     ====================================================================== */
  function renderCatalogue(kind) {
    tabs(kind); setTitle(KIND[kind].label);
    const main = $('#main');
    const items = [...N.values()].filter(n => n.collection === kind).sort((a, b) => (a.planet || '').localeCompare(b.planet || '') || a.title.localeCompare(b.title));
    const groups = (G.settings.groups || []);
    const planets = [...new Set(items.map(n => n.planet))].map(id => N.get(id)).filter(Boolean);
    let filter = '', q = '';
    const grid = h('div.lx-grid');
    const draw = () => {
      grid.replaceChildren();
      const shown = items.filter(n => (!filter || n.planet === filter) && (!q || (n.title + ' ' + n.summary).toLowerCase().includes(q)));
      if (!shown.length) grid.append(h('p.lx-muted', null, 'Nothing found.'));
      for (const n of shown) {
        const p = planetOf(n), pr = store[n.id] || {}, L = LEARN[n.id] || {};
        const state = kind === 'snippet' ? (pr.done ? 'Completed' : pr.stage ? 'In progress' : '') : kind === 'checklist' ? (pr.checks ? `${Object.values(pr.checks).filter(Boolean).length} of ${(L.steps || []).length} done` : '') : '';
        const href = hasEnv(n) ? learnHref(n.id) : ((n.resources || [])[0] || {}).url || mapHref(n.id);
        grid.append(h('a.lx-card' + (pr.done ? '.is-done' : ''), { href, target: hasEnv(n) ? null : '_blank', rel: hasEnv(n) ? null : 'noopener', style: { '--pc': p ? groupColor(p.id) : '#2ec4b6' } },
          h('span.lx-card__planet', null, p ? p.title : 'CONNECTS'),
          h('strong', null, n.title), n.summary ? h('p', null, n.summary) : null,
          h('span.lx-card__meta', null, kind === 'material' && L.sections ? readMin(L) + ' min read' : L.min ? L.min + ' min' : '', kind === 'snippet' && L.game ? ' · mini-game + quiz' : '', kind === 'material' && L.research ? ` · ${L.research.length} studies` : '', kind === 'checklist' && L.steps ? ` · ${L.steps.length} steps` : '',
            !hasEnv(n) && (n.resources || []).length ? 'External link' : ''),
          state ? h('span.lx-card__state', null, pr.done ? icon('check') : null, state) : null));
      }
    };
    const done = kind === 'snippet' ? items.filter(n => (store[n.id] || {}).done).length : 0;
    main.replaceChildren(
      h('section.lx-hero.lx-hero--cat', null,
        h('p.lx-kicker', null, 'CONNECTS learning'),
        h('h1', null, KIND[kind].label),
        h('p.lx-lead', null, KIND[kind].intro),
        kind === 'snippet' ? h('div.lx-meter', null, h('div.lx-meter__bar', null, h('i', { style: { width: (items.length ? 100 * done / items.length : 0) + '%' } })), h('span', null, `${done} of ${items.length} snippets completed · ${totalXp()} XP`)) : null),
      h('div.lx-filters', null,
        h('input.lx-input', { type: 'search', placeholder: 'Search ' + KIND[kind].label.toLowerCase() + '…', 'aria-label': 'Search', oninput: (e) => { q = e.target.value.toLowerCase().trim(); draw(); } }),
        h('div.lx-chips', { role: 'group', 'aria-label': 'Filter by role' },
          h('button.lx-chip', { type: 'button', 'aria-pressed': 'true', onclick: (e) => { filter = ''; e.currentTarget.parentNode.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); draw(); } }, 'All roles'),
          planets.map(p => h('button.lx-chip', { type: 'button', 'aria-pressed': 'false', style: { '--pc': groupColor(p.id) }, onclick: (e) => { filter = p.id; e.currentTarget.parentNode.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); draw(); } }, p.title)))),
      grid);
    draw();
    void groups;
  }

  /* ======================================================================
     Learning snippet: an LXP-style unit
     ====================================================================== */
  function renderSnippet(n) {
    tabs('snippet'); setTitle(n.title);
    const L = LEARN[n.id] || fallbackSnippet(n);
    const pr = prog(n.id);
    const stages = [['learn', 'Learn'], ['play', 'Play'], ['quiz', 'Quiz'], ['reflect', 'Reflect'], ['done', 'Done']];
    let stage = pr.stage && !pr.done ? pr.stage : (pr.done ? 'done' : 'learn');
    const railXp = h('div.lx-railxp');
    const rail = h('ol.lx-rail'), stageBox = h('div.lx-stage', { tabindex: '-1' }), bar = h('div.lx-meter__bar', null, h('i'));
    const addXp = (k, v) => { pr.xpParts = pr.xpParts || {}; if ((pr.xpParts[k] || 0) >= v) return; pr.xpParts[k] = v; pr.xp = Object.values(pr.xpParts).reduce((a, b) => a + b, 0); save(); showXp(); railXp.replaceChildren(icon('star'), h('span', null, 'This snippet: ', h('b', null, String(pr.xp)), ' XP')); };
    const go = (s) => { stage = s; pr.stage = s; save(); draw(); stageBox.focus(); window.scrollTo({ top: stageBox.getBoundingClientRect().top + window.scrollY - 90, behavior: 'smooth' }); };
    function draw() {
      const i = stages.findIndex(s => s[0] === stage);
      rail.replaceChildren(...stages.map(([k, t], j) => h('li' + (j < i || pr.done ? '.is-past' : '') + (j === i ? '.is-on' : ''), null,
        h('button', { type: 'button', onclick: () => go(k), 'aria-current': j === i ? 'step' : null }, h('b', null, j < i || (pr.done && k !== 'done') ? '✓' : String(j + 1)), t))));
      bar.firstChild.style.width = (100 * i / (stages.length - 1)) + '%';
      railXp.replaceChildren(icon('star'), h('span', null, 'This snippet: ', h('b', null, String(pr.xp || 0)), ' XP'));
      stageBox.replaceChildren(({ learn: stLearn, play: stPlay, quiz: stQuiz, reflect: stReflect, done: stDone })[stage]());
    }
    function stLearn() {
      let c = 0; const box = h('div.lx-cardstack');
      const show = () => {
        const [t, txt] = L.cards[c];
        box.replaceChildren(
          h('div.lx-lesson', { key: c }, h('span.lx-lesson__n', null, `Card ${c + 1} of ${L.cards.length}`), h('h3', null, t), h('p', null, txt)),
          h('div.lx-nav', null,
            h('button.lx-btn.lx-btn--ghost', { type: 'button', disabled: c === 0, onclick: () => { c--; show(); } }, 'Back'),
            h('div.lx-dots', null, L.cards.map((_, j) => h('i' + (j === c ? '.is-on' : '')))),
            c < L.cards.length - 1 ? h('button.lx-btn', { type: 'button', onclick: () => { c++; show(); } }, 'Next card')
              : h('button.lx-btn', { type: 'button', onclick: () => { addXp('learn', 10); go('play'); } }, 'On to the game')));
      };
      show();
      return h('div', null, h('h2', null, 'Learn'), h('p.lx-muted', null, `${L.cards.length} short cards · about ${L.min || 5} minutes for the whole snippet`), box);
    }
    function stPlay() {
      const g = resolveGame(L.game, n);
      const wrap = h('div');
      if (!g) { wrap.append(h('p.lx-muted', null, 'No game for this snippet.'), h('button.lx-btn', { type: 'button', onclick: () => go('quiz') }, 'On to the quiz')); return wrap; }
      const done = (score, max) => { addXp('play', Math.round(30 * score / Math.max(1, max))); };
      wrap.append(h('h2', null, 'Play: ', g.title), h('p.lx-muted', null, g.prompt), GAMES[g.type](g, done),
        h('div.lx-nav', null, h('button.lx-btn.lx-btn--ghost', { type: 'button', onclick: () => go('learn') }, 'Back to the cards'), h('button.lx-btn', { type: 'button', onclick: () => go('quiz') }, 'On to the quiz')));
      return wrap;
    }
    function stQuiz() {
      const qs = L.quiz || []; let i = 0, right = 0; const box = h('div');
      const show = () => {
        if (i >= qs.length) {
          addXp('quiz', right * 20); pr.quiz = Math.max(pr.quiz || 0, right); save();
          box.replaceChildren(h('div.lx-score', null, h('strong', null, `${right} of ${qs.length} correct`), h('p', null, right === qs.length ? 'Perfect.' : 'Read the explanations and try again any time.')),
            h('div.lx-nav', null, h('button.lx-btn.lx-btn--ghost', { type: 'button', onclick: () => { i = 0; right = 0; show(); } }, 'Try again'), h('button.lx-btn', { type: 'button', onclick: () => go('reflect') }, 'On to reflection')));
          return;
        }
        const [q, opts, ans, expl] = qs[i]; let answered = false;
        const list = h('div.lx-options', { role: 'group', 'aria-label': 'Answers' });
        const fb = h('p.lx-feedback', { 'aria-live': 'polite' });
        const next = h('button.lx-btn', { type: 'button', hidden: true, onclick: () => { i++; show(); } }, i < qs.length - 1 ? 'Next question' : 'See your score');
        opts.forEach((o, j) => list.append(h('button.lx-option', { type: 'button', onclick: (e) => {
          if (answered) return; answered = true;
          const ok = j === ans; if (ok) right++;
          e.currentTarget.classList.add(ok ? 'is-right' : 'is-wrong');
          list.children[ans].classList.add('is-right');
          fb.replaceChildren(h('strong', null, ok ? 'Correct. ' : 'Not quite. '), expl || '');
          fb.className = 'lx-feedback ' + (ok ? 'is-right' : 'is-wrong');
          next.hidden = false; next.focus();
        } }, h('b', null, 'ABCD'[j]), o)));
        box.replaceChildren(h('p.lx-lesson__n', null, `Question ${i + 1} of ${qs.length}`), h('h3.lx-q', null, q), list, fb, h('div.lx-nav', null, h('span'), next));
      };
      show();
      return h('div', null, h('h2', null, 'Quiz'), h('p.lx-muted', null, '20 XP for every right answer.'), box);
    }
    function stReflect() {
      const ta = h('textarea.lx-input.lx-textarea', { rows: 5, 'aria-label': 'Your reflection', placeholder: 'Write a few lines. Only you can see this; it stays in this browser.' });
      ta.value = pr.reflection || '';
      ta.addEventListener('input', () => { pr.reflection = ta.value; save(); });
      return h('div', null, h('h2', null, 'Reflect'), h('p.lx-q', null, L.reflect || 'What will you do differently after this snippet?'), ta,
        h('div.lx-nav', null, h('button.lx-btn.lx-btn--ghost', { type: 'button', onclick: () => go('quiz') }, 'Back'),
          h('button.lx-btn', { type: 'button', onclick: () => { if ((pr.reflection || '').trim()) addXp('reflect', 10); pr.done = true; save(); go('done'); } }, 'Finish the snippet')));
    }
    function stDone() {
      const p = planetOf(n);
      const more = [...N.values()].filter(x => x.collection === 'snippet' && x.id !== n.id && x.planet === n.planet && !(store[x.id] || {}).done).slice(0, 3);
      const other = more.length ? more : [...N.values()].filter(x => x.collection === 'snippet' && x.id !== n.id && !(store[x.id] || {}).done).slice(0, 3);
      return h('div.lx-done', null,
        h('div.lx-badge', { 'aria-hidden': 'true' }, icon('star')),
        h('h2', null, pr.done ? 'Snippet completed' : 'Almost there'),
        h('p', null, `You earned ${pr.xp || 0} XP here · ${totalXp()} XP in total.`),
        other.length ? h('div', null, h('h3', null, 'Next up'), h('div.lx-grid.lx-grid--small', null, other.map(x => h('a.lx-card', { href: learnHref(x.id), style: { '--pc': groupColor(x.planet) } }, h('span.lx-card__planet', null, (planetOf(x) || {}).title || ''), h('strong', null, x.title))))) : null,
        h('div.lx-nav', null, h('button.lx-btn.lx-btn--ghost', { type: 'button', onclick: () => { Object.assign(pr, { stage: 'learn' }); go('learn'); } }, 'Do it again'),
          p ? h('a.lx-btn', { href: mapHref(n.id), target: 'connects-map' }, 'Back to ' + p.title + ' on the map') : null));
    }
    put(
      hero(n, 'snippet', h('div.lx-meter', null, bar, h('span', null, (L.min || 5) + ' min · lesson, mini-game, quiz and reflection'))),
      h('div.lx-lxp', null, h('aside', null, rail, railXp), stageBox),
      communityBlock(n),
      sources(L.refs, 'Research behind this snippet'));
    draw();
  }
  function fallbackSnippet(n) {
    const whys = usedBy(n).flatMap(s => outs(s.id, 'purpose')).filter(Boolean).slice(0, 3);
    return { min: 4, cards: [[n.title, n.body || n.summary || '']].concat(whys.map(w => [w.title, w.body || w.summary || ''])), game: ['auto-order'], quiz: [], reflect: 'What will you try first?', refs: [] };
  }
  /** Turns a game spec from the content file (or an automatic one built from the map) into a playable game. */
  function resolveGame(spec, n) {
    if (!spec) return null;
    const [type, prompt, a, b] = spec;
    if (type === 'auto-order') {
      const steps = planetSteps(n.planet).filter(s => !/^Or( also)?:/i.test(s.title)).slice(0, 6);
      if (steps.length < 3) return null;
      return { type: 'order', title: 'Put the steps in order', prompt: 'These are the steps of the ' + ((planetOf(n) || {}).title || '') + ' journey on the map. Put them in the right order.', items: steps.map(s => s.title) };
    }
    if (type === 'auto-match') {
      const pairs = []; for (const s of planetSteps(n.planet)) { const w = outs(s.id, 'purpose').find(x => x && x.layer === 'why' && !pairs.some(p => p[1] === x.title)); if (w) pairs.push([s.short || s.title, w.title]); if (pairs.length >= 4) break; }
      if (pairs.length < 3) return null;
      return { type: 'match', title: 'Match each step to its why', prompt: 'Every step on the map has a reason. Match them.', pairs };
    }
    if (type === 'sort') return { type, title: 'Sort it out', prompt, buckets: a, items: b };
    if (type === 'order') return { type, title: 'Put it in order', prompt, items: a };
    if (type === 'match') return { type, title: 'Make the pairs', prompt, pairs: a };
    if (type === 'scenario') return { type, title: 'What would you do?', prompt, rounds: a };
    return null;
  }
  const GAMES = {
    sort(g, done) {
      const items = shuffle(g.items.map(([t, b], i) => ({ t, b, i, at: null })), hash(g.prompt));
      let picked = null; const wrap = h('div.lx-game.lx-sort'); const fb = h('p.lx-feedback', { 'aria-live': 'polite' });
      const draw = () => {
        const pool = h('div.lx-pool', { 'aria-label': 'Cards to sort' }, items.filter(x => x.at === null).map(x => chip(x)));
        const buckets = g.buckets.map((name, bi) => {
          const zone = h('div.lx-bucket', { role: 'button', tabindex: '0', 'aria-label': 'Put the selected card in ' + name,
            onclick: () => place(bi), onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); place(bi); } },
            ondragover: (e) => e.preventDefault(), ondrop: (e) => { e.preventDefault(); picked = items[+e.dataTransfer.getData('text/plain')]; place(bi); } },
          h('strong', null, name), items.filter(x => x.at === bi).map(x => chip(x)));
          return zone;
        });
        wrap.replaceChildren(h('p.lx-hint', null, 'Tap a card, then tap the box it belongs in. You can also drag.'), pool, h('div.lx-buckets', { style: { '--n': g.buckets.length } }, buckets), h('div.lx-nav', null,
          h('button.lx-btn.lx-btn--ghost', { type: 'button', onclick: () => { items.forEach(x => { x.at = null; x.ok = undefined; }); fb.textContent = ''; draw(); } }, 'Start over'),
          h('button.lx-btn', { type: 'button', disabled: items.some(x => x.at === null), onclick: check }, 'Check')), fb);
      };
      const chip = (x) => h('button.lx-sortcard' + (picked === x ? '.is-picked' : '') + (x.ok === true ? '.is-right' : x.ok === false ? '.is-wrong' : ''), { type: 'button', draggable: 'true', 'aria-pressed': String(picked === x),
        ondragstart: (e) => e.dataTransfer.setData('text/plain', String(items.indexOf(x))), onclick: (e) => { e.stopPropagation(); if (picked && picked !== x && x.at !== null) { place(x.at); return; } picked = picked === x ? null : x; draw(); } }, x.t);
      const place = (bi) => { if (!picked) return; picked.at = bi; picked.ok = undefined; picked = null; draw(); };
      const check = () => {
        let right = 0; items.forEach(x => { x.ok = x.at === x.b; if (x.ok) right++; });
        draw(); fb.className = 'lx-feedback ' + (right === items.length ? 'is-right' : 'is-wrong');
        fb.textContent = right === items.length ? `All ${right} right!` : `${right} of ${items.length} right. Move the red ones and check again.`;
        announce(fb.textContent); done(right, items.length);
      };
      draw(); return wrap;
    },
    order(g, done) {
      let list = shuffle(g.items.map((t, i) => ({ t, i })), hash(g.prompt) + 3);
      if (list.every((x, j) => x.i === j)) list.reverse();
      const wrap = h('div.lx-game.lx-order'); const fb = h('p.lx-feedback', { 'aria-live': 'polite' }); let checked = false, dragI = null;
      const move = (j, d) => { const k = j + d; if (k < 0 || k >= list.length) return; [list[j], list[k]] = [list[k], list[j]]; checked = false; draw(); wrap.querySelectorAll('.lx-orderitem')[k].querySelector(d < 0 ? '[data-up]' : '[data-down]')?.focus(); };
      const draw = () => {
        wrap.replaceChildren(h('p.lx-hint', null, 'Use the arrows or drag the cards.'), h('ol.lx-orderlist', null, list.map((x, j) => h('li.lx-orderitem' + (checked ? (x.i === j ? '.is-right' : '.is-wrong') : ''), { draggable: 'true',
          ondragstart: () => { dragI = j; }, ondragover: (e) => e.preventDefault(), ondrop: (e) => { e.preventDefault(); if (dragI === null) return; const [m] = list.splice(dragI, 1); list.splice(j, 0, m); dragI = null; checked = false; draw(); } },
          h('b', null, String(j + 1)), h('span', null, x.t),
          h('button.lx-mini', { type: 'button', 'data-up': '', 'aria-label': 'Move up: ' + x.t, disabled: j === 0, onclick: () => move(j, -1) }, '↑'),
          h('button.lx-mini', { type: 'button', 'data-down': '', 'aria-label': 'Move down: ' + x.t, disabled: j === list.length - 1, onclick: () => move(j, 1) }, '↓')))),
          h('div.lx-nav', null, h('button.lx-btn.lx-btn--ghost', { type: 'button', onclick: () => { list = g.items.map((t, i) => ({ t, i })); checked = true; draw(); fb.textContent = 'This is the right order.'; } }, 'Show the answer'),
            h('button.lx-btn', { type: 'button', onclick: () => { checked = true; draw(); const r = list.filter((x, j) => x.i === j).length; fb.className = 'lx-feedback ' + (r === list.length ? 'is-right' : 'is-wrong'); fb.textContent = r === list.length ? 'Perfect order!' : `${r} of ${list.length} in the right place.`; announce(fb.textContent); done(r, list.length); } }, 'Check')), fb);
      };
      draw(); return wrap;
    },
    match(g, done) {
      const left = g.pairs.map((p, i) => ({ t: p[0], i })), right = shuffle(g.pairs.map((p, i) => ({ t: p[1], i })), hash(g.prompt) + 5);
      const pairs = new Map(); let pick = null, checked = false; const wrap = h('div.lx-game.lx-match'); const fb = h('p.lx-feedback', { 'aria-live': 'polite' });
      const colors = ['#2ec4b6', '#ffb347', '#b794f4', '#63b3ed', '#f687b3', '#a3e635'];
      const draw = () => {
        const cl = (x) => { const k = [...pairs.keys()].indexOf(x.i); return k < 0 ? null : colors[k % colors.length]; };
        const cr = (x) => { const e = [...pairs.entries()].findIndex(([, r]) => r === x.i); return e < 0 ? null : colors[e % colors.length]; };
        wrap.replaceChildren(h('p.lx-hint', null, 'Tap an item on the left, then its partner on the right.'),
          h('div.lx-matchcols', null,
            h('div', null, left.map(x => h('button.lx-matchitem' + (pick === x.i ? '.is-picked' : '') + (checked && pairs.has(x.i) ? (pairs.get(x.i) === x.i ? '.is-right' : '.is-wrong') : ''), { type: 'button', style: { '--mc': cl(x) || 'transparent' }, onclick: () => { pick = x.i; checked = false; draw(); } }, x.t))),
            h('div', null, right.map(x => h('button.lx-matchitem' + (checked && cr(x) ? ([...pairs.entries()].find(([, r]) => r === x.i)[0] === x.i ? '.is-right' : '.is-wrong') : ''), { type: 'button', style: { '--mc': cr(x) || 'transparent' }, onclick: () => {
              if (pick === null) return; for (const [k, v] of pairs) if (v === x.i) pairs.delete(k); pairs.set(pick, x.i); pick = null; checked = false; draw(); } }, x.t)))),
          h('div.lx-nav', null, h('button.lx-btn.lx-btn--ghost', { type: 'button', onclick: () => { pairs.clear(); checked = false; fb.textContent = ''; draw(); } }, 'Start over'),
            h('button.lx-btn', { type: 'button', disabled: pairs.size < left.length, onclick: () => { checked = true; draw(); const r = [...pairs].filter(([a, b]) => a === b).length; fb.className = 'lx-feedback ' + (r === left.length ? 'is-right' : 'is-wrong'); fb.textContent = r === left.length ? 'All pairs right!' : `${r} of ${left.length} pairs right.`; announce(fb.textContent); done(r, left.length); } }, 'Check')), fb);
      };
      draw(); return wrap;
    },
    scenario(g, done) {
      let i = 0, right = 0; const wrap = h('div.lx-game.lx-scenario');
      const draw = () => {
        if (i >= g.rounds.length) { done(right, g.rounds.length); wrap.replaceChildren(h('div.lx-score', null, h('strong', null, `${right} of ${g.rounds.length} good choices`), h('p', null, 'Good coaching is often a question, not an answer.'))); return; }
        const [sit, opts] = g.rounds[i]; let answered = false; const fb = h('p.lx-feedback', { 'aria-live': 'polite' });
        const next = h('button.lx-btn', { type: 'button', hidden: true, onclick: () => { i++; draw(); } }, i < g.rounds.length - 1 ? 'Next situation' : 'See how you did');
        wrap.replaceChildren(h('p.lx-lesson__n', null, `Situation ${i + 1} of ${g.rounds.length}`), h('div.lx-situation', null, sit),
          h('div.lx-options', null, opts.map(([t, good, why]) => h('button.lx-option', { type: 'button', onclick: (e) => {
            if (answered) return; answered = true; if (good) right++;
            e.currentTarget.classList.add(good ? 'is-right' : 'is-wrong');
            fb.className = 'lx-feedback ' + (good ? 'is-right' : 'is-wrong'); fb.replaceChildren(h('strong', null, good ? 'Good choice. ' : 'Think again. '), why);
            next.hidden = false; next.focus();
          } }, t))), fb, h('div.lx-nav', null, h('span'), next));
      };
      draw(); return wrap;
    },
  };

  /* ======================================================================
     Checklist: steps with checkboxes, each with its why and how
     ====================================================================== */
  function renderChecklist(n) {
    tabs('checklist'); setTitle(n.title);
    const L = LEARN[n.id] || fallbackChecklist(n);
    const pr = prog(n.id); pr.checks = pr.checks || {};
    const meter = h('div.lx-meter__bar', null, h('i')), count = h('span');
    const upd = () => { const d = L.steps.filter((_, i) => pr.checks[i]).length; meter.firstChild.style.width = (100 * d / L.steps.length) + '%'; count.textContent = `${d} of ${L.steps.length} steps done`; };
    const list = h('ol.lx-checklist');
    L.steps.forEach((s, i) => {
      const id = 'st' + i, wn = s.whyNode && N.get(s.whyNode), hn = s.howNode && N.get(s.howNode);
      const box = h('input', { type: 'checkbox', id });
      box.checked = !!pr.checks[i];
      const li = h('li.lx-check' + (box.checked ? '.is-done' : ''), null);
      box.addEventListener('change', () => { pr.checks[i] = box.checked; save(); li.classList.toggle('is-done', box.checked); upd(); if (box.checked && L.steps.every((_, j) => pr.checks[j])) announce('All steps done.'); });
      const panel = (kind, text, node) => h('details.lx-wh.lx-wh--' + kind, { open: true },
        h('summary', null, h('span.lx-wh__tag', null, kind === 'why' ? 'WHY' : 'HOW'), kind === 'why' ? 'Why this step matters' : 'How to do it'),
        h('p', null, text), node ? mapCard(node, kind === 'why' ? 'The reason on the map' : 'The method on the map') : null);
      li.append(h('div.lx-check__row', null, box, h('label', { for: id }, h('span.lx-check__n', null, 'Step ' + (i + 1)), s.text)),
        h('div.lx-check__wh', null, panel('why', s.why, wn), panel('how', s.how, hn)));
      list.append(li);
    });
    put(
      hero(n, 'checklist', h('div.lx-meter', null, meter, count)),
      L.intro ? h('p.lx-intro', null, L.intro) : null,
      h('div.lx-toolbar', null,
        h('button.lx-btn.lx-btn--ghost', { type: 'button', onclick: (e) => { const open = e.currentTarget.dataset.open !== '1'; e.currentTarget.dataset.open = open ? '1' : '0'; list.querySelectorAll('details').forEach(d => { d.open = !open; }); e.currentTarget.textContent = open ? 'Open all why and how' : 'Fold all why and how'; } }, 'Fold all why and how'),
        h('button.lx-btn.lx-btn--ghost', { type: 'button', onclick: () => window.print() }, icon('print'), 'Print'),
        h('button.lx-btn.lx-btn--ghost', { type: 'button', onclick: () => { pr.checks = {}; save(); renderChecklist(n); } }, 'Clear the checkboxes')),
      list,
      communityBlock(n),
      sources(L.refs, 'Sources'));
    upd();
  }
  function fallbackChecklist(n) {
    const lines = (n.body || '').split('\n').map(t => t.trim()).filter(t => /^\d+\./.test(t)).map(t => t.replace(/^\d+\.\s*/, ''));
    const step = usedBy(n)[0]; const why = step ? outs(step.id, 'purpose')[0] : null;
    return { intro: n.summary, steps: (lines.length ? lines : [n.title]).map(t => ({ text: t, why: why ? (why.summary || why.title) : 'This step comes from the item on the map.', how: n.summary || '', whyNode: why ? why.id : null, howNode: null })), refs: [] };
  }

  /* ======================================================================
     Full learning material: a long page with research
     ====================================================================== */
  /** Reading time from the number of words (about 200 a minute). */
  const readMin = (L) => Math.max(2, Math.round([L.lead || '', ...(L.sections || []).flatMap(s => [s[0], ...s[1]]), ...(L.research || []).map(r => r[1])].join(' ').split(/\s+/).length / 200));
  function renderMaterial(n) {
    tabs('material'); setTitle(n.title);
    const L = LEARN[n.id] || { min: 5, lead: n.body, sections: [], research: [], related: [] };
    const secs = (L.sections || []).map(([t, ps], i) => ({ id: 'sec' + i, t, ps }));
    const toc = h('nav.lx-toc', { 'aria-label': 'On this page' }, h('strong', null, 'On this page'),
      h('ol', null, secs.map(s => h('li', null, h('a', { href: '#' + s.id }, s.t))), (L.research || []).length ? h('li', null, h('a', { href: '#research' }, 'Research on this')) : null, h('li', null, h('a', { href: '#related' }, 'On the map'))));
    const related = [...new Set([...(L.related || []), ...usedBy(n).map(x => x.id)])].map(id => N.get(id)).filter(Boolean);
    const practise = related.filter(x => hasEnv(x) && x.collection !== 'material');
    const pr = prog(n.id); pr.read = true; save();
    put(
      hero(n, 'material', h('p.lx-muted', null, `${readMin(L)} min read · ${(L.research || []).length} studies`)),
      h('div.lx-article', null, toc,
        h('article', null,
          L.lead ? h('p.lx-intro', null, L.lead) : null,
          secs.map(s => h('section', { id: s.id }, h('h2', null, s.t), s.ps.map(p => h('p', null, p)))),
          (L.research || []).length ? h('section#research', null, h('h2', null, 'Research on this'),
            h('p.lx-muted', null, 'What studies say, in our own words. Items from the CONNECTS consortium are marked; each shows how it was checked.'),
            h('ul.lx-refs', null, L.research.map(([k, f]) => refItem(k, f)))) : null,
          h('section#related', null, h('h2', null, 'On the map'),
            practise.length ? h('div', null, h('h3', null, 'Practise it'), h('div.lx-cards2', null, practise.map(x => mapCard(x)))) : null,
            h('div.lx-cards2', null, related.filter(x => !practise.includes(x)).map(x => mapCard(x)))),
          communityBlock(n),
          h('div.lx-toolbar', null, h('button.lx-btn.lx-btn--ghost', { type: 'button', onclick: () => window.print() }, icon('print'), 'Print or save as PDF')))));
  }

  /* ======================================================================
     Workbook: one worksheet per step of the planet
     ====================================================================== */
  function renderWorkbook(n) {
    tabs('workbook'); setTitle(n.title);
    const steps = planetSteps(n.planet);
    const pr = prog(n.id); pr.notes = pr.notes || {}; pr.checks = pr.checks || {};
    put(
      hero(n, 'workbook', h('p.lx-muted', null, `${steps.length} worksheets, one for every step of this role on the map. Your notes stay in this browser.`)),
      h('div.lx-toolbar', null, h('button.lx-btn.lx-btn--ghost', { type: 'button', onclick: () => window.print() }, icon('print'), 'Print the workbook')),
      h('div.lx-sheets', null, steps.map((s, i) => {
        const whys = outs(s.id, 'purpose').filter(x => x && x.layer === 'why'), hows = outs(s.id, 'uses').filter(x => x && x.layer === 'how'), whens = outs(s.id, 'during').filter(Boolean);
        const ta = h('textarea.lx-input.lx-textarea', { rows: 3, 'aria-label': 'Your notes for ' + s.title, placeholder: 'Your notes, decisions and next actions…' });
        ta.value = pr.notes[s.id] || ''; ta.addEventListener('input', () => { pr.notes[s.id] = ta.value; save(); });
        const box = h('input', { type: 'checkbox', id: 'wb' + i }); box.checked = !!pr.checks[s.id];
        box.addEventListener('change', () => { pr.checks[s.id] = box.checked; save(); });
        return h('section.lx-sheet', null,
          h('header', null, h('span.lx-sheet__n', null, 'Worksheet ' + (i + 1)), h('h2', null, s.title), whens.length ? h('span.lx-when', null, whens.map(w => w.short || w.title).join(' · ')) : null),
          s.body ? h('p', null, s.body) : s.summary ? h('p', null, s.summary) : null,
          h('div.lx-cards2', null, whys.map(w => mapCard(w)), hows.map(x => mapCard(x))),
          h('label.lx-sheet__notes', null, 'Notes', ta),
          h('div.lx-check__row', null, box, h('label', { for: 'wb' + i }, 'Done with this step')));
      })));
  }

  /* ======================================================================
     Any other item (resources, etc.)
     ====================================================================== */
  function renderOther(n) {
    const kind = KIND[n.collection] ? n.collection : 'resource';
    tabs(kind); setTitle(n.title);
    put(hero(n, kind),
      h('article.lx-article--plain', null, n.body ? h('p.lx-intro', null, n.body) : null,
        (n.resources || []).length ? h('ul.lx-links', null, n.resources.map(r => h('li', null, h('a', { href: r.kind === 'file' ? r.url : r.url, target: '_blank', rel: 'noopener' }, r.title || r.url, icon('ext'))))) : h('p.lx-muted', null, 'No outside links for this item yet.')),
      communityBlock(n));
  }

  /* ---------- boot ---------- */
  $('#themeBtn').addEventListener('click', () => {
    const light = document.documentElement.dataset.theme !== 'light';
    document.documentElement.dataset.theme = light ? 'light' : 'dark';
    try { localStorage.setItem('connects.theme', light ? 'light' : 'dark'); } catch (e) { /* ignore */ }
  });
  showXp();
  load().then(() => {
    const id = P.get('id');
    if (id) {
      const n = N.get((G.redirects || {})[id] || id);
      if (!n) { put(h('section.lx-hero', null, h('h1', null, 'Not found'), h('p.lx-lead', null, 'This item is not on the map (any more).'), h('a.lx-btn', { href: 'learn.html?c=snippet' }, 'See all learning snippets'))); tabs(null); return; }
      const fn = { snippet: renderSnippet, checklist: renderChecklist, material: renderMaterial, workbook: renderWorkbook }[n.collection];
      if (fn) fn(n); else renderOther(n);
    } else renderCatalogue(KIND[P.get('c')] ? P.get('c') : 'snippet');
  }).catch((e) => {
    put(h('section.lx-hero', null, h('h1', null, 'Could not load'), h('p.lx-lead', null, e.message + ' Is the site running with PHP? See README.md.')));
  });
})();
