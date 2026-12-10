/* Clear glass pointer lens: sharp centre, light bends only at the rim */
(() => {
  const cur = document.getElementById('cursor');
  if (!cur || !/Chrom(e|ium)/.test(navigator.userAgent) || !CSS.supports('backdrop-filter', 'url(#x)')) return;
  if (matchMedia('(prefers-reduced-transparency: reduce)').matches) return;
  const S = 60, c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d'), img = ctx.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = x + 0.5 - S / 2, dy = y + 0.5 - S / 2, d = Math.hypot(dx, dy) || 1;
    const t = Math.min(1, Math.max(0, (d / (S / 2) - 0.74) / 0.26));
    const i = (y * S + x) * 4, k = t * t * 127;
    img.data.set([128 - (dx / d) * k, 128 - (dy / d) * k, 128, 255], i);
  }
  ctx.putImageData(img, 0, 0);
  document.body.insertAdjacentHTML('beforeend', `<svg width="0" height="0" aria-hidden="true" style="position:absolute"><filter id="cursorLens" x="0" y="0" width="${S}" height="${S}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feImage href="${c.toDataURL()}" width="${S}" height="${S}" result="m"/><feDisplacementMap in="SourceGraphic" in2="m" scale="7" xChannelSelector="R" yChannelSelector="G"/></filter></svg>`);
  cur.classList.add('has-lens');
})();
