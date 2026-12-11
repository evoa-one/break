// AdSense: Google's own CMP handles consent in the regions that need it. Only runs where a slot exists.
const slot = document.querySelector('ins.adsbygoogle');
if (slot) {
  const s = document.createElement('script'); s.async = true; s.crossOrigin = 'anonymous';
  s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(slot.dataset.adClient)}`;
  document.head.appendChild(s);
  (window.adsbygoogle = window.adsbygoogle || []).push({});
  // Collapse the reserved space when no ad is filled.
  new MutationObserver(() => { if (slot.dataset.adStatus === 'unfilled') slot.closest('.ad')?.setAttribute('hidden', ''); }).observe(slot, { attributes: true, attributeFilter: ['data-ad-status'] });
}
