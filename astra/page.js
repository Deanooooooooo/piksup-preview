// Site configuration is shared with tools/build.py. Rebuild the static pages after editing.
const SITE = {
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
  // Privacy policy (/privacy/, docs/legal/). Unconfirmed values are omitted from the draft.
  // After a change here, run `python3 tools/build.py`.
  legal: {
    postal: '8B Yordan Badev St., fl. 1, apt. 17, 1700 Sofia, Bulgaria', // registered address, same as vdiga.bg/raboti.bg legal pages
    effective: '', // date the policy goes live, e.g. 'January 5, 2027' (Dean, on publication)
    subprocessors: '', // named providers with country, e.g. 'Hetzner (Germany), ...' (Felix, for app.vdiga.bg)
    leadRetention: '12 months', // Dean 16.12 08:29; monthly cleanup deletes them
    prospectRetention: '12 months from our last contact', // how long we keep business contacts we email (Dean)
    accountRetention:
      '90 days for account data; billing records for 10 years, as Bulgarian accounting law requires', // how long account and billing records stay after an account closes (Dean; Bulgarian accounting law may set a minimum)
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
  const html = document.documentElement,
    body = document.body;
  const BASE = new URL(html.dataset.root || './', location.href).href;
  // The estimate and the non-interactive examples in build.py share SITE.
  const step = $('.stepper');
  if (step) {
    const [minus, plus] = step.querySelectorAll('button');
    const config = SITE.companies;
    const value = (k) => Number(config[k].replace(/[$,]/g, ''));
    const number = (n) => n.toLocaleString('en-US');
    let count = 1;
    const estimate = (delta) => {
      count += delta;
      const total = (base, extra) => number(value(base) + (count - 1) * value(extra));
      const monthly = total('price', 'extraPrice');
      const minutes = total('minutes', 'extraMinutes');
      const setup = total('setup', 'extraSetup');
      minus.disabled = count <= 1;
      plus.disabled = count >= parseInt(config.customAbove, 10);
      $('output', step).textContent = count === 1 ? '1 location' : count + ' locations';
      $('.estimate [data-fill]').textContent = '$' + monthly;
      $('.estimate small').textContent =
        count === 1 ? 'a month for your first location' : 'a month for ' + count + ' locations';
      $('#pricing [data-fill="companies.minutes"]').textContent = minutes;
      const calls = $('#calls-est');
      if (calls) calls.textContent = 'about ' + number(Math.round(Number(minutes.replace(/,/g, '')) / 25) * 10) + ' calls';
      $('#sample-total').textContent =
        'Setup for ' + (count === 1 ? '1 location' : count + ' locations') + ': $' + setup;
    };
    minus.onclick = () => estimate(-1);
    plus.onclick = () => estimate(1);
    estimate(0);
    step.hidden = false;
  }
  if (!$('#request')) return;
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
