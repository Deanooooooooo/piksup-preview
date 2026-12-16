(() => {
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
})();
