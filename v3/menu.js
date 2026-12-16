(() => {
  const header = document.querySelector('.site-header');
  const capsule = header.querySelector('.header-inner');
  const sky = document.querySelector('.sky');
  const heroButton = document.querySelector('.intro .btn');
  if (heroButton) {
    // The pinned tour hides the intro at the first call. Other pages
    // scroll it away normally. Observe the button itself for both cases.
    new IntersectionObserver(([entry]) => {
      header.classList.toggle('nav-primary', !entry.isIntersecting);
    }).observe(heroButton);
  } else {
    header.classList.add('nav-primary');
  }
  const updateHeader = () => {
    header.classList.toggle('is-scrolled', window.scrollY > 0);
    if (!sky) return;
    // The pinned sky gives way to text and then the street. The bright
    // controls below the street are outside the sky, even in night mode.
    const box = sky.getBoundingClientRect();
    const probe = capsule.getBoundingClientRect();
    const middle = probe.top + probe.height / 2;
    header.classList.toggle('over-sky', box.top >= 0);
    capsule.classList.toggle('on-dark', box.top <= middle && box.bottom >= middle);
  };
  updateHeader();
  window.addEventListener('scroll', updateHeader, { passive: true });
  window.addEventListener('resize', updateHeader);

  const menu = document.querySelector('.menu');
  document.addEventListener('click', (e) => {
    if (!menu.querySelector('summary').contains(e.target)) menu.open = false;
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menu.open) {
      menu.open = false;
      menu.querySelector('summary').focus();
    }
  });

  // WebKit and Firefox can parse a URL without applying an SVG backdrop.
  const map = document.getElementById('nav-map');
  if (!map || !navigator.userAgent.includes('Chrome/') || !window.ResizeObserver ||
      !CSS.supports('backdrop-filter', 'url(#nav-lens)')) return;

  // The nearest point on the center line gives the surface normal, including
  // the round ends. Red/green sample inward, alpha blends into the soft center.
  function drawLens() {
    const canvas = document.createElement('canvas');
    const width = capsule.offsetWidth;
    const height = capsule.offsetHeight;
    canvas.width = width;
    canvas.height = height;
    const radius = height / 2;
    const ctx = canvas.getContext('2d');
    if (!ctx || !width || !height) return;
    const pixels = ctx.createImageData(width, height);
    const rgba = pixels.data;
    for (let y = 0; y < height; y++) {
      const dy = radius - y - 0.5;
      for (let x = 0; x < width; x++) {
        const dx = Math.max(radius - x - 0.5, 0) + Math.min(width - radius - x - 0.5, 0);
        const distance = Math.hypot(dx, dy);
        const depth = radius - distance;
        if (depth > 10) continue;
        const edge = 1 - Math.max(0, depth) / 10;
        const bend = 127 * edge * edge / distance;
        const i = (y * width + x) * 4;
        rgba[i] = 128 + dx * bend;
        rgba[i + 1] = 128 + dy * bend;
        rgba[i + 3] = 255 * edge * edge * (3 - 2 * edge);
      }
    }
    ctx.putImageData(pixels, 0, 0);
    // Percentages resolve against the zero-size SVG sprite in Chromium.
    map.setAttribute('width', width);
    map.setAttribute('height', height);
    map.setAttribute('href', canvas.toDataURL());
    capsule.classList.add('lens');
  }
  new ResizeObserver(drawLens).observe(capsule);
})();
