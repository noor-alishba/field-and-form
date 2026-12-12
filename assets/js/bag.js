/* Shopping bag: list, quantities, remove, totals. */
(function () {
  'use strict';
  var FF = window.FF, D = FF.D, esc = FF.esc, root = FF.$('#bag-root');

  function summaryHTML(items) {
    var sub = FF.cart.subtotal(items), ship = FF.cart.shipping(sub), left = D.SHIPPING.freeOver - sub;
    return '<aside class="summary" aria-labelledby="sum-h"><h2 id="sum-h">Summary</h2>' +
      '<div class="srow"><span>Subtotal</span><span>' + FF.money(sub) + '</span></div>' +
      '<div class="srow"><span>Shipping</span><span>' + (ship ? FF.money(ship) : 'Free') + '</span></div>' +
      '<div class="srow total"><span>Total</span><span>' + FF.money(sub + ship) + '</span></div>' +
      (left > 0 ? '<p class="note">Add ' + FF.money(left) + ' more for free shipping.</p>' : '<p class="note">Your order ships free.</p>') +
      '<a class="btn btn-block" href="checkout.html">Proceed to checkout <span class="arr" aria-hidden="true">→</span></a>' +
      '<a class="btn btn-ghost btn-block" href="shop.html" style="margin-top:10px">Continue shopping</a>' +
      '<p class="note">Preview store: checkout saves a demo order in this browser. No payment is taken.</p></aside>';
  }

  function render() {
    var items = FF.cart.items();
    if (!items.length) {
      root.innerHTML = '<div class="empty"><h2>Your bag is empty.</h2><p>Nothing in here yet. Start with a chore jacket, or see what each look is wearing.</p>' +
        '<div class="hero-cta" style="justify-content:center;margin-top:0"><a class="btn" href="shop.html">Shop the collection</a><a class="btn btn-ghost" href="index.html#lookbook">Explore the lookbook</a></div></div>';
      return;
    }
    root.innerHTML = '<div class="bag"><div><p class="muted" style="margin-bottom:14px">' + FF.cart.count() + ' item' + (FF.cart.count() === 1 ? '' : 's') + '</p><ul>' +
      items.map(function (it) {
        var p = D.byId[it.id], k = FF.cart.key(it);
        return '<li class="line-item" data-k="' + esc(k) + '">' +
          '<a href="' + FF.productUrl(p) + '" tabindex="-1" aria-hidden="true">' + FF.shotHTML(p, { alt: '' }) + '</a>' +
          '<div><a class="li-name" href="' + FF.productUrl(p) + '">' + esc(p.name) + '</a>' +
          '<p class="li-meta">Colour: ' + esc(FF.colourName(it.colour)) + ' · Size: ' + esc(it.size) + '</p>' +
          '<p class="li-meta">' + FF.money(p.price) + ' each</p>' +
          '<div class="li-ctrl"><div class="qty" role="group" aria-label="Quantity for ' + esc(p.name) + '">' +
          '<button type="button" data-act="dec" aria-label="Decrease quantity of ' + esc(p.name) + '"' + (it.qty <= 1 ? ' disabled' : '') + '>−</button>' +
          '<span aria-live="polite">' + it.qty + '</span>' +
          '<button type="button" data-act="inc" aria-label="Increase quantity of ' + esc(p.name) + '"' + (it.qty >= 10 ? ' disabled' : '') + '>+</button></div>' +
          '<button class="li-rm" type="button" data-act="rm">Remove<span class="vh"> ' + esc(p.name) + '</span></button></div></div>' +
          '<p class="li-total">' + FF.money(p.price * it.qty) + '</p></li>';
      }).join('') + '</ul></div>' + summaryHTML(items) + '</div>';
  }

  root.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (!b) return;
    var li = b.closest('[data-k]'), k = li.getAttribute('data-k'), act = b.getAttribute('data-act');
    var it = FF.cart.items().filter(function (x) { return FF.cart.key(x) === k; })[0];
    if (!it) return;
    if (act === 'rm') {
      var p = D.byId[it.id];
      FF.cart.remove(k);
      FF.toast('<b>Removed</b><br>' + esc(p.name) + ' was removed from your bag.');
      var next = root.querySelector('.li-name, .btn'); if (next) next.focus();
      return;
    }
    FF.cart.setQty(k, it.qty + (act === 'inc' ? 1 : -1));
    var again = root.querySelector('[data-k="' + k.replace(/"/g, '\\"') + '"] [data-act="' + act + '"]');
    if (again && !again.disabled) again.focus();
    else { var q = root.querySelector('[data-k="' + k.replace(/"/g, '\\"') + '"] [data-act]:not([disabled])'); if (q) q.focus(); }
  });
  FF.cart.onChange(render);
  render();
})();
