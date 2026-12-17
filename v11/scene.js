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
