/* =====================================================================
   CONNECTS demo kiosk: attract screen -> guided tour -> free exploration
   -> "Are you still there?" -> reset for the next visitor.

   Load this BEFORE app.js (it clears the previous visitor's browser
   state before the platform reads it). Add ?kiosk=0 to the address to
   use the platform normally, without any of the demo behaviour.
   ===================================================================== */
(function () {
  'use strict';

  /* ---------------- Settings: change the timings here ---------------- */
  const CONFIG = {
    IDLE_PROMPT_SECONDS: 30,   // no activity for this long: blur the screen and ask "Are you still there?"
    IDLE_RESET_SECONDS: 45,    // no activity for this long: back to the attract animation, fresh state
    WAKE_DISTANCE_PX: 25,      // how far the mouse must move to leave the attract screen (ignores tiny jitters)
    FADE_MS: 1100,             // the cross-fade between the attract screen and the platform
    TOUR_MAX_SECONDS: 500,     // the guided tour never takes longer than this (steps are scaled to fit)
    TOUR_AUTOPLAY: true,       // steps advance by themselves; visitors can still use Next, Back, Pause and Skip
    OFFER_TIMEOUT_SECONDS: 0,  // > 0: start the tour by itself if the visitor ignores the offer this long (0 = never)
    SIGN_OUT_ON_RESET: true,   // sign out a visitor who made a profile, so the next visitor starts anonymous
  };
  // Quick overrides for testing, e.g. ?idle=5&reset=10
  const Q = new URLSearchParams(location.search);
  if (Q.get('kiosk') === '0') { document.documentElement.classList.add('kiosk-off'); return; }
  if (Q.has('idle')) CONFIG.IDLE_PROMPT_SECONDS = +Q.get('idle') || CONFIG.IDLE_PROMPT_SECONDS;
  if (Q.has('reset')) CONFIG.IDLE_RESET_SECONDS = +Q.get('reset') || CONFIG.IDLE_RESET_SECONDS;
  window.KIOSK_CONFIG = CONFIG;

  /* -------- Fresh start for every visitor: forget the last one's view -------- */
  try {
    Object.keys(localStorage).filter((k) => k.startsWith('connects.')).forEach((k) => localStorage.removeItem(k));
    localStorage.setItem('connects.welcomed', '1');   // the attract screen and this guide replace the welcome pages
    localStorage.setItem('connects.seen', '1');
    localStorage.setItem('connects.tour', '1');
  } catch (e) { /* private mode */ }
  document.documentElement.classList.add('kiosk');

  /* ---------------- Small helpers ---------------- */
  const $ = (s) => document.querySelector(s);
  const K = () => window.CONNECTS_KIOSK;   // the hook app.js exposes
  const CC = 'role-course-coordinator';
  function el(tag, attrs, ...kids) {
    const [name, ...cls] = tag.split('.');
    const e = document.createElement(name);
    if (cls.length) e.className = cls.join(' ');
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'html') e.innerHTML = v; else e.setAttribute(k, v);
    }
    kids.flat().forEach((c) => { if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c)); });
    return e;
  }
  const fmt = (s) => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const ICON = {
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5v14M15 5v14"/></svg>',
  };

  /* ================================================================
     The guided tour: every element, the reasoning behind it, and the
     theory from the Minimal Viable Argument. Seconds are reading time.
     ================================================================ */
  let timers = [];
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));
  const clearLater = () => { timers.forEach(clearTimeout); timers = []; };
  const planetRect = (id, frac = .42) => {   // a box around a node on the map, in screen pixels
    const k = K(), n = k && k.S.nodes.get(id); if (!n) return null;
    const c = k.canvas.getBoundingClientRect(), [x, y] = k.toScreen(n.x, n.y);
    const s = Math.min(c.width, c.height) * frac;
    return { left: c.left + x - s, top: c.top + y - s, width: s * 2, height: s * 2 };
  };
  const STEPS = [
    { sec: 8, spot: null,
      title: 'One map for a complex field',
      text: 'Transdisciplinary education involves many people, steps and resources. CONNECTS puts all of it on one visual map, so you see the whole before the parts.',
      why: 'Knowledge visualization: visuals help transfer complex knowledge when time is scarce and audiences differ (Burkhard, 2005).',
      before: (k) => { k.goHome(); k.setDetail(1); } },
    { sec: 9, spot: () => planetRect('core', .1),
      title: 'The sun: why it matters',
      text: 'The centre holds what every stakeholder shares: the purpose of transdisciplinary education and its value for society. What each role does sits around it.',
      why: 'Macro–micro structure: the expert walkthrough separated shared purpose from role-specific action.' },
    { sec: 9, spot: '#map',
      title: 'Every stakeholder is a planet',
      text: 'Coordinators, teachers, students, companies, NGOs and support staff each get a planet, grouped in five coloured slices: distinct, but one system.',
      why: 'Sensemaking is finding a representation that shows where each piece belongs (Russell et al., 1993).' },
    { sec: 9, spot: () => planetRect(CC),
      title: 'Start from your own role',
      text: 'This is the course coordinator: free to shape a course, yet dependent on many others. Entering through your own role shows what is relevant to you first.',
      why: 'Personalization as adaptive navigation support: the relevant route comes forward (Brusilovsky, 2001).',
      before: (k) => { k.openRings(CC, 1); k.flyToSystem(CC); } },
    { sec: 10, spot: () => planetRect(CC),
      title: 'Rings open one at a time',
      text: 'WHO, WHAT, WHEN, WHY and HOW unfold ring by ring, so you never face everything at once. You decide how deep to go.',
      why: 'Overview first, zoom and filter, then details on demand (Shneiderman, 1996). Coordinators are motivated but short on time (COM-B survey).',
      before: (k) => { k.openRings(CC, 1); k.flyToSystem(CC); const n = k.ringCount(); for (let i = 2; i <= n; i++) later(() => { k.openRings(CC, i); k.flyToSystem(CC); }, 900 + (i - 2) * 1100); } },
    { sec: 9, spot: () => planetRect(CC),
      title: 'Every ring answers one question',
      text: 'Who you are, what to do, when, why it matters and how. Each item has one clear place, building from orientation to action to theory.',
      why: 'The expert walkthrough found loose bubbles lacked an organizing principle; the five Ws give every item a function.',
      before: (k) => { k.openRings(CC, k.ringCount()); k.setDetail(2); k.flyToSystem(CC); } },
    { sec: 8, spot: '#gauge',
      title: 'Choose how much you see',
      text: 'Shapes, Labels or Links: three levels of detail, so a quick look and deep study use the same map.',
      why: 'People differ in goals, prior knowledge and time; extra clutter adds load of its own (de Jong, 2010).' },
    { sec: 10, spot: '#journey',
      title: 'A guided journey, never a cage',
      text: 'The journey walks you through the layers step by step. You can leave, switch role or jump around at any moment.',
      why: 'In testing, a closed question-based navigator felt restrictive, so guidance now lives inside the open map.',
      before: (k) => { k.openJourney(CC, { mode: 'explore', layer: 'what' }); } },
    { sec: 9, spot: () => planetRect(CC, .5),
      title: 'See who you depend on',
      text: 'The Links level draws lines to the other planets this role works with. The full picture comes from relationships, not one universal journey.',
      why: 'Relational sensemaking: cross-actor dependencies made visible and inspectable (expert walkthrough).',
      before: (k) => { k.closeJourney(true); k.setDetail(3); k.flyToSystem(CC); } },
    { sec: 8, spot: ['#search', '#pathsButton'],
      title: 'Many ways in',
      text: 'Search, Guide me and Goal paths take you straight to an answer when you only have a few minutes.',
      why: 'Several access routes, because coordinators’ opportunity is limited by time (COM-B; Michie et al., 2011).',
      before: (k) => { k.setDetail(1); k.goHome(); } },
    { sec: 8, spot: '#leftPanel',
      title: 'From understanding to action',
      text: 'Checklists, workbooks and learning snippets turn the map into practice and ask you to reflect on your own course.',
      why: 'Participants preferred formats that prompt reflection and show practical value, not only supply information.' },
    { sec: 8, spot: '.topbar__switches .seg',
      title: 'A living, governed map',
      text: 'Switch on Community to see what others added. Members contribute and vote; administrators review, so it stays current and credible.',
      why: 'A living resource gains value as its community grows; moderation guards its quality (toolkit expert interviews).' },
    { sec: 6, spot: null, last: true,
      title: 'Your turn',
      text: 'Tap any planet, open its rings or start a journey. This prototype is itself part of the research.',
      why: 'Built and refined through Research through Design (Zimmerman et al., 2007).',
      before: (k) => k.goHome() },
  ];
  // Fit the tour inside TOUR_MAX_SECONDS
  (function fit() {
    const total = STEPS.reduce((a, s) => a + s.sec, 0), max = CONFIG.TOUR_MAX_SECONDS;
    if (total > max) STEPS.forEach((s) => { s.sec = s.sec * max / total; });
  })();
  const TOUR_TOTAL = STEPS.reduce((a, s) => a + s.sec, 0);

  /* ---------------- State machine ---------------- */
  // attract -> offer -> tour -> explore -> (still?) -> resetting
  let state = 'attract';
  let lastActive = performance.now();
  const tour = { i: -1, t0: 0, spent: 0, paused: false, raf: 0 };

  function wake() {
    if (state !== 'attract') return;
    state = 'offer'; lastActive = performance.now();
    const a = $('#kioskAttract');
    a.classList.add('is-leaving');
    document.documentElement.classList.remove('kiosk-attracting');
    setTimeout(() => { a.hidden = true; window.KioskAttract && window.KioskAttract.stop(); }, CONFIG.FADE_MS);
    setTimeout(showOffer, CONFIG.FADE_MS * .6);
  }

  /* --- The offer: "Shall I show you around?" --- */
  function showOffer() {
    const k = K(); if (k) { k.goHome(); k.closeMenus(); }
    const box = $('#kioskGuide'); box.replaceChildren(); box.hidden = false;
    const card = el('div.tut__card.kiosk-guide__card.kiosk-offer', { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'kgTitle' },
      el('span.panel-label', null, 'Welcome to CONNECTS'),
      el('h2', { id: 'kgTitle' }, 'Shall I show you around?'),
      el('p', null, `A ${Math.round(TOUR_TOTAL / 60) >= 2 ? 'two' : 'short'}-minute guided tour explains every part of the map, why it was designed that way and the research behind it. You can pause or skip it at any time.`),
      el('div.card-actions', null,
        el('button.link-button', { type: 'button', onclick: () => endTour(true) }, 'Explore on my own'),
        el('span.spacer'),
        el('button.btn.btn--primary', { type: 'button', onclick: startTour, html: ICON.play + '<span>Start the tour · ' + fmt(TOUR_TOTAL) + '</span>' })));
    box.append(el('div.tut__spot.is-none'), card);
    placeCard(card, null);
    card.querySelector('.btn--primary').focus({ preventScroll: true });
    if (CONFIG.OFFER_TIMEOUT_SECONDS > 0) later(() => { if (state === 'offer') startTour(); }, CONFIG.OFFER_TIMEOUT_SECONDS * 1000);
  }

  /* --- The tour --- */
  function startTour() {
    clearLater();
    state = 'tour'; tour.i = -1; tour.paused = !CONFIG.TOUR_AUTOPLAY;
    $('#kioskGuide').replaceChildren();
    goStep(0);
    cancelAnimationFrame(tour.raf); tour.raf = requestAnimationFrame(tick);
  }
  function goStep(i) {
    clearLater();
    if (i >= STEPS.length) { endTour(); return; }
    if (i < 0) i = 0;
    tour.i = i; tour.t0 = performance.now(); tour.spent = 0;
    const st = STEPS[i], k = K();
    if (k) {
      if (i !== 7) k.closeJourney(true);
      k.endTut(); k.closeMenus(); if (k.S.selected) k.select(null);
      if (st.before) st.before(k);
    }
    renderStep(true);
    later(() => renderStep(false), st.before ? 750 : 30);   // place the spotlight once the map has flown there
  }
  function stepRect(st) {
    if (!st.spot) return null;
    if (typeof st.spot === 'function') return st.spot();
    const rs = [].concat(st.spot).map((s) => $(s)).filter((e) => e && e.getClientRects().length).map((e) => e.getBoundingClientRect());
    if (!rs.length) return null;   // several selectors: one spotlight around all of them
    const l = Math.min(...rs.map((r) => r.left)), t = Math.min(...rs.map((r) => r.top));
    const r = Math.max(...rs.map((r) => r.right)), b = Math.max(...rs.map((r) => r.bottom));
    return { left: l, top: t, width: r - l, height: b - t };
  }
  function renderStep(quick) {
    const st = STEPS[tour.i]; if (!st) return;
    const box = $('#kioskGuide'); box.hidden = false;
    let spot = box.querySelector('.tut__spot'), card = box.querySelector('.kiosk-tour');
    if (!spot) { spot = el('div.tut__spot'); box.prepend(spot); }
    if (!card || card.dataset.i !== String(tour.i)) {
      const fresh = el('div.tut__card.kiosk-guide__card.kiosk-tour', { role: 'dialog', 'aria-modal': 'false', 'aria-labelledby': 'kgTitle', 'data-i': tour.i },
        el('div.kiosk-tour__top', null,
          el('span.panel-label', null, `Guided tour · ${tour.i + 1} of ${STEPS.length}`),
          el('span.kiosk-tour__left', { 'aria-hidden': 'true' }, '')),
        el('h2', { id: 'kgTitle' }, st.title),
        el('p', null, st.text),
        el('p.kiosk-why', null, el('span.kiosk-why__tag', null, 'Why'), st.why),
        el('div.kiosk-segs', { 'aria-hidden': 'true' }, STEPS.map((s, j) => el('i', { style: `flex:${s.sec}`, class: j < tour.i ? 'is-done' : '' }, el('b')))),
        el('div.card-actions', null,
          el('button.link-button', { type: 'button', onclick: () => endTour() }, st.last ? 'Close' : 'Skip the tour'),
          el('span.spacer'),
          tour.i ? el('button.btn', { type: 'button', onclick: () => goStep(tour.i - 1) }, 'Back') : null,
          el('button.btn.kiosk-pause', { type: 'button', title: 'Pause or play the tour', 'aria-label': 'Pause the tour', onclick: togglePause }),
          el('button.btn.btn--primary', { type: 'button', onclick: () => goStep(tour.i + 1) }, st.last ? 'Start exploring' : 'Next')));
      if (card) card.replaceWith(fresh); else box.append(fresh);
      card = fresh;
      paintPause();
    }
    if (quick) { spot.className = 'tut__spot is-none'; spot.removeAttribute('style'); placeCard(card, null); return; }
    const r = stepRect(st);
    spot.className = 'tut__spot' + (r ? '' : ' is-none');
    if (r) Object.assign(spot.style, { left: r.left - 6 + 'px', top: r.top - 6 + 'px', width: r.width + 12 + 'px', height: r.height + 12 + 'px' });
    else spot.removeAttribute('style');
    placeCard(card, r);
  }
  function placeCard(card, r) {   // same placement rules as the platform's own tour
    const cw = Math.min(440, innerWidth - 24); card.style.width = cw + 'px';
    const ch = card.offsetHeight, m = 16;
    let x, y;
    if (!r) { x = (innerWidth - cw) / 2; y = (innerHeight - ch) / 2; }
    else if (r.width > innerWidth * .4 && r.height > innerHeight * .5) {   // a big area: put the card beside it
      const right = innerWidth - (r.left + r.width);
      if (right > cw + 2 * m) { x = r.left + r.width + m; y = (innerHeight - ch) / 2; }
      else if (r.left > cw + 2 * m) { x = r.left - cw - m; y = (innerHeight - ch) / 2; }
      else { x = innerWidth - cw - 24; y = innerHeight - ch - 24; }
    } else {
      x = Math.min(Math.max(r.left + r.width / 2 - cw / 2, 12), innerWidth - cw - 12);
      y = r.top + r.height + m + ch < innerHeight ? r.top + r.height + m : r.top - ch - m;
      if (y < 12) { y = Math.min(Math.max(r.top, 12), innerHeight - ch - 12); x = r.left + r.width + m + cw < innerWidth ? r.left + r.width + m : Math.max(12, r.left - cw - m); }
    }
    card.style.left = Math.round(x) + 'px'; card.style.top = Math.round(y) + 'px';
  }
  function togglePause() { tour.paused = !tour.paused; if (!tour.paused) tour.t0 = performance.now() - tour.spent * 1000; paintPause(); }
  function paintPause() {
    const b = $('#kioskGuide .kiosk-pause'); if (!b) return;
    b.innerHTML = tour.paused ? ICON.play + '<span>Play</span>' : ICON.pause + '<span>Pause</span>';
    b.setAttribute('aria-label', tour.paused ? 'Play the tour' : 'Pause the tour');
  }
  function tick(now) {
    if (state !== 'tour') return;
    tour.raf = requestAnimationFrame(tick);
    const st = STEPS[tour.i]; if (!st) return;
    if (!tour.paused) tour.spent = (now - tour.t0) / 1000;
    const p = Math.min(1, tour.spent / st.sec);
    const seg = document.querySelectorAll('#kioskGuide .kiosk-segs i');
    if (seg[tour.i]) seg[tour.i].querySelector('b').style.width = (p * 100) + '%';
    const before = STEPS.slice(0, tour.i).reduce((a, s) => a + s.sec, 0);
    const left = $('#kioskGuide .kiosk-tour__left');
    if (left) left.textContent = tour.paused ? 'Paused' : fmt(TOUR_TOTAL - before - tour.spent) + ' left';
    if (!tour.paused && p >= 1) goStep(tour.i + 1);
  }
  function endTour(fromOffer) {
    clearLater(); cancelAnimationFrame(tour.raf);
    const k = K();
    $('#kioskGuide').hidden = true; $('#kioskGuide').replaceChildren();
    if (k) { k.closeJourney(true); if (!fromOffer) k.cleanView(); }
    state = 'explore'; lastActive = performance.now();
  }

  /* ================================================================
     Idle handling: blur + "Are you still there?", then reset
     ================================================================ */
  function activity(e) {
    if (state === 'attract') {
      if (e.type === 'mousemove' || e.type === 'pointermove') {
        if (!activity.o) { activity.o = [e.clientX, e.clientY]; return; }
        if (Math.hypot(e.clientX - activity.o[0], e.clientY - activity.o[1]) < CONFIG.WAKE_DISTANCE_PX) return;
      }
      wake(); return;
    }
    if (state === 'resetting') return;
    lastActive = performance.now();
    if (!$('#kioskStill').hidden) hideStill();
  }
  ['mousemove', 'pointerdown', 'keydown', 'wheel', 'touchstart'].forEach((t) => window.addEventListener(t, activity, { passive: true, capture: true }));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) lastActive = performance.now(); });

  function showStill(left) {
    const s = $('#kioskStill');
    if (s.hidden) {
      s.hidden = false;
      document.documentElement.classList.add('kiosk-blurred');
      s.querySelector('.btn--primary').focus({ preventScroll: true });
    }
    const n = s.querySelector('[data-left]'); if (n) n.textContent = Math.ceil(left);
    const ring = s.querySelector('.kiosk-still__ring circle:last-child');
    const span = CONFIG.IDLE_RESET_SECONDS - CONFIG.IDLE_PROMPT_SECONDS;
    if (ring) ring.style.strokeDashoffset = String(113.1 * (1 - left / span));
  }
  function hideStill() { $('#kioskStill').hidden = true; document.documentElement.classList.remove('kiosk-blurred'); }

  function reset() {
    if (state === 'resetting') return;
    state = 'resetting';
    hideStill();
    const a = $('#kioskAttract');
    a.hidden = false; a.classList.add('is-leaving'); void a.offsetWidth;
    a.classList.remove('is-leaving'); a.classList.add('is-returning');
    document.documentElement.classList.add('kiosk-attracting');
    const k = K();
    const out = (CONFIG.SIGN_OUT_ON_RESET && k && k.S.me) ? k.signOut() : Promise.resolve();
    Promise.race([out, new Promise((r) => setTimeout(r, 1500))]).finally(() => {
      setTimeout(() => {
        try { Object.keys(localStorage).filter((x) => x.startsWith('connects.')).forEach((x) => localStorage.removeItem(x)); } catch (e) { /* ignore */ }
        try { sessionStorage.clear(); } catch (e) { /* ignore */ }
        location.replace(location.pathname + location.search);   // a clean page: every panel, journey and filter back to the start
      }, CONFIG.FADE_MS);
    });
  }

  setInterval(() => {
    if (state === 'attract' || state === 'resetting') return;
    if (state === 'tour' && !tour.paused) { lastActive = performance.now(); return; }   // the tour is playing: the visitor is reading
    const idle = (performance.now() - lastActive) / 1000;
    if (idle >= CONFIG.IDLE_RESET_SECONDS) reset();
    else if (idle >= CONFIG.IDLE_PROMPT_SECONDS) showStill(CONFIG.IDLE_RESET_SECONDS - idle);
  }, 200);

  /* ---------------- Start ---------------- */
  function init() {
    document.documentElement.classList.add('kiosk-attracting');
    const still = $('#kioskStill');
    still.querySelector('.btn--primary').addEventListener('click', () => { lastActive = performance.now(); hideStill(); });
    still.querySelector('[data-restart]').addEventListener('click', reset);
    $('#kioskAttract').addEventListener('click', wake);
    window.KioskAttract && window.KioskAttract.start();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

  // For testing and screenshots
  window.Kiosk = { wake, startTour, goStep, endTour, reset, showStill, get state() { return state; }, steps: STEPS, config: CONFIG };
})();
