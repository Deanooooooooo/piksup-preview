// Round 14: the call scene below the hero. The window rings, the call types out, then Pik's notes land.
// Without JavaScript or with reduced motion, the finished call stays on the page as written.
(() => {
  const section = document.querySelector('.call-scene');
  const cta = document.querySelector('.night-cta');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (cta && !still && 'IntersectionObserver' in window) {
    new IntersectionObserver((entries, o) => {
      if (entries.some((e) => e.isIntersecting)) cta.classList.add('lit'), o.disconnect();
    }, { threshold: 0.4 }).observe(cta.querySelector('.night-street'));
  }
  if (!section || still || !('IntersectionObserver' in window)) return;
  const lines = [...section.querySelectorAll('.call li')];
  const mail = section.querySelector('.pane.mail');
  const talk = section.querySelector('.pane.talk');
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  section.classList.add('armed', 'ringing');
  let started = false;

  async function type(li) {
    const p = li.querySelector('p');
    const text = p.textContent;
    const typed = document.createElement('span');
    typed.className = 'typed';
    typed.setAttribute('aria-hidden', 'true');
    li.classList.add('said', 'typing');
    p.append(typed);
    const pik = li.classList.contains('pik');
    for (let i = 2; i < text.length + 2; i += 2) {
      typed.textContent = text.slice(0, i);
      await wait(pik ? 22 : 28);
    }
    typed.remove();
    li.classList.remove('typing');
  }

  async function run() {
    started = true;
    await wait(1600);
    section.classList.remove('ringing');
    for (const [i, li] of lines.entries()) {
      await type(li);
      await wait(i === lines.length - 1 ? 250 : 450);
    }
    land();
  }
  let landed = false, ready = false;
  function land() {
    ready = true;
    if (landed || !seen(mail)) return;
    landed = true;
    mail.classList.add('landed');
    mail.addEventListener('animationend', () => section.classList.remove('armed'), { once: true });
  }
  const visible = new Set();
  const seen = (el) => visible.has(el);
  new IntersectionObserver((entries) => {
    for (const e of entries) e.isIntersecting ? visible.add(e.target) : visible.delete(e.target);
    if (!started && seen(talk)) run();
    if (ready) land();
  }, { threshold: 0.55 }).observe(talk);
  // The talk pane observer above handles start; the mail pane needs its own entry.
  new IntersectionObserver((entries) => {
    for (const e of entries) e.isIntersecting ? visible.add(e.target) : visible.delete(e.target);
    if (ready) land();
  }, { threshold: 0.4 }).observe(mail);
})();

// Round 16: the tools diagram. Lines run from Pik's notes to each tool; a lime dot travels each line once
// when the diagram scrolls into view. Reduced motion: the dots rest at the tools. Without JavaScript, CSS draws the lines.
(() => {
  const flow = document.querySelector('.tools-map .flow');
  if (!flow) return;
  const svg = flow.querySelector('.flow-lines');
  const card = flow.querySelector('.flow-source .device');
  const targets = [...flow.querySelectorAll('.target')];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const narrow = matchMedia('(max-width: 840px)');
  const NS = 'http://www.w3.org/2000/svg';
  const make = (tag, attrs) => {
    const el = document.createElementNS(NS, tag);
    for (const k in attrs) el.setAttribute(k, attrs[k]);
    return el;
  };
  // Progress of each dot: null = not sent yet, 0..1 along its line.
  const progress = targets.map(() => (still ? 1 : null));
  let lines = [];

  function draw() {
    const f = flow.getBoundingClientRect();
    if (!f.width) return;
    const c = card.getBoundingClientRect();
    svg.setAttribute('viewBox', `0 0 ${f.width} ${f.height}`);
    svg.replaceChildren();
    lines = targets.map((t, i) => {
      const r = t.getBoundingClientRect();
      let d, end;
      if (narrow.matches) {
        const x = r.left - f.left - 24;
        const y0 = c.bottom - f.top - 1;
        const y = r.top - f.top + 80;
        d = `M${x} ${y0} V${y - 12} Q${x} ${y} ${x + 12} ${y} H${r.left - f.left}`;
        end = [r.left - f.left, y];
      } else {
        const x0 = c.left + c.width / 2 - f.left;
        const y0 = c.bottom - f.top - 1;
        const x1 = r.left + r.width / 2 - f.left;
        const y1 = r.top - f.top;
        const m = (y1 - y0) / 2;
        d = `M${x0} ${y0} C${x0} ${y0 + m} ${x1} ${y1 - m} ${x1} ${y1}`;
        end = [x1, y1];
      }
      const path = make('path', { d });
      svg.append(path);
      svg.append(make('circle', { class: 'port', cx: end[0], cy: end[1], r: 4.5 }));
      return { path, len: path.getTotalLength(), i };
    });
    // Dots go on top of every line and port.
    for (const line of lines) {
      line.dot = make('circle', { class: 'dot', r: 5, opacity: 0 });
      svg.append(line.dot);
      place(line);
    }
  }
  function place(line) {
    const p = progress[line.i];
    if (p === null) return line.dot.setAttribute('opacity', 0);
    const pt = line.path.getPointAtLength(line.len * p);
    line.dot.setAttribute('cx', pt.x);
    line.dot.setAttribute('cy', pt.y);
    line.dot.setAttribute('opacity', 1);
  }
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
  function send() {
    const start = performance.now();
    const step = (now) => {
      let busy = false;
      for (const line of lines) {
        const t = (now - start - line.i * 260) / 1300;
        if (t < 0) { busy = true; continue; }
        progress[line.i] = ease(Math.min(t, 1));
        if (t < 1) busy = true;
        place(line);
      }
      if (busy) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  draw();
  if ('ResizeObserver' in window) new ResizeObserver(() => draw()).observe(flow);
  else addEventListener('resize', draw);
  document.fonts && document.fonts.ready.then(draw);
  if (still) return;
  if (!('IntersectionObserver' in window)) {
    progress.fill(1);
    return draw();
  }
  new IntersectionObserver((entries, o) => {
    if (entries.some((e) => e.isIntersecting)) o.disconnect(), send();
  }, { rootMargin: '0px 0px -30% 0px' }).observe(flow);
})();
