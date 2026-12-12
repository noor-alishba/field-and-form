/* Product detail page: gallery, colour/size/quantity, add to bag, details, related products. */
(function () {
  'use strict';
  var FF = window.FF, D = FF.D, $ = FF.$, esc = FF.esc;
  var root = $('#pdp-root');
  var p = D.byId[FF.params().get('id') || ''];

  if (!p) {
    FF.setMeta('Product not found | FIELD & FORM', 'This product could not be found.');
    root.innerHTML = '<div class="empty" style="margin:60px 0"><h1 class="serif" style="font-size:48px">We couldn’t find that product.</h1>' +
      '<p>It may have been renamed or removed from the range.</p><a class="btn" href="shop.html">Browse all products</a></div>';
    return;
  }

  var look = D.LOOKS[p.look];
  FF.setMeta(p.name + ' | FIELD & FORM', p.name + ': ' + p.desc + ' ' + FF.money(p.price) + '. Men’s canvas workwear from FIELD & FORM.');
  var ld = document.createElement('script');
  ld.type = 'application/ld+json';
  ld.textContent = JSON.stringify({
    '@context': 'https://schema.org', '@type': 'Product', name: p.name, description: p.long,
    category: p.category, brand: { '@type': 'Brand', name: 'FIELD & FORM' }, material: p.material,
    color: p.colours.map(FF.colourName).join(', '),
    offers: { '@type': 'Offer', price: p.price.toFixed(2), priceCurrency: D.CURRENCY }
  });
  document.head.appendChild(ld);
  var ogp = document.createElement('meta'); ogp.setAttribute('property', 'product:price:amount'); ogp.content = String(p.price);
  var ogc = document.createElement('meta'); ogc.setAttribute('property', 'product:price:currency'); ogc.content = D.CURRENCY;
  document.head.appendChild(ogp); document.head.appendChild(ogc);

  var shown = FF.colourName(p.colours[0]);
  var onPart = p.part === 'head' || p.part === 'feet' ? 'full' : p.part;
  var views = [
    { label: 'Product photo', cap: 'Photographed in ' + shown, html: FF.shotHTML(p, { alt: p.name + ' in ' + shown + ', front view' }) },
    { label: 'Close-up', cap: 'Close-up of the ' + shown.toLowerCase() + ' cloth', html: FF.shotHTML(p, { zoom: 2.2, alt: 'Close-up of the ' + p.name + ' fabric and details' }) },
    { label: 'On model', cap: 'Worn in the ' + look.name + ' look', html: FF.modelHTML(p.look, onPart, { alt: 'Model wearing the ' + p.name + ' in the ' + look.name + ' look', fill: .92, align: 'center' }) }
  ];
  if (onPart !== 'full') views.push({ label: 'Full look', cap: 'The full ' + look.name + ' look', html: FF.modelHTML(p.look, 'full', { alt: 'Full-length view of the ' + look.name + ' look', fill: .92, align: 'center' }) });

  var sizes = FF.sizesOf(p);
  var related = look.pieces.filter(function (id) { return id !== p.id; }).map(function (id) { return D.byId[id]; });
  D.PRODUCTS.forEach(function (x) { if (related.length < 4 && x.id !== p.id && x.category === p.category && related.indexOf(x) < 0) related.push(x); });
  D.PRODUCTS.forEach(function (x) { if (related.length < 4 && x.id !== p.id && related.indexOf(x) < 0) related.push(x); });
  related = related.slice(0, 4);

  root.innerHTML =
    '<div class="page-head" style="padding-bottom:0">' +
    '<nav class="crumbs" aria-label="Breadcrumb"><a href="index.html">Home</a><span aria-hidden="true">/</span><a href="shop.html">Shop</a><span aria-hidden="true">/</span>' +
    '<a href="shop.html?cat=' + encodeURIComponent(p.category) + '">' + esc(p.category) + '</a><span aria-hidden="true">/</span><span aria-current="page">' + esc(p.name) + '</span></nav></div>' +
    '<div class="pdp">' +
    '<div class="gallery">' +
    '<div class="thumbs" role="tablist" aria-label="Product images">' + views.map(function (v, i) {
      return '<button class="thumb" type="button" role="tab" id="tab-' + i + '" aria-controls="view-' + i + '" aria-selected="' + (i === 0) + '" aria-current="' + (i === 0) + '" tabindex="' + (i ? -1 : 0) + '" aria-label="' + esc(v.label) + '">' +
        v.html.replace(/ role="img" aria-label="[^"]*"/, ' aria-hidden="true"') + '</button>';
    }).join('') + '</div>' +
    '<div class="stagebox">' + views.map(function (v, i) {
      return '<div id="view-' + i + '" role="tabpanel" aria-labelledby="tab-' + i + '"' + (i ? ' hidden' : '') + '>' + v.html + '<span class="cap">' + esc(v.cap) + '</span></div>';
    }).join('') + '</div></div>' +
    '<div class="buy">' +
    '<p class="kicker" style="margin-bottom:10px">' + esc(p.category) + '</p>' +
    '<h1>' + esc(p.name) + '</h1>' +
    '<p class="price">' + FF.money(p.price) + '</p>' +
    '<p class="lede">' + esc(p.long) + '</p>' +
    '<div id="opts">' + FF.optionsHTML(p, 'pd') + '</div>' +
    '<div class="opt"><span class="legend" id="qty-l">Quantity</span>' +
    '<div class="qty" role="group" aria-labelledby="qty-l"><button type="button" id="q-dec" aria-label="Decrease quantity">−</button><output id="q-val" aria-live="polite">1</output><button type="button" id="q-inc" aria-label="Increase quantity">+</button></div></div>' +
    '<div class="buy-row"><button class="btn" type="button" id="add">Add to bag</button></div>' +
    '<p id="add-status" role="status" style="margin-top:12px;font-size:14.5px"></p>' +
    '<a class="worn" href="index.html#lookbook">' + FF.modelHTML(p.look, 'full', { alt: '', fill: .95 }) +
    '<span><b style="display:block">Worn in ' + esc(look.name) + '</b><span class="muted" style="font-size:14px">' + esc(look.pose) + '</span></span></a>' +
    '<div class="acc">' +
    '<details open><summary>Product details</summary><div class="acc-b"><ul>' + p.details.map(function (d) { return '<li>' + esc(d) + '</li>'; }).join('') + '</ul></div></details>' +
    '<details><summary>Materials &amp; care</summary><div class="acc-b"><p><b>Material:</b> ' + esc(p.material) + '</p><p style="margin-top:8px"><b>Care:</b> ' + esc(p.care) + '</p></div></details>' +
    '<details><summary>Shipping &amp; returns</summary><div class="acc-b"><p>Flat $' + D.SHIPPING.flat + ' shipping, free on orders of $' + D.SHIPPING.freeOver + ' or more. Unworn items can be returned within 30 days of delivery.</p>' +
    '<p style="margin-top:8px">This store is in preview, so orders are saved as demo orders in your browser and are not shipped. <a class="link" href="policies.html#shipping">Full policy</a></p></div></details>' +
    '</div></div></div>' +
    '<section class="sec" aria-labelledby="rel-h"><div class="sec-head"><h2 id="rel-h">Complete the look</h2><a class="link" href="shop.html">Shop all</a></div>' +
    '<div class="grid">' + related.map(FF.cardHTML).join('') + '</div></section>';

  /* gallery tabs */
  var tabs = FF.$$('.thumb', root), panels = FF.$$('.stagebox > div', root);
  function show(i, focus) {
    tabs.forEach(function (t, j) { t.setAttribute('aria-selected', String(i === j)); t.setAttribute('aria-current', String(i === j)); t.tabIndex = i === j ? 0 : -1; });
    panels.forEach(function (pn, j) { pn.hidden = i !== j; });
    if (focus) tabs[i].focus();
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { show(i); });
    t.addEventListener('keydown', function (e) {
      var d = (e.key === 'ArrowDown' || e.key === 'ArrowRight') ? 1 : (e.key === 'ArrowUp' || e.key === 'ArrowLeft') ? -1 : 0;
      if (d) { e.preventDefault(); show((i + d + tabs.length) % tabs.length, true); }
    });
  });

  /* options + quantity */
  var opts = $('#opts');
  var st = FF.wireOptions(opts, p);
  var qty = 1, qv = $('#q-val'), dec = $('#q-dec'), inc = $('#q-inc');
  function setQty(n) { qty = Math.max(1, Math.min(10, n)); qv.textContent = qty; dec.disabled = qty <= 1; inc.disabled = qty >= 10; }
  dec.addEventListener('click', function () { setQty(qty - 1); });
  inc.addEventListener('click', function () { setQty(qty + 1); });
  setQty(1);

  var status = $('#add-status');
  $('#add').addEventListener('click', function () {
    status.textContent = '';
    if (!FF.requireSize(opts, st)) return;
    var n = FF.cart.add(p.id, st.size, st.colour, qty);
    if (n <= 0) { status.textContent = 'You already have the maximum of 10 of this item in your bag.'; return; }
    FF.addedToast(p, st.size, st.colour, n);
    status.innerHTML = 'Added ' + n + ' × ' + esc(p.name) + ' (' + esc(FF.colourName(st.colour)) + (sizes ? ', ' + esc(st.size) : '') + ') to your bag. <a class="link" href="bag.html">View bag</a>' +
      (n < qty ? ' Only ' + n + ' more could be added: the limit is 10 per item.' : '');
  });

  FF.reveal(root);
})();
