/* ==========================================================================
   Unified Motion System & Device Capability Helpers
   ========================================================================== */
(() => {
  'use strict';

  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const fineQuery = window.matchMedia('(pointer: fine) and (hover: hover)');
  const listeners = new Set();

  const state = {
    reduce: motionQuery.matches,
    fine: fineQuery.matches,
  };

  function notify() {
    state.reduce = motionQuery.matches;
    state.fine = fineQuery.matches;
    document.documentElement.classList.toggle('reduced-motion', state.reduce);
    for (const cb of listeners) {
      try { cb(state); } catch (_) {}
    }
  }

  motionQuery.addEventListener('change', notify);
  fineQuery.addEventListener('change', notify);
  notify();

  const clamp = (v, min, max) => (v < min ? min : v > max ? max : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (edge0, edge1, x) => {
    const t = clamp((x - edge0) / (edge1 - edge0 || 1), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const smootherstep = (t) => {
    const x = clamp(t, 0, 1);
    return x * x * x * (x * (x * 6 - 15) + 10);
  };

  /**
   * Frame-rate-independent damped spring stepper.
   * Uses semi-implicit Euler integration with sub-stepping for stability.
   */
  class Spring {
    constructor(value = 0, { stiffness = 240, damping = 22, mass = 1 } = {}) {
      this.value = value;
      this.target = value;
      this.velocity = 0;
      this.stiffness = stiffness;
      this.damping = damping;
      this.mass = mass;
    }

    step(dtSeconds) {
      const dt = clamp(dtSeconds, 0.001, 0.033);
      const subSteps = dt > 0.017 ? 2 : 1;
      const h = dt / subSteps;
      for (let i = 0; i < subSteps; i++) {
        const force = -this.stiffness * (this.value - this.target);
        const damper = -this.damping * this.velocity;
        const accel = (force + damper) / this.mass;
        this.velocity += accel * h;
        this.value += this.velocity * h;
      }
      return this.value;
    }

    snap(value) {
      this.value = value;
      this.target = value;
      this.velocity = 0;
    }

    settled(eps = 0.001) {
      return Math.abs(this.target - this.value) < eps && Math.abs(this.velocity) < eps;
    }
  }

  /**
   * Detect adaptive device performance tier ('high', 'medium', 'low').
   */
  function getDeviceTier() {
    const cores = navigator.hardwareConcurrency || 4;
    const mem = navigator.deviceMemory || 4;
    const narrow = window.innerWidth < 640;
    if (state.reduce || narrow || cores <= 2 || mem <= 2) return 'low';
    if (cores <= 4 || mem <= 4 || window.innerWidth < 1024) return 'medium';
    return 'high';
  }

  /**
   * Ballistic particle burst shared by the hero nav and the segmented controls.
   * Pooled by a global cap so rapid clicks never pile up DOM nodes.
   */
  const BURST_COLORS = ['#ff5a36', '#ff7a52', '#ffb703', '#ff9a76'];
  const MAX_DOTS = 60;
  let activeDots = 0;
  function gravityBurst(host, cx, cy, jumpDelta, { scale = 1 } = {}) {
    if (!host || state.reduce || document.hidden) return;
    const tier = getDeviceTier();
    const tierScale = tier === 'high' ? 1 : tier === 'medium' ? 0.6 : 0.35;
    const count = Math.max(4, Math.round((Math.abs(jumpDelta) > 150 ? 18 : 13) * tierScale * scale));
    const dir = jumpDelta === 0 ? 0 : Math.sign(jumpDelta);

    for (let i = 0; i < count; i++) {
      if (activeDots >= MAX_DOTS) break;
      const dot = document.createElement('span');
      const size = (4.5 + Math.random() * 5.2) * (0.8 + 0.2 * scale);
      dot.className = 'dot';
      dot.style.cssText = `width:${size.toFixed(1)}px;height:${size.toFixed(1)}px;left:${(cx - size / 2).toFixed(1)}px;top:${(cy - size / 2).toFixed(1)}px;background:${BURST_COLORS[i % BURST_COLORS.length]}`;
      host.appendChild(dot);
      activeDots++;

      const angle = Math.random() * Math.PI * 2;
      const speed = 28 + Math.random() * 44;
      const vx = Math.cos(angle) * speed - dir * (10 + Math.random() * 14);
      const vy = Math.sin(angle) * speed * 0.72 - (18 + Math.random() * 22);
      const g = 74;
      const duration = 560 + Math.random() * 380;
      const frames = [];
      for (let s = 0; s <= 6; s++) {
        const t = s / 6;
        const ts = (duration / 1000) * t;
        const drag = 1 - t * 0.25;
        const sc = t < 0.25 ? 0.85 + t * 1.4 : Math.max(0, 1.2 - (t - 0.25) * 1.6);
        frames.push({
          transform: `translate3d(${(vx * ts * drag).toFixed(1)}px, ${(vy * ts * drag + 0.5 * g * ts * ts).toFixed(1)}px, 0) scale(${sc.toFixed(2)})`,
          opacity: t > 0.78 ? (1 - (t - 0.78) / 0.22).toFixed(2) : '1',
        });
      }
      const anim = dot.animate(frames, { duration, easing: 'linear', fill: 'forwards' });
      anim.onfinish = () => { dot.remove(); activeDots = Math.max(0, activeDots - 1); };
    }
  }

  window.PortfolioMotion = {
    gravityBurst,
    get reduce() { return state.reduce; },
    get fine() { return state.fine; },
    onChange(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    clamp,
    lerp,
    smoothstep,
    smootherstep,
    Spring,
    getDeviceTier,
  };
})();
