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
  // The sky stays pinned throughout the tour. Strengthen the backdrop as
  // the street starts to pass under the header, before the roofs reach it.
  const header = $('header');
  new IntersectionObserver(([entry]) => {
    header.classList.toggle('over-sky', entry.intersectionRatio >= 0.6);
  }, { threshold: 0.6 }).observe($('.sky'));
  const hourIsDark = () => new Date().getHours() >= 18 || new Date().getHours() < 6;
  let night = hourIsDark(),
    manual = false,
    town,
    loading,
    frame = 0;
  let stride = 0,
    index = start,
    calling = false,
    position = start,
    active = -1;
  let width, height, imageUrl, settle, lastPose;
  let resting = false,
    previousTime = 0;
  const clamp = (n) => Math.max(0, Math.min(1, n));
  const ease = (n) => n * n * (3 - 2 * n);
  const stops = [
    [-32, 106, 38, 47],
    [18, 120, 38, 46],
    [-4, 155, 38, 45],
    [8, 19, 43, 54],
    [0, 157, 42, 45],
    [-2, 124, 36, 43],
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
  // Project the unbroken orange pane into the same off-axis view as the
  // meshes. While crossing a lot it traces a short arc over the roof.
  function project(p, zoom, current) {
    const scale = height / 440,
      q = (1340 / 1334) * scale * zoom;
    const i = Math.floor(p),
      f = p - i;
    const a = stops[i],
      b = stops[Math.min(i + 1, 5)];
    const mix = (k) => a[k] * (1 - f) + b[k] * f;
    const hop = Math.sin(f * Math.PI);
    const x = mix(0) + 56 * Math.sin(2 * Math.PI * f);
    const y = mix(1) + mix(3) * 0.5 + 136 * hop;
    lamp.style.cssText =
      'margin-left:' +
      x * q +
      'px;top:' +
      (312 * scale + (240 - y) * q - 240 * scale * zoom) +
      'px;width:' +
      mix(2) * q +
      'px;height:' +
      mix(3) * q +
      'px;border-radius:' +
      hop * 50 +
      '%';
    for (const [k, name, w, h] of [
      [4, '.office', 356, 261],
      [5, '.cottage', 239, 163],
    ]) {
      const lot = $(name);
      let offset = k - p;
      if (offset > 3) offset -= 6;
      const left = offset * 562 * q,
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
        ? 'For call centers and agencies'
        : current === 5
          ? 'Just you?'
          : calling
            ? 'Pricing'
            : 'How Pik answers',
    );
  }
  function draw() {
    frame = 0;
    const raw = stride ? Math.max(0, Math.min(6, scrollY / stride)) : 0;
    const travel = Math.max(0, raw - 1);
    const whole = Math.floor(travel);
    // Pause on each call long enough to read it, without snapping the page.
    const target = stride ? whole + ease(clamp((travel - whole - 0.16) / 0.68)) : start;
    const now = performance.now();
    const dt = Math.min(42, now - previousTime);
    previousTime = now;
    if (resting && stride && town) {
      const stop = Math.round(target);
      position += (stop - position) * (1 - Math.exp(-dt / 52));
      if (Math.abs(position - stop) > 0.002) update();
      else position = stop;
    } else position = target;
    index = Math.round(position);
    calling = raw > 0.43;
    const pose = [position, Math.min(1, raw), width, height, night, !!town, !!stride].join('/');
    if (pose === lastPose) return;
    lastPose = pose;
    if (active !== (calling ? index : -1)) {
      active = calling ? index : -1;
      stage.classList.toggle('calling', calling);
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
    const tour = !start && !motion.matches && innerHeight >= 540 && innerWidth / innerHeight < 2.5;
    html.classList.toggle('tour', tour);
    measure();
    if (tour) load();
  }
  if (!start) {
    const go = (n) => {
      if (n > 5) {
        $('#pricing').scrollIntoView();
        return;
      }
      window.scrollTo({ top: (n + 1) * stride, behavior: 'smooth' });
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
    addEventListener(
      'scroll',
      () => {
        resting = false;
        clearTimeout(settle);
        update();
        settle = setTimeout(() => {
          resting = true;
          update();
        }, 115);
      },
      { passive: true },
    );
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
