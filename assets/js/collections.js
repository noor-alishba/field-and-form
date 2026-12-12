/* Collections page: one editorial row per collection, each linking to its products. */
(function () {
  'use strict';
  var FF = window.FF, D = FF.D, esc = FF.esc, root = FF.$('#collections-root');
  root.innerHTML = D.COLLECTIONS.map(function (c, i) {
    var prods = D.PRODUCTS.filter(function (p) { return p.collections.indexOf(c.id) > -1; });
    if (c.id === 'new') prods.sort(function (a, b) { return a.added < b.added ? 1 : -1; });
    return '<section class="coll" aria-labelledby="c-' + c.id + '">' +
      '<a class="coll-visual" href="shop.html?collection=' + c.id + '" tabindex="-1" aria-hidden="true" data-reveal>' +
      FF.modelHTML(c.look, 'full', { alt: '', fill: .9, align: 'end' }) + '</a>' +
      '<div data-reveal><p class="kicker">' + String(i + 1).padStart(2, '0') + ' · ' + prods.length + ' pieces</p>' +
      '<h2 id="c-' + c.id + '" style="margin-top:8px">' + esc(c.name) + '</h2><p>' + esc(c.blurb) + '</p>' +
      '<div class="coll-strip">' + prods.slice(0, 4).map(function (p) {
        return '<a href="' + FF.productUrl(p) + '" aria-label="' + esc(p.name) + '">' + FF.shotHTML(p, { alt: '' }) + '</a>';
      }).join('') + '</div>' +
      '<a class="btn" href="shop.html?collection=' + c.id + '">Shop ' + esc(c.name) + ' <span class="arr" aria-hidden="true">→</span></a></div></section>';
  }).join('');
  FF.reveal(root);
})();
