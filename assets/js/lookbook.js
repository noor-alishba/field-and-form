/* FIELD & FORM — the six-look interactive lookbook.
   Motion, ramp and timings are carried over unchanged from the original single-screen build.
   Differences: it lives inside a scrolling page, its "+" opens the shared quick-add,
   and page scrolling is only taken over while the lookbook fills the screen. */
(function () {
  'use strict';
  var FF = window.FF, D = FF.D;
  var section = document.getElementById('lookbook');
  if (!section) return;

  var LOOKS = D.LOOKS.map(function (L) { return Object.assign({}, L); });
  var N = 6;
  // x (wide/short), x (stacked), foot rise, scale, opacity
  var SLOTS = [
    [.818, .8, 0, 1, 1],
    [.586, .555, .061, .8, 1],
    [.368, .363, .095, .64, .97],
    [.18, .205, .11, .55, .82],
    [.027, .068, .142, .436, .5],
    [-.13, -.13, .16, .38, 0]
  ];

  var clamp = function (v, a, b) { if (a === undefined) a = 0; if (b === undefined) b = 1; return Math.min(b, Math.max(a, v)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var mod = function (n, m) { return ((n % m) + m) % m; };
  var smooth = function (t) { return t * t * (3 - 2 * t); };
  var halfSine = function (t) { return (t <= 0 || t >= 1) ? 0 : Math.sin(Math.PI * t); };
  function cubicBezier(x1, y1, x2, y2) {
    var bx = function (u) { return 3 * u * (1 - u) * (1 - u) * x1 + 3 * u * u * (1 - u) * x2 + u * u * u; };
    var by = function (u) { return 3 * u * (1 - u) * (1 - u) * y1 + 3 * u * u * (1 - u) * y2 + u * u * u; };
    return function (t) {
      if (t <= 0) return 0;
      if (t >= 1) return 1;
      var lo = 0, hi = 1;
      for (var i = 0; i < 22; i++) { var u = (lo + hi) / 2; if (bx(u) < t) lo = u; else hi = u; }
      return by((lo + hi) / 2);
    };
  }
  var GLIDE = cubicBezier(.75, 0, .3, .95);

  var $ = function (id) { return document.getElementById(id); };
  var stage = $('lb-stage'), intro = $('lb-title'), looksEl = $('lb-looks'), slotsEl = $('lb-slots'), pill = $('lb-pill');
  var panel = $('lb-panel'), scroller = $('lb-scroller'), cards = $('lb-cards'), countEl = $('lb-count');
  var sb = $('lb-sb'), thumb = $('lb-thumb'), live = $('lb-live');

  var mqStacked = matchMedia('(max-aspect-ratio: 115/100), (max-width: 540px)');
  var mqShort = matchMedia('(min-aspect-ratio: 115/100) and (max-height: 500px) and (min-width: 541px)');
  var mqReduced = matchMedia('(prefers-reduced-motion: reduce)');
  var reduced = mqReduced.matches;
  if (mqReduced.addEventListener) mqReduced.addEventListener('change', function (e) { reduced = e.matches; });

  var G = { layout: 'wide', W: 1, H: 1, S: 100, floor: 100 };
  var sheet = null, ready = false;
  var front = 0, mode = 'rest', tm = null, tk = null;
  var P = 0, V = 0, target = 0, shownP = 0, shownLock = false;
  var wheelDir = 0, snapTimer = 0, snapPending = false, engageP = null, engageDir = 0;
  var pressed = false, dragging = false, drag = null, swallow = false, swallowTimer = 0;
  var speedNow = 0;
  var hoverSlot = null, pillLook = -1, pillOp = 0, pillW = 0;
  var nextAuto = Infinity, overPanel = false, lastPanelTouch = -1e9, inView = false;
  var panelTarget = null, panelPos = 0, swapPending = false;
  var R = [];

  var slotOf = function (i) { return mod(i - front, N); };
  var lookAt = function (s) { return mod(front + s, N); };
  var slotX = function (s) { return SLOTS[s][G.layout === 'stacked' ? 1 : 0]; };
  var slotState = function (s) { return { x: slotX(s), rise: SLOTS[s][2], scale: SLOTS[s][3], op: SLOTS[s][4], blur: 0 }; };

  /* ---------- build ---------- */
  LOOKS.forEach(function (L, i) {
    var el = document.createElement('div');
    el.className = 'lb-look';
    var sh = document.createElement('div');
    sh.className = 'lb-shadow';
    sh.style.width = (L.sw * 100) + '%';
    sh.style.left = ((L.sc - L.sw / 2) * 100) + '%';
    var cv = document.createElement('canvas');
    el.appendChild(sh); el.appendChild(cv);
    looksEl.appendChild(el);
    Object.assign(L, { el: el, canvas: cv, bs: -1, nh: 0, nw: 0, tr: '', opS: '', fS: '', zS: '', px: { left: 0, top: 0 } });
    R[i] = slotState(i);
  });

  var slotBtns = [];
  for (var s0 = 0; s0 < 5; s0++) (function (s) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'lb-slot';
    b.addEventListener('click', function () { advance(s, true); });
    b.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') hoverSlot = s; });
    b.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse' && hoverSlot === s) hoverSlot = null; });
    b.addEventListener('focus', function () { try { if (b.matches(':focus-visible')) hoverSlot = s; } catch (_) {} });
    b.addEventListener('blur', function () { if (hoverSlot === s) hoverSlot = null; });
    slotsEl.appendChild(b);
    slotBtns.push(b);
  })(s0);

  function updateLabels() {
    slotBtns.forEach(function (b, s) {
      var name = LOOKS[lookAt(s)].name;
      b.setAttribute('aria-label', s === 0 ? name + ', current look' : 'Show the ' + name + ' look');
    });
  }

  /* ---------- panel ---------- */
  function renderPanel() {
    var L = LOOKS[front];
    cards.innerHTML = L.pieces.map(function (id) {
      var p = D.byId[id];
      return '<li class="lb-card">' +
        '<a class="lb-pack" href="' + FF.productUrl(p) + '" tabindex="-1" aria-hidden="true"><span class="lb-pack-area"><span class="lb-pack-img" data-p="' + p.id + '"></span></span></a>' +
        '<button class="lb-plus" type="button" data-qadd="' + p.id + '" aria-label="Add ' + FF.esc(p.name) + ' to bag">' + FF.icon.plus + '</button>' +
        '<div class="lb-text"><a class="lb-pname" href="' + FF.productUrl(p) + '">' + FF.esc(p.name) + '</a>' +
        '<p class="lb-pdesc">' + FF.esc(p.desc) + '</p><p class="lb-price">' + FF.money(p.price) + '</p></div></li>';
    }).join('');
    countEl.textContent = L.pieces.length + ' PIECES';
    scroller.scrollTop = 0;
    panelTarget = null;
    fitPacks();
    updateThumb();
  }
  function swapPanel() {
    if (reduced) { renderPanel(); return; }
    cards.style.opacity = '0';
    if (swapPending) return;
    swapPending = true;
    setTimeout(function () {
      swapPending = false;
      renderPanel();
      cards.style.opacity = '';
      if (cards.animate) cards.animate([{ opacity: .35 }, { opacity: 1 }], { duration: 30 });
    }, 40);
  }
  function fitPacks() {
    Array.prototype.forEach.call(cards.querySelectorAll('.lb-pack-img'), function (el) {
      var area = el.parentElement, aw = area.clientWidth, ah = area.clientHeight;
      if (!aw || !ah) return;
      var b = D.byId[el.getAttribute('data-p')].box, x = b[0], y = b[1], w = b[2], h = b[3];
      var ex = x - .045 * w, ey = y - .035 * h, ew = 1.09 * w, eh = 1.07 * h;
      var k = Math.min(aw * .8 / Math.max(w, 470), ah * .8 / Math.max(h, 540));
      el.style.width = (ew * k) + 'px';
      el.style.height = (eh * k) + 'px';
      el.style.left = ((aw - ew * k) / 2) + 'px';
      el.style.top = ((ah - eh * k) / 2) + 'px';
      el.style.backgroundSize = (3200 * k) + 'px ' + (2560 * k) + 'px';
      el.style.backgroundPosition = (-ex * k) + 'px ' + (-ey * k) + 'px';
    });
  }
  function announce() {
    var L = LOOKS[front];
    live.textContent = L.name + ', ' + L.pieces.length + ' pieces';
  }

  /* custom scrollbar */
  function updateThumb() {
    var vh = scroller.clientHeight, ch = scroller.scrollHeight;
    if (ch <= vh + 1) { sb.classList.add('off'); return; }
    sb.classList.remove('off');
    var th = Math.max(28, vh * vh / ch);
    var top = (vh - th) * scroller.scrollTop / (ch - vh);
    thumb.style.height = th + 'px';
    thumb.style.transform = 'translateY(' + top + 'px)';
  }
  var tdrag = null;
  sb.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    sb.setPointerCapture(e.pointerId);
    tdrag = { id: e.pointerId, y: e.clientY, s: scroller.scrollTop };
    panelTarget = null;
  });
  sb.addEventListener('pointermove', function (e) {
    if (!tdrag || e.pointerId !== tdrag.id) return;
    scroller.scrollTop = tdrag.s + (e.clientY - tdrag.y) * scroller.scrollHeight / scroller.clientHeight;
  });
  var endT = function (e) { if (tdrag && e.pointerId === tdrag.id) tdrag = null; };
  sb.addEventListener('pointerup', endT);
  sb.addEventListener('pointercancel', endT);

  /* smooth panel wheel; at either end the wheel passes on to the page */
  panel.addEventListener('wheel', function (e) {
    if (e.ctrlKey || reduced) return;
    var d = e.deltaY;
    if (e.deltaMode === 1) d *= 32; else if (e.deltaMode === 2) d *= scroller.clientHeight;
    var max = scroller.scrollHeight - scroller.clientHeight;
    var pos = panelTarget === null ? scroller.scrollTop : panelTarget;
    if ((d < 0 && pos <= 0) || (d > 0 && pos >= max - 1) || max <= 0) return;
    e.preventDefault();
    if (panelTarget === null) { panelTarget = scroller.scrollTop; panelPos = scroller.scrollTop; }
    panelTarget = clamp(panelTarget + d, 0, Math.max(0, max));
  }, { passive: false });
  scroller.addEventListener('keydown', function () { panelTarget = null; });
  scroller.addEventListener('scroll', function () { updateThumb(); restartAuto(); }, { passive: true });
  panel.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') overPanel = true; });
  panel.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') { overPanel = false; restartAuto(); } });
  ['touchstart', 'touchmove', 'touchend'].forEach(function (t) {
    panel.addEventListener(t, function () { lastPanelTouch = performance.now(); if (t === 'touchstart') panelTarget = null; }, { passive: true });
  });
  document.addEventListener('visibilitychange', restartAuto);
  // adding to bag from the panel restarts the timer
  panel.addEventListener('click', function (e) { if (e.target.closest('[data-qadd]')) restartAuto(); });

  /* ---------- geometry ---------- */
  function layout() {
    G.layout = mqStacked.matches ? 'stacked' : (mqShort.matches ? 'short' : 'wide');
    var W = G.W = stage.clientWidth || 1;
    var H = G.H = stage.clientHeight || 1;
    var titleBottom = intro.offsetTop + intro.offsetHeight;
    var introRight = intro.offsetLeft + intro.offsetWidth;
    var pillH = pill.offsetHeight || 22;
    var S, floor;
    if (G.layout === 'wide') {
      S = Math.min(H * .658, W * .54);
      floor = H * .838 - .3 * (H * .658 - S);
    } else if (G.layout === 'short') {
      floor = H - 18;
      S = Math.min((floor - 76) / 1.035, W * .56);
    } else {
      floor = H - Math.max(14, H * .045);
      S = Math.min((floor - titleBottom - 28) / 1.015, W * .68);
    }
    if (G.layout !== 'stacked') {
      for (var s = 1; s <= 4; s++) {
        var rise = SLOTS[s][2], scale = SLOTS[s][3];
        if (slotX(s) * W - S * scale * .22 <= introRight) {
          S = Math.min(S, (floor - titleBottom - 8 - pillH) / (scale * 1.09 + rise));
        }
      }
    }
    G.S = Math.max(80, S);
    G.floor = floor;
    LOOKS.forEach(function (L) {
      var ch = L.crop[3], cw = L.crop[2];
      L.nh = G.S * ch / 1064;
      L.nw = L.nh * cw / ch;
      L.el.style.width = L.nw + 'px';
      L.el.style.height = L.nh + 'px';
      L.tr = '';
      paint(L);
    });
    for (var k = 0; k < 5; k++) {
      var rs = SLOTS[k][2], sc = SLOTS[k][3];
      var right = k === 0 ? W : (slotX(k - 1) + slotX(k)) / 2 * W;
      var left = k === 4 ? 0 : (slotX(k) + slotX(k + 1)) / 2 * W;
      var bottom = G.floor - rs * G.S + 8;
      var top = Math.max(52, bottom - sc * G.S * 1.16 - 8);
      var st = slotBtns[k].style;
      st.left = left + 'px'; st.width = Math.max(0, right - left) + 'px';
      st.top = top + 'px'; st.height = Math.max(0, bottom - top) + 'px';
    }
    pillW = pill.offsetWidth;
    renderFrame(performance.now(), 0);
  }

  function paint(L) {
    if (!sheet) return;
    var cx = L.crop[0], cy = L.crop[1], cw = L.crop[2], ch = L.crop[3];
    var bs = Math.min(1, L.nh * Math.min(window.devicePixelRatio || 1, 2) / ch);
    if (Math.abs(bs - L.bs) < 1e-4) return;
    L.bs = bs;
    var c = L.canvas;
    c.width = Math.max(1, Math.round(cw * bs));
    c.height = Math.max(1, Math.round(ch * bs));
    var x = c.getContext('2d');
    x.imageSmoothingEnabled = true;
    x.imageSmoothingQuality = 'high';
    x.clearRect(0, 0, c.width, c.height);
    x.drawImage(sheet, cx, cy, cw, ch, 0, 0, c.width, c.height);
    if (L.patches.length) {
      x.globalCompositeOperation = 'destination-out';
      L.patches.forEach(function (poly) {
        x.beginPath();
        poly.forEach(function (pt, j) {
          var X = (pt[0] - cx) * bs, Y = (pt[1] - cy) * bs;
          if (j) x.lineTo(X, Y); else x.moveTo(X, Y);
        });
        x.closePath();
        x.fill();
      });
      x.globalCompositeOperation = 'source-over';
    }
  }

  function apply(i, st, z) {
    var L = LOOKS[i];
    R[i] = st;
    var left = st.x * G.W - L.nw * st.scale / 2;
    var top = G.floor - st.rise * G.S - L.nh * st.scale;
    L.px.left = left; L.px.top = top;
    var tr = 'translate3d(' + left.toFixed(2) + 'px,' + top.toFixed(2) + 'px,0) scale(' + st.scale.toFixed(4) + ')';
    if (tr !== L.tr) { L.el.style.transform = tr; L.tr = tr; }
    var op = clamp(st.op).toFixed(3);
    if (op !== L.opS) { L.el.style.opacity = op; L.opS = op; }
    var f = st.blur > .05 ? 'blur(' + (st.blur * (G.S / 592) / Math.max(st.scale, .4)).toFixed(2) + 'px)' : 'none';
    if (f !== L.fS) { L.el.style.filter = f; L.fS = f; }
    var zs = String(z);
    if (zs !== L.zS) { L.el.style.zIndex = zs; L.zS = zs; }
  }

  /* ---------- Motion A: timed advance ---------- */
  function advance(k, user) {
    if (!ready || k <= 0) return;
    var now = performance.now();
    clearTimeout(snapTimer); snapPending = false; wheelDir = 0; tk = null; engageP = null;
    var start = R.map(function (r) { return Object.assign({}, r); });
    var oldSlots = LOOKS.map(function (_, i) { return slotOf(i); });
    var clicked = lookAt(k);
    front = mod(front + k, N);
    P = target = shownP = front; V = 0; shownLock = false;
    var ns = LOOKS.map(function (_, i) { return slotOf(i); });
    var wrapping = oldSlots.map(function (s) { return s < k; });
    var z = ns.map(function (s, i) { return wrapping[i] ? 1 : 10 - s; });
    tm = { t0: now, k: k, start: start, ns: ns, wrapping: wrapping, popping: k > 1 ? clicked : -1, z: z };
    mode = reduced ? 'rest' : 'timed';
    updateLabels();
    swapPanel();
    if (user) announce();
    restartAuto();
  }
  function timedFrame(now) {
    var e = now - tm.t0;
    if (e >= 1030) { mode = 'rest'; tm = null; restFrame(); return; }
    var p = GLIDE(clamp((e - 33) / 780));
    for (var i = 0; i < N; i++) {
      var s = tm.start[i], ns = tm.ns[i], T = slotState(ns);
      var x = lerp(s.x, T.x, p), rise = lerp(s.rise, T.rise, p);
      var scale, op, blur = 0;
      if (i === tm.popping) {
        var q = 1 - Math.pow(1 - clamp(e / 75), 2);
        scale = lerp(s.scale, T.scale, q);
        op = lerp(s.op, T.op, q);
      } else {
        scale = lerp(s.scale, ns === 1 ? T.scale / 1.065 : T.scale, p);
        if (ns === 1) scale *= 1 + .065 * smooth(clamp((e - 800) / 230));
        op = lerp(s.op, T.op, p);
      }
      if (tm.wrapping[i]) {
        var g = halfSine((e - 150) / 540);
        op *= 1 - .68 * g;
        blur = 7 * g;
      } else if (i !== tm.popping) {
        blur = 1.8 * halfSine((e - 280) / 340);
      }
      blur = Math.max(blur, (s.blur || 0) * (1 - smooth(clamp(e / 280))));
      apply(i, { x: x, rise: rise, scale: scale, op: op, blur: blur }, tm.z[i]);
    }
  }
  function restFrame() {
    for (var i = 0; i < N; i++) { var s = slotOf(i); apply(i, slotState(s), 10 - s); }
  }

  /* ---------- Motion B: continuous position ---------- */
  function stateAt(p, i, speed) {
    var B = Math.floor(p + 1e-6), q = clamp(p - B), s = mod(i - B, N);
    if (q < 1e-4) return { st: slotState(s), z: 10 - s };
    var d = mod(s - 1, N), a = slotState(s), b = slotState(d);
    var st = { x: lerp(a.x, b.x, q), rise: lerp(a.rise, b.rise, q), scale: lerp(a.scale, b.scale, q), op: lerp(a.op, b.op, q), blur: 0 };
    var m = Math.sin(Math.PI * q);
    if (s === 0) {
      var g = Math.pow(m, .7);
      st.op *= 1 - .68 * g;
      st.blur = 7 * g;
      return { st: st, z: 1 };
    }
    st.blur = 1.8 * m * clamp(Math.abs(speed) / 2);
    return { st: st, z: 10 - d };
  }
  function takeover(now) {
    if (mode === 'scroll') return;
    var p0 = front, v0 = 0;
    if (mode === 'timed' && tm && tm.k === 1) {
      var e = now - tm.t0;
      if (e < 1030) {
        p0 = front - 1 + GLIDE(clamp((e - 33) / 780));
        v0 = (GLIDE(clamp((e + 8 - 33) / 780)) - GLIDE(clamp((e - 8 - 33) / 780))) / 16 * 1000;
      }
    }
    P = p0; V = v0; target = front; shownP = front;
    shownLock = Math.abs(P - shownP) > .54;
    if (!reduced) {
      var d = [];
      for (var i = 0; i < N; i++) {
        var st = stateAt(P, i, V).st, r = R[i];
        d.push({ x: r.x - st.x, rise: r.rise - st.rise, scale: r.scale - st.scale, op: r.op - st.op, blur: (r.blur || 0) - st.blur });
      }
      tk = { t0: now, d: d };
    } else tk = null;
    tm = null;
    mode = 'scroll';
  }
  function scrollFrame(now, dtMs) {
    if (!dragging) {
      if (reduced) {
        if (!snapPending) { P = target; V = 0; }
      } else {
        var dt = Math.min(dtMs, 250) / 1000, w = 8.5, o = P - target, c = V + w * o, ex = Math.exp(-w * dt);
        P = target + (o + c * dt) * ex;
        V = (V - w * c * dt) * ex;
      }
    }
    speedNow = V;
    var f = 0;
    if (tk) { f = 1 - smooth(clamp((now - tk.t0) / 280)); if (f <= 0) { tk = null; f = 0; } }
    for (var i = 0; i < N; i++) {
      var r = stateAt(P, i, speedNow), st = r.st;
      if (f > 0) {
        var d = tk.d[i];
        st.x += d.x * f; st.rise += d.rise * f; st.scale += d.scale * f; st.op += d.op * f;
        st.blur = Math.max(0, st.blur + d.blur * f);
      }
      apply(i, st, r.z);
    }
    if (shownLock) { if (Math.abs(P - shownP) <= .54) shownLock = false; }
    else if (Math.abs(P - shownP) > .54) { shownP = Math.round(P); setFront(mod(shownP, N)); }
    if (!dragging && !snapPending && Math.abs(P - target) < .002 && Math.abs(V) < .03) {
      P = target; V = 0; speedNow = 0;
      shownP = target; shownLock = false;
      if (mod(target, N) !== front) setFront(mod(target, N));
      mode = 'rest'; wheelDir = 0; tk = null;
      restFrame();
      restartAuto();
    }
  }
  function setFront(f) {
    if (f === front) return;
    front = f;
    updateLabels();
    swapPanel();
    announce();
  }

  /* ---------- wheel ----------
     The wheel browses looks only while the lookbook fills the screen. If it is mostly in view,
     the first wheel tick lines it up under the header. After a full turn of all six looks in one
     direction the wheel is handed back to the page until the lookbook has been scrolled away. */
  var armed = true;
  function hh() { return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hh')) || 64; }
  function viewRatio() {
    var r = section.getBoundingClientRect(), top = Math.max(r.top, hh()), bot = Math.min(r.bottom, window.innerHeight);
    return Math.max(0, bot - top) / Math.max(1, r.height);
  }
  function aligned() {
    var r = section.getBoundingClientRect();
    return Math.abs(r.top - hh()) <= 10 && r.bottom <= window.innerHeight + 10;
  }
  window.addEventListener('scroll', function () { if (!armed && viewRatio() < .6) armed = true; }, { passive: true });
  stage.addEventListener('wheel', function (e) {
    if (e.ctrlKey || !ready) return;
    if (!armed) return;
    var d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (e.deltaMode === 1) d *= 32; else if (e.deltaMode === 2) d *= 300;
    if (!d) return;
    if (!aligned()) {
      engageP = null;
      var r = section.getBoundingClientRect();
      if (viewRatio() >= .8 && r.height <= window.innerHeight - hh() + 10) {
        e.preventDefault();
        window.scrollBy({ top: r.top - hh(), behavior: reduced ? 'auto' : 'smooth' });
      }
      return;
    }
    var dir = Math.sign(d);
    if (engageP !== null && dir === engageDir && Math.abs(target - engageP) >= N && !snapPending) {
      engageP = null; armed = false; return;
    }
    e.preventDefault();
    if (dragging) return;
    lastPanelTouch = -1e9;
    takeover(performance.now());
    if (engageP === null || dir !== engageDir) { engageP = Math.round(P); engageDir = dir; }
    if (wheelDir && dir !== wheelDir) target = Math.round(P);
    wheelDir = dir;
    target = clamp(target + d / 300, P - 6, P + 6);
    snapPending = true;
    clearTimeout(snapTimer);
    snapTimer = setTimeout(function () {
      target = dir > 0 ? Math.ceil(target - .08) : Math.floor(target + .08);
      if (Math.abs(target - engageP) > N) target = engageP + dir * N;
      snapPending = false;
    }, 130);
  }, { passive: false });

  /* ---------- drag ---------- */
  var lookPx = function () { return (slotX(0) - slotX(4)) / 4 * G.W; };
  stage.addEventListener('pointerdown', function (e) {
    if (!ready || !e.isPrimary || e.button !== 0) return;
    if (e.pointerType === 'touch') lastPanelTouch = -1e9;
    pressed = true;
    swallow = false;
    drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, active: false, samples: [] };
  });
  stage.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    if (e.buttons === 0) { endDrag(e); return; }
    var now = performance.now();
    if (!drag.active) {
      var dx = Math.abs(e.clientX - drag.x0), dy = Math.abs(e.clientY - drag.y0);
      if (dy > dx && dy > 6) { drag = null; pressed = false; return; } // vertical: the page scrolls
      if (dx <= 6) return;
      drag.active = true;
      dragging = true;
      drag.x0 = e.clientX;
      try { stage.setPointerCapture(e.pointerId); } catch (_) {}
      clearTimeout(snapTimer); snapPending = false; wheelDir = 0;
      takeover(now);
      drag.p0 = P;
      drag.start = Math.round(P);
      stage.classList.add('grabbing');
    }
    P = drag.p0 + (e.clientX - drag.x0) / lookPx();
    var s = drag.samples;
    s.push({ t: now, p: P });
    while (s.length > 2 && now - s[0].t > 100) s.shift();
    if (s.length > 1) V = (s[s.length - 1].p - s[0].p) / Math.max(s[s.length - 1].t - s[0].t, 50) * 1000;
  });
  function endDrag(e) {
    if (!drag || e.pointerId !== drag.id) return;
    var d = drag;
    drag = null;
    pressed = false;
    if (!d.active) return;
    dragging = false;
    stage.classList.remove('grabbing');
    try { stage.releasePointerCapture(e.pointerId); } catch (_) {}
    swallow = true;
    clearTimeout(swallowTimer);
    swallowTimer = setTimeout(function () { swallow = false; }, 400);
    var now = performance.now(), s = d.samples, v = 0;
    if (s.length > 1 && now - s[s.length - 1].t <= 90) {
      var a = s[0], b = s[s.length - 1];
      v = (b.p - a.p) / Math.max(b.t - a.t, 50) * 1000;
    }
    var moved = P - d.p0;
    var allow = Math.min(2, .2 + Math.abs(moved));
    var tg = Math.round(P + clamp(v * .18, -allow, allow));
    if (tg === d.start && Math.abs(moved) > .22 && !(v * moved < 0)) tg = d.start + Math.sign(moved);
    target = tg;
    var dist = tg - P;
    V = v * dist > 0 ? Math.sign(v) * Math.min(Math.abs(v), 8.5 * Math.abs(dist)) : 0;
    if (reduced) { P = target; V = 0; }
  }
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', function (e) { if (drag && drag.id === e.pointerId && !drag.active) { drag = null; pressed = false; } else endDrag(e); });
  stage.addEventListener('click', function (e) {
    if (swallow) { e.stopPropagation(); e.preventDefault(); swallow = false; }
  }, true);

  /* ---------- pill ---------- */
  function pillFrame(now, dtMs) {
    var want = ready && hoverSlot !== null && !dragging && Math.abs(speedNow) <= .35;
    var desired = hoverSlot !== null ? lookAt(hoverSlot) : pillLook;
    if (mode === 'timed' && tm) {
      var e = now - tm.t0;
      if (e < 270) desired = pillLook;
      else if (e < 540) want = false;
    }
    if (desired !== pillLook) {
      if (pillOp < .05) { pillLook = desired; pill.textContent = LOOKS[desired].name; pillW = pill.offsetWidth; }
      else want = false;
    }
    if (pillLook < 0) want = false;
    var step = dtMs / 150;
    pillOp = want ? Math.min(1, pillOp + step) : Math.max(0, pillOp - step);
    if (pillOp <= 0) { pill.style.opacity = '0'; return; }
    var L = LOOKS[pillLook], sc = R[pillLook].scale;
    var cx = L.px.left + L.nw * sc / 2, ph = pill.offsetHeight;
    var bottom = L.px.top - (sc * G.S * .035 + 6);
    var y = Math.max(4, bottom - ph);
    var x = clamp(cx - pillW / 2, 6, Math.max(6, G.W - 6 - pillW));
    pill.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) scaleY(' + (.35 + .65 * smooth(pillOp)).toFixed(3) + ')';
    pill.style.opacity = pillOp.toFixed(3);
  }

  /* ---------- autoplay ---------- */
  function restartAuto() { nextAuto = performance.now() + 2000; }
  function panelFocusVisible() {
    var a = document.activeElement;
    if (!a || !panel.contains(a)) return false;
    try { return a.matches(':focus-visible'); } catch (_) { return true; }
  }
  function modalOpen() { return !!document.querySelector('dialog[open]') || (document.getElementById('drawer') || {}).classList && document.getElementById('drawer').classList.contains('open'); }
  function autoFrame(now) {
    if (!ready || reduced) return;
    var blocked = pressed || dragging || mode === 'scroll' || overPanel || panelFocusVisible() ||
      document.hidden || !inView || modalOpen() || now - lastPanelTouch < 6000;
    if (blocked) { nextAuto = now + 2000; return; }
    if (now >= nextAuto) advance(1, false);
  }

  /* ---------- loop ---------- */
  var last = performance.now();
  function renderFrame(now, dtMs) {
    if (!ready) return;
    if (mode === 'timed' && tm) timedFrame(now);
    else if (mode === 'scroll') scrollFrame(now, dtMs);
    else { speedNow = 0; restFrame(); }
  }
  function tick(now) {
    var dt = Math.max(0, now - last);
    last = now;
    if (inView || mode !== 'rest') {
      renderFrame(now, dt);
      pillFrame(now, dt);
    }
    autoFrame(now);
    if (panelTarget !== null) {
      var k = 1 - Math.exp(-Math.min(dt, 64) / 70);
      panelPos += (panelTarget - panelPos) * k;
      if (Math.abs(panelTarget - panelPos) < 1) { panelPos = panelTarget; panelTarget = null; }
      scroller.scrollTop = panelPos;
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  new ResizeObserver(function () { layout(); fitPacks(); updateThumb(); }).observe(stage);
  new ResizeObserver(function () { fitPacks(); updateThumb(); }).observe(cards);
  new ResizeObserver(function () { fitPacks(); updateThumb(); }).observe(scroller);

  /* ---------- visibility + entrance ---------- */
  var entered = false;
  var entranceEls = [$('lb-h-rise'), $('lb-sub-rise'), $('lb-k-rise'), countEl];
  function entrance() {
    if (entered) return;
    entered = true;
    if (reduced || !document.body.animate) { section.classList.remove('lb-pre'); return; }
    var anims = entranceEls.map(function (el, i) {
      return el.animate([{ transform: 'translateY(45%)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }],
        { duration: 950, delay: i * 75, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' });
    });
    section.classList.remove('lb-pre');
    setTimeout(function () { anims.forEach(function (a) { try { a.finish(); } catch (_) {} }); }, 2200);
  }
  setTimeout(function () { section.classList.remove('lb-pre'); }, 2500 + 0);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (en) {
      inView = en[0].isIntersecting && en[0].intersectionRatio >= .5;
      if (en[0].isIntersecting) entrance();
      if (inView) restartAuto();
    }, { threshold: [0, .5, 1] }).observe(section);
  } else { inView = true; entrance(); }

  /* ---------- boot ---------- */
  updateLabels();
  renderPanel();
  layout();
  function loadSheet(attempt) {
    var img = new Image();
    if (attempt < 3) img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = function () {
      sheet = img;
      ready = true;
      LOOKS.forEach(function (L) { L.bs = -1; });
      layout();
      section.classList.add('lb-ready');
      restartAuto();
    };
    img.onerror = function () {
      if (attempt < 3) setTimeout(function () { loadSheet(attempt + 1); }, 700);
      else { var l = section.querySelector('.lb-loading'); if (l) l.textContent = 'The lookbook photos could not be loaded. Check your connection and refresh.'; }
    };
    img.src = D.IMG.models;
  }
  loadSheet(1);
  var fr = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  fr.then(function () { layout(); fitPacks(); updateThumb(); });
})();
