// Values Dean or Felix still owe. Fill them here and every slot on every page follows; an empty
// value keeps the visible [placeholder]. testLine is the one home of the test-line promise.
const SITE = {
  demoNumber: '', // shown, e.g. '(614) 555-0100'
  demoTel: '', // dialed by every "Call Pik" link, e.g. '+16145550100'
  // Setup is charged only after the test line (Dean 15.12), so this holds.
  testLine: 'You pay nothing until you’ve heard Pik answer on your own test line.',
  testLineDays: '7', // how long a test line stays live
  showWeeklyLimit: false, // "We build a limited number of test lines each week": only switch on once it is true; rebuild after a change
  // Prices approved by Dean 15.12 16:05 (operations/vdiga/us-expansion/PRICING-US-2026-12-15.md §7).
  // After a change here, run `python3 tools/build.py` so the static pages carry the same numbers.
  owners: {
    price: '$197', // a month
    minutes: '500',
    calls: 'about 200 calls',
    overage: '$0.30', // a minute
    setup: '$197', // after the test line
    setupWaiver: '3 months', // prepay that waives setup
    liveService: '$1.50', // what a live answering service charges a minute (PRICING §1d)
  },
  companies: {
    price: '$497', // a month, first location
    minutes: '1,500',
    extraPrice: '$247', // a month per extra location
    extraMinutes: '1,000',
    overage: '$0.25',
    setup: '$697', // first location, after the test line
    extraSetup: '$197', // per extra location
    annualFree: '2 months', // free with annual prepay
    customAbove: '10 locations',
  },
  partners: {
    rate: '$0.12', // a minute, all-in, pay as you go (Dean 16:55: no minimum, no tiers on the site)
    // Free starting credit (Dean 16:56). Platform support still to be confirmed by Felix.
    showFreeCredit: true,
    freeCredit: '$5',
    freeCreditMinutes: '40',
    buildFee: '$297', // we build a client assistant, one-time
  },
  address: '8B Yordan Badev St., fl. 1, apt. 17, 1700 Sofia, Bulgaria', // Sofia until US cold email starts, then the US mailbox (us-expansion/BEFORE-FIRST-COLD-EMAIL.md)
  // Privacy policy (/privacy/, docs/legal/). Empty = a dashed placeholder on the page until the owner fills it.
  // After a change here, run `python3 tools/build.py`.
  legal: {
    postal: '8B Yordan Badev St., fl. 1, apt. 17, 1700 Sofia, Bulgaria', // registered address, same as vdiga.bg/raboti.bg legal pages
    effective: '', // date the policy goes live, e.g. 'January 5, 2027' (Dean, on publication)
    subprocessors: '', // named providers with country, e.g. 'Hetzner (Germany), ...' (Felix, for app.vdiga.bg)
    leadRetention: '12 months', // Dean 16.12 08:29; monthly cleanup deletes them
    prospectRetention: '12 months from our last contact', // how long we keep business contacts we email (Dean)
    accountRetention: '90 days for account data; billing records for 10 years, as Bulgarian accounting law requires', // how long account and billing records stay after an account closes (Dean; Bulgarian accounting law may set a minimum)
    serverLocation: '', // where Piksup's own platform servers are (Felix: separate US-server copy of app.vdiga.bg / app.stemvo, Dean 16.12)
    backupDays: '', // how long deleted data can remain in backups (Felix)
    recordingDays: '30', // default for call recordings (facts-platform.CURRENT.md; Felix to confirm for app.vdiga.bg)
    contentDays: '180', // default for transcripts, summaries and call details: 180 in facts-platform.CURRENT.md (Stemvo engine); Felix to confirm for app.vdiga.bg, then fill
    // The three lines below are statements Felix must confirm on app.vdiga.bg before they go on the page.
    recordingNotice: '', // e.g. 'For US numbers, the recording notice is always on.'
    noVoiceprints: '', // e.g. 'We don’t create voiceprints or use anyone’s voice to identify them.'
    noTraining: '', // e.g. 'We don’t use call recordings or transcripts to train AI models, and our providers don’t either.'
  },
  leadEndpoint: 'api/lead', // relative to the site root, so it also works under a preview subpath
  email: 'hello@piksup.com',
};

