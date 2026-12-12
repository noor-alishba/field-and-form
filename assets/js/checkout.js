/* Checkout: validated form, order summary, demo order saved locally (no backend, no payment). */
(function () {
  'use strict';
  var FF = window.FF, D = FF.D, esc = FF.esc, $ = FF.$, root = $('#co-root');
  var ORDERS_KEY = 'ff_orders_v1';
  var COUNTRIES = ['Pakistan', 'United States', 'United Kingdom', 'Canada', 'Australia', 'Ireland', 'Germany', 'France', 'Netherlands', 'Belgium',
    'Denmark', 'Sweden', 'Norway', 'Italy', 'Spain', 'Japan', 'South Korea', 'Singapore', 'United Arab Emirates', 'Saudi Arabia', 'India', 'New Zealand'];

  var items = FF.cart.items();
  if (!items.length) {
    root.innerHTML = '<div class="empty"><h2>Your bag is empty.</h2><p>Add something to your bag before checking out.</p><a class="btn" href="shop.html">Shop the collection</a></div>';
    return;
  }

  function field(id, label, attrs, full, type) {
    return '<div class="field' + (full ? ' full' : '') + '"><label for="' + id + '">' + label + ' <span class="req" aria-hidden="true">*</span></label>' +
      (type === 'select'
        ? '<select class="input" id="' + id + '" name="' + id + '" required aria-describedby="' + id + '-e" ' + attrs + '><option value="">Choose a country</option>' +
          COUNTRIES.map(function (c) { return '<option>' + c + '</option>'; }).join('') + '</select>'
        : '<input class="input" id="' + id + '" name="' + id + '" required aria-describedby="' + id + '-e" ' + attrs + '>') +
      '<p class="err" id="' + id + '-e"></p></div>';
  }

  var sub = FF.cart.subtotal(items), ship = FF.cart.shipping(sub);
  root.innerHTML =
    '<div class="notice warn" style="margin-bottom:32px"><strong>Preview store: demo checkout.</strong>Placing an order here saves a demo order in this browser only. It is not sent to FIELD &amp; FORM, no payment is taken and nothing will be shipped.</div>' +
    '<div class="co"><form id="co-form" novalidate>' +
    '<p id="form-err" class="notice warn" role="alert" tabindex="-1" hidden style="margin-bottom:24px"></p>' +
    '<fieldset><legend>Your details</legend><div class="fgrid">' +
    field('name', 'Full name', 'autocomplete="name"', true) +
    field('email', 'Email address', 'type="email" autocomplete="email" inputmode="email"') +
    field('phone', 'Phone number', 'type="tel" autocomplete="tel" inputmode="tel" placeholder="+92 300 1234567"') +
    '</div></fieldset>' +
    '<fieldset><legend>Shipping address</legend><div class="fgrid">' +
    field('country', 'Country', 'autocomplete="country-name"', false, 'select') +
    field('city', 'City', 'autocomplete="address-level2"') +
    field('address', 'Address', 'autocomplete="street-address" placeholder="House, street, area"', true) +
    field('postal', 'Postal code', 'autocomplete="postal-code"') +
    '</div></fieldset>' +
    '<fieldset><legend>Payment</legend>' +
    '<label class="pay"><input type="radio" name="pay" value="cod" checked><span><b>Cash on delivery (demo)</b><span>Saves a demo order. Nothing is charged or collected, and the order is not sent to the store.</span></span></label>' +
    '<p class="muted" style="font-size:14px;margin-top:12px">Online card payment isn’t available yet: no payment provider has been connected to this store.</p>' +
    '</fieldset>' +
    '<button class="btn btn-block" type="submit" id="place">Place demo order · ' + FF.money(sub + ship) + '</button>' +
    '<p class="muted" style="font-size:13px;margin-top:10px">By placing a demo order you agree to our <a class="link" href="policies.html#terms">preview terms</a>.</p>' +
    '</form>' +
    '<aside class="summary" aria-labelledby="os-h"><h2 id="os-h">Your order</h2><ul>' +
    items.map(function (it) {
      var p = D.byId[it.id];
      return '<li class="mini">' + FF.shotHTML(p, { alt: '' }) + '<div><b>' + esc(p.name) + '</b><span>' + esc(FF.colourName(it.colour)) + ' · ' + esc(it.size) + ' · Qty ' + it.qty + '</span></div><span class="q">' + FF.money(p.price * it.qty) + '</span></li>';
    }).join('') + '</ul>' +
    '<div class="srow" style="margin-top:10px"><span>Subtotal</span><span>' + FF.money(sub) + '</span></div>' +
    '<div class="srow"><span>Shipping</span><span>' + (ship ? FF.money(ship) : 'Free') + '</span></div>' +
    '<div class="srow total"><span>Total</span><span>' + FF.money(sub + ship) + '</span></div>' +
    '<a class="link" href="bag.html" style="display:inline-block;margin-top:14px">Edit bag</a></aside></div>';

  var RULES = {
    name: function (v) { return !v ? 'Enter your full name.' : (v.length < 2 || !/[A-Za-zÀ-ɏ؀-ۿ]/.test(v)) ? 'Enter your full name as it should appear on the parcel.' : ''; },
    email: function (v) { return !v ? 'Enter your email address.' : !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? 'Enter a valid email address, like name@example.com.' : ''; },
    phone: function (v) {
      if (!v) return 'Enter your phone number.';
      var d = v.replace(/[\s\-().]/g, '');
      return /^\+?\d{7,15}$/.test(d) ? '' : 'Enter a valid phone number: 7 to 15 digits, with an optional + and country code.';
    },
    country: function (v) { return v ? '' : 'Choose your country.'; },
    city: function (v) { return v.length >= 2 ? '' : 'Enter your city.'; },
    address: function (v) { return !v ? 'Enter your street address.' : v.length < 5 ? 'Enter your full street address.' : ''; },
    postal: function (v) { return !v ? 'Enter your postal code.' : /^[A-Za-z0-9][A-Za-z0-9 \-]{1,9}$/.test(v) ? '' : 'Enter a valid postal code (2 to 10 letters or numbers).'; }
  };
  var form = $('#co-form');
  function check(id) {
    var el = form.elements[id], msg = RULES[id](el.value.trim());
    el.setAttribute('aria-invalid', msg ? 'true' : 'false');
    $('#' + id + '-e').textContent = msg;
    return !msg;
  }
  Object.keys(RULES).forEach(function (id) {
    var el = form.elements[id];
    el.addEventListener('blur', function () { if (el.value.trim() || el.getAttribute('aria-invalid')) check(id); });
    el.addEventListener('input', function () { if (el.getAttribute('aria-invalid') === 'true') check(id); });
  });

  function readOrders() { try { var o = JSON.parse(FF.store.get(ORDERS_KEY) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }
  function newRef(existing) {
    var ref;
    do {
      var rnd = '';
      if (window.crypto && crypto.getRandomValues) { var a = new Uint32Array(1); crypto.getRandomValues(a); rnd = a[0].toString(36); } else rnd = Math.random().toString(36).slice(2);
      ref = 'FF-DEMO-' + (Date.now().toString(36) + rnd).toUpperCase().slice(-8);
    } while (existing[ref]);
    return ref;
  }

  var submitting = false, btn = $('#place'), formErr = $('#form-err');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (submitting) return;
    var bad = Object.keys(RULES).filter(function (id) { return !check(id); });
    if (bad.length) {
      formErr.hidden = false;
      formErr.textContent = bad.length === 1 ? 'Please fix the highlighted field before placing your order.' : 'Please fix the ' + bad.length + ' highlighted fields before placing your order.';
      form.elements[bad[0]].focus();
      return;
    }
    formErr.hidden = true;
    var now = FF.cart.items();
    if (!now.length) { location.href = 'bag.html'; return; }
    submitting = true;
    btn.disabled = true;
    btn.textContent = 'Saving demo order…';

    var orders = readOrders(), ref = newRef(orders);
    var s = FF.cart.subtotal(now), sh = FF.cart.shipping(s), v = function (id) { return form.elements[id].value.trim(); };
    orders[ref] = {
      ref: ref, demo: true, createdAt: new Date().toISOString(),
      customer: { name: v('name'), email: v('email'), phone: v('phone') },
      shipping: { country: v('country'), city: v('city'), address: v('address'), postal: v('postal') },
      payment: { method: 'Cash on delivery (demo)', status: 'Not collected: demo order, no payment requested' },
      items: now.map(function (it) { var p = D.byId[it.id]; return { id: it.id, name: p.name, price: p.price, size: it.size, colour: FF.colourName(it.colour), qty: it.qty }; }),
      subtotal: s, shippingCost: sh, total: s + sh
    };
    // keep the 20 most recent demo orders
    var keys = Object.keys(orders).sort(function (a, b) { return orders[a].createdAt < orders[b].createdAt ? 1 : -1; });
    keys.slice(20).forEach(function (k) { delete orders[k]; });
    if (!FF.store.set(ORDERS_KEY, JSON.stringify(orders))) {
      submitting = false; btn.disabled = false; btn.textContent = 'Place demo order';
      formErr.hidden = false;
      formErr.textContent = 'Your browser is blocking local storage, so the demo order could not be saved. Allow site data for this page and try again.';
      formErr.focus();
      return;
    }
    FF.cart.clear();
    location.replace('confirmation.html?ref=' + encodeURIComponent(ref));
  });
})();
