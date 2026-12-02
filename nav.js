{
  // Dropdowns im Menü ("Guild Wars 2", "Lost Ark") – immer nur eines offen
  const dds = [...document.querySelectorAll('.dd')];
  const setDd = (dd, open) => { dd.classList.toggle('is-open', open); dd.querySelector('.dd-btn').setAttribute('aria-expanded', open); };
  for (const dd of dds) {
    const btn = dd.querySelector('.dd-btn');
    const set = open => { if (open) dds.forEach(o => o !== dd && setDd(o, false)); setDd(dd, open); };
    let hoverAt = 0;
    btn.addEventListener('click', e => { e.stopPropagation(); if (Date.now() - hoverAt < 600) return; set(!dd.classList.contains('is-open')); });
    document.addEventListener('click', e => { if (!dd.contains(e.target)) setDd(dd, false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && dd.classList.contains('is-open')) { setDd(dd, false); btn.focus(); } });
    if (matchMedia('(hover:hover)').matches) {
      let t;
      dd.addEventListener('mouseenter', () => { clearTimeout(t); if (!dd.classList.contains('is-open')) hoverAt = Date.now(); set(true); });
      dd.addEventListener('mouseleave', () => { t = setTimeout(() => setDd(dd, false), 250); });
    }
  }
  for (const y of document.querySelectorAll('.year')) y.textContent = new Date().getFullYear();
}
