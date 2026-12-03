function handleSubscribe(e, formId, source, type) {
  e.preventDefault();
  var form = document.getElementById(formId);
  var email = form.querySelector('input[name="email"]').value.trim();
  var btn = form.querySelector('button[type="submit"]');
  var msg = document.querySelector('.form-msg[data-form="' + formId + '"]');
  var origText = btn.textContent;

  function fail(text) {
    btn.disabled = false;
    btn.textContent = origText;
    if (msg) { msg.style.display = ''; msg.textContent = text; msg.style.color = '#f87171'; }
  }

  btn.disabled = true;
  btn.textContent = 'Sending...';

  fetch('/api/subscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: email, source: source, type: type || 'lead' })
  })
  .then(function(r) {
    // The server may return a non-JSON body (e.g. an HTML error page); never let that throw.
    return r.json().then(
      function(d) { return { ok: r.ok, data: d || {} }; },
      function() { return { ok: false, data: {} }; }
    );
  })
  .then(function(res) {
    if (res.ok && res.data.ok) {
      form.innerHTML = '<p style="color:#4ade80;font-weight:600;margin:0.5rem 0">Sent! Check your inbox.</p>';
      if (msg) msg.style.display = 'none';
    } else {
      fail(res.data.error || 'Something went wrong. Please try again.');
    }
  })
  .catch(function() {
    fail('Network error. Please try again.');
  });

  return false;
}
