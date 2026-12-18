// Cookie banner for visitors in the EEA, UK and Switzerland (the Worker sets window.PIK_EU and loads this file after the page).
// Microsoft Clarity loads only after Accept. The choice lives in localStorage for 6 months. Global Privacy Control or Do Not Track = never load, no banner.
(function () {
  var w = window, d = document, n = navigator;
  if (!w.PIK_EU) return;
  if (n.globalPrivacyControl === true || n.doNotTrack === '1' || w.doNotTrack === '1') return;
  var KEY = 'pik-consent', MONTHS6 = 182 * 864e5, ID = 'zuhkfl2ha7', loaded = false, box = null, opener = null;

  function read() {
    try {
      var o = JSON.parse(localStorage.getItem(KEY)), now = Date.now();
      if (o && (o.v === 'accept' || o.v === 'reject') && o.t > now - MONTHS6 && o.t <= now + 6e4) return o.v;
    } catch (e) {}
    return null;
  }
  function save(v) { try { localStorage.setItem(KEY, JSON.stringify({ v: v, t: Date.now() })); } catch (e) {} }
  function idle(f) { if ('requestIdleCallback' in w) w.requestIdleCallback(f, { timeout: 3000 }); else setTimeout(f, 800); }

  function load() {
    if (loaded) return;
    loaded = true;
    (function (c, l, a, r, i, t, y) {
      c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); };
      t = l.createElement(r); t.async = 1; t.src = 'https://www.clarity.ms/tag/' + i;
      y = l.getElementsByTagName(r)[0]; y.parentNode.insertBefore(t, y);
    })(w, d, 'clarity', 'script', ID);
    w.clarity('consent');
  }
  // Reject after Accept: stop Clarity and remove its cookies on this site.
  function stop() {
    if (typeof w.clarity === 'function') {
      try { w.clarity('consent', false); } catch (e) {}
      try { w.clarity('stop'); } catch (e) {}
    }
    var host = location.hostname, parts = host.split('.'), root = parts.length > 1 && !/^\d+(\.\d+){3}$/.test(host) ? '.' + parts.slice(-2).join('.') : '';
    ['_clck', '_clsk'].forEach(function (k) {
      d.cookie = k + '=; Max-Age=0; path=/';
      if (root) d.cookie = k + '=; Max-Age=0; path=/; domain=' + root;
    });
  }

  function css() {
    var s = d.createElement('style');
    s.textContent =
      '.pk-cc{position:fixed;z-index:60;left:50%;bottom:16px;transform:translateX(-50%);box-sizing:border-box;width:min(720px,calc(100% - 32px));' +
      'display:flex;align-items:center;gap:16px 24px;flex-wrap:wrap;padding:16px 20px;background:#fff;color:#161b26;border-radius:20px;' +
      'box-shadow:0 0 0 1px #1619262e,0 24px 48px -16px #16192640;font-family:inherit;font-weight:500;font-size:15px;line-height:1.45}' +
      '.pk-cc[hidden]{display:none}' +
      '.pk-cc p{margin:0;flex:1 1 280px}' +
      '.pk-cc a{color:#161b26;text-decoration:underline;text-underline-offset:3px}' +
      '.pk-cc div{display:flex;gap:12px;flex:0 0 auto}' +
      '.pk-cc button{box-sizing:border-box;min-width:104px;height:46px;padding:0 24px;border:0;border-radius:100px;background:#122f5e;color:#fff;' +
      'font-family:inherit;font-weight:600;font-size:15px;line-height:1;letter-spacing:-.01em;cursor:pointer}' +
      '.pk-cc button:hover{background:#0c2145}' +
      '.pk-cc a:focus-visible,.pk-cc button:focus-visible{outline:3px solid #122f5e;outline-offset:3px}' +
      '@media(max-width:520px){.pk-cc{bottom:10px;width:calc(100% - 20px);padding:16px}.pk-cc div{flex:1 1 100%}.pk-cc button{flex:1 1 0;min-width:0}}';
    d.head.appendChild(s);
  }

  function build() {
    css();
    box = d.createElement('section');
    box.className = 'pk-cc';
    box.setAttribute('role', 'region');
    box.setAttribute('aria-label', 'Cookie consent');
    box.hidden = true;
    box.innerHTML =
      '<p>We use Microsoft Clarity to see how people use this site. It sets cookies. <a href="/privacy/#website">Privacy policy</a></p>' +
      '<div><button type="button" data-v="accept">Accept</button><button type="button" data-v="reject">Reject</button></div>';
    box.addEventListener('click', function (e) {
      var v = e.target && e.target.getAttribute && e.target.getAttribute('data-v');
      if (!v) return;
      var had = read();
      save(v);
      box.hidden = true;
      if (v === 'accept') load(); else if (loaded || had === 'accept') stop();
      if (opener) opener.focus();
    });
    box.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && read()) { box.hidden = true; if (opener) opener.focus(); }
    });
    d.body.appendChild(box);
  }
  function show(focus) {
    if (!box) build();
    box.hidden = false;
    if (focus) box.querySelector('button').focus();
  }

  function start() {
    var links = d.querySelectorAll('[href="#cookie-settings"]');
    for (var i = 0; i < links.length; i++) {
      links[i].hidden = false;
      links[i].addEventListener('click', function (e) { e.preventDefault(); opener = e.currentTarget; show(true); });
    }
    var v = read();
    if (v === 'accept') idle(load);
    else if (!v) idle(function () { show(false); });
  }
  if (d.readyState === 'complete' || d.readyState === 'interactive') start(); else d.addEventListener('DOMContentLoaded', start);
})();
