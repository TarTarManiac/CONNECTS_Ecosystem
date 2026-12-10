/* =====================================================================
   CONNECTS demo kiosk: the attract animation
   A looping, full-screen story of connections being made, drawn in the
   platform's own visual language (dark sky, the teal sun, planets in five
   coloured slices, amber dashed links, the five rings, lime community).
   The narrative follows the Minimal Viable Argument.
   Exposes window.KioskAttract = { start(), stop() }.
   ===================================================================== */
(function () {
  'use strict';

  /* ---------- The story: one caption per scene ---------- */
  const SCENES = [
    { id: 'scatter', dur: 8,
      kicker: 'Transdisciplinary education',
      title: 'The knowledge is there. It is just scattered.',
      sub: 'Principles, toolkits, cases, methods and partners live on separate pages, in separate places.',
      src: '' },
    { id: 'coordinator', dur: 8.5,
      kicker: 'The challenge',
      title: 'Course coordinators want to act, but time is short.',
      sub: 'They have a lot of freedom to shape a course, yet depend on many others, and research often counts for more than teaching.',
      src: 'COM-B survey of course coordinators · Michie et al., 2011' },
    { id: 'sense', dur: 8.5,
      kicker: 'Sensemaking',
      title: 'Making sense means finding the right structure.',
      sub: 'Not more resources, but one representation that shows where every piece belongs.',
      src: 'Russell, Stefik, Pirolli & Card, 1993' },
    { id: 'connect', dur: 9.5,
      kicker: 'Knowledge visualization',
      title: 'One ecosystem, many connected roles.',
      sub: 'Teachers, students, support staff, companies and NGOs each play a part, and each part depends on the others.',
      src: 'Burkhard, 2005 · interviews with toolkit experts' },
    { id: 'rings', dur: 9,
      kicker: 'Progressive disclosure',
      title: 'Overview first, details on demand.',
      sub: 'Every role opens ring by ring: who, what, when, why and how. You only see what you ask for.',
      src: 'Shneiderman, 1996 · Cockburn, Karlson & Bederson, 2009' },
    { id: 'route', dur: 8.5,
      kicker: 'Personalization',
      title: 'Your route, without hiding the rest.',
      sub: 'Start from your own role and follow a clear path; every other planet stays one click away.',
      src: 'Adaptive navigation support · Brusilovsky, 2001' },
    { id: 'living', dur: 8.5,
      kicker: 'A living resource',
      title: 'A map that grows with its community.',
      sub: 'People add cases and vote on what stays relevant; curators review, so the map stays current and credible.',
      src: 'Interviews with toolkit experts · final prototype synthesis' },
    { id: 'invite', dur: 8,
      kicker: '', title: '', sub: '', src: '' },
  ];

  /* ---------- Platform colours (style.css, seed-journeys.json, api.php) ---------- */
  const C = {
    bg: '#0a0f1a', text: '#e9eef7', muted: '#9fb0cb', accent: '#2ec4b6', amber: '#ffbf47', lime: '#a3e635',
  };
  const GROUPS = [   // clockwise from the top, like the platform map
    { label: 'Higher education: teaching', color: '#4fd1c5', mid: -90, planets: ['Course coordinator', 'Teacher', 'Curriculum designer'] },
    { label: 'Students', color: '#ffd166', mid: -18, planets: ['Student'] },
    { label: 'External stakeholders', color: '#f687b3', mid: 54, planets: ['External stakeholder', 'Company', 'NGO'] },
    { label: 'Support staff', color: '#7bd389', mid: 126, planets: ['Support staff', 'Educational researcher'] },
    { label: 'Higher education: governance', color: '#b794f4', mid: 198, planets: ['Program director', 'Management', 'Quality assurance'] },
  ];
  const RINGS = [
    { name: 'WHO', color: '#4fd1c5' }, { name: 'WHAT', color: '#f6ad55' }, { name: 'WHEN', color: '#f687b3' },
    { name: 'WHY', color: '#b794f4' }, { name: 'HOW', color: '#63b3ed' },
  ];
  const FRAGMENTS = ['Principle', 'Toolkit', 'Case study', 'Method', 'Partner', 'Checklist', 'Theory', 'Workbook', 'Assessment', 'Learning goal'];
  const QUESTIONS = ['Who do I need?', 'What first?', 'When?', 'Why does it matter?', 'How do I do it?'];

  /* ---------- Helpers ---------- */
  const rad = (d) => d * Math.PI / 180;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const prog = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  function rgba(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${clamp(a, 0, 1)})`;
  }

  /* ---------- The world (unit: about half the short side of the screen) ---------- */
  const planets = [];
  GROUPS.forEach((g, gi) => {
    const n = g.planets.length;
    g.planets.forEach((label, i) => {
      const a = rad(g.mid + (n === 1 ? 0 : (i - (n - 1) / 2) * 22));
      const d = n === 1 ? .8 : (i % 2 ? .9 : .72);
      planets.push({ label, g: gi, color: g.color, x: Math.cos(a) * d, y: Math.sin(a) * d, a: 0 });
    });
  });
  const CC = planets[0];   // the course coordinator

  // Items: 30 belong to the course coordinator (6 per ring), 3 to every other planet.
  const items = [];
  RINGS.forEach((r, ri) => { for (let j = 0; j < 6; j++) items.push({ p: 0, ring: ri, j }); });
  planets.forEach((p, pi) => { if (pi) for (let j = 0; j < 3; j++) items.push({ p: pi, ring: -1, j }); });
  items.forEach((it, i) => {
    it.color = planets[it.p].color;
    it.x = (rnd() - .5) * 3; it.y = (rnd() - .5) * 2; it.tx = it.x; it.ty = it.y;
    it.a = 0; it.ta = .6; it.r = .012; it.tr = .012;
    it.ph = rnd() * Math.PI * 2; it.sp = .4 + rnd() * .6;
    it.frag = i % 6 === 0 ? FRAGMENTS[(i / 6) % FRAGMENTS.length] : null;
    // a random spot inside its group's slice, for the sensemaking scene
    const g = GROUPS[planets[it.p].g];
    const ang = rad(g.mid + (rnd() - .5) * 56), d = .3 + rnd() * .75;
    it.sx = Math.cos(ang) * d; it.sy = Math.sin(ang) * d;
    it.orb = .075 + rnd() * .03; it.oa = rnd() * Math.PI * 2;
  });
  const community = [];
  [[2, .5], [5, .45], [7, .55], [9, .5], [11, .45], [3, .6], [6, .5], [10, .5]].forEach(([pi, f], i) => {
    const p = planets[pi], a = Math.atan2(p.y, p.x) + (i % 2 ? .22 : -.22);
    const d = Math.hypot(p.x, p.y) * f + .12;
    community.push({ p: pi, x: Math.cos(a) * d, y: Math.sin(a) * d, at: .9 + i * .55 });
  });
  // The connections between roles (planet index pairs), drawn one after another.
  const LINKS = [[0, 1], [0, 2], [0, 7], [0, 10], [0, 4], [0, 8], [1, 3], [2, 11], [4, 5], [5, 9], [6, 3], [7, 11], [8, 9], [10, 11], [3, 5], [1, 7]];
  // The route on the course coordinator's planet: one item per ring.
  const ROUTE = [0, 1, 2, 3, 4].map((ri) => items.find((it) => it.p === 0 && it.ring === ri && it.j === [0, 0, 1, 1, 2][ri]));

  /* ---------- Canvas, camera, stars ---------- */
  let cv, ctx, W = 0, H = 0, U = 1, dpr = 1, raf = 0, last = 0;
  const cam = { x: 0, y: 0, k: 1, ox: .5 }, camT = { x: 0, y: 0, k: 1, ox: .5 };
  let stars = [];
  const sun = { a: 0, ta: 0 };
  let scene = 0, sceneT = 0, elapsed = 0;
  const label = { a: 0, ta: 0 };

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    U = Math.min(W, H) * .44;
    stars = Array.from({ length: Math.round(W * H / 6500) }, () => ({ x: rnd() * W, y: rnd() * H, r: rnd() * 1.1 + .2, a: rnd() * .5 + .15, ph: rnd() * 6 }));
  }
  const sx = (x) => (x - cam.x) * cam.k * U + W * cam.ox;
  const sy = (y) => (y - cam.y) * cam.k * U + H * .5;
  const sr = (r) => r * cam.k * U;

  /* ---------- Scene targets ---------- */
  function enter(i) {
    scene = i; sceneT = 0;
    const id = SCENES[i].id;
    setCaption(SCENES[i]);
    Object.assign(camT, { x: 0, y: 0, k: 1, ox: id === 'invite' ? .5 : .64 });
    sun.ta = ['connect', 'rings', 'route', 'living', 'invite'].includes(id) ? 1 : 0;
    label.ta = ['connect', 'living'].includes(id) ? 1 : 0;
    planets.forEach((p) => { p.ta = ['connect', 'rings', 'route', 'living', 'invite'].includes(id) ? 1 : 0; });
    if (id === 'coordinator') CC.ta = 1;
    if (id === 'scatter') items.forEach((it) => { it.tx = (rnd() - .5) * 3.2; it.ty = (rnd() - .5) * 2; it.ta = .55; it.tr = .012; });
    if (id === 'sense') items.forEach((it) => { it.tx = it.sx; it.ty = it.sy; it.ta = .8; it.tr = .012; });
    if (id === 'rings' || id === 'route') { Object.assign(camT, { x: CC.x, y: CC.y + .02, k: 3.1 }); planets.forEach((p) => { if (p !== CC) p.ta = .3; }); }
    if (id === 'invite') { camT.k = .82; items.forEach((it) => { it.ta = .35; }); }
  }

  /* ---------- Drawing pieces ---------- */
  function drawPlanet(p, a, showLabel) {
    if (a <= .01) return;
    const x = sx(p.x), y = sy(p.y), r = Math.max(7, Math.min(sr(.04), p === CC ? 60 : 26));
    ctx.save(); ctx.globalAlpha = a;
    const glow = ctx.createRadialGradient(x, y, r * .5, x, y, r * 3.2);
    glow.addColorStop(0, rgba(p.color, .28)); glow.addColorStop(1, rgba(p.color, 0));
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, r * 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = rgba(p.color, .45); ctx.lineWidth = Math.max(1.5, r * .16);
    ctx.beginPath(); ctx.arc(x, y, r * 1.5, 0, Math.PI * 2); ctx.stroke();
    const g = ctx.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r);
    g.addColorStop(0, '#ffffff'); g.addColorStop(.25, p.color); g.addColorStop(1, rgba(p.color, .75));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    // the person icon, as on the platform's planets
    ctx.strokeStyle = 'rgba(10,15,26,.75)'; ctx.lineWidth = Math.max(1.2, r * .11);
    ctx.beginPath(); ctx.arc(x, y - r * .2, r * .22, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y + r * .55, r * .42, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    if (showLabel > .01) {
      ctx.globalAlpha = a * showLabel;
      ctx.fillStyle = C.text; ctx.font = `600 ${clamp(r * .95, 12, 17)}px Inter, system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillText(p.label, x, y + r * 1.75);
    }
    ctx.restore();
  }
  function drawSun(a) {
    if (a <= .01) return;
    const x = sx(0), y = sy(0), r = Math.max(14, sr(.075));
    ctx.save(); ctx.globalAlpha = a;
    const halo = ctx.createRadialGradient(x, y, r, x, y, r * 4);
    halo.addColorStop(0, 'rgba(46,196,182,.32)'); halo.addColorStop(1, 'rgba(46,196,182,0)');
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(x, y, r * 4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(46,196,182,.35)'; ctx.setLineDash([4, 6]); ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(x, y, r * 1.9, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    const g = ctx.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r);
    g.addColorStop(0, '#d8fffa'); g.addColorStop(.35, '#4fd1c5'); g.addColorStop(1, '#0d6f66');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  function dashedLine(x1, y1, x2, y2, color, a, w, p = 1, dash = [6, 6]) {
    if (a <= .01 || p <= 0) return;
    ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = color; ctx.lineWidth = w; ctx.setLineDash(dash);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 + (x2 - x1) * p, y1 + (y2 - y1) * p); ctx.stroke();
    ctx.restore();
  }

  /* ---------- One frame ---------- */
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - (last || now)) / 1000); last = now;
    sceneT += dt; elapsed += dt;
    if (sceneT >= SCENES[scene].dur) enter((scene + 1) % SCENES.length);
    const id = SCENES[scene].id, t = sceneT;

    // camera and fades
    const f = 1 - Math.exp(-dt * 1.8);
    cam.x += (camT.x - cam.x) * f; cam.y += (camT.y - cam.y) * f; cam.k += (camT.k - cam.k) * f; cam.ox += (camT.ox - cam.ox) * f;
    const fa = 1 - Math.exp(-dt * 2.4);
    sun.a += (sun.ta - sun.a) * fa; label.a += (label.ta - label.a) * fa;
    planets.forEach((p) => { p.a += ((p.ta || 0) - p.a) * fa; });

    // item targets that move every frame
    if (id === 'coordinator') {
      items.forEach((it, i) => {
        const ang = it.ph + elapsed * .12 * it.sp, d = .45 + (i % 7) * .1;
        it.tx = Math.cos(ang) * d * 1.25; it.ty = Math.sin(ang) * d * .8; it.ta = .55;
      });
    }
    if (['connect', 'living', 'invite'].includes(id)) {
      items.forEach((it) => {
        const p = planets[it.p], ang = it.oa + elapsed * .25 * it.sp;
        it.tx = p.x + Math.cos(ang) * it.orb; it.ty = p.y + Math.sin(ang) * it.orb; it.tr = .008;
        it.ta = id === 'invite' ? .35 : .85;
      });
    }
    if (id === 'rings' || id === 'route') {
      items.forEach((it) => {
        const p = planets[it.p];
        if (it.p !== 0) { const ang = it.oa + elapsed * .25 * it.sp; it.tx = p.x + Math.cos(ang) * it.orb; it.ty = p.y + Math.sin(ang) * it.orb; it.ta = .5; return; }
        const R = .085 + it.ring * .045, ang = rad(-75 + (it.j + .5) * 55 + it.ring * 4);   // leaves the top free for the ring names
        it.tx = CC.x + Math.cos(ang) * R; it.ty = CC.y + Math.sin(ang) * R; it.tr = .0085;
        const shown = id === 'route' || t > .9 + it.ring * .95;
        it.ta = shown ? (id === 'route' && !ROUTE.includes(it) ? .35 : 1) : 0;
        it.color = shown ? RINGS[it.ring].color : planets[0].color;
      });
    } else items.forEach((it) => { it.color = planets[it.p].color; });

    const fp = 1 - Math.exp(-dt * 1.5);
    items.forEach((it) => {
      it.x += (it.tx - it.x) * fp; it.y += (it.ty - it.y) * fp;
      it.a += (it.ta - it.a) * fa; it.r += (it.tr - it.r) * fa;
    });

    /* --- draw --- */
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
    const neb = ctx.createRadialGradient(W * cam.ox, H * .5, 0, W * cam.ox, H * .5, Math.max(W, H) * .7);
    neb.addColorStop(0, 'rgba(46,196,182,.07)'); neb.addColorStop(.6, 'rgba(21,30,49,.25)'); neb.addColorStop(1, 'rgba(10,15,26,0)');
    ctx.fillStyle = neb; ctx.fillRect(0, 0, W, H);
    stars.forEach((s) => { ctx.globalAlpha = s.a * (.7 + .3 * Math.sin(elapsed * .8 + s.ph)); ctx.fillStyle = '#cfd8ea'; ctx.fillRect(s.x, s.y, s.r, s.r); });
    ctx.globalAlpha = 1;

    // Sensemaking and later: the five slices
    const sliceA = id === 'sense' ? ease(prog(t, .3, 2.2)) : (['connect', 'living'].includes(id) ? 1 : (id === 'invite' ? .4 : 0));
    if (sliceA > 0 && !(id === 'rings' || id === 'route')) {
      GROUPS.forEach((g) => {
        const a0 = rad(g.mid - 36), a1 = rad(g.mid + 36);
        ctx.save(); ctx.globalAlpha = sliceA;
        const wedge = ctx.createRadialGradient(sx(0), sy(0), 0, sx(0), sy(0), sr(1.15));
        wedge.addColorStop(0, rgba(g.color, 0)); wedge.addColorStop(.5, rgba(g.color, .07)); wedge.addColorStop(1, rgba(g.color, .02));
        ctx.fillStyle = wedge; ctx.beginPath(); ctx.moveTo(sx(0), sy(0)); ctx.arc(sx(0), sy(0), sr(1.15), a0, a1); ctx.closePath(); ctx.fill();
        ctx.restore();
        const p = id === 'sense' ? ease(prog(t, .2, 1.8)) : 1;
        dashedLine(sx(Math.cos(a0) * .16), sy(Math.sin(a0) * .16), sx(Math.cos(a0) * 1.15), sy(Math.sin(a0) * 1.15), rgba(g.color, .9), .45 * sliceA, 1.2, p, [5, 7]);
        if (id === 'sense' || id === 'connect') {
          const la = id === 'sense' ? prog(t, 1.4, 2.6) : (1 - prog(t, 0, 1.2));
          if (la > 0) {
            ctx.save(); ctx.globalAlpha = la * .95; ctx.fillStyle = g.color; ctx.font = '700 13px Inter, system-ui, sans-serif';
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText(g.label.toUpperCase(), sx(Math.cos(rad(g.mid)) * .5), sy(Math.sin(rad(g.mid)) * .5));
            ctx.restore();
          }
        }
      });
    }

    // Connections: sun to every planet, then planet to planet
    if (['connect', 'living', 'invite', 'rings', 'route'].includes(id)) {
      const base = id === 'connect' ? 1 : (id === 'invite' ? .35 : .55);
      planets.forEach((p, i) => {
        const pr = id === 'connect' ? ease(prog(t, .5 + i * .06, 1.6 + i * .06)) : 1;
        dashedLine(sx(0), sy(0), sx(p.x), sy(p.y), rgba(p.color, .9), .28 * base, 1, pr, [3, 6]);
      });
      LINKS.forEach(([a, b], i) => {
        const pa = planets[a], pb = planets[b];
        const start = 1.8 + i * .32, pr = id === 'connect' ? ease(prog(t, start, start + .9)) : 1;
        dashedLine(sx(pa.x), sy(pa.y), sx(pb.x), sy(pb.y), C.amber, .6 * base, 1.6, pr, [7, 6]);
        if (pr > 0 && (id === 'connect' || id === 'living')) {   // a pulse of light travelling along the link
          const q = ((elapsed * .35 + i * .17) % 1) * pr;
          const x = sx(pa.x + (pb.x - pa.x) * q), y = sy(pa.y + (pb.y - pa.y) * q);
          ctx.save(); ctx.globalAlpha = .9 * base; ctx.fillStyle = C.amber; ctx.shadowColor = C.amber; ctx.shadowBlur = 10;
          ctx.beginPath(); ctx.arc(x, y, 2.4, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        }
      });
    }

    // Rings of the course coordinator
    if (id === 'rings' || id === 'route') {
      RINGS.forEach((r, ri) => {
        const a = id === 'route' ? 1 : prog(t, .6 + ri * .95, 1.3 + ri * .95);
        if (a <= 0) return;
        const R = .085 + ri * .045;
        ctx.save(); ctx.globalAlpha = a * .55; ctx.strokeStyle = r.color; ctx.lineWidth = 1.3; ctx.setLineDash([2, 5]);
        ctx.beginPath(); ctx.arc(sx(CC.x), sy(CC.y), sr(R) * (.85 + .15 * ease(a)), 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
        ctx.globalAlpha = a; ctx.fillStyle = r.color; ctx.font = '700 13px Inter, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const lx = sx(CC.x), ly = sy(CC.y - R);
        ctx.fillStyle = 'rgba(10,15,26,.85)'; const w = ctx.measureText(r.name).width + 14;
        ctx.beginPath(); ctx.roundRect(lx - w / 2, ly - 10, w, 20, 10); ctx.fill();
        ctx.fillStyle = r.color; ctx.fillText(r.name, lx, ly + .5);
        ctx.restore();
      });
    }
    // The route: one step per ring, joined up
    if (id === 'route') {
      const p = ease(prog(t, .6, 3.6));
      const pts = [[CC.x, CC.y], ...ROUTE.map((it) => [it.x, it.y])];
      ctx.save(); ctx.strokeStyle = C.amber; ctx.lineWidth = 3; ctx.shadowColor = C.amber; ctx.shadowBlur = 12; ctx.globalAlpha = .95;
      ctx.beginPath(); ctx.moveTo(sx(pts[0][0]), sy(pts[0][1]));
      const segs = pts.length - 1, upto = p * segs;
      for (let i = 1; i <= segs; i++) {
        const q = clamp(upto - (i - 1), 0, 1); if (q <= 0) break;
        const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
        ctx.lineTo(sx(x0 + (x1 - x0) * q), sy(y0 + (y1 - y0) * q));
      }
      ctx.stroke(); ctx.restore();
      ROUTE.forEach((it, i) => {
        if (upto < i + 1) return;
        ctx.save(); ctx.strokeStyle = C.amber; ctx.lineWidth = 2; ctx.globalAlpha = .9;
        ctx.beginPath(); ctx.arc(sx(it.x), sy(it.y), sr(it.r) + 6, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      });
    }

    // Items (bubbles)
    items.forEach((it) => {
      if (it.a <= .01) return;
      const x = sx(it.x + Math.sin(elapsed * it.sp + it.ph) * .006), y = sy(it.y + Math.cos(elapsed * it.sp * .8 + it.ph) * .006);
      const r = Math.max(2.2, sr(it.r));
      ctx.save(); ctx.globalAlpha = it.a;
      ctx.fillStyle = rgba(it.color, .9); ctx.shadowColor = it.color; ctx.shadowBlur = r * 1.6;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      if (it.frag && (id === 'scatter')) {
        ctx.save(); ctx.globalAlpha = it.a * prog(t, .8, 2) * (1 - prog(t, 7, 8)) * .9; ctx.fillStyle = C.muted; ctx.font = '500 13px Inter, system-ui, sans-serif';
        ctx.textAlign = 'center'; ctx.fillText(it.frag, x, y - r - 8); ctx.restore();
      }
    });

    // The coordinator alone among the questions
    if (id === 'coordinator') {
      const a = ease(prog(t, .2, 1.4));
      const P = { ...CC, x: 0, y: 0 };
      drawPlanet(P, a, a);
      QUESTIONS.forEach((q, i) => {
        const qa = prog(t, 1.4 + i * .7, 2.2 + i * .7) * (1 - prog(t, 7.6, 8.4));
        if (qa <= 0) return;
        const ang = rad(-150 + i * 75), d = .42 + (i % 2) * .12;
        const x = sx(Math.cos(ang) * d * 1.2), y = sy(Math.sin(ang) * d * .9);
        ctx.save(); ctx.globalAlpha = qa; ctx.font = '600 16px Inter, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const w = ctx.measureText(q).width + 22;
        ctx.fillStyle = 'rgba(21,30,49,.9)'; ctx.strokeStyle = 'rgba(43,58,90,1)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.roundRect(x - w / 2, y - 15, w, 30, 15); ctx.fill(); ctx.stroke();
        ctx.fillStyle = C.text; ctx.fillText(q, x, y + 1);
        dashedLine(sx(0), sy(0), x, y, C.muted, qa * .35, 1, 1, [2, 5]);
        ctx.restore();
      });
    }

    // Sun and planets
    drawSun(sun.a);
    planets.forEach((p) => { if (id !== 'coordinator') drawPlanet(p, p.a, label.a * (p === CC && (id === 'rings' || id === 'route') ? 0 : 1)); });
    if ((id === 'rings' || id === 'route')) {
      ctx.save(); ctx.globalAlpha = .95; ctx.fillStyle = C.text; ctx.font = '600 15px Inter, system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('Course coordinator', sx(CC.x), sy(CC.y + .085 + 4 * .045) + 26); ctx.restore();
    }

    // Community: lime, dashed, popping in
    if (id === 'living' || id === 'invite') {
      community.forEach((c) => {
        const a = id === 'living' ? ease(prog(t, c.at, c.at + .6)) : .5;
        if (a <= 0) return;
        const p = planets[c.p], x = sx(c.x), y = sy(c.y), r = Math.max(5, sr(.018)) * (id === 'living' ? (1 + .5 * (1 - a)) : 1);
        dashedLine(sx(p.x), sy(p.y), x, y, C.lime, .7 * a, 1.4, a, [4, 4]);
        ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = rgba(C.lime, .3); ctx.strokeStyle = C.lime; ctx.lineWidth = 1.6; ctx.setLineDash([3, 3]);
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore();
      });
    }
    // The finale fades the scene down behind the invitation
    if (id === 'invite') {
      ctx.fillStyle = `rgba(10,15,26,${.45 * ease(prog(t, 0, 1.2)) * (1 - prog(t, 7.2, 8))})`; ctx.fillRect(0, 0, W, H);
    }
    renderDots();
  }

  /* ---------- Captions (DOM, so text stays crisp and accessible) ---------- */
  let capEl, finaleEl, dotsEl, dotsKey = -1;
  function setCaption(s) {
    if (!capEl) return;
    const isInvite = s.id === 'invite';
    capEl.classList.remove('is-in');
    finaleEl.classList.toggle('is-in', isInvite);
    clearTimeout(setCaption.t);
    setCaption.t = setTimeout(() => {
      if (isInvite) return;
      capEl.querySelector('[data-k]').textContent = s.kicker;
      capEl.querySelector('[data-t]').textContent = s.title;
      capEl.querySelector('[data-s]').textContent = s.sub;
      const src = capEl.querySelector('[data-r]'); src.textContent = s.src; src.hidden = !s.src;
      capEl.classList.add('is-in');
    }, 450);
  }
  function renderDots() {
    if (!dotsEl || dotsKey === scene) return;
    dotsKey = scene;
    dotsEl.replaceChildren(...SCENES.map((_, i) => { const d = document.createElement('i'); if (i === scene) d.className = 'is-on'; else if (i < scene) d.className = 'is-done'; return d; }));
  }

  /* ---------- Public ---------- */
  function start() {
    cv = document.getElementById('kioskCanvas'); if (!cv) return;
    ctx = cv.getContext('2d');
    capEl = document.getElementById('kioskCaption'); finaleEl = document.getElementById('kioskFinale'); dotsEl = document.getElementById('kioskDots');
    resize(); window.addEventListener('resize', resize);
    elapsed = 0; last = 0; dotsKey = -1;
    Object.assign(cam, { x: 0, y: 0, k: 1, ox: .64 });
    enter(0);
    cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
  }
  function stop() { cancelAnimationFrame(raf); raf = 0; window.removeEventListener('resize', resize); }
  function jump(i) { enter(clamp(i, 0, SCENES.length - 1)); }   // for screenshots and testing
  window.KioskAttract = { start, stop, jump, scenes: SCENES };
})();