(() => {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const html = document.documentElement,
    body = document.body;
  const BASE = new URL(html.dataset.root || './', location.href).href;
  const HOME = html.dataset.page === 'home';
  const AUDS = ['owners', 'companies', 'partners'];
  const KEY = 'piksup-audience';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const store = {
    get: () => {
      try {
        return localStorage.getItem(KEY);
      } catch {}
    },
    set: (v) => {
      try {
        localStorage.setItem(KEY, v);
      } catch {}
    },
  };

  const lookup = (path) => path.split('.').reduce((o, k) => o?.[k], SITE);
  function fill(root) {
    $$('[data-fill]', root).forEach((el) => {
      const value = lookup(el.dataset.fill);
      if (!value || typeof value !== 'string') return;
      el.classList.remove('tbd');
      el.textContent = value;
    });
    if (SITE.demoTel) $$('[data-tel]', root).forEach((a) => (a.href = 'tel:' + SITE.demoTel));
    $$('[data-show="freeCredit"]', root).forEach((el) => (el.hidden = !SITE.partners.showFreeCredit));
  }

  // The scroll story: one per panel. Returns a teardown so a swapped-in panel starts clean.
  function initStory(root) {
    const story = $('.story', root);
    if (!story) return () => {};
    const stage = $('.stage', story);
    const stops = $$('.progress button', story);
    const ac = new AbortController(),
      on = { signal: ac.signal, passive: true };
    const preview = Number(new URLSearchParams(location.search).get('frame'));
    const fixed = preview >= 1 && preview <= stops.length && Number.isInteger(preview);
    let current,
      distance = 0,
      origin = 0,
      previous = -1,
      // A tab opened in the background starts inactive and wakes on its first scroll or when shown.
      active = !document.hidden;
    function show(n) {
      if (n === current) return;
      if (current && !document.hidden) stage.classList.add('moving');
      current = n;
      stage.dataset.beat = n;
      stage.classList.toggle('day', n >= 4);
      $('.time', stage).textContent = ['7:40', '7:40', '7:40', '8:05', '8:12'][n - 1];
      $('.call-top .elapsed', stage).textContent = n === 3 ? '00:32' : '00:05';
      $('.scene-tag span', stage).textContent =
        n === 4 ? 'Example email' : n === 5 ? 'Call forwarding' : 'Example call';
      stops.forEach((s, i) =>
        i === n - 1 ? s.setAttribute('aria-current', 'step') : s.removeAttribute('aria-current'),
      );
      $('.back', stage).disabled = n === 1;
      $('.next', stage).disabled = n === stops.length;
    }
    // Match a continuous camera move to the five stops. The phone stays at
    // reading size at the two ends of the track and closes in for the call.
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
      const head = body.classList.contains('chosen') ? $('.site-head').offsetHeight : 0;
      const space = innerHeight - head - stage.offsetHeight;
      const pin = head + Math.max(8, Math.min(150, space / 2));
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
        document.activeElement === $('.pick', stage) ||
        stops.includes(document.activeElement) ||
        (document.activeElement === $('.next', stage) && n === 5) ||
        (document.activeElement === $('.back', stage) && n === 1);
      if (distance) scrollTo(0, origin + distance * p);
      else if (stage.getBoundingClientRect().bottom > innerHeight) stage.scrollIntoView({ block: 'center' });
      compose(p);
      if (focusStop) stops[n - 1].focus({ preventScroll: true });
    }
    stops.forEach((s, i) => (s.onclick = () => go(i + 1)));
    $('.next', stage).onclick = $('.pick', stage).onclick = () => go(current + 1);
    $('.back', stage).onclick = () => go(current - 1);
    stage.onkeydown = (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        go(current + (e.key === 'ArrowRight' ? 1 : -1));
      }
    };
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
      on,
    );
    addEventListener(
      'resize',
      () => {
        if (!document.activeElement.matches('input,textarea')) measure();
      },
      on,
    );
    document.addEventListener(
      'visibilitychange',
      () => {
        if (!document.hidden) active = true;
        measure();
      },
      on,
    );
    reduced.addEventListener('change', measure, on);
    document.fonts.ready.then(() => ac.signal.aborted || measure());
    return () => ac.abort();
  }

  html.classList.add('ready');
  const panel = $('#aud');
  let stopStory = initStory(panel);
  fill(document);

  // Audience choice: fetch the segment page once, swap its panel in place, keep the URL shareable.
  const pages = {};
  function load(k) {
    const url = BASE + k + '/';
    return (pages[k] ||= fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error(r.status);
        return r.text();
      })
      .then((text) => {
        const doc = new DOMParser().parseFromString(text, 'text/html');
        const part = $('#aud', doc);
        // Paths in the fetched page are relative to /k/; make them absolute before moving them.
        $$('[src]', part).forEach((el) => (el.src = new URL(el.getAttribute('src'), url).href));
        $$('a[href]', part).forEach((a) => {
          const h = a.getAttribute('href');
          if (!/^(#|mailto:|tel:|https?:)/.test(h)) a.href = new URL(h, url).href;
        });
        return {
          html: part.innerHTML,
          title: doc.title,
          desc: $('meta[name=description]', doc).content,
          url,
        };
      })
      .catch((err) => {
        delete pages[k];
        throw err;
      }));
  }
  function mark(k) {
    body.dataset.aud = k || '';
    body.classList.toggle('chosen', !!k);
    $$('a[data-aud]').forEach((a) =>
      a.dataset.aud === k
        ? a.setAttribute('aria-current', a.matches('.aud-card') ? 'true' : 'page')
        : a.removeAttribute('aria-current'),
    );
    const cta = $('.head-cta');
    if (k === 'partners') {
      cta.href = 'mailto:' + SITE.email + '?subject=White%20label';
      cta.firstChild.textContent = 'Talk to us ';
    } else {
      cta.href = '#test';
      cta.firstChild.textContent = 'Free test line ';
    }
  }
  let pending;
  async function choose(k, { push = true, replace = false, scroll = true, save = true, instant = false } = {}) {
    if (save) store.set(k);
    const token = (pending = {});
    if (panel.dataset.aud === k) {
      if (scroll) reveal(instant);
      return;
    }
    let page;
    try {
      page = await load(k);
    } catch {
      location.href = BASE + k + '/'; // the static page always works
      return;
    }
    if (token !== pending) return; // a later tap won
    if (push) history.pushState({ aud: k }, '', page.url);
    else if (replace) history.replaceState({ aud: k }, '', page.url);
    stopStory();
    mark(k);
    panel.dataset.aud = k;
    panel.innerHTML = page.html;
    if (HOME) {
      // On the home page the panel sits under the home H1, so its title becomes an h2.
      const h1 = $('.seg-hero h1', panel),
        h2 = document.createElement('h2');
      h2.innerHTML = h1.innerHTML;
      h2.tabIndex = -1;
      h1.replaceWith(h2);
    }
    document.title = page.title;
    $('meta[name=description]').content = page.desc;
    $('link[rel=canonical]').href = 'https://piksup.com/' + k + '/';
    fill(panel);
    window.pikStreet?.(panel);
    stopStory = initStory(panel);
    delete html.dataset.saved;
    if (scroll) reveal(instant);
  }
  function reveal(instant) {
    const hero = $('.seg-hero', panel);
    if (!hero) return;
    hero.scrollIntoView({ block: 'start', behavior: instant || reduced.matches ? 'auto' : 'smooth' });
    $(':is(h1,h2)', hero)?.focus({ preventScroll: true });
  }
  const homeHead = {
    title: document.title,
    desc: $('meta[name=description]').content,
    canonical: $('link[rel=canonical]').href,
  };
  function reset() {
    stopStory();
    stopStory = () => {};
    panel.innerHTML = '';
    delete panel.dataset.aud;
    mark('');
    document.title = homeHead.title;
    $('meta[name=description]').content = homeHead.desc;
    $('link[rel=canonical]').href = homeHead.canonical;
    store.set('');
  }
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-aud]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
    e.preventDefault();
    choose(a.dataset.aud);
  });
  addEventListener('popstate', () => {
    const k = AUDS.find((a) => location.href.startsWith(BASE + a + '/'));
    if (k) choose(k, { push: false, scroll: false, save: false });
    else if (HOME) reset();
  });
  if (HOME) {
    const saved = store.get();
    const atHome = !AUDS.some((a) => location.href.startsWith(BASE + a + '/'));
    if (AUDS.includes(saved)) choose(saved, { push: false, replace: atHome, save: false, instant: true });
    else (window.requestIdleCallback || setTimeout)(() => AUDS.forEach((k) => load(k).catch(() => {})));
  }
  $$('[data-home]').forEach((a) =>
    a.addEventListener('click', (e) => {
      if (!HOME) return;
      e.preventDefault();
      scrollTo({ top: 0, behavior: reduced.matches ? 'auto' : 'smooth' });
    }),
  );

  // Before a choice the home page is only the choice; a #test link still opens the form.
  const test = $('#test');
  function openTest() {
    test.classList.add('open');
  }
  document.addEventListener('click', (e) => {
    if (e.target.closest('a[href="#test"]')) openTest();
  });
  if (location.hash === '#test') openTest();

  // The request goes to our own endpoint. Only a reply that says it was delivered counts as sent;
  // anything else (the static preview has no /api, the endpoint is not wired to mail yet, offline)
  // hands the visitor a written email to hello@piksup.com instead.
  const form = $('#request'),
    sent = $('#sent'),
    draft = $('#draft'),
    request = $('#draft textarea'),
    button = form.querySelector('button');
  const show = (el) => {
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
      const res = await fetch(new URL(SITE.leadEndpoint, BASE), {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...lead, audience: body.dataset.aud || 'unknown', page: location.href }),
        signal: AbortSignal.timeout?.(8000),
      });
      delivered = res.ok && (await res.json()).delivered === true;
    } catch {}
    button.disabled = false;
    if (delivered) {
      $('#sent p').textContent =
        'We’ll build your test line from ' + lead.website + ' and email the number to ' + lead.email + '.';
      show(sent);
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
    show(draft);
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
