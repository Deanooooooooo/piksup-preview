// Pik's light comes on when the story comes into view; the keypad dials *71 when it does.
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function when(el, ratio, fn) {
    if (reduced.matches || !('IntersectionObserver' in window)) return fn();
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.intersectionRatio >= ratio) {
            fn();
            io.disconnect();
          }
        }),
      { threshold: [0, ratio, 1] },
    );
    io.observe(el);
  }
  function wake(root = document) {
    root.querySelectorAll('.story.pk .stage').forEach((stage) => when(stage, 0.45, () => stage.classList.add('awake')));
    root.querySelectorAll('.pk-device').forEach((d) => when(d, 0.6, () => d.classList.add('seen')));
  }
  window.pikWake = wake;
  wake();
})();
