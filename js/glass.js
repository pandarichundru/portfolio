/* ==========================================================================
   Physics-Based Clear Liquid Glass Engine
   - Snell's Law surface refraction (Convex Squircle & Lip profiles)
   - Subtle RGB chromatic dispersion along curved optical rims
   - Zero-blur transparent glass centers so underlying content remains crisp
   - Pointer-reactive directional specular & internal reflection tracking
   - Graceful CSS fallback when SVG url() backdrop-filter is unsupported
   ========================================================================== */
(() => {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const Motion = window.PortfolioMotion;

  // Only Chromium engines genuinely resolve SVG filter url(#id) inside backdrop-filter.
  const forceFallback = new URLSearchParams(location.search).get('glass') === 'fallback';
  const tier = Motion.getDeviceTier();
  const prefersSolid = window.matchMedia('(prefers-reduced-transparency: reduce)').matches;
  const supportsSvgBackdrop = (() => {
    // Low-end devices and users who asked for less transparency never pay for SVG refraction.
    if (forceFallback || prefersSolid || tier === 'low') return false;
    try {
      const ua = navigator.userAgent;
      const isChromium = /Chrom(e|ium)|Edg\/|OPR\//.test(ua) && !/Firefox\//.test(ua);
      return isChromium && window.CSS && CSS.supports('backdrop-filter', 'url(#test)');
    } catch (_) {
      return false;
    }
  })();

  const defs = document.getElementById('optical-defs');
  const cache = new Map();
  const observed = new Map();
  let filterSeq = 0;

  /**
   * Surface height profile equations on normalized bezel distance t in [0, 1]
   * where t=0 is the outer edge and t=1 is the flat transparent interior.
   */
  function surfaceHeight(t, profile) {
    const u = Motion.clamp(t, 0, 1);
    const convex = Math.pow(Math.max(0, 1 - Math.pow(1 - u, 4)), 0.25);
    if (profile === 'lip') {
      const concave = 1 - convex;
      const blend = Motion.smootherstep(u);
      return Motion.lerp(convex, concave, blend * 0.45);
    }
    return convex;
  }

  /**
   * Precompute 1D radial refraction magnitudes using Snell's Law.
   * n1 = 1.0 (air), n2 = 1.52 (optical crown glass)
   */
  function computeSnellProfile(samples, bezelPx, thicknessPx, profile) {
    const n1 = 1.0;
    const n2 = 1.52;
    const magnitudes = new Float32Array(samples);
    const delta = 0.002;
    let maxMag = 0;

    for (let i = 0; i < samples; i++) {
      const t = i / (samples - 1);
      const t1 = Math.max(0, t - delta);
      const t2 = Math.min(1, t + delta);
      const h1 = surfaceHeight(t1, profile);
      const h2 = surfaceHeight(t2, profile);
      const slope = (h2 - h1) / ((t2 - t1) * bezelPx || 1) * thicknessPx;

      // Normal vector N = (-slope, 1); angle of incidence with vertical ray (0, -1)
      const angle1 = Math.atan(Math.abs(slope));
      const sin2 = Math.min(0.99, (n1 / n2) * Math.sin(angle1));
      const angle2 = Math.asin(sin2);
      const h = surfaceHeight(t, profile);
      const rayLength = thicknessPx * (0.4 + 0.6 * h);
      const displacement = Math.tan(angle1 - angle2) * rayLength * Math.sign(slope || 1);

      magnitudes[i] = displacement;
      if (Math.abs(displacement) > maxMag) maxMag = Math.abs(displacement);
    }

    return { magnitudes, maxMag: Math.max(1, maxMag) };
  }

  /**
   * Build RGBA displacement map DataURL + specular edge highlight DataURL
   * for a rounded-rectangle / pill geometry of size (w x h).
   */
  function buildLensMaps(w, h, opts) {
    const key = `${w}x${h}:${opts.radius}:${opts.bezel}:${opts.thickness}:${opts.profile}`;
    if (cache.has(key)) return cache.get(key);

    const { radius, bezel, thickness, profile } = opts;
    const rr = Math.min(radius, w * 0.5, h * 0.5);
    const bz = Math.min(bezel, rr, Math.min(w, h) * 0.45);
    const samples = 128;
    const { magnitudes, maxMag } = computeSnellProfile(samples, bz, thickness, profile);

    // Build the map at half resolution on larger lenses; feImage stretches it back to w x h.
    const q = Math.max(w, h) > 160 ? 0.5 : 1;
    const sw = Math.max(2, Math.round(w * q));
    const sh = Math.max(2, Math.round(h * q));
    const rrS = rr * q;
    const bzS = bz * q;
    const dispCanvas = document.createElement('canvas');
    dispCanvas.width = sw;
    dispCanvas.height = sh;
    const dCtx = dispCanvas.getContext('2d');
    const dImg = dCtx.createImageData(sw, sh);
    const dd = dImg.data;

    const halfW = sw * 0.5;
    const halfH = sh * 0.5;
    const innerW = halfW - rrS;
    const innerH = halfH - rrS;

    for (let y = 0; y < sh; y++) {
      const py = y + 0.5 - halfH;
      const ay = Math.abs(py) - innerH;
      const oy = ay > 0 ? ay : 0;

      for (let x = 0; x < sw; x++) {
        const px = x + 0.5 - halfW;
        const ax = Math.abs(px) - innerW;
        const ox = ax > 0 ? ax : 0;

        const len = Math.hypot(ox, oy);
        // Positive distance inside the outer rounded boundary
        const distIn = rrS - len - Math.min(Math.max(ax, ay), 0);
        const k = (y * sw + x) * 4;

        if (distIn <= 0 || distIn >= bzS) {
          // Flat center (distIn >= bz) or outside: neutral 128 -> zero displacement, razor sharp text!
          dd[k] = 128;
          dd[k + 1] = 128;
          dd[k + 2] = 128;
          dd[k + 3] = 255;
          continue;
        }

        // Outward normal at border
        let nx = 0;
        let ny = 0;
        if (len > 0) {
          nx = (px < 0 ? -1 : 1) * (ox / len);
          ny = (py < 0 ? -1 : 1) * (oy / len);
        } else if (ax > ay) {
          nx = px < 0 ? -1 : 1;
        } else {
          ny = py < 0 ? -1 : 1;
        }

        const idx = Math.min(samples - 1, Math.max(0, Math.round((distIn / bzS) * (samples - 1))));
        const normMag = magnitudes[idx] / maxMag;

        dd[k] = Math.round(128 - nx * normMag * 127);
        dd[k + 1] = Math.round(128 - ny * normMag * 127);
        dd[k + 2] = 128;
        dd[k + 3] = 255;
      }
    }

    dCtx.putImageData(dImg, 0, 0);
    const result = {
      mapUrl: dispCanvas.toDataURL('image/png'),
      scale: Number(Math.min(opts.maxScale, maxMag * opts.refractionBoost).toFixed(2)),
    };

    if (cache.size > 36) {
      const firstKey = cache.keys().next().value;
      cache.delete(firstKey);
    }
    cache.set(key, result);
    return result;
  }

  function svgNode(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, String(v));
    }
    return el;
  }

  /**
   * Create or update SVG filter with optional chromatic edge dispersion
   * (R/G/B displaced at subtle wavelength offsets near the rim only).
   */
  function applyOpticalLens(el, opts) {
    if (!defs) return;
    const rect = el.getBoundingClientRect();
    const w = Math.round(rect.width);
    const h = Math.round(rect.height);
    if (w < 8 || h < 8) return;

    const prevSize = observed.get(el)?.size;
    const sizeSig = `${w}x${h}`;
    if (prevSize === sizeSig) return;

    const { mapUrl, scale } = buildLensMaps(w, h, opts);
    let filterId = el.dataset.lensId;
    let filter = filterId ? document.getElementById(filterId) : null;

    if (!filter) {
      filterId = `liquid-lens-${++filterSeq}`;
      el.dataset.lensId = filterId;
      filter = svgNode('filter', {
        id: filterId,
        filterUnits: 'userSpaceOnUse',
        x: 0,
        y: 0,
        width: w,
        height: h,
        'color-interpolation-filters': 'sRGB',
      });

      const feImg = svgNode('feImage', {
        href: mapUrl,
        x: 0,
        y: 0,
        width: w,
        height: h,
        preserveAspectRatio: 'none',
        result: 'map_raw',
      });

      const feMapBlur = svgNode('feGaussianBlur', {
        in: 'map_raw',
        stdDeviation: '0.8',
        edgeMode: 'duplicate',
        result: 'map',
      });

      filter.append(feImg, feMapBlur);

      if (opts.chromatic) {
        // Subtle chromatic dispersion: R/G/B refracted at slightly different indices.
        // Keep alpha=1 across every masked channel so Skia premultiplied invariants hold,
        // then combine orthogonally using feBlend mode="screen".
        const dispR = svgNode('feDisplacementMap', {
          in: 'SourceGraphic',
          in2: 'map',
          scale: (scale * 0.91).toFixed(2),
          xChannelSelector: 'R',
          yChannelSelector: 'G',
          result: 'dispR',
        });
        const dispG = svgNode('feDisplacementMap', {
          in: 'SourceGraphic',
          in2: 'map',
          scale: scale.toFixed(2),
          xChannelSelector: 'R',
          yChannelSelector: 'G',
          result: 'dispG',
        });
        const dispB = svgNode('feDisplacementMap', {
          in: 'SourceGraphic',
          in2: 'map',
          scale: (scale * 1.11).toFixed(2),
          xChannelSelector: 'R',
          yChannelSelector: 'G',
          result: 'dispB',
        });

        const maskR = svgNode('feColorMatrix', {
          in: 'dispR',
          type: 'matrix',
          values: '1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0',
          result: 'chR',
        });
        const maskG = svgNode('feColorMatrix', {
          in: 'dispG',
          type: 'matrix',
          values: '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0',
          result: 'chG',
        });
        const maskB = svgNode('feColorMatrix', {
          in: 'dispB',
          type: 'matrix',
          values: '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0',
          result: 'chB',
        });

        const blendRG = svgNode('feBlend', {
          in: 'chR',
          in2: 'chG',
          mode: 'screen',
          result: 'chRG',
        });
        const blendRGB = svgNode('feBlend', {
          in: 'chRG',
          in2: 'chB',
          mode: 'screen',
        });

        filter.append(dispR, dispG, dispB, maskR, maskG, maskB, blendRG, blendRGB);
      } else {
        const disp = svgNode('feDisplacementMap', {
          in: 'SourceGraphic',
          in2: 'map',
          scale: scale.toFixed(2),
          xChannelSelector: 'R',
          yChannelSelector: 'G',
        });
        filter.append(disp);
      }

      defs.append(filter);
    } else {
      filter.setAttribute('width', w);
      filter.setAttribute('height', h);
      const feImg = filter.querySelector('feImage');
      if (feImg) {
        feImg.setAttribute('href', mapUrl);
        feImg.setAttribute('width', w);
        feImg.setAttribute('height', h);
      }
      const disps = filter.querySelectorAll('feDisplacementMap');
      if (disps.length === 3) {
        disps[0].setAttribute('scale', (scale * 0.91).toFixed(2));
        disps[1].setAttribute('scale', scale.toFixed(2));
        disps[2].setAttribute('scale', (scale * 1.11).toFixed(2));
      } else if (disps[0]) {
        disps[0].setAttribute('scale', scale.toFixed(2));
      }
    }

    const entry = observed.get(el);
    if (entry) entry.size = sizeSig;

    el.classList.add('is-optical');
    el.style.setProperty('--lens-filter', `url(#${filterId})`);
  }

  /**
   * Update pointer-reactive lighting (--lx, --ly, --la) cleanly inside rAF.
   */
  function attachPointerLighting(el) {
    if (!Motion.fine || Motion.reduce) return;
    let pending = false;
    let lastX = 0;
    let lastY = 0;

    const commit = () => {
      pending = false;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return;
      const px = Motion.clamp(((lastX - r.left) / r.width) * 100, 0, 100);
      const py = Motion.clamp(((lastY - r.top) / r.height) * 100, 0, 100);
      const dx = (px - 50) / 50;
      const dy = (py - 50) / 50;
      const angle = (Math.atan2(dy, dx) * 180) / Math.PI + 90;

      el.style.setProperty('--lx', `${px.toFixed(1)}%`);
      el.style.setProperty('--ly', `${py.toFixed(1)}%`);
      el.style.setProperty('--la', `${angle.toFixed(1)}deg`);
    };

    el.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      lastX = e.clientX;
      lastY = e.clientY;
      if (!pending) {
        pending = true;
        requestAnimationFrame(commit);
      }
    }, { passive: true });

    el.addEventListener('pointerleave', () => {
      el.style.removeProperty('--lx');
      el.style.removeProperty('--ly');
      el.style.removeProperty('--la');
    });
  }

  function register(el, customOpts = {}) {
    if (!el || observed.has(el)) return;
    const opts = {
      radius: 999,
      bezel: 13,
      thickness: 14,
      profile: 'squircle',
      refractionBoost: 1.55,
      maxScale: 24,
      chromatic: true,
      highOnly: false,
      ...customOpts,
    };
    opts.chromatic = opts.chromatic && tier === 'high';

    observed.set(el, { opts, size: '' });
    attachPointerLighting(el);

    if (supportsSvgBackdrop && !(opts.highOnly && tier !== 'high')) {
      ro.observe(el);
      applyOpticalLens(el, opts);
    } else {
      el.classList.add('is-glass-fallback');
    }
  }

  const resizeTimers = new Map();
  const ro = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const el = entry.target;
      const record = observed.get(el);
      if (!record) continue;
      clearTimeout(resizeTimers.get(el));
      // Debounce so dragging a window edge rebuilds the lens once, not every frame.
      resizeTimers.set(el, setTimeout(() => {
        resizeTimers.delete(el);
        if (!el.isConnected) { ro.unobserve(el); observed.delete(el); document.getElementById(el.dataset.lensId)?.remove(); return; }
        applyOpticalLens(el, record.opts);
      }, 90));
    }
  });

  function init() {
    document.documentElement.dataset.glassMode = supportsSvgBackdrop ? 'refractive' : 'specular-fallback';

    const nav = document.getElementById('nav');
    if (nav) {
      register(nav, {
        radius: 999,
        bezel: 14,
        thickness: 15,
        profile: 'squircle',
        refractionBoost: 1.65,
        maxScale: 22,
        chromatic: true,
      });
    }

    const burger = document.getElementById('burger');
    if (burger) {
      register(burger, {
        radius: 999,
        bezel: 12,
        thickness: 13,
        profile: 'squircle',
        refractionBoost: 1.5,
        maxScale: 18,
        chromatic: true,
      });
    }

    document.querySelectorAll('.seg').forEach((seg) => {
      register(seg, {
        radius: 999,
        bezel: 12,
        thickness: 13,
        profile: 'squircle',
        refractionBoost: 1.45,
        maxScale: 18,
        chromatic: true,
      });
    });

    document.querySelectorAll('.btn:not(.solid)').forEach((btn) => {
      register(btn, {
        highOnly: true,
        radius: 999,
        bezel: 12,
        thickness: 13,
        profile: 'squircle',
        refractionBoost: 1.55,
        maxScale: 18,
        chromatic: true,
      });
    });

  }

  window.LiquidGlass = {
    init,
    register,
    get supportsRefraction() { return supportsSvgBackdrop; },
    get tier() { return tier; },
  };
})();
