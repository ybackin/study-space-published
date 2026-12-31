// Resolve before the first paint, without waiting for the app or the API.
(() => {
  const root = document.documentElement;
  const media = matchMedia('(prefers-color-scheme: dark)');
  const key = 'study-appearance';
  let frame;
  const apply = value => {
    // Change ink and surfaces in the same frame, including already focused fields.
    root.classList.add('switching-appearance');
    cancelAnimationFrame(frame);
    root.dataset.appearance = ['dark','light'].includes(value) ? value : 'system';
    root.dataset.theme = root.dataset.appearance === 'system'
      ? (media.matches ? 'dark' : 'light') : root.dataset.appearance;
    document.querySelector('meta[name="theme-color"]').content =
      root.dataset.theme === 'dark' ? '#101218' : '#f6f8fc';
    document.dispatchEvent(new Event('appearancechange'));
    frame=requestAnimationFrame(()=>{
      frame=requestAnimationFrame(()=>root.classList.remove('switching-appearance'));
    });
  };
  let initial;
  try { initial = localStorage.getItem(key); } catch {}
  apply(initial);
  media.addEventListener('change', () => {
    if (root.dataset.appearance === 'system') apply('system');
  });
  window.addEventListener('storage', e => {
    if (e.key === key || e.key === null) apply(e.newValue);
  });
  document.addEventListener('chooseappearance', e => {
    apply(e.detail);
    try { localStorage.setItem(key, root.dataset.appearance); } catch {}
  });
})();
