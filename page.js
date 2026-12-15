(() => {
  const $ = (sel) => document.querySelector(sel);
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
  const form = $('#request'),
    draft = $('#draft'),
    request = $('textarea');
  form.onsubmit = (e) => {
    e.preventDefault();
    const [site, name, email] = [...form.querySelectorAll('input')].map((i) => i.value.trim());
    request.value =
      'Hi Piksup team,\n\nPlease build a test line for ' +
      site +
      ' and send the number to ' +
      email +
      '.\n\nThanks,\n' +
      name;
    location.href = 'mailto:hello@piksup.com?subject=' + encodeURIComponent('Test line for ' + site) + '&body=' + encodeURIComponent(request.value);
    form.hidden = true;
    draft.hidden = false;
    $('#draft [role=status]').textContent = '';
    request.focus();
    if (draft.getBoundingClientRect().bottom > innerHeight || draft.getBoundingClientRect().top < 0)
      draft.scrollIntoView({ block: 'center' });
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
      ? 'Copied. Paste it into an email to hello@piksup.com.'
      : 'Select and copy the message above.';
  };
})();
