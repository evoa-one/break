// Manual units: the loader script is in the page head; this only requests the unit. Google's CMP handles consent.
const slot = document.querySelector('ins.adsbygoogle');
if (slot) {
  (window.adsbygoogle = window.adsbygoogle || []).push({});
  // Collapse the reserved space when no ad is filled.
  new MutationObserver(() => { if (slot.dataset.adStatus === 'unfilled') slot.closest('.ad')?.setAttribute('hidden', ''); }).observe(slot, { attributes: true, attributeFilter: ['data-ad-status'] });
}
