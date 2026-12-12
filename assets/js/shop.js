/* Shop: filters, sorting, search, product count, quick add. State lives in the URL. */
(function () {
  'use strict';
  var FF = window.FF, D = FF.D, $ = FF.$;
  var PRICE = [
    { id: 'u60', label: 'Under $60', test: function (p) { return p.price < 60; } },
    { id: '60-130', label: '$60 – $130', test: function (p) { return p.price >= 60 && p.price <= 130; } },
    { id: '130-200', label: '$130 – $200', test: function (p) { return p.price > 130 && p.price <= 200; } },
    { id: 'o200', label: 'Over $200', test: function (p) { return p.price > 200; } }
  ];
  var SIZE_ORDER = [].concat(D.SIZES.top, D.SIZES.waist, D.SIZES.boot, ['One size']);
  function sizesFor(p) { return FF.sizesOf(p) || ['One size']; }
  var COLOUR_KEYS = Object.keys(D.COLOURS).filter(function (k) {
    return D.PRODUCTS.some(function (p) { return p.colours.indexOf(k) > -1; });
  });

  var qs = FF.params();
  var list = function (k) { return (qs.get(k) || '').split(',').filter(Boolean); };
  var state = {
    q: qs.get('q') || '',
    cat: list('cat').filter(function (c) { return D.CATEGORIES.indexOf(c) > -1; }),
    price: list('price'),
    size: list('size'),
    colour: list('colour'),
    collection: D.COLLECTIONS.some(function (c) { return c.id === qs.get('collection'); }) ? qs.get('collection') : '',
    sort: ['featured', 'price-asc', 'price-desc', 'newest'].indexOf(qs.get('sort')) > -1 ? qs.get('sort') : 'featured'
  };

  var grid = $('#grid'), groups = $('#filter-groups'), qIn = $('#q'), sortSel = $('#sort');
  qIn.value = state.q;
  sortSel.value = state.sort;

  function base(skip) {
    // products matching everything except the group named in `skip` (for live counts)
    var terms = state.q.trim() ? FF.matchProducts(state.q) : D.PRODUCTS;
    return terms.filter(function (p) {
      if (state.collection && p.collections.indexOf(state.collection) < 0) return false;
      if (skip !== 'cat' && state.cat.length && state.cat.indexOf(p.category) < 0) return false;
      if (skip !== 'price' && state.price.length && !PRICE.some(function (r) { return state.price.indexOf(r.id) > -1 && r.test(p); })) return false;
      if (skip !== 'size' && state.size.length && !sizesFor(p).some(function (s) { return state.size.indexOf(s) > -1; })) return false;
      if (skip !== 'colour' && state.colour.length && !p.colours.some(function (c) { return state.colour.indexOf(c) > -1; })) return false;
      return true;
    });
  }

  function renderGroups() {
    var catBase = base('cat'), priceBase = base('price');
    var sizeSet = {};
    D.PRODUCTS.forEach(function (p) { sizesFor(p).forEach(function (s) { sizeSet[s] = 1; }); });
    var sizes = SIZE_ORDER.filter(function (s) { return sizeSet[s]; });
    groups.innerHTML =
      '<fieldset class="fgroup"><legend>Category</legend>' + D.CATEGORIES.map(function (c) {
        var n = catBase.filter(function (p) { return p.category === c; }).length;
        return '<label class="check"><input type="checkbox" data-g="cat" value="' + c + '"' + (state.cat.indexOf(c) > -1 ? ' checked' : '') + '>' + c + '<span class="c">' + n + '</span></label>';
      }).join('') + '</fieldset>' +
      '<fieldset class="fgroup"><legend>Price</legend>' + PRICE.map(function (r) {
        var n = priceBase.filter(r.test).length;
        return '<label class="check"><input type="checkbox" data-g="price" value="' + r.id + '"' + (state.price.indexOf(r.id) > -1 ? ' checked' : '') + '>' + r.label + '<span class="c">' + n + '</span></label>';
      }).join('') + '</fieldset>' +
      '<fieldset class="fgroup"><legend>Size</legend><div class="chips">' + sizes.map(function (s) {
        return '<button type="button" class="chip" data-g="size" data-v="' + FF.esc(s) + '" aria-pressed="' + (state.size.indexOf(s) > -1) + '">' + FF.esc(s.replace('UK ', 'UK ')) + '</button>';
      }).join('') + '</div></fieldset>' +
      '<fieldset class="fgroup"><legend>Colour</legend><div class="chips">' + COLOUR_KEYS.map(function (k) {
        return '<button type="button" class="sw" data-g="colour" data-v="' + k + '" aria-pressed="' + (state.colour.indexOf(k) > -1) + '" aria-label="' + D.COLOURS[k].name + '" title="' + D.COLOURS[k].name + '"><span style="background:' + D.COLOURS[k].hex + '"></span></button>';
      }).join('') + '</div></fieldset>' +
      '<div style="padding-top:18px"><button class="link" type="button" id="clear-all">Clear all filters</button></div>';
  }

  function sorted(items) {
    var a = items.slice();
    if (state.sort === 'price-asc') a.sort(function (x, y) { return x.price - y.price || x.rank - y.rank; });
    else if (state.sort === 'price-desc') a.sort(function (x, y) { return y.price - x.price || x.rank - y.rank; });
    else if (state.sort === 'newest') a.sort(function (x, y) { return x.added < y.added ? 1 : x.added > y.added ? -1 : 0; });
    else a.sort(function (x, y) { return x.rank - y.rank; });
    return a;
  }

  function syncUrl() {
    var p = new URLSearchParams();
    if (state.q.trim()) p.set('q', state.q.trim());
    if (state.collection) p.set('collection', state.collection);
    ['cat', 'price', 'size', 'colour'].forEach(function (k) { if (state[k].length) p.set(k, state[k].join(',')); });
    if (state.sort !== 'featured') p.set('sort', state.sort);
    var s = p.toString();
    history.replaceState(null, '', location.pathname + (s ? '?' + s : ''));
  }

  function activeCount() { return state.cat.length + state.price.length + state.size.length + state.colour.length + (state.collection ? 1 : 0); }

  function render() {
    var items = sorted(base());
    var coll = D.COLLECTIONS.filter(function (c) { return c.id === state.collection; })[0];
    var title = coll ? coll.name : (state.cat.length === 1 ? state.cat[0] : 'Shop');
    $('#shop-title').textContent = title;
    $('#shop-sub').textContent = coll ? coll.blurb : 'Twenty pieces of canvas workwear, from chore jackets to watch caps.';
    FF.setMeta(title + (title === 'Shop' ? ' All' : '') + ' | FIELD & FORM',
      coll ? coll.blurb : 'Shop FIELD & FORM men’s canvas workwear: jackets, overshirts, shirts, trousers and accessories.');

    var tags = [];
    if (state.q.trim()) tags.push(['q', '', '“' + state.q.trim() + '”']);
    if (coll) tags.push(['collection', '', coll.name]);
    state.cat.forEach(function (c) { tags.push(['cat', c, c]); });
    state.price.forEach(function (id) { tags.push(['price', id, PRICE.filter(function (r) { return r.id === id; })[0].label]); });
    state.size.forEach(function (s) { tags.push(['size', s, 'Size ' + s]); });
    state.colour.forEach(function (c) { tags.push(['colour', c, D.COLOURS[c].name]); });
    $('#result-n').innerHTML = '<span><b>' + items.length + '</b> ' + (items.length === 1 ? 'product' : 'products') + '</span>' +
      tags.map(function (t) {
        return '<button type="button" class="tag" data-rm="' + t[0] + '" data-v="' + FF.esc(t[1]) + '" aria-label="Remove filter ' + FF.esc(t[2]) + '">' + FF.esc(t[2]) + ' <span aria-hidden="true">×</span></button>';
      }).join('');
    $('#fcount').textContent = activeCount() ? '(' + activeCount() + ')' : '';

    grid.innerHTML = items.length ? items.map(FF.cardHTML).join('') :
      '<div class="empty" style="grid-column:1/-1"><h2>Nothing matches yet.</h2><p>Try a different search or remove a filter or two to see more of the range.</p><button class="btn" type="button" id="empty-clear">Clear filters</button></div>';
    renderGroups();
    syncUrl();
    FF.reveal(grid);
  }

  function clearAll() {
    state.q = ''; qIn.value = ''; state.cat = []; state.price = []; state.size = []; state.colour = []; state.collection = '';
    render();
  }

  groups.addEventListener('change', function (e) {
    var t = e.target; if (!t.matches('input[data-g]')) return;
    var g = t.getAttribute('data-g'), arr = state[g], i = arr.indexOf(t.value);
    if (t.checked && i < 0) arr.push(t.value); else if (!t.checked && i > -1) arr.splice(i, 1);
    var focusKey = g + ':' + t.value;
    render();
    var again = groups.querySelector('input[data-g="' + g + '"][value="' + t.value + '"]'); if (again) again.focus();
    void focusKey;
  });
  groups.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-g]');
    if (b) {
      var g = b.getAttribute('data-g'), v = b.getAttribute('data-v'), arr = state[g], i = arr.indexOf(v);
      if (i > -1) arr.splice(i, 1); else arr.push(v);
      render();
      var again = groups.querySelector('button[data-g="' + g + '"][data-v="' + v + '"]'); if (again) again.focus();
      return;
    }
    if (e.target.id === 'clear-all') clearAll();
  });
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-rm]');
    if (t) {
      var k = t.getAttribute('data-rm'), v = t.getAttribute('data-v');
      if (k === 'q') { state.q = ''; qIn.value = ''; }
      else if (k === 'collection') state.collection = '';
      else state[k] = state[k].filter(function (x) { return x !== v; });
      render();
      return;
    }
    if (e.target.id === 'empty-clear') clearAll();
  });
  var qt;
  qIn.addEventListener('input', function () { clearTimeout(qt); qt = setTimeout(function () { state.q = qIn.value; render(); }, 160); });
  sortSel.addEventListener('change', function () { state.sort = sortSel.value; render(); });

  // mobile filter drawer
  var filters = $('#filters'), scrim = $('#scrim'), openB = $('#filters-open'), closeB = $('#filters-close');
  closeB.innerHTML = FF.icon.close;
  function setF(open) {
    filters.classList.toggle('open', open);
    scrim.classList.toggle('on', open);
    openB.setAttribute('aria-expanded', String(open));
    document.body.style.overflow = open ? 'hidden' : '';
    if (open) closeB.focus(); else openB.focus();
  }
  openB.addEventListener('click', function () { setF(true); });
  closeB.addEventListener('click', function () { setF(false); });
  scrim.addEventListener('click', function () { setF(false); });
  filters.addEventListener('keydown', function (e) { if (e.key === 'Escape' && filters.classList.contains('open')) setF(false); });

  render();
})();
