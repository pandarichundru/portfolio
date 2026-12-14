/* Eclipse UI's sun/moon lens only. Its artwork is scoped to this shadow
   tree. The portfolio owns the preference and the full-page transition. */
(() => {
  'use strict';

  const template = document.createElement('template');
  template.innerHTML = `
    <style>
    :host { display: inline-block; vertical-align: middle; }
    * { box-sizing:border-box; }
    .control {
      position: relative;
      container-type: inline-size;
      width: 100%;
      aspect-ratio: 1136 / 490;
    }

    button {
      /* Lengths below are in units of the 1920 × 1080 reference frame. */
      --u: calc(100cqw / 1136);
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      padding: 0;
      border: 0;
      border-radius: 9999px;
      appearance: none;
      background: none;
      cursor: pointer;
      touch-action: pan-y pinch-zoom;
      user-select: none;
      -webkit-tap-highlight-color: transparent;
      -webkit-user-select: none;
      outline-offset: max(5px, 1cqw);
    }

    button:focus-visible { outline: 2px solid var(--focus-ring) }
    button::before { content: ""; position: absolute; inset: -5px 0; }
    button.dragging { cursor: grabbing }
    button * { pointer-events: none }

    .track, .glass, .glass::before, .glass::after, .reflection, .lens, .caustic, .streak {
      position: absolute;
      inset: 0;
      border-radius: 9999px;
    }

    .track {
      /* The two opposing highlights run along the rolled edge. */
      filter: blur(calc(.8 * var(--u)));
      box-shadow: 0 0 calc(3 * var(--u)) #22170f40;
      background: conic-gradient(from 0deg, #a4a19f, #f8f6f1 36deg, #97928e 54deg,
        #444041 68deg, #484545 76deg, #f7f1e9 94deg, #a29484 100deg,
        #fffefa 104deg 119deg, #f4ede7 139deg, #887e76 159deg, #b9b2ad 184deg,
        #e8e2d9 225deg, #aca398 237deg, #58514d 251deg, #d8d0c8 268deg,
        #dfd6cb 282deg, #fffcf8 291deg, #fff 308deg, #a29c94 320deg, #85807d 340deg, #a4a19f);
    }

    .track::before, .track::after, .shade, .warmth {
      content: "";
      position: absolute;
      inset: calc(4.3 * var(--u));
      border-radius: inherit;
    }

    .shade {
      background: #08080bd6;
      opacity: calc(.79 * var(--dusk));
    }

    .warmth {
      background: radial-gradient(ellipse 42% 100% at 51% 47%, #ffdaaf, transparent);
      opacity: var(--bloom);
    }

    .track::before {
      background:
        radial-gradient(ellipse 24% 22% at 49% 21%, #423d34, #39332ce6 26%, transparent 86%),
        radial-gradient(ellipse 48% 42% at 58% -4%, #4d4946, #363130 59%, transparent 85%),
        radial-gradient(ellipse 31% 52% at 113% 78%, #65584b 0%, #574b40 60%, transparent),
        radial-gradient(ellipse 34% 41% at 21% 15%, #201e1e 16%, transparent 100%),
        radial-gradient(ellipse 62.6% 103% at 61.7% -5.4%, #100e10 56%, #131112 76%, #1c1918 85%,
          #322c29 94%, #473f39 100%, #675f57 109%, #6f665e 115%, #554c46 130%);
      box-shadow:
        inset 0 calc(4 * var(--u)) calc(8 * var(--u)) #fff7ed2e,
        inset 0 calc(-5 * var(--u)) calc(9 * var(--u)) #1c1514a6;
    }

    .track::after {
      opacity: var(--light);
      background:
        radial-gradient(ellipse 22% 55% at 96% 55%, #f6ede2 0%, #e8dfd69c 45%, transparent 84%),
        radial-gradient(ellipse 40% 42% at 48% 58%, #b4afac 0%, #beb9b5 38%, transparent 85%),
        radial-gradient(ellipse 30% 35% at 52% 20%, #f5ebe1 4%, #efe6dc 32%, transparent 99%),
        radial-gradient(ellipse 49% 53% at 25% 103%, #9a8f84 0%, transparent 74%),
        linear-gradient(147deg,#c7bcb2 3%,#e0dbd5 35%,#d9d4ce 70%,#e5d9ce 86%,#cdc4ba);
      box-shadow:
        inset 0 calc(8 * var(--u)) calc(10 * var(--u)) #5c514b69,
        inset 0 calc(-6 * var(--u)) calc(10 * var(--u)) #6f5f5447,
        0 0 0 calc(4.5 * var(--u)) #fffbf688;
    }

    .option, .traveler, .orbit {
      position: absolute;
      top: 50%;
      left: 50%;
      translate: -50% -50%;
      overflow: visible;
    }

    .option { width: 14.08451%; height: auto }
    .sun { left: 26.1%; color: #bfbcb8; opacity: var(--sun, 1); scale: var(--sun-size, 1) }
    .moon { left: 73.9%; color: #5b524b; opacity: var(--moon, 0); scale: var(--moon-size, 1) }

    .traveler {
      width: 46.655%;
      height: 87.347%;
      transform: translateX(var(--offset, 51.23%));
      will-change: transform;
    }

    .lens, .reflection {
      transform: scale(var(--sx, 1), var(--sy, 1));
      will-change: transform;
    }

    .lens {
      box-shadow:
        calc(9 * var(--u)) calc(13 * var(--u)) calc(30 * var(--u)) #150d0847,
        0 calc(4 * var(--u)) calc(9 * var(--u)) #170e0a40,
        0 0 calc(2 * var(--u)) #241d1880;
    }

    .lens::after {
      content: "";
      position: absolute;
      inset: 0;
      border-radius: inherit;
      background:
        radial-gradient(ellipse 20% 12% at 76% 95%, #fffbf6ba, #ffe2b73b 29%, transparent 58%),
        radial-gradient(ellipse 34% 15% at 85% 99%, #ffdbaf5c, transparent 82%);
      box-shadow: inset 0 0 calc(10 * var(--u)) #ffe1c780;
      mask-image: linear-gradient(136deg, #000 14%, transparent 38% 55%, #000 84%);
    }

    .glass {
      filter: blur(calc(.6 * var(--u)));
      background: conic-gradient(from 0deg,
        #eeeae7, #a59c94 21deg, #463f3e 42deg, #34312f 60deg, #67605a 85deg, #ab9b88 97deg,
        #fffefb 112deg, #fff 153deg, #fffaf3 179deg, #c0b7ad 194deg,
        #625951 209deg, #38322e 227deg, #322f30 242deg, #494544 268deg,
        #978f87 283deg, #fffefb 301deg, #fff 335deg, #eeeae7);
    }

    .glass::before, .glass::after { content: "" }
    .glass::before { inset: calc(3.8 * var(--u)) }

    .smoked::before {
      background:
        radial-gradient(ellipse 46% 43% at 25% 109%, #807569 5%, transparent 68%),
        linear-gradient(150deg, transparent 53%, #372e2414 57%, #6b5e50ba 74%, #95897d 88%),
        radial-gradient(ellipse 25% 60% at 105% 67%, #8f7e69, transparent),
        radial-gradient(ellipse 76% 44% at 67% -9%, #242225 18%, transparent 58%),
        radial-gradient(ellipse 77% 54% at 23% 10%, #534f4e, #373332 56%, transparent),
        linear-gradient(164deg, #403b39 3%, #2b2929 44%, #181819 61%, #1c1917 82%);
      box-shadow:
        inset 0 calc(10 * var(--u)) calc(19 * var(--u)) #12101454,
        inset 0 calc(-10 * var(--u)) calc(10 * var(--u)) #1d17118c,
        inset 0 calc(-25 * var(--u)) calc(29 * var(--u)) #ffe4c952,
        inset 0 0 calc(14 * var(--u)) #d8d0cb52;
    }

    .smoked::after {
      background:
        radial-gradient(ellipse 30% 13% at 43% 96%, #fffdf13b 5%, transparent 80%),
        radial-gradient(ellipse 77% 40% at 14% 62%, #10101170, transparent),
        linear-gradient(15deg, #15151700 48%, #ffffff09 49%, #ffffff00 69%),
        radial-gradient(ellipse 21% 13% at 27% 2%, #fbf4eb60, transparent 70%);
    }

    .amber {
      opacity: var(--totality);
      background: conic-gradient(#cebcae, #58493a 28deg, #42352b 72deg, #513e2c 99deg,
        #ffdab7 116deg, #fffbf5 138deg, #c59568 166deg, #88694b 191deg, #524742 221deg,
        #282526 264deg, #a18b70 289deg, #fffcf4 310deg, #fff9f0 323deg, #cebcae);
    }

    .amber::before {
      background:
        radial-gradient(ellipse 16% 37% at 14% 82%, #b2aca55c, transparent 52%),
        radial-gradient(ellipse 30% 34% at 33% 4%, #cba78224, transparent 66%),
        radial-gradient(ellipse 9% 24% at 56% 4%, #ffffff21, transparent),
        radial-gradient(ellipse 66% 52% at 53% 10%, #46413b 0%, #312b25 29%, transparent 71%),
        linear-gradient(165deg, #221e1d 0%, #0c0b0c 46%, #0c0b0c 70%, #251e19);
      box-shadow:
        inset 0 calc(6 * var(--u)) calc(22 * var(--u)) #ffe5c12b,
        inset 0 calc(-18 * var(--u)) calc(30 * var(--u)) #e8d7cb57,
        inset calc(-10 * var(--u)) calc(-9 * var(--u)) calc(12 * var(--u)) #895e3047;
    }

    .clear {
      opacity: var(--light);
      background: conic-gradient(#eee5da, #84766c 31deg, #837a72 59deg, #ad9f93 90deg,
        #fff 114deg 172deg, #f5e4d7 190deg, #9b897b 228deg, #c1afa0 272deg, #fff 304deg 344deg, #eee5da);
    }

    .clear::before {
      background:
        repeating-linear-gradient(22deg, #fff5ea03, #48392e02 .44%, transparent .8%),
        radial-gradient(ellipse 74% 75% at 22% 80%, #ebded2 0%, transparent 73%),
        radial-gradient(ellipse 43% 64% at 2% 55%, #d2c4b8 0%, transparent 100%),
        radial-gradient(ellipse 54% 46% at 85% 4%, #cdc2b7 0%, transparent 82%),
        linear-gradient(150deg,#bcb3ab,#b6aea6 48%,#aea8a2 72%,#c9bfb5);
      box-shadow:
        inset 0 calc(12 * var(--u)) calc(12 * var(--u)) #3c332c80,
        inset 0 calc(-10 * var(--u)) calc(9 * var(--u)) #806953a1,
        inset 0 calc(-24 * var(--u)) calc(20 * var(--u)) #ffefe3b8,
        inset calc(-12 * var(--u)) 0 calc(15 * var(--u)) #54493c47,
        inset calc(15 * var(--u)) 0 calc(11 * var(--u)) #4c3b2fb8,
        inset calc(25 * var(--u)) 0 calc(17 * var(--u)) #fbf4eab3;
    }

    .clear::after {
      background: radial-gradient(ellipse 48% 30% at 77% 6%, #fff9ed, transparent 76%);
      opacity: var(--reveal);
    }

    .caustic {
      inset: calc(12 * var(--u));
      box-shadow: inset 0 0 calc(7 * var(--u)) calc(3 * var(--u)) #47332499,
        0 0 calc(8 * var(--u)) #fff4d8b8;
      mask-image: linear-gradient(134deg, #0008, transparent 35% 47%, black 91%);
      filter: blur(calc(3 * var(--u)));
      opacity: calc(1 - .5 * var(--light));
    }

    .orbit { width: 75.4717%; height: auto }
    .reflection { overflow: hidden }
    .reflection::before, .reflection::after {
      content: "";
      position: absolute;
    }

    .reflection::before {
      inset: calc(3 * var(--u));
      border-radius: inherit;
      background:
        radial-gradient(ellipse 54% 76% at 46% 80%, transparent 91%, #fff7ee40 95%, transparent 99%),
        radial-gradient(ellipse 16% 11% at 25% 3%, #fffbf55c, transparent 82%);
      box-shadow: inset 0 0 calc(9 * var(--u)) #ffeddacc,
        inset 0 0 calc(16 * var(--u)) #ffe9dc40;
      mask-image: linear-gradient(134deg, #000 14%, transparent 42%);
    }

    .reflection::after {
      width: 74%;
      height: 29%;
      top: 67%;
      left: 31%;
      border-radius: 17% 19% 73% 10% / 25% 42% 69% 45%;
      background:
        radial-gradient(ellipse 67% 72% at 63% 62%, transparent 52%, #fff1e51f 57%, transparent 65%),
        linear-gradient(171deg, #ffede13b, #fff1e006 85%);
      transform: translate(var(--shine-x, 0%), var(--shine-y, 0%)) rotate(-29deg);
      filter: blur(calc(1.3 * var(--u)));
      opacity: var(--shine, .9);
    }

    .streak {
      background: linear-gradient(149deg, transparent 47.6%, #fff6e6 48%, #fff6e6 51%, transparent 52%);
      opacity: var(--streak, 0);
    }

    button { color:inherit; }
    </style>
    <div class="control">
            <button type="button" aria-label="Dark mode" role="switch" aria-checked="true">
              <span class="track" aria-hidden="true">
                <span class="shade"></span>
                <span class="warmth"></span>
              </span>

              <svg class="option sun" aria-hidden="true" viewBox="-80 -80 160 160" fill="none" stroke="currentColor" stroke-width="6.4" stroke-linecap="round">
                <circle r="21.45"/>
                <path d="M0 -48.4v10.5 M0 48.4v-10.5 M-48.4 0h10.5 M48.4 0h-10.5
                         M-34.22 -34.22l7.42 7.42 M34.22 34.22l-7.42 -7.42
                         M-34.22 34.22l7.42 -7.42 M34.22 -34.22l-7.42 7.42"/>
              </svg>
              <svg class="option moon" aria-hidden="true" viewBox="-80 -80 160 160">
                <path d="M6 -54 A50.8 50.8 0 1 0 54 -6 Q54 -11 49 -8 A29.4 29.4 0 1 1 8 -49 Q11 -54 6 -54Z"
                  fill="none" stroke="currentColor" stroke-width="6.4" stroke-linejoin="round"/>
              </svg>

              <span class="traveler" aria-hidden="true">
                <span class="lens">
                  <span class="glass smoked"></span>
                  <span class="glass amber"></span>
                  <span class="glass clear"></span>
                  <span class="caustic"></span>
                </span>
                <svg class="orbit" viewBox="-200 -200 400 400">
                  <defs>
                    <linearGradient id="moonlight" x1="0" y1="0" x2="1" y2="1">
                      <stop stop-color="#fefcfc"/>
                      <stop offset="1" stop-color="#f6f1e8"/>
                    </linearGradient>
                    <linearGradient id="corona" x1=".2" y1=".94" x2=".8" y2=".06">
                      <stop stop-color="#d69755"/>
                      <stop offset=".23" stop-color="#ffe2aa"/>
                      <stop offset=".65" stop-color="#fff5da"/>
                      <stop offset="1" stop-color="#fffdf3"/>
                    </linearGradient>
                    <radialGradient id="umbra" cx=".73" cy=".29" r=".76">
                      <stop stop-color="#382f25"/>
                      <stop offset=".3" stop-color="#28221d"/>
                      <stop offset="1" stop-color="#110f0f"/>
                    </radialGradient>
                    <linearGradient id="ink" x1=".16" y1=".15" x2=".82" y2=".94">
                      <stop stop-color="#51463c"/>
                      <stop offset="1" stop-color="#221e1b"/>
                    </linearGradient>
                    <radialGradient id="aureole">
                      <stop stop-color="#ffd488" stop-opacity=".05"/>
                      <stop offset=".28" stop-color="#ffce80" stop-opacity=".15"/>
                      <stop offset=".35" stop-color="#ffda94" stop-opacity=".34"/>
                      <stop offset=".39" stop-color="#ffdb9c" stop-opacity=".2"/>
                      <stop offset=".49" stop-color="#ffd688" stop-opacity=".09"/>
                      <stop offset="1" stop-color="#f0bd74" stop-opacity="0"/>
                    </radialGradient>
                    <radialGradient id="flare">
                      <stop stop-color="white"/>
                      <stop offset=".055" stop-color="#fffef3"/>
                      <stop offset=".17" stop-color="#ffe8be" stop-opacity=".62"/>
                      <stop offset=".39" stop-color="#ffdc96" stop-opacity=".21"/>
                      <stop offset="1" stop-color="#ffd081" stop-opacity="0"/>
                    </radialGradient>
                    <mask id="phase" maskUnits="userSpaceOnUse" x="-100" y="-100" width="200" height="200">
                      <rect x="-100" y="-100" width="200" height="200" fill="white"/>
                      <circle id="occluder" cx="37" cy="-38" r="57" fill="black"/>
                      <path id="tips" fill="black" d="M-18 -66.1 Q-12.6 -67.6 -15 -61.4 L-6 -54 L0 -75 H-20 Z
                        M66.6 16 Q68 10.4 62.7 12.9 L54 2 L74 0 V18 Z"/>
                    </mask>
                  </defs>
                  <circle id="glow" r="200" fill="url(#aureole)" opacity="0"/>
                  <g id="rays" stroke="url(#ink)" stroke-linecap="round" opacity="0"/>
                  <g id="orb" transform="translate(4 -4)">
                    <circle id="shadow" r="68.5" fill="url(#umbra)" opacity="0"/>
                    <circle id="sun" r="37.5" fill="url(#ink)" opacity="0"/>
                    <g id="crescent" mask="url(#phase)">
                      <circle id="rim" r="68.5" fill="url(#corona)"/>
                      <circle id="snow" r="68.5" fill="url(#moonlight)"/>
                    </g>
                  </g>
                  <g id="glint" opacity="0">
                    <circle r="68" fill="url(#flare)"/>
                    <circle r="12" fill="url(#flare)"/>
                    <ellipse rx="21" ry="2.6" transform="rotate(58)" fill="url(#flare)"/>
                  </g>
                </svg>
                <span class="reflection"><span class="streak"></span></span>
              </span>
            </button>
          </div>
  `;

  window.PortfolioThemeSwitchInit = (host, theme, onChange) => {
    const root = host.attachShadow({ mode: 'open' });
    root.append(template.content.cloneNode(true));
    const scene = root.querySelector('.control');
    const toggle = root.querySelector('button');
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const { rays, orb, shadow, sun, crescent, rim, snow, occluder, glint, glow, tips } =
      Object.fromEntries([...toggle.querySelectorAll('.orbit [id]')].map(el => [el.id, el]));

    const clamp = (x, min = 0, max = 1) => Math.min(max, Math.max(min, x));
    function ease(start, end, value) {
      const x = clamp((value - start) / (end - start));
      return x * x * (3 - 2 * x);
    }

    const duration = 4.45;
    const midpoint = 2.32;
    const travel = 271.5 / 1136;
    const lensWidth = 530 / 1136;

    // Two eased moves with a short dwell at totality. The coordinates here
    // and in render() are seconds along the dark-to-light transition.
    function position(t) {
      if (t <= midpoint) return 1 - ease(.1, 2.08, t);
      return -ease(2.51, 4.39, t);
    }

    // The inverse of smoothstep keeps the lens attached to the pointer.
    function timeAtPosition(x) {
      const u = .5 - Math.sin(Math.asin(1 - 2 * Math.abs(x)) / 3);
      if (x === 0) return midpoint;
      return x > 0 ? 2.08 - u * 1.98 : 2.51 + u * 1.88;
    }

    const darkRays = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    const goldRays = darkRays.cloneNode();
    goldRays.setAttribute('stroke', 'url(#corona)');
    rays.append(darkRays, goldRays);

    function spokes(inner, outer) {
      let d = '';
      for (let i = 0; i < 8; i++) {
        const x = Math.cos(i * Math.PI / 4);
        const y = Math.sin(i * Math.PI / 4);
        d += `M${inner * x} ${inner * y} L${outer * x} ${outer * y}`;
      }
      return d;
    }

    function render(t) {
      const ramp = (start, end) => ease(start, end, t);
      const x = position(t);
      const totality = ramp(.92, 2.12);
      const light = ramp(2.78, 3.72);
      const bloom = ramp(2.65, 3.17) * ramp(3.76, 3.17);
      const swell = ramp(.06, .52) * ramp(4.44, 4.02);
      const sunOption = ramp(1.35, .37);
      const moonOption = ramp(3.47, 4.39);
      const reflection = ramp(1.85, .27);

      const set = (key, value) => scene.style.setProperty('--' + key, value);
      set('offset', (x * travel / lensWidth * 100) + '%');
      set('sx', 1 + .029 * swell + .012 * totality * (1 - light));
      set('sy', 1 + .024 * ramp(1.35, 2.1) * ramp(3.3, 2.61));
      set('dusk', ramp(.22, 2.37));
      set('light', light);
      set('totality', totality);
      set('bloom', bloom * .66);
      set('reveal', ramp(2.89, 3.55) * ramp(4.24, 3.56) * .63);
      set('sun', sunOption);
      set('sun-size', .72 + .28 * sunOption);
      set('moon', moonOption);
      set('moon-size', .72 + .28 * moonOption);
      set('shine', reflection);
      set('shine-x', (1 - reflection) * 32 + '%');
      set('shine-y', (1 - reflection) * 40 + '%');
      set('streak', ramp(2.54, 3.2) * .05 + .019 * swell * (1 - totality + light));

      // The cutout closing over the moon leaves a narrow illuminated rim.
      const covered = ramp(1.3, 2.04);
      const radius = 68.5 + 4.1 * ramp(1.62, 2.12) - 10 * ramp(2.78, 3.17);
      const ring = ramp(3.14, 2.86);
      const sunrise = ramp(2.91, 3.53);
      const offset = 4.5 * (1 - covered);
      orb.setAttribute('transform', `translate(${offset} ${-offset})`);
      for (const circle of [rim, snow]) circle.setAttribute('r', radius);
      occluder.setAttribute('r', 57 + (radius - 61) * covered);
      occluder.setAttribute('cx', 37 * (1 - covered));
      occluder.setAttribute('cy', -38 * (1 - covered));
      const trim = ramp(1.3, 1.54) * 22;
      tips.setAttribute('transform', `translate(${trim} ${-trim})`);
      snow.setAttribute('opacity', 1 - covered);
      crescent.setAttribute('opacity', ring);
      shadow.setAttribute('opacity', ramp(1.38, 1.91) * ramp(3.55, 3.48));
      sun.setAttribute('opacity', sunrise);
      const disc = radius - 25.1 * ramp(3.13, 3.96);
      shadow.setAttribute('r', disc);
      sun.setAttribute('r', disc);
      glow.setAttribute('opacity', ramp(1.3, 2.38) * ramp(3.37, 2.71));

      // A specular point sweeps across the upper-right edge of the eclipse.
      const angle = -.91 + .6 * ramp(1.69, 2.93);
      const flash = ramp(1.77, 2.57) * ramp(2.96, 2.57);
      const size = .48 + flash * .55;
      glint.setAttribute('opacity', flash);
      glint.setAttribute('transform',
        `translate(${70 * Math.cos(angle)} ${70 * Math.sin(angle)}) scale(${size})`);

      const rise = ramp(2.74, 3.1);
      rays.setAttribute('opacity', ramp(2.74, 2.94));
      if (rise > 0) {
        const settle = ramp(3.08, 3.87);
        const edge = 67 + rise * 15 - settle * 10;
        darkRays.setAttribute('stroke-width', 6.5 + 4 * sunrise);
        darkRays.setAttribute('d', spokes(61 - 5.5 * settle, edge));
        goldRays.setAttribute('stroke-width', 6.5);
        goldRays.setAttribute('opacity', 1 - ramp(3.01, 3.22));
        goldRays.setAttribute('d', spokes(67 + 13 * ramp(2.96, 3.19), edge));
      }
    }

    let target = theme === 'light' ? duration : 0;
    let time = target;
    let animation = 0;
    let drag = null;
    let suppressClick = false;

    function sync(nextTheme, instant = false) {
      cancelAnimationFrame(animation);
      const dark = nextTheme === 'dark';
      target = dark ? 0 : duration;
      toggle.setAttribute('aria-checked', String(dark));
      if (instant || reduceMotion.matches || time === target) {
        time = target;
        render(time);
        return;
      }

      // Reach the midpoint during the original page sweep's 620 ms gather.
      let previous = performance.now();
      function frame(now) {
        const step = reduceMotion.matches ? duration : Math.max(0, now - previous) * 0.0036;
        previous = now;
        time += clamp(target - time, -step, step);
        render(time);
        if (time !== target) animation = requestAnimationFrame(frame);
      }
      animation = requestAnimationFrame(frame);
    }

    toggle.addEventListener('pointerdown', (event) => {
      if (drag || !event.isPrimary || event.button !== 0) return;
      suppressClick = false;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
      toggle.setPointerCapture(event.pointerId);
    });

    toggle.addEventListener('pointermove', (event) => {
      if (drag?.id !== event.pointerId) return;
      const dx = event.clientX - drag.x;
      if (!drag.moved) {
        if (Math.abs(dx) < 4 || Math.abs(dx) <= Math.abs(event.clientY - drag.y)) return;
        cancelAnimationFrame(animation);
        drag.moved = true;
        drag.origin = position(time);
        drag.range = toggle.getBoundingClientRect().width * travel;
        toggle.classList.add('dragging');
      }
      time = timeAtPosition(clamp(drag.origin + dx / drag.range, -1, 1));
      render(time);
    });

    function release(event) {
      if (drag?.id !== event.pointerId) return;
      suppressClick = drag.moved;
      drag = null;
      toggle.classList.remove('dragging');
      if (!suppressClick) return;
      const current = target === 0 ? 'dark' : 'light';
      const nearest = time > midpoint ? 'light' : 'dark';
      if (event.type === 'pointerup' && nearest !== current) onChange(nearest);
      else sync(current);
    }

    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => toggle.addEventListener(type, release));
    toggle.addEventListener('click', (event) => {
      // A pointer click can follow pointerup even after a completed drag.
      if (!suppressClick || event.detail === 0) onChange(target === 0 ? 'light' : 'dark');
      suppressClick = false;
    });
    toggle.addEventListener('keydown', (event) => {
      if (event.repeat && ['Enter', ' '].includes(event.key)) event.preventDefault();
      if (drag || !['ArrowRight', 'ArrowLeft'].includes(event.key)) return;
      event.preventDefault();
      onChange(event.key === 'ArrowRight' ? 'dark' : 'light');
    });

    sync(theme, true);
    return sync;
  };
})();
