// Values Dean or Felix still owe. Fill them here and every slot on the page follows; an empty
// value keeps the visible [placeholder] from index.html. testLine is the one home of the test-line promise.
const SITE = {
  demoNumber: '', // shown, e.g. '(614) 555-0100'
  demoTel: '', // dialed by every "Call Pik" link, e.g. '+16145550100'
  // Setup is charged only after the test line (Dean 15.12), so this holds.
  testLine: 'You pay nothing until you’ve heard Pik answer on your own test line.',
  testLineDays: '7', // how long a test line stays live
  showWeeklyLimit: false, // "We build a limited number of test lines each week": only switch on once it is true
  fromPrice: '', // cheapest plan, e.g. '$199'
  setupFee: '', // one-time, charged after the test, e.g. '$497'
  plans: [
    { price: '', minutes: '' }, // During business hours, e.g. '$199', '300 minutes'
    { price: '', minutes: '' }, // After hours
    { price: '', minutes: '' }, // Around the clock
  ],
  address: '', // US postal address for the footer
  leadEndpoint: '/api/lead',
  email: 'hello@piksup.com',
};

(() => {
  const $ = (sel) => document.querySelector(sel);
  const fill = (el, value) => {
    if (!value) return;
    el.classList.remove('tbd');
    el.textContent = value;
  };
  document.querySelectorAll('[data-fill]').forEach((el) => {
    const key = el.dataset.fill;
    if (key === 'price' || key === 'minutes') {
      fill(el, SITE.plans[el.closest('[data-plan]').dataset.plan][key]);
    } else fill(el, SITE[key]);
  });
  $('#test .limit').hidden = !SITE.showWeeklyLimit;
  if (SITE.demoTel)
    document.querySelectorAll('[data-tel]').forEach((a) => (a.href = 'tel:' + SITE.demoTel));
  const story = $('.story'),
    stage = $('.stage'),
    menu = $('.menu');
  const stops = [...document.querySelectorAll('.progress button')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const preview = Number(new URLSearchParams(location.search).get('frame'));
  const fixed = preview >= 1 && preview <= stops.length && Number.isInteger(preview);
  // Only allocate scroll space for an active view. Static previews open
  // directly on the requested frame and still have usable controls.
  let current,
    distance = 0,
    origin = 0,
    active = !document.hidden;
  function enable() {
    if (active || document.hidden) return;
    active = true;
    measure();
  }
  document.addEventListener('visibilitychange', enable);
  function show(n) {
    if (n === current) return;
    if (current && !document.hidden) stage.classList.add('moving');
    current = n;
    stage.dataset.beat = n;
    stage.classList.toggle('day', n >= 4);
    $('.time').textContent = ['7:40', '7:40', '7:40', '8:05', '8:12'][n - 1];
    $('.call-top .elapsed').textContent = n === 3 ? '00:32' : '00:05';
    $('.scene-tag span').textContent =
      n === 4 ? 'Example email' : n === 5 ? 'Call forwarding' : 'Example call';
    stops.forEach((s, i) =>
      i === n - 1 ? s.setAttribute('aria-current', 'step') : s.removeAttribute('aria-current'),
    );
    $('.back').disabled = n === 1;
    $('.next').disabled = n === stops.length;
  }
  // Match a continuous camera move to the five stops. The phone stays at
  // reading size at the two ends of the track and closes in for the call.
  let previous = -1;
  function compose(position) {
    const p = Math.min(1, Math.max(0, position));
    if (p === previous) return;
    previous = p;
    const close = Math.sin(p * Math.PI);
    stage.style.setProperty('--zoom', 1 + close * (innerWidth < 600 ? 0.042 : 0.13));
    stage.style.setProperty('--focus', 1 + close * 0.046);
    stage.style.setProperty('--tilt', Math.sin(p * 2 * Math.PI) * -2 + 'deg');
    show(1 + Math.round(p * (stops.length - 1)));
  }
  function follow() {
    if (distance) compose((scrollY - origin) / distance);
  }
  function measure() {
    const space = innerHeight - stage.offsetHeight;
    const pin = Math.max(8, Math.min(150, space / 2));
    distance =
      !active || fixed || reduced.matches || space < 14
        ? 0
        : Math.round(Math.min(430, innerHeight * 0.44)) * 4;
    story.style.setProperty('--pin', pin + 'px');
    story.style.setProperty('--travel', distance + 'px');
    origin = story.getBoundingClientRect().top + scrollY - pin;
    previous = -1;
    if (distance) follow();
    else compose((current - 1) / 4);
  }
  function go(n) {
    if (n < 1 || n > stops.length) return;
    const p = (n - 1) / 4;
    const focusStop =
      document.activeElement === $('.pick') ||
      stops.includes(document.activeElement) ||
      (document.activeElement === $('.next') && n === 5) ||
      (document.activeElement === $('.back') && n === 1);
    if (distance) scrollTo(0, origin + distance * p);
    else if (stage.getBoundingClientRect().bottom > innerHeight)
      stage.scrollIntoView({ block: 'center' });
    compose(p);
    if (focusStop) stops[n - 1].focus({ preventScroll: true });
  }
  stops.forEach((s, i) => (s.onclick = () => go(i + 1)));
  $('.next').onclick = $('.pick').onclick = () => go(current + 1);
  $('.back').onclick = () => go(current - 1);
  stage.onkeydown = (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      go(current + (e.key === 'ArrowRight' ? 1 : -1));
    }
  };
  document.documentElement.classList.add('ready');
  show(fixed ? preview : 1);
  measure();
  addEventListener(
    'scroll',
    () => {
      if (!active && scrollY > 0) {
        active = true;
        measure();
      }
      follow();
    },
    { passive: true },
  );
  addEventListener('resize', () => {
    if (!document.activeElement.matches('input,textarea')) measure();
  });
  document.fonts.ready.then(measure);
  reduced.addEventListener('change', measure);
  function toggle(open) {
    menu.setAttribute('aria-expanded', String(open));
    $('#nav').classList.toggle('open', open);
  }
  menu.onclick = () => {
    const open = menu.getAttribute('aria-expanded') !== 'true';
    toggle(open);
    if (open) $('#nav a').focus({ preventScroll: true });
  };
  document.addEventListener('focusin', (e) => {
    if (!$('#nav').contains(e.target) && e.target !== menu) toggle(false);
  });
  document.addEventListener('click', (e) => {
    if (!menu.contains(e.target)) toggle(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && $('#nav').classList.contains('open')) {
      toggle(false);
      menu.focus();
    }
  });
  // The request goes to our own endpoint. Only a reply that says it was delivered counts as sent;
  // anything else (the static preview has no /api, the endpoint is not wired to mail yet, offline)
  // hands the visitor a written email to hello@piksup.com instead.
  const form = $('#request'),
    sent = $('#sent'),
    draft = $('#draft'),
    request = $('#draft textarea'),
    button = form.querySelector('button');
  const reveal = (el) => {
    form.hidden = true;
    el.hidden = false;
    el.focus({ preventScroll: true });
    const r = el.getBoundingClientRect();
    if (r.top < 0 || r.bottom > innerHeight) el.scrollIntoView({ block: 'center' });
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const bad = [...form.elements].find((i) => i.matches('input') && !i.checkValidity());
    if (bad) {
      bad.reportValidity();
      return;
    }
    const lead = Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, String(v).trim()]));
    button.disabled = true;
    let delivered = false;
    try {
      const res = await fetch(SITE.leadEndpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...lead, page: location.href }),
        signal: AbortSignal.timeout?.(8000),
      });
      delivered = res.ok && (await res.json()).delivered === true;
    } catch {}
    button.disabled = false;
    if (delivered) {
      $('#sent p').textContent =
        'We’ll build your test line from ' + lead.website + ' and email the number to ' + lead.email + '.';
      reveal(sent);
      return;
    }
    request.value =
      'Hi Piksup team,\n\nPlease build a test line for ' +
      lead.website +
      ' and send the number to ' +
      lead.email +
      '.\n\nThanks,\n' +
      lead.name;
    $('#draft .mail').href =
      'mailto:' +
      SITE.email +
      '?subject=' +
      encodeURIComponent('Test line for ' + lead.website) +
      '&body=' +
      encodeURIComponent(request.value);
    $('#draft [role=status]').textContent = '';
    reveal(draft);
  };
  $('.edit').onclick = () => {
    draft.hidden = true;
    form.hidden = false;
    form.querySelector('input').focus();
  };
  $('.copy').onclick = async () => {
    request.select();
    let ok;
    try {
      await navigator.clipboard.writeText(request.value);
      ok = true;
    } catch {
      ok = document.execCommand?.('copy');
    }
    $('#draft [role=status]').textContent = ok
      ? 'Copied. Paste it into an email to ' + SITE.email + '.'
      : 'Select and copy the message above.';
  };
})();
