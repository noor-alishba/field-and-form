/* Order confirmation: reads the locally saved demo order by its reference. */
(function () {
  'use strict';
  var FF = window.FF, esc = FF.esc, root = FF.$('#conf-root');
  var ref = FF.params().get('ref') || '';
  var orders = {};
  try { orders = JSON.parse(FF.store.get('ff_orders_v1') || '{}') || {}; } catch (e) { orders = {}; }
  var o = orders[ref];

  if (!o) {
    FF.setMeta('Order not found | FIELD & FORM', 'This order could not be found.');
    root.innerHTML = '<h1>We couldn’t find that order.</h1><p class="muted" style="margin-top:14px;max-width:52ch">Demo orders are saved only in the browser they were placed in. If you cleared this site’s data or used another browser, the order won’t appear here.</p>' +
      '<div class="hero-cta"><a class="btn" href="shop.html">Continue shopping</a></div>';
    return;
  }

  FF.setMeta('Demo order ' + o.ref + ' | FIELD & FORM', 'Summary of your FIELD & FORM demo order.');
  var date = new Date(o.createdAt);
  root.innerHTML =
    '<p class="kicker">Demo order saved</p>' +
    '<h1 style="margin-top:10px">Thank you, ' + esc(o.customer.name.split(' ')[0]) + '.</h1>' +
    '<p style="margin-top:16px;max-width:60ch;color:var(--ink-2)">Your demo order has been saved in this browser on ' + esc(date.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })) + '.</p>' +
    '<span class="ref">Reference <span>' + esc(o.ref) + '</span></span>' +
    '<div class="notice warn" style="margin-top:24px"><strong>This is not a real order.</strong>The store is in preview and has no order system yet. This order has not been sent to FIELD &amp; FORM, no payment was taken and nothing will be shipped.</div>' +
    '<div class="conf-grid">' +
    '<div class="box"><h2>Customer</h2><p>' + esc(o.customer.name) + '<br>' + esc(o.customer.email) + '<br>' + esc(o.customer.phone) + '</p></div>' +
    '<div class="box"><h2>Shipping address</h2><p>' + esc(o.shipping.address) + '<br>' + esc(o.shipping.city) + ' ' + esc(o.shipping.postal) + '<br>' + esc(o.shipping.country) + '</p></div>' +
    '<div class="box"><h2>Payment method</h2><p>' + esc(o.payment.method) + '</p></div>' +
    '<div class="box"><h2>Payment status</h2><p>' + esc(o.payment.status) + '</p></div>' +
    '</div>' +
    '<div class="box" style="margin-top:20px"><h2>Order summary</h2><ul>' +
    o.items.map(function (it) {
      var p = FF.D.byId[it.id];
      return '<li class="mini">' + (p ? FF.shotHTML(p, { alt: '' }) : '<span></span>') + '<div><b>' + esc(it.name) + '</b><span>' + esc(it.colour) + ' · ' + esc(it.size) + ' · Qty ' + it.qty + '</span></div><span class="q">' + FF.money(it.price * it.qty) + '</span></li>';
    }).join('') + '</ul>' +
    '<div class="srow" style="margin-top:10px"><span>Subtotal</span><span>' + FF.money(o.subtotal) + '</span></div>' +
    '<div class="srow"><span>Shipping</span><span>' + (o.shippingCost ? FF.money(o.shippingCost) : 'Free') + '</span></div>' +
    '<div class="srow total"><span>Total</span><span>' + FF.money(o.total) + '</span></div></div>' +
    '<div class="hero-cta"><a class="btn" href="shop.html">Continue shopping <span class="arr" aria-hidden="true">→</span></a><a class="btn btn-ghost" href="index.html">Back to home</a></div>';
})();
