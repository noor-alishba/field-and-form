/* Home: hero figures, collection tiles and new arrivals. */
(function () {
  'use strict';
  var FF = window.FF, D = FF.D;

  // Hero figures keep the real proportions of each cut-out.
  FF.$$('.hero-fig').forEach(function (el, i) {
    var look = i === 0 ? 2 : 0;
    el.style.aspectRatio = String(FF.regionRatio(look, 'full'));
  });

  var coll = document.getElementById('home-collections');
  if (coll) {
    coll.innerHTML = D.COLLECTIONS.map(function (c, i) {
      var n = D.PRODUCTS.filter(function (p) { return p.collections.indexOf(c.id) > -1; }).length;
      return '<a class="ccard" href="shop.html?collection=' + c.id + '" data-reveal>' +
        FF.modelHTML(c.look, 'full', { alt: '', fill: .9, align: 'start', style: 'padding-top:24px' }) +
        '<span class="n">' + n + ' pieces</span>' +
        '<div class="ccard-txt"><h3>' + FF.esc(c.name) + '</h3><p>' + FF.esc(c.blurb) + '</p></div></a>';
    }).join('');
  }

  var nw = document.getElementById('home-new');
  if (nw) {
    nw.innerHTML = D.PRODUCTS.slice().sort(function (a, b) { return a.added < b.added ? 1 : -1; })
      .slice(0, 4).map(FF.cardHTML).join('');
  }
  FF.reveal(document);
})();
