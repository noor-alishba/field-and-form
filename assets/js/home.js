/* FIELD & FORM — home page: campaign hero, scroll choreography, rail, collections.
   Nothing here takes over the page scroll: the rail is a native horizontal scroller and every
   scroll effect only reads the scroll position. Respects prefers-reduced-motion.
   All motion runs from one requestAnimationFrame loop. */
(function () {
  'use strict';
  var FF = window.FF, D = FF.D, $ = FF.$, $$ = FF.$$, esc = FF.esc;
  var root = document.documentElement;
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = matchMedia('(pointer: fine)').matches;
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var vw = function () { return window.innerWidth; };
  var vh = function () { return window.innerHeight; };

  /* ---------------- hero figures keep their real proportions ---------------- */
  $$('.hx-fig').forEach(function (f) {
    var img = f.querySelector('.hx-img');
    if (img) img.style.aspectRatio = String(FF.regionRatio(+f.getAttribute('data-look'), 'full'));
  });

  /* ---------------- header: transparent over the hero, solid after ---------------- */
  var hdr = $('.hdr');
  function headerState() { if (hdr) hdr.classList.toggle('solid', window.scrollY > 24); }
  headerState();

  /* ---------------- loader + hero entrance ---------------- */
  var loader = $('#loader'), bar = $('#loader-bar');
  var seen = false;
  try { seen = sessionStorage.getItem('ff_intro') === '1'; } catch (e) { seen = true; }
  function startHero() { requestAnimationFrame(function () { document.body.classList.add('hx-go'); }); }
  function preloadSheet(cb) {
    var img = new Image(), done = false;
    var fin = function () { if (!done) { done = true; cb(); } };
    img.onload = fin; img.onerror = fin;
    img.src = D.IMG.models;
    if (img.complete) fin();
  }
  if (!loader || seen || reduced || location.hash) {
    root.classList.add('no-loader');
    if (loader) loader.classList.add('gone');
    preloadSheet(function () {});
    startHero();
  } else {
    root.style.overflow = 'hidden';
    var t0 = performance.now(), finished = false;
    var setBar = function (v) { if (bar) bar.style.transform = 'scaleX(' + v + ')'; };
    setBar(.25);
    var fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    fontsReady.then(function () { setBar(.6); });
    var finish = function () {
      if (finished) return;
      finished = true;
      setBar(1);
      var wait = Math.max(0, 1100 - (performance.now() - t0));
      setTimeout(function () {
        loader.classList.add('done');
        root.style.overflow = '';
        setTimeout(startHero, 280);
        setTimeout(function () { loader.classList.add('gone'); }, 1100);
        try { sessionStorage.setItem('ff_intro', '1'); } catch (e) {}
      }, wait);
    };
    preloadSheet(finish);
    setTimeout(finish, 2800); // never hold the page longer than this
  }

  /* ---------------- 2 · intro: words light up as you read ---------------- */
  var big = $('#intro-big'), words = [];
  if (big) {
    big.innerHTML = big.textContent.trim().split(/\s+/).map(function (w) { return '<span class="w">' + esc(w) + '</span>'; }).join(' ');
    words = $$('.w', big);
    if (!reduced) big.classList.add('scrub');
  }
  var floaters = $('#floaters');
  var FLOAT = [['kiln-chore-jacket', 'fl1', .5], ['double-knee-pant', 'fl2', .9], ['foreman-lace-boot', 'fl3', .3]];
  if (floaters) {
    floaters.innerHTML = FLOAT.map(function (f) {
      var p = D.byId[f[0]];
      return '<a class="' + f[1] + '" href="' + FF.productUrl(p) + '" data-depth="' + f[2] + '" aria-label="' + esc(p.name) + ', ' + FF.money(p.price) + '">' +
        FF.shotHTML(p, { alt: '' }) + '<span>' + esc(p.name) + ' · ' + FF.money(p.price) + '</span></a>';
    }).join('');
  }

  /* ---------------- 3 · lookbook index ---------------- */
  var idx = $('#lbx-index');
  if (idx) {
    idx.innerHTML = D.LOOKS.map(function (L, i) {
      return '<li><button type="button" data-look="' + i + '" aria-current="false"><small>0' + (i + 1) + '</small>' + esc(L.name) + '</button></li>';
    }).join('');
    var lbSec = $('#lookbook');
    idx.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-look]'); if (!b || !window.FFLookbook) return;
      var i = +b.getAttribute('data-look');
      var r = lbSec.getBoundingClientRect();
      var hh = parseFloat(getComputedStyle(root).getPropertyValue('--hh')) || 64;
      if (Math.abs(r.top - hh) > 12) window.scrollBy({ top: r.top - hh, behavior: reduced ? 'auto' : 'smooth' });
      window.FFLookbook.go(i);
    });
    var hook = function () {
      if (!window.FFLookbook) return setTimeout(hook, 100);
      window.FFLookbook.onChange(function (front) {
        $$('button', idx).forEach(function (b) { b.setAttribute('aria-current', String(+b.getAttribute('data-look') === front)); });
      });
    };
    hook();
  }

  /* ---------------- 4 · featured rail ---------------- */
  var rail = $('#rail'), track = $('#rail-track'), viewport = $('#rail-viewport');
  var featured = D.PRODUCTS.slice().sort(function (a, b) { return a.rank - b.rank; }).slice(0, 8);
  function railCard(p, i) {
    var part = p.part === 'head' || p.part === 'feet' ? 'full' : p.part;
    return '<li><article class="rcard">' +
      '<div class="rcard-top"><a class="rcard-media" href="' + FF.productUrl(p) + '" tabindex="-1" aria-hidden="true">' +
      '<span class="rcard-no">' + (i < 9 ? '0' : '') + (i + 1) + '</span><span class="rcard-cat">' + esc(p.category) + '</span>' +
      FF.shotHTML(p, { alt: '', fill: .74 }) + FF.modelHTML(p.look, part, { alt: '', fill: .92, align: 'center' }) + '</a>' +
      '<button class="qadd" type="button" data-qadd="' + p.id + '" aria-label="Quick add ' + esc(p.name) + ' to bag">' + FF.icon.plus + 'Add</button></div>' +
      '<div class="rcard-body"><div><a class="rcard-name" href="' + FF.productUrl(p) + '">' + esc(p.name) + '</a>' +
      '<p class="rcard-desc">' + esc(p.desc) + '</p></div><span class="rcard-price">' + FF.money(p.price) + '</span></div></article></li>';
  }
  var railCount = $('#rail-count'), railBar = $('#rail-bar'), prevB = $('#rail-prev'), nextB = $('#rail-next');
  function railStatus(progress) {
    var n = featured.length, cur = Math.min(n, Math.round(progress * (n - 1)) + 1);
    if (railCount) railCount.textContent = (cur < 10 ? '0' : '') + cur + ' / ' + (n < 10 ? '0' : '') + n;
    if (railBar) railBar.style.transform = 'scaleX(' + Math.max(.04, progress).toFixed(3) + ')';
  }
  if (track) {
    track.innerHTML = featured.map(railCard).join('');
    var step = function (dir) {
      var card = track.querySelector('li');
      var w = card ? card.getBoundingClientRect().width + parseFloat(getComputedStyle(track).columnGap || 20) : 320;
      viewport.scrollBy({ left: dir * w * (vw() > 700 ? 2 : 1), behavior: reduced ? 'auto' : 'smooth' });
    };
    var sync = function () {
      var max = viewport.scrollWidth - viewport.clientWidth;
      var pr = max > 0 ? viewport.scrollLeft / max : 0;
      prevB.disabled = viewport.scrollLeft <= 2;
      nextB.disabled = viewport.scrollLeft >= max - 2;
      railStatus(pr);
    };
    prevB.addEventListener('click', function () { step(-1); });
    nextB.addEventListener('click', function () { step(1); });
    viewport.addEventListener('scroll', sync, { passive: true });
    window.addEventListener('resize', sync);
    sync();
  }

  /* ---------------- 5 · collections showcase ---------------- */
  var list = $('#cs-list'), csFrame = $('#cs-frame');
  if (list) {
    list.innerHTML = D.COLLECTIONS.map(function (c, i) {
      var n = D.PRODUCTS.filter(function (p) { return p.collections.indexOf(c.id) > -1; }).length;
      return '<li class="cs-item' + (i === 0 ? ' on' : '') + '" data-i="' + i + '">' +
        '<a class="cs-link" href="shop.html?collection=' + c.id + '">' +
        '<span class="cs-no">0' + (i + 1) + '</span><span class="cs-name">' + esc(c.name) + '</span>' +
        '<span class="cs-meta">' + n + ' pieces<span class="cs-arrow" aria-hidden="true">→</span></span>' +
        '<span class="cs-blurb">' + esc(c.blurb) + '</span>' +
        '<span class="cs-inline" aria-hidden="true">' + FF.modelHTML(c.look, 'full', { alt: '', fill: .96, align: 'end' }) + '</span></a></li>';
    }).join('');
    csFrame.innerHTML = D.COLLECTIONS.map(function (c, i) {
      var prods = D.PRODUCTS.filter(function (p) { return p.collections.indexOf(c.id) > -1; }).slice(0, 3);
      return '<div class="cs-pane' + (i === 0 ? ' on' : '') + '" data-i="' + i + '"><div class="plate-bg"></div>' +
        FF.modelHTML(c.look, 'full', { alt: '', fill: .92, align: 'end' }) +
        '<div class="cs-strip">' + prods.map(function (p) { return FF.shotHTML(p, { alt: '' }); }).join('') + '</div></div>';
    }).join('');
    var active = 0;
    var setActive = function (i) {
      if (i === active) return;
      var panes = $$('.cs-pane', csFrame);
      panes.forEach(function (p) { p.classList.remove('was'); });
      panes[active].classList.remove('on'); panes[active].classList.add('was');
      panes[i].classList.add('on');
      $$('.cs-item', list).forEach(function (li, j) { li.classList.toggle('on', j === i); });
      active = i;
    };
    list.addEventListener('pointerover', function (e) { var li = e.target.closest('.cs-item'); if (li && e.pointerType === 'mouse') setActive(+li.getAttribute('data-i')); });
    list.addEventListener('focusin', function (e) { var li = e.target.closest('.cs-item'); if (li) setActive(+li.getAttribute('data-i')); });
    if ('IntersectionObserver' in window && !fine) {
      var csIO = new IntersectionObserver(function (en) {
        en.forEach(function (x) { if (x.isIntersecting) setActive(+x.target.getAttribute('data-i')); });
      }, { rootMargin: '-45% 0px -45% 0px' });
      $$('.cs-item', list).forEach(function (li) { csIO.observe(li); });
    }
  }

  /* ---------------- 6 · editorial line-up ---------------- */
  var edLine = $('#ed-line');
  if (edLine) {
    edLine.innerHTML = [3, 1, 0, 5, 4, 2].map(function (look, i) {
      return '<div class="ed-fig" data-k="' + i + '" style="aspect-ratio:' + FF.regionRatio(look, 'full').toFixed(4) + '">' +
        FF.modelHTML(look, 'full', { alt: '', fit: 'fill' }) + '</div>';
    }).join('');
  }

  /* ---------------- 8 · new arrivals ---------------- */
  var na = $('#na-grid');
  if (na) {
    var newest = D.PRODUCTS.slice().sort(function (a, b) { return a.added < b.added ? 1 : -1; });
    var h = newest[0];
    na.innerHTML = '<article class="na-hero">' +
      '<a class="na-hero-media" href="' + FF.productUrl(h) + '" tabindex="-1" aria-hidden="true"><div class="plate-bg"></div>' +
      '<span class="na-badge">New</span>' + FF.modelHTML(h.look, 'full', { alt: '', fill: .95, align: 'end' }) +
      '<span class="na-inset">' + FF.shotHTML(h, { alt: '' }) + '</span></a>' +
      '<div class="pcard-body"><a class="pcard-name" href="' + FF.productUrl(h) + '">' + esc(h.name) + '</a><span class="pcard-price">' + FF.money(h.price) + '</span>' +
      '<p class="pcard-desc">' + esc(h.desc) + ' Worn in the ' + esc(D.LOOKS[h.look].name) + ' look.</p>' +
      '<div style="grid-column:1/-1;margin-top:12px"><button class="btn" type="button" data-qadd="' + h.id + '">Add to bag</button></div></div></article>' +
      newest.slice(1, 5).map(FF.cardHTML).join('');
  }

  /* ---------------- reveals for section headings ---------------- */
  $$('.intro-side, .lbx-head > div, .lbx-index, .rail-head, .cs-head, .cs-item, .ed-copy, .ph-top .kicker, .ph-col, .na .sec-head, .cta-in > *').forEach(function (el) {
    if (!el.hasAttribute('data-reveal')) el.setAttribute('data-reveal', '');
  });
  FF.reveal(document);

  /* philosophy: masked lines + drawn rules */
  var ph = $('.ph');
  if (ph && 'IntersectionObserver' in window && !reduced) {
    ph.classList.add('ph-anim');
    var phIO = new IntersectionObserver(function (en) {
      en.forEach(function (x) { if (x.isIntersecting) { x.target.classList.add('in'); phIO.unobserve(x.target); } });
    }, { threshold: .25 });
    $$('.ph-top, .ph-col', ph).forEach(function (el) { phIO.observe(el); });
  }

  /* ---------------- pointer: gentle depth on the hero figures only ---------------- */
  var mouse = { x: .5, y: .5 }, sm = { x: .5, y: .5 }, mouseActive = false;
  if (fine && !reduced) {
    window.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      mouse.x = e.clientX / vw(); mouse.y = e.clientY / vh(); mouseActive = true;
    }, { passive: true });
  }

  /* ---------------- one loop for all scroll/pointer-driven motion ---------------- */
  var hero = $('#hero'), giant = $('#hx-giant'), figs = $$('.hx-fig'), copy = $('.hx-copy');
  var edFrame = $('#ed-frame'), edFigs = edLine ? $$('.ed-fig', edLine) : [];
  var phFig = $('.ph-fig'), cta = $('#cta'), ctaFig = $('.cta-fig');
  var floatEls = floaters ? $$('a', floaters) : [];
  var mobile = function () { return vw() < 768 || vw() / vh() < .8; };
  var inView = function (el) { var r = el.getBoundingClientRect(); return r.bottom > -100 && r.top < vh() + 100; };
  var lastWords = -1;

  function frame() {
    headerState();
    sm.x = lerp(sm.x, mouse.x, .07); sm.y = lerp(sm.y, mouse.y, .07);
    var mx = mouseActive ? sm.x - .5 : 0, my = mouseActive ? sm.y - .5 : 0;

    // hero: depth parallax from the pointer + scroll-out
    if (hero && inView(hero) && !reduced) {
      var hp = clamp(window.scrollY / Math.max(1, hero.offsetHeight), 0, 1);
      var mob = mobile();
      figs.forEach(function (f) {
        var d = +f.getAttribute('data-depth');
        var tx = mx * d * 34, ty = my * d * 14 - hp * (40 + d * 110), s = 1 + hp * .07 * d;
        f.style.transform = 'translateX(-50%) translate3d(' + tx.toFixed(2) + 'px,' + ty.toFixed(2) + 'px,0) scale(' + s.toFixed(4) + ')';
      });
      if (giant) giant.style.transform = 'translate3d(' + (-mx * 18).toFixed(2) + 'px,' + (-my * 8 - hp * (mob ? 40 : 160)).toFixed(2) + 'px,0)';
      if (giant) giant.style.opacity = (1 - hp * .85).toFixed(3);
      if (copy && !mob) { copy.style.transform = 'translate3d(0,' + (-hp * 70).toFixed(1) + 'px,0)'; copy.style.opacity = (1 - hp * 1.6).toFixed(3); }
      var scene = $('#hx-scene');
      if (scene && !mob) scene.style.transform = 'rotateY(' + (mx * 3).toFixed(3) + 'deg) rotateX(' + (-my * 1.6).toFixed(3) + 'deg)';
    }

    // intro words + floaters
    if (big && words.length && !reduced && inView(big)) {
      var r = big.getBoundingClientRect();
      var p = clamp((vh() * .82 - r.top) / (r.height + vh() * .35), 0, 1);
      var n = Math.round(p * words.length);
      if (n !== lastWords) { for (var i = 0; i < words.length; i++) words[i].classList.toggle('on', i < n); lastWords = n; }
    }
    if (floatEls.length && !reduced && vw() > 860 && inView(floaters)) {
      floatEls.forEach(function (a) {
        var d = +a.getAttribute('data-depth'), rr = a.parentNode.getBoundingClientRect();
        var off = clamp((rr.top + rr.height / 2 - vh() / 2) * -.16 * d, -44, 44);
        a.style.transform = 'translate3d(' + (mx * 24 * d).toFixed(2) + 'px,' + off.toFixed(2) + 'px,0) rotate(' + ((d - .6) * 4).toFixed(2) + 'deg)';
      });
    }

    // editorial frame opens up as it scrolls in, figures drift at different speeds
    if (edFrame && !reduced && inView(edFrame)) {
      var er = edFrame.getBoundingClientRect();
      if (!mobile()) {
        var ep = clamp((vh() - er.top) / (vh() * .9), 0, 1);
        var gut = parseFloat(getComputedStyle(root).getPropertyValue('--gut')) || 48;
        var inset = (1 - ep) * Math.max(gut, vw() * .08);
        edFrame.style.clipPath = 'inset(' + ((1 - ep) * 40).toFixed(1) + 'px ' + inset.toFixed(1) + 'px round ' + ((1 - ep) * 24 + 2).toFixed(1) + 'px)';
      }
      var cp = clamp((vh() - er.top) / (vh() + er.height), 0, 1);
      edFigs.forEach(function (f, k) {
        var dir = k % 2 ? 1 : -1;
        f.style.transform = 'translate3d(' + (mx * (6 + k * 3)).toFixed(1) + 'px,' + (dir * (cp - .5) * 60).toFixed(1) + 'px,0)';
      });
      edLine.style.transform = 'scale(' + (1.12 - cp * .14).toFixed(4) + ')';
    }

    if (phFig && !reduced && inView(phFig)) {
      var pr = phFig.getBoundingClientRect();
      phFig.style.transform = 'translate3d(0,' + ((pr.top - vh() / 2) * -.12).toFixed(1) + 'px,0)';
    }

    if (cta && !reduced && inView(cta)) {
      var cr = cta.getBoundingClientRect();
      if (ctaFig) ctaFig.style.transform = 'translate3d(' + (mx * -20).toFixed(1) + 'px,' + ((cr.top) * .12).toFixed(1) + 'px,0)';
    }

    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  window.addEventListener('scroll', headerState, { passive: true });
})();
