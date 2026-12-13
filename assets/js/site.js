/* FIELD & FORM — shared site behaviour: header, footer, cart, quick add, search, reveals. */
(function () {
  'use strict';
  var D = window.FF_DATA;
  var doc = document, root = doc.documentElement;
  root.classList.add('js');
  root.style.setProperty('--packs-url', 'url("' + D.IMG.packs + '")');
  root.style.setProperty('--models-url', 'url("' + D.IMG.models + '")');
  root.style.setProperty('--plate-url', 'url("' + D.IMG.plate + '")');

  /* ---------------- helpers ---------------- */
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function money(n) {
    var v = Math.round(n * 100) / 100;
    return '$' + (v % 1 ? v.toFixed(2) : String(v));
  }
  function $(sel, ctx) { return (ctx || doc).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || doc).querySelectorAll(sel)); }
  function params() { return new URLSearchParams(location.search); }
  function productUrl(p) { return 'product.html?id=' + encodeURIComponent(p.id); }
  function colourName(key) { return (D.COLOURS[key] || { name: key }).name; }
  function sizesOf(p) { return D.SIZES[p.sizes]; }
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Packshot crop: pure CSS, sized with container query units so it fits any box.
     zoom > 1 gives a close-up detail view. */
  function shotHTML(p, opt) {
    opt = opt || {};
    var b = p.box, w = b[2], h = b[3];
    var ex = b[0] - .045 * w, ey = b[1] - .035 * h, ew = 1.09 * w, eh = 1.07 * h;
    var f = (opt.fill || .8) * (opt.zoom || 1);
    var A = f * ew / Math.max(w, 470) * 100, B = f * ew / Math.max(h, 540) * 100;
    var SW = D.IMG.packSheet[0], SH = D.IMG.packSheet[1];
    var style = 'width:min(' + A.toFixed(3) + 'cqw,' + B.toFixed(3) + 'cqh);aspect-ratio:' + ew.toFixed(1) + '/' + eh.toFixed(1) +
      ';background-size:' + (SW / ew * 100).toFixed(3) + '% auto;background-position:' +
      (ex / (SW - ew) * 100).toFixed(3) + '% ' + (ey / (SH - eh) * 100).toFixed(3) + '%';
    var label = opt.alt === '' ? '' : ' role="img" aria-label="' + esc(opt.alt || (p.name + ', ' + colourName(p.colours[0]) + ', product photo')) + '"';
    return '<div class="shot ' + (opt.cls || '') + '"' + label + '><div class="shot-img" style="' + style + '"></div></div>';
  }

  var PARTS = { full: [0, 1], top: [0, .56], bottom: [.42, 1], head: [0, .3], feet: [.74, 1] };
  function region(look, part) {
    var c = D.LOOKS[look].crop, pr = PARTS[part] || PARTS.full;
    var y = c[1] + c[3] * pr[0], h = c[3] * (pr[1] - pr[0]);
    var x = c[0], w = c[2];
    if (part === 'head' || part === 'feet') { x = c[0] + w * .05; w = w * .9; }
    return [x, y, w, h];
  }
  /* On-model crop from the model sheet. fit: 'contain' (default) or 'fill'. */
  function modelHTML(look, part, opt) {
    opt = opt || {};
    var r = region(look, part || 'full');
    var SW = D.IMG.modelSheet[0], SH = D.IMG.modelSheet[1];
    var bg = 'background-size:' + (SW / r[2] * 100).toFixed(3) + '% auto;background-position:' +
      (r[0] / (SW - r[2]) * 100).toFixed(3) + '% ' + (r[1] / (SH - r[3]) * 100).toFixed(3) + '%;';
    var fill = opt.fill || .94;
    var inner = opt.fit === 'fill' ? '' :
      'width:min(' + (fill * 100) + 'cqw,' + (fill * 100 * r[2] / r[3]).toFixed(3) + 'cqh);aspect-ratio:' + r[2] + '/' + r[3].toFixed(1) + ';';
    var align = opt.align || 'end';
    var label = opt.alt === '' ? ' aria-hidden="true"' : ' role="img" aria-label="' + esc(opt.alt || ('Model wearing the ' + D.LOOKS[look].name + ' look')) + '"';
    return '<div class="model ' + (opt.fit === 'fill' ? 'fill ' : '') + (opt.cls || '') + '" style="align-items:' + align + ';' + (opt.style || '') + '"' + label +
      '><div class="model-img" style="' + inner + bg + '"></div></div>';
  }
  function regionRatio(look, part) { var r = region(look, part); return r[2] / r[3]; }

  /* ---------------- cart store ---------------- */
  var CART_KEY = 'ff_cart_v1';
  var listeners = [];
  function safeGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function safeSet(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  var memCart = null;
  function readCart() {
    if (memCart) return memCart.items.map(function (it) { return { id: it.id, size: it.size, colour: it.colour, qty: it.qty }; });
    var raw = safeGet(CART_KEY), items = [];
    try { items = JSON.parse(raw || '[]'); } catch (e) { items = []; }
    if (!Array.isArray(items)) items = [];
    return items.filter(function (it) {
      return it && D.byId[it.id] && it.qty > 0;
    }).map(function (it) {
      return { id: it.id, size: it.size || 'One size', colour: it.colour, qty: Math.min(10, Math.max(1, it.qty | 0)) };
    });
  }
  function writeCart(items) {
    if (!safeSet(CART_KEY, JSON.stringify(items))) memCart = { _mem: true, items: items };
    emit();
  }
  function keyOf(it) { return it.id + '|' + it.size + '|' + it.colour; }
  function emit() { var c = cart.count(); listeners.forEach(function (fn) { fn(c); }); }
  var cart = {
    items: readCart,
    key: keyOf,
    count: function () { return readCart().reduce(function (s, it) { return s + it.qty; }, 0); },
    subtotal: function (items) {
      return (items || readCart()).reduce(function (s, it) { return s + D.byId[it.id].price * it.qty; }, 0);
    },
    shipping: function (sub) { return sub === 0 || sub >= D.SHIPPING.freeOver ? 0 : D.SHIPPING.flat; },
    add: function (id, size, colour, qty) {
      var items = readCart(), k = keyOf({ id: id, size: size || 'One size', colour: colour });
      var hit = items.filter(function (it) { return keyOf(it) === k; })[0];
      var added = qty;
      if (hit) { added = Math.min(10 - hit.qty, qty); hit.qty += added; }
      else items.push({ id: id, size: size || 'One size', colour: colour, qty: Math.min(10, qty) });
      writeCart(items);
      return added;
    },
    setQty: function (k, q) {
      var items = readCart();
      items.forEach(function (it) { if (keyOf(it) === k) it.qty = Math.min(10, Math.max(1, q)); });
      writeCart(items);
    },
    remove: function (k) { writeCart(readCart().filter(function (it) { return keyOf(it) !== k; })); },
    clear: function () { writeCart([]); },
    onChange: function (fn) { listeners.push(fn); }
  };
  window.addEventListener('storage', function (e) { if (e.key === CART_KEY) emit(); });

  /* ---------------- header ---------------- */
  var page = doc.body.getAttribute('data-page') || '';
  var NAV = [['index.html', 'Home', 'home'], ['shop.html', 'Shop', 'shop'], ['collections.html', 'Collections', 'collections'], ['about.html', 'About', 'about'], ['contact.html', 'Contact', 'contact']];
  function navLinks() {
    return NAV.map(function (n) {
      return '<a href="' + n[0] + '"' + (page === n[2] ? ' aria-current="page"' : '') + '>' + n[1] + '</a>';
    }).join('');
  }
  var ICON = {
    search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.3" cy="10.3" r="7.6"/><path d="M16 16l6 6"/></svg>',
    bag: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 7.5H19.5L20.8 22.5H3.2Z"/><path d="M8 10V5.8A4 4 0 0 1 16 5.8V10"/></svg>',
    menu: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8h18M3 16h18"/></svg>',
    close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>',
    plus: '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M6 0V12M0 6H12"/></svg>'
  };

  function renderHeader() {
    var host = $('#site-header');
    if (!host) return;
    host.innerHTML =
      '<header class="hdr"><div class="wrap hdr-in">' +
      '<a class="wm" href="index.html" aria-label="FIELD &amp; FORM home">FIELD &amp; FORM</a>' +
      '<nav class="nav" aria-label="Main">' + navLinks() + '</nav>' +
      '<div class="tools">' +
      '<button class="ico" type="button" id="search-open" aria-label="Search products">' + ICON.search + '</button>' +
      '<a class="ico" href="bag.html" id="bag-link" aria-label="Shopping bag, 0 items"' + (page === 'bag' ? ' aria-current="page"' : '') + '>' + ICON.bag +
      '<span class="bag-n" id="bag-n" hidden>0</span></a>' +
      '<button class="ico menu-btn" type="button" id="menu-open" aria-label="Open menu" aria-expanded="false" aria-controls="drawer">' + ICON.menu + '</button>' +
      '</div></div></header>' +
      '<div class="drawer" id="drawer" aria-hidden="true">' +
      '<div class="drawer-bg" data-close></div>' +
      '<div class="drawer-panel" role="dialog" aria-modal="true" aria-label="Menu">' +
      '<div class="drawer-top"><span class="wm">FIELD &amp; FORM</span><button class="ico" type="button" data-close aria-label="Close menu">' + ICON.close + '</button></div>' +
      '<nav aria-label="Mobile">' + navLinks() + '<a href="bag.html"' + (page === 'bag' ? ' aria-current="page"' : '') + '>Bag</a></nav>' +
      '<p class="drawer-foot">Work ’26 · Canvas workwear for men</p>' +
      '</div></div>';
    updateBagCount(false);
    $('#search-open').addEventListener('click', openSearch);
    var drawer = $('#drawer'), mbtn = $('#menu-open'), lastFocus = null;
    function setDrawer(open) {
      drawer.classList.toggle('open', open);
      drawer.setAttribute('aria-hidden', open ? 'false' : 'true');
      mbtn.setAttribute('aria-expanded', String(open));
      doc.body.style.overflow = open ? 'hidden' : '';
      if (open) { lastFocus = doc.activeElement; setTimeout(function () { $('.drawer [data-close].ico').focus(); }, 50); }
      else if (lastFocus) lastFocus.focus();
    }
    mbtn.addEventListener('click', function () { setDrawer(true); });
    $$('[data-close]', drawer).forEach(function (el) { el.addEventListener('click', function () { setDrawer(false); }); });
    drawer.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') setDrawer(false);
      if (e.key === 'Tab') {
        var f = $$('a,button', drawer.querySelector('.drawer-panel'));
        if (e.shiftKey && doc.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && doc.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    });
  }

  function updateBagCount(bump) {
    var n = cart.count(), el = $('#bag-n'), link = $('#bag-link');
    if (!el) return;
    el.textContent = n > 99 ? '99+' : n;
    el.hidden = n === 0;
    link.setAttribute('aria-label', 'Shopping bag, ' + n + (n === 1 ? ' item' : ' items'));
    if (bump && !reduced) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
  }
  cart.onChange(function () { updateBagCount(true); });

  /* ---------------- footer ---------------- */
  function renderFooter() {
    var host = $('#site-footer');
    if (!host) return;
    var y = new Date().getFullYear();
    host.innerHTML =
      '<footer class="ftr"><div class="wrap">' +
      '<div class="ftr-top">' +
      '<div class="ftr-brand"><a class="wm" href="index.html">FIELD &amp; FORM</a>' +
      '<p>Canvas workwear for men. Heavy cloth, honest construction and shapes made to be worn hard, washed often and kept for years.</p></div>' +
      '<div><h2>Shop</h2><ul>' +
      '<li><a href="shop.html">All products</a></li>' +
      D.CATEGORIES.map(function (c) { return '<li><a href="shop.html?cat=' + encodeURIComponent(c) + '">' + c + '</a></li>'; }).join('') +
      '<li><a href="collections.html">Collections</a></li></ul></div>' +
      '<div><h2>Customer service</h2><ul>' +
      '<li><a href="policies.html#shipping">Shipping &amp; Returns</a></li>' +
      '<li><a href="bag.html">Your bag</a></li>' +
      '<li><a href="contact.html">Contact us</a></li>' +
      '<li><a href="about.html">About FIELD &amp; FORM</a></li></ul></div>' +
      '<div><h2>Contact</h2><ul>' +
      '<li><a href="contact.html">Send us a message</a></li>' +
      '<li class="muted" style="color:inherit;opacity:.7">Studio address and phone will be listed here when the store opens.</li></ul></div>' +
      '</div>' +
      '<div class="ftr-bot"><span>© ' + y + ' FIELD &amp; FORM. Preview store: orders are not fulfilled yet.</span>' +
      '<span><a href="policies.html#privacy">Privacy Policy</a> · <a href="policies.html#terms">Terms &amp; Conditions</a> · <a href="policies.html#shipping">Shipping &amp; Returns</a></span></div>' +
      '</div><div class="ftr-giant" aria-hidden="true" data-split>FIELD &amp; FORM</div></footer>';
  }

  /* ---------------- toast ---------------- */
  var toastEl, toastTimer;
  function toast(html, p) {
    if (!toastEl) {
      toastEl = doc.createElement('div');
      toastEl.className = 'toast';
      toastEl.setAttribute('role', 'status');
      toastEl.setAttribute('aria-live', 'polite');
      doc.body.appendChild(toastEl);
    }
    toastEl.innerHTML = (p ? shotHTML(p, { alt: '' }) : '') + '<p>' + html + '</p>';
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 4200);
  }
  function addedToast(p, size, colour, qty) {
    toast('<b>Added to bag</b><br>' + esc(p.name) + ' · ' + esc(colourName(colour)) +
      (size && size !== 'One size' ? ' · ' + esc(size) : '') + ' · ×' + qty +
      '<br><a href="bag.html">View bag</a>', p);
  }

  /* ---------------- option pickers (shared by quick add + product page) ---------------- */
  function optionsHTML(p, prefix) {
    var sizes = sizesOf(p);
    var h = '<div class="opt"><span class="legend" id="' + prefix + '-cl">Colour: <span data-colour-name>' + esc(colourName(p.colours[0])) + '</span></span>' +
      '<div class="chips" role="radiogroup" aria-labelledby="' + prefix + '-cl">' +
      p.colours.map(function (c, i) {
        return '<button type="button" class="sw" role="radio" aria-checked="' + (i === 0) + '" tabindex="' + (i === 0 ? 0 : -1) + '" data-colour="' + c + '" aria-label="' + esc(colourName(c)) + '"><span style="background:' + D.COLOURS[c].hex + '"></span></button>';
      }).join('') + '</div></div>';
    if (sizes) {
      h += '<div class="opt"><span class="legend" id="' + prefix + '-sl">Size <span data-size-hint>— choose one</span></span>' +
        '<div class="chips" role="radiogroup" aria-labelledby="' + prefix + '-sl" aria-describedby="' + prefix + '-serr">' +
        sizes.map(function (s, i) {
          return '<button type="button" class="chip" role="radio" aria-checked="false" tabindex="' + (i === 0 ? 0 : -1) + '" data-size="' + esc(s) + '">' + esc(s) + '</button>';
        }).join('') + '</div><p class="err" id="' + prefix + '-serr" role="alert"></p></div>';
    } else {
      h += '<div class="opt"><span class="legend">Size</span><p class="muted">One size</p></div>';
    }
    return h;
  }
  /* Wires radio-like chips; returns a state object { colour, size } */
  function wireOptions(scope, p, onColour) {
    var st = { colour: p.colours[0], size: sizesOf(p) ? null : 'One size' };
    function group(sel, attr, set) {
      var btns = $$(sel, scope);
      function pick(b, focus) {
        btns.forEach(function (x) { x.setAttribute('aria-checked', String(x === b)); x.tabIndex = x === b ? 0 : -1; });
        set(b.getAttribute(attr));
        if (focus) b.focus();
      }
      btns.forEach(function (b, i) {
        b.addEventListener('click', function () { pick(b); });
        b.addEventListener('keydown', function (e) {
          var d = (e.key === 'ArrowRight' || e.key === 'ArrowDown') ? 1 : (e.key === 'ArrowLeft' || e.key === 'ArrowUp') ? -1 : 0;
          if (d) { e.preventDefault(); pick(btns[(i + d + btns.length) % btns.length], true); }
        });
      });
    }
    group('[data-colour]', 'data-colour', function (c) {
      st.colour = c;
      var n = $('[data-colour-name]', scope); if (n) n.textContent = colourName(c);
      if (onColour) onColour(c);
    });
    group('[data-size]', 'data-size', function (s) {
      st.size = s;
      var e = $('.err', scope); if (e) e.textContent = '';
      var hint = $('[data-size-hint]', scope); if (hint) hint.textContent = '— ' + s;
    });
    return st;
  }
  function requireSize(scope, st) {
    if (st.size) return true;
    var e = $('.err', scope);
    if (e) e.textContent = 'Please choose a size before adding to bag.';
    var first = $('[data-size]', scope);
    if (first) first.focus();
    return false;
  }

  /* ---------------- quick add dialog ---------------- */
  var qaDlg;
  function quickAdd(id) {
    var p = D.byId[id];
    if (!p) return;
    if (!qaDlg) {
      qaDlg = doc.createElement('dialog');
      qaDlg.className = 'sheet';
      qaDlg.setAttribute('aria-labelledby', 'qa-title');
      doc.body.appendChild(qaDlg);
      qaDlg.addEventListener('click', function (e) { if (e.target === qaDlg) qaDlg.close(); });
    }
    qaDlg.innerHTML =
      '<button class="ico sheet-close" type="button" aria-label="Close" data-x>' + ICON.close + '</button>' +
      '<div class="qa">' + shotHTML(p) +
      '<div><h2 id="qa-title">' + esc(p.name) + '</h2><p class="price">' + money(p.price) + '</p>' +
      optionsHTML(p, 'qa') +
      '<div class="buy-row"><button class="btn" type="button" data-add>Add to bag</button>' +
      '<a class="link" href="' + productUrl(p) + '">Full details</a></div></div></div>';
    var st = wireOptions(qaDlg, p);
    $('[data-x]', qaDlg).addEventListener('click', function () { qaDlg.close(); });
    $('[data-add]', qaDlg).addEventListener('click', function () {
      if (!requireSize(qaDlg, st)) return;
      var n = cart.add(p.id, st.size, st.colour, 1);
      qaDlg.close();
      if (n > 0) addedToast(p, st.size, st.colour, 1);
      else toast('<b>Limit reached</b><br>You can add up to 10 of the same item.');
    });
    if (qaDlg.showModal) qaDlg.showModal(); else qaDlg.setAttribute('open', '');
    var first = $('[data-size]', qaDlg) || $('[data-add]', qaDlg);
    first.focus();
  }

  /* ---------------- search ---------------- */
  var sDlg;
  function matchProducts(q) {
    q = q.trim().toLowerCase();
    if (!q) return [];
    var terms = q.split(/\s+/);
    return D.PRODUCTS.filter(function (p) {
      var hay = (p.name + ' ' + p.category + ' ' + p.desc + ' ' + p.colours.map(colourName).join(' ') + ' ' + p.material).toLowerCase();
      return terms.every(function (t) { return hay.indexOf(t) > -1; });
    });
  }
  function openSearch() {
    if (!sDlg) {
      sDlg = doc.createElement('dialog');
      sDlg.className = 'search-sheet';
      sDlg.setAttribute('aria-label', 'Search products');
      sDlg.innerHTML =
        '<form class="search-row" action="shop.html" method="get" role="search">' +
        '<label class="vh" for="s-q">Search products</label>' +
        '<input class="input" id="s-q" name="q" type="search" placeholder="Search jackets, canvas, navy…" autocomplete="off">' +
        '<button class="btn" type="submit">Search</button>' +
        '<button class="ico" type="button" aria-label="Close search" data-x>' + ICON.close + '</button></form>' +
        '<div class="sresults" id="s-res" aria-live="polite"></div>';
      doc.body.appendChild(sDlg);
      sDlg.addEventListener('click', function (e) { if (e.target === sDlg) sDlg.close(); });
      $('[data-x]', sDlg).addEventListener('click', function () { sDlg.close(); });
      var inp = $('#s-q', sDlg), res = $('#s-res', sDlg);
      inp.addEventListener('input', function () {
        var m = matchProducts(inp.value);
        if (!inp.value.trim()) { res.innerHTML = ''; return; }
        res.innerHTML = m.length ? m.slice(0, 8).map(function (p) {
          return '<a class="sres" href="' + productUrl(p) + '">' + shotHTML(p, { alt: '' }) + '<div><b>' + esc(p.name) + '</b><span>' + esc(p.category) + ' · ' + money(p.price) + '</span></div></a>';
        }).join('') : '<p class="muted">No products match “' + esc(inp.value.trim()) + '”.</p>';
      });
    }
    if (sDlg.showModal) sDlg.showModal(); else sDlg.setAttribute('open', '');
    $('#s-q', sDlg).focus();
  }

  /* ---------------- product card ---------------- */
  function cardHTML(p) {
    return '<article class="pcard" data-reveal><div class="pcard-top">' +
      '<a class="pcard-media" href="' + productUrl(p) + '" tabindex="-1" aria-hidden="true">' +
      shotHTML(p, { alt: '' }) + modelHTML(p.look, p.part === 'feet' || p.part === 'head' ? 'full' : p.part, { alt: '', fill: .9, align: 'center' }) + '</a>' +
      '<button class="qadd" type="button" data-qadd="' + p.id + '" aria-label="Quick add ' + esc(p.name) + ' to bag">' + ICON.plus + 'Add</button></div>' +
      '<div class="pcard-body"><a class="pcard-name" href="' + productUrl(p) + '">' + esc(p.name) + '</a>' +
      '<span class="pcard-price">' + money(p.price) + '</span>' +
      '<p class="pcard-desc">' + esc(p.desc) + '</p>' +
      '<div class="dots" aria-label="Colours: ' + esc(p.colours.map(colourName).join(', ')) + '">' +
      p.colours.map(function (c) { return '<span class="dot" style="background:' + D.COLOURS[c].hex + '"></span>'; }).join('') +
      '</div></div></article>';
  }
  doc.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-qadd]');
    if (b) { e.preventDefault(); quickAdd(b.getAttribute('data-qadd')); }
  });

  /* ---------------- reveal on scroll ---------------- */
  var io = ('IntersectionObserver' in window && !reduced) ? new IntersectionObserver(function (entries) {
    entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
  }, { rootMargin: '0px 0px -8% 0px', threshold: .08 }) : null;
  function reveal(ctx) {
    $$('[data-reveal]:not(.in)', ctx).forEach(function (el, i) {
      if (io) { el.style.transitionDelay = Math.min(i % 4, 3) * 70 + 'ms'; io.observe(el); }
      else el.classList.add('in');
    });
  }

  /* ---------------- scroll animations: split text, image masks, drawn lines, parallax ----------------
     Pure IntersectionObserver + CSS transitions; nothing here touches the page scroll. */
  function splitWords(el) {
    var i = 0;
    function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 3) {
          var parts = n.textContent.split(/(\s+)/), frag = doc.createDocumentFragment();
          parts.forEach(function (t) {
            if (!t) return;
            if (/^\s+$/.test(t)) { frag.appendChild(doc.createTextNode(' ')); return; }
            var o = doc.createElement('span'); o.className = 'spw';
            var inner = doc.createElement('span'); inner.textContent = t; inner.style.setProperty('--i', i++);
            o.appendChild(inner); frag.appendChild(o);
          });
          n.parentNode.replaceChild(frag, n);
        } else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
      });
    }
    walk(el);
    el.classList.add('split-ready');
  }
  // Masked and scaled-to-zero elements have no visible area, so each one is watched through
  // its parent (or itself for split text) and gets its "in" class when that comes into view.
  var watched = new Map();
  var animIO = ('IntersectionObserver' in window && !reduced) ? new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (!en.isIntersecting) return;
      (watched.get(en.target) || []).forEach(function (el) { el.classList.add('in'); });
      watched.delete(en.target);
      animIO.unobserve(en.target);
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0 }) : null;
  function animate(ctx) {
    $$('[data-split]:not(.split-ready)', ctx).forEach(function (el) { if (!reduced) splitWords(el); });
    $$('[data-split], [data-mask], [data-line]', ctx).forEach(function (el) {
      if (el.classList.contains('in') || el._watched) return;
      if (!animIO) { el.classList.add('in'); return; }
      el._watched = true;
      var sentinel = el.hasAttribute('data-split') ? el : (el.parentNode || el);
      if (!watched.has(sentinel)) { watched.set(sentinel, []); animIO.observe(sentinel); }
      watched.get(sentinel).push(el);
    });
  }
  var parEls = [];
  function parallax() {
    if (reduced) return;
    parEls = $$('[data-parallax]');
    if (!parEls.length) return;
    var ticking = false;
    function run() {
      ticking = false;
      var vh = window.innerHeight;
      parEls.forEach(function (el) {
        var r = el.parentNode.getBoundingClientRect();
        if (r.bottom < -50 || r.top > vh + 50) return;
        var f = parseFloat(el.getAttribute('data-parallax')) || .08;
        el.style.transform = 'translate3d(0,' + ((r.top + r.height / 2 - vh / 2) * -f).toFixed(1) + 'px,0)';
      });
    }
    function req() { if (!ticking) { ticking = true; requestAnimationFrame(run); } }
    window.addEventListener('scroll', req, { passive: true });
    window.addEventListener('resize', req);
    run();
  }

  /* ---------------- meta ---------------- */
  function setMeta(title, desc) {
    doc.title = title;
    var m = $('meta[name="description"]'); if (m) m.setAttribute('content', desc);
    var ot = $('meta[property="og:title"]'); if (ot) ot.setAttribute('content', title);
    var od = $('meta[property="og:description"]'); if (od) od.setAttribute('content', desc);
  }

  /* Elements written as <div data-model="look" data-part="top" data-alt="…" data-fit="fill"></div>
     or <div data-shot="product-id"></div> are swapped for real image crops. */
  function hydrate(ctx) {
    $$('[data-model]', ctx).forEach(function (el) {
      var html = modelHTML(+el.getAttribute('data-model'), el.getAttribute('data-part') || 'full', {
        alt: el.getAttribute('data-alt') || undefined, fit: el.getAttribute('data-fit') || undefined,
        cls: el.className, align: el.getAttribute('data-align') || undefined,
        fill: el.getAttribute('data-fill') ? +el.getAttribute('data-fill') : undefined, style: el.getAttribute('style') || ''
      });
      el.insertAdjacentHTML('afterend', html); el.parentNode.removeChild(el);
    });
    $$('[data-shot]', ctx).forEach(function (el) {
      var p = D.byId[el.getAttribute('data-shot')]; if (!p) return;
      el.insertAdjacentHTML('afterend', shotHTML(p, { cls: el.className })); el.parentNode.removeChild(el);
    });
  }

  window.FF = {
    D: D, esc: esc, money: money, $: $, $$: $$, params: params, productUrl: productUrl,
    colourName: colourName, sizesOf: sizesOf, shotHTML: shotHTML, modelHTML: modelHTML, regionRatio: regionRatio,
    cart: cart, toast: toast, addedToast: addedToast, quickAdd: quickAdd, matchProducts: matchProducts,
    optionsHTML: optionsHTML, wireOptions: wireOptions, requireSize: requireSize,
    cardHTML: cardHTML, reveal: reveal, hydrate: hydrate, animate: animate, setMeta: setMeta, icon: ICON, reduced: reduced,
    store: { get: safeGet, set: safeSet }
  };

  /* Soft exit fade for links to other pages of the site (the next page fades in via CSS). */
  doc.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || reduced) return;
    if (a.target && a.target !== '_self') return;
    var url = new URL(a.href, location.href);
    if (url.origin !== location.origin || (url.pathname === location.pathname && url.search === location.search)) return;
    e.preventDefault();
    doc.body.classList.add('leaving');
    setTimeout(function () { location.href = url.href; }, 170);
  });
  window.addEventListener('pageshow', function () { doc.body.classList.remove('leaving'); });

  renderHeader();
  renderFooter();
  hydrate(doc);
  $$('.ftr-top > div').forEach(function (d) { d.setAttribute('data-reveal', ''); });
  animate(doc);
  parallax();
  doc.addEventListener('DOMContentLoaded', function () { reveal(doc); animate(doc); });
  if (doc.readyState !== 'loading') reveal(doc);
})();
