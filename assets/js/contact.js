/* Contact form: validation only. No email service is connected, so nothing is sent. */
(function () {
  'use strict';
  var FF = window.FF, $ = FF.$;
  var form = $('#contact-form'), status = $('#contact-status');
  var RULES = {
    'c-name': function (v) { return v.length >= 2 ? '' : 'Enter your full name.'; },
    'c-email': function (v) { return !v ? 'Enter your email address.' : /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? '' : 'Enter a valid email address, like name@example.com.'; },
    'c-subject': function (v) { return v ? '' : 'Choose a subject.'; },
    'c-msg': function (v) { return !v ? 'Write your message.' : v.length < 20 ? 'Your message needs at least 20 characters (' + v.length + ' so far).' : ''; }
  };
  function check(id) {
    var el = $('#' + id), msg = RULES[id](el.value.trim());
    el.setAttribute('aria-invalid', msg ? 'true' : 'false');
    $('#' + id + '-e').textContent = msg;
    return !msg;
  }
  Object.keys(RULES).forEach(function (id) {
    var el = $('#' + id);
    el.addEventListener('blur', function () { if (el.value.trim()) check(id); });
    el.addEventListener('input', function () { if (el.getAttribute('aria-invalid') === 'true') check(id); status.innerHTML = ''; });
  });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var bad = Object.keys(RULES).filter(function (id) { return !check(id); });
    if (bad.length) {
      status.innerHTML = '';
      $('#' + bad[0]).focus();
      return;
    }
    status.innerHTML = '<div class="notice warn"><strong>Your message looks good, but it was not sent.</strong>This preview site isn’t connected to an email service yet, so nothing was delivered. Your text is still in the form if you’d like to copy it.</div>';
  });
})();
