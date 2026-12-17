(() => {
  const $ = (sel) => document.querySelector(sel);
  const html = document.documentElement;
  const journey = $('.journey'),
    stage = $('.stage'),
    scene = $('.scene');
  const poster = $('.poster'),
    canvas = $('canvas'),
    lamp = $('.light');
  const start = +journey.dataset.start;
  const examples = [...document.querySelectorAll('.story article')];
  const dots = [...document.querySelectorAll('.dots button')];
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const hourIsDark = () => new Date().getHours() >= 18 || new Date().getHours() < 6;
  let night = hourIsDark(),
    manual = false,
    town,
    loading,
    frame = 0;
  let stride = 0,
    index = start,
    calling = false,
    active = -1;
  let width, height, imageUrl, lastPose, glide;
  const hold = 0.16;
  const clamp = (n) => Math.max(0, Math.min(1, n));
  const ease = (n) => n * n * (3 - 2 * n);
  // Ringing panes in town.js, measured from the base of each storefront.
  const spacing = 562;
  const stops = [
    [77, 24, 60, 72],
    [-113, 24, 60, 72],
    [119, 24, 60, 72],
    [-50, 24, 120, 72],
    [126, 24, 60, 72],
    [0, 124, 48, 54],
  ];
  function setPoster(i) {
    const url = html.dataset.root + 'assets/town/' + (night ? 'night' : 'day') + i + '.webp';
    if (url !== imageUrl) {
      poster.src = url;
      imageUrl = url;
    }
  }
  function lighting(dark) {
    night = dark;
    html.classList.toggle('day', !night);
    html.classList.toggle('night', night);
    $('.toggle').setAttribute('aria-pressed', night);
    if (town) town.paint(night);
    else setPoster(index);
    update();
  }
  function clock() {
    const d = new Date(),
      h = d.getHours();
    $('time').textContent =
      (h % 12 || 12) +
      ':' +
      String(d.getMinutes()).padStart(2, '0') +
      (h >= 12 ? ' p.m.' : ' a.m.') +
      ' your time';
    $('time').dateTime = d.toTimeString().slice(0, 5);
    if (!manual && night !== hourIsDark()) lighting(!night);
  }
  $('.toggle').onclick = () => {
    manual = true;
    lighting(!night);
  };
  for (let n = 1; n < 87; n++) {
    const star = document.createElement('i');
    star.className = 'star';
    const x = (n * 43.7) % 100,
      y = (n * n * 4.9) % 75;
    if (x > 16 && x < 84 && y < 65) continue;
    if (y > 58 || y < 8 || x < 4 || x > 96) star.classList.add('edge');
    star.style.cssText = 'left:' + x + '%;top:' + y + '%;--s:' + (1 + (n % 3)) + 'px';
    $('.weather').prepend(star);
  }
  // The pane and the camera share one eased position. Interpolating the
  // offsets also gives a straight path in world space as the street pans.
  function project(p, zoom, current) {
    const scale = height / 440,
      q = (1340 / 1334) * scale * zoom;
    const i = Math.floor(p),
      f = p - i;
    const a = stops[i],
      b = stops[Math.min(i + 1, 5)];
    const mix = (k) => a[k] + (b[k] - a[k]) * f;
    // Place the top left directly. WebKit rounds percentage translations
    // against the changing pane size, nudging its center during the glide.
    const left = (mix(0) - mix(2) / 2) * q;
    const top = (312 - 240 * zoom) * scale + (240 - mix(1) - mix(3)) * q;
    lamp.style.cssText = `transform:none; margin-left:${left}px; top:${top}px;
      width:${mix(2) * q}px; height:${mix(3) * q}px; --corner:${4 * q}px`;
    for (const [k, name, w, h] of [
      [4, '.office', 400, 241],
      [5, '.cottage', 262, 190],
    ]) {
      const lot = $(name);
      let offset = k - p;
      if (offset > 3) offset -= 6;
      const left = offset * spacing * q,
        shown = k !== start && Math.abs(left) < width / 2 + w * q * 0.4;
      lot.style.cssText =
        'display:' +
        (shown ? 'block' : 'none') +
        ';margin-left:' +
        left +
        'px;top:' +
        (312 * scale - (h * q) / 2) +
        'px;width:' +
        w * q +
        'px;height:' +
        h * q +
        'px';
    }
    if (start) return;
    lamp.href =
      current === 4
        ? html.dataset.root + 'partners/'
        : current === 5
          ? html.dataset.root + 'owners/'
          : calling
            ? '#pricing'
            : '#how-it-works';
    lamp.setAttribute(
      'aria-label',
      current === 4
        ? 'For agencies and resellers'
        : current === 5
          ? 'Just you?'
          : calling
            ? 'Pricing'
            : 'How Pik answers',
    );
  }
  function draw(now) {
    frame = 0;
    let raw = stride ? Math.max(0, Math.min(6, scrollY / stride)) : 0;
    // Yield immediately to wheel, touch, keyboard or scrollbar input.
    if (glide && scrollY !== glide.scroll) glide = null;
    if (glide) {
      const t = clamp((now - glide.time) / glide.duration);
      raw = t === 1 ? glide.stop : glide.from + (glide.to - glide.from) * t;
      window.scrollTo({ top: raw * stride, behavior: 'instant' });
      glide.scroll = scrollY;
      if (t === 1) glide = null;
      else update();
    }
    const travel = Math.max(0, raw - 1);
    const whole = Math.floor(travel);
    // Keep a reading pause around each stop, with no snap when scrolling stops.
    const position = stride ? whole + ease(clamp((travel - whole - hold) / (1 - 2 * hold))) : start;
    index = Math.round(position);
    calling = raw > 0.43;
    const pose = [position, Math.min(1, raw), width, height, night, !!town, !!stride].join('/');
    if (pose === lastPose) return;
    lastPose = pose;
    if (active !== (calling ? index : -1)) {
      active = calling ? index : -1;
      stage.classList.toggle('calling', calling);
      if (!start) {
        const business = index === 4
          ? "a reseller’s clients"
          : index === 5
            ? 'the one-truck plumber'
            : dots[index].getAttribute('aria-label');
        poster.alt = 'A lime phone marks the window where Pik answers calls for ' + business + '.';
      }
      examples.forEach((el, i) => el.classList.toggle('visible', i === active));
      $('.scroll span').textContent = calling
        ? index === 5
          ? 'Pricing'
          : 'Next call'
        : 'Scroll down the street';
      $('.scroll').href = index === 5 ? '#pricing' : '#how-it-works';
    }
    if (stride) {
      $('.prev').disabled = raw < 0.1;
      $('.next').setAttribute('aria-label', index === 5 ? 'Continue to pricing' : 'Next stop');
      dots.forEach((el, i) => {
        if (index === i) el.setAttribute('aria-current', 'step');
        else el.removeAttribute('aria-current');
      });
    }
    if (town && stride) {
      const zoom = 1 + 0.08 * ease(clamp(raw));
      town.draw(position, zoom);
      project(position, zoom, index);
      scene.classList.add('webgl');
    } else {
      scene.classList.remove('webgl');
      setPoster(index);
      project(index, 1, index);
    }
  }
  function update() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  function measure() {
    width = scene.clientWidth;
    height = scene.clientHeight;
    stride = html.classList.contains('tour') ? (journey.offsetHeight - stage.offsetHeight) / 6 : 0;
    lastPose = null;
    town?.size(width, height, Math.min(Math.max(1.45, devicePixelRatio), 1.85));
    update();
  }
  async function load() {
    if (loading || !stride) return;
    loading = true;
    try {
      await Promise.all([document.fonts.ready, poster.decode().catch(() => {})]);
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      if (!stride) {
        loading = false;
        return;
      }
      const { makeTown } = await import('./town.js');
      town = makeTown(canvas, night);
      measure();
    } catch {
      town = null;
      update();
    }
  }
  function layout() {
    glide = null;
    const tour = !start && !motion.matches && innerHeight >= 540 && innerWidth / innerHeight < 2.5;
    html.classList.toggle('tour', tour);
    measure();
    if (tour) load();
  }
  if (!start) {
    const go = (n) => {
      glide = null;
      if (!stride) return;
      if (n > 5) {
        $('#pricing').scrollIntoView();
        return;
      }
      const stop = n + 1;
      const raw = Math.max(0, Math.min(6, scrollY / stride));
      const nearest = Math.round(raw);
      if (!town || !stop || (stop === 1 && raw <= 1) || Math.abs(stop - raw) <= hold) {
        window.scrollTo({ top: stop * stride, behavior: motion.matches ? 'instant' : 'smooth' });
      } else {
        // Skip the stationary margins so the full 900 ms moves the camera.
        // draw() applies the same ease as manual scrolling, exactly once.
        const direction = Math.sign(stop - raw);
        const from = nearest && Math.abs(raw - nearest) <= hold ? nearest + direction * hold : raw;
        const to = stop - direction * hold;
        const duration = 900 * Math.sqrt(Math.max(1, Math.abs(stop - nearest)));
        window.scrollTo({ top: from * stride, behavior: 'instant' });
        glide = { from, to, stop, duration, time: performance.now(), scroll: scrollY };
        update();
      }
      if (document.activeElement?.closest('.intro,.story')) lamp.focus({ preventScroll: true });
    };
    dots.forEach((button, i) => (button.onclick = () => go(i)));
    $('.prev').onclick = () => go(index - 1);
    $('.next').onclick = () => go(calling ? index + 1 : 0);
    $('.scroll').onclick = (e) => {
      if (!stride) return;
      e.preventDefault();
      go(calling ? index + 1 : 0);
    };
    addEventListener('scroll', update, { passive: true });
    canvas.addEventListener('webglcontextlost', () => {
      town = null;
      update();
    });
  }
  lighting(night);
  clock();
  layout();
  setInterval(clock, 15000);
  motion.addEventListener('change', layout);
  addEventListener('resize', layout);
  new ResizeObserver(measure).observe(scene);
})();
