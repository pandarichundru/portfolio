/* ==========================================================================
   Letterfall Terrain Engine
   - Inspired by prisoner849's Letterfall [on terrain] (vYMvpXX)
   - GPU-accelerated WebGL2 instanced glyph quads with 8x8 high-DPI glyph atlas
   - Meaningful mix of editorial letters + Data / SQL / Python / AI symbols
   - 3-octave fBm terrain, atmospheric depth fog, 3D tumbling letterfall arcs
   - Pointer parallax, drag-to-orbit with inertia, adaptive quality scaling
   - Full Canvas 2D fallback (also selectable via ?renderer=canvas for testing)
   ========================================================================== */
(() => {
  'use strict';

  const Motion = window.PortfolioMotion;

  // 64 glyphs arranged in an 8x8 texture atlas:
  // ~70% editorial Latin characters + ~30% subtle data, SQL, Python & AI symbols
  const GLYPHS = [
    'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H',
    'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P',
    'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X',
    'Y', 'Z', 'a', 'b', 'c', 'd', 'e', 'f',
    'g', 'h', 'i', 'j', 'k', 'm', 'n', 'p',
    'r', 's', 't', 'u', 'v', 'x', 'y', 'z',
    '0', '1', '{', '}', '[', ']', 'λ', 'Σ',
    'Δ', 'π', '→', '=', '*', ':', '#', '_',
  ];

  const hash = (x, y) => {
    const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
    return n - Math.floor(n);
  };

  const smooth = (t) => t * t * (3 - 2 * t);

  function vnoise(x, y) {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const u = smooth(x - xi);
    const v = smooth(y - yi);
    const a = hash(xi, yi);
    const b = hash(xi + 1, yi);
    const c = hash(xi, yi + 1);
    const d = hash(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }

  function fbm(x, y) {
    return (
      vnoise(x, y) * 0.58 +
      vnoise(x * 2.07 + 7.1, y * 2.07 + 3.7) * 0.28 +
      vnoise(x * 4.19 + 13.3, y * 4.19 + 19.9) * 0.14
    );
  }

  function parseRgb(str) {
    const m = str && str.match(/[\d.]+/g);
    if (!m || m.length < 3) return [20 / 255, 19 / 255, 15 / 255];
    return [Number(m[0]) / 255, Number(m[1]) / 255, Number(m[2]) / 255];
  }

  function init() {
    const hero = document.getElementById('top');
    const motionInput = document.getElementById('motionToggle');
    let cv = document.getElementById('terrain');
    if (!hero || !cv) return;

    const probeGlyph = document.createElement('i');
    probeGlyph.style.cssText = 'position:absolute;width:0;height:0;opacity:0;pointer-events:none;color:var(--glyph)';
    const probeAcc = document.createElement('i');
    probeAcc.style.cssText = 'position:absolute;width:0;height:0;opacity:0;pointer-events:none;color:var(--acc)';
    document.body.append(probeGlyph, probeAcc);

    let W = 1;
    let H = 1;
    let dpr = 1;
    let density = 0;
    let cells = [];
    let engine = null;
    let ctx2d = null;
    let yaw = 0.62;
    let spinGain = 1;
    let pitch = 0.6;
    let inertiaYaw = 0;
    let inertiaPitch = 0;
    let dragPointer = null;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let elapsed = 0;
    let prevTime = 0;
    let rafId = 0;
    let visible = true;
    let paused = Motion.reduce;
    let qualityFactor = 1.0;
    let slowFrameAccum = 0;
    let targetMouseX = 0;
    let targetMouseY = 0;
    let smoothMouseX = 0;
    let smoothMouseY = 0;
    let glyphColor = [20 / 255, 19 / 255, 15 / 255];
    let accColor = [1.0, 90 / 255, 54 / 255];
    // Calm zones: letters fade near the headline, intro and buttons so they never compete with them.
    const QUIET_MAX = 16;
    // Portrait screens need enough vertical range for the far ridge to
    // clear the heading. Keep glyph size and horizontal travel unchanged.
    let portraitLift = 1;
    let quietFade = 130;
    const quietData = new Float32Array(QUIET_MAX * 4);
    let quietN = 0;
    let glyphCss = 'rgb(20,19,15)';
    let accCss = 'rgb(255,90,54)';

    if (motionInput) {
      motionInput.checked = !Motion.reduce;
      if (Motion.reduce) {
        motionInput.disabled = true;
        motionInput.title = 'Reduced motion is enabled in your system settings';
      }
    }

    function refreshPalette() {
      glyphCss = getComputedStyle(probeGlyph).color;
      accCss = getComputedStyle(probeAcc).color;
      glyphColor = parseRgb(glyphCss);
      accColor = parseRgb(accCss);
    }

    function buildCells(n) {
      density = n;
      cells = [];
      const span = 104;
      const gap = span / n;
      for (let gz = 0; gz < n; gz++) {
        for (let gx = 0; gx < n; gx++) {
          const jitterX = (hash(gx * 3.1 + 11, gz * 5.7 + 3) - 0.5) * gap * 0.34;
          const jitterZ = (hash(gx * 7.3 + 29, gz * 2.9 + 17) - 0.5) * gap * 0.34;
          const x = (gx - n * 0.5 + 0.5) * gap + jitterX;
          const z = (gz - n * 0.5 + 0.5) * gap + jitterZ;
          const nx = (gx / n) * 4.4;
          const nz = (gz / n) * 4.4;
          const ridge = fbm(nx, nz);
          const h = Math.pow(ridge, 1.35) * 16.5 - 2.0;
          const seed = hash(gx + 83.7, gz + 15.3);
          const id = Math.floor(hash(gx + 21.1, gz + 99.4) * GLYPHS.length) % GLYPHS.length;
          const isAccent = seed > 0.945 ? 1 : 0;
          cells.push({ x, z, h, id, seed, isAccent });
        }
      }
      if (engine) engine.upload(cells);
    }

    function buildAtlasCanvas() {
      const atlas = document.createElement('canvas');
      atlas.width = 768;
      atlas.height = 768;
      const a = atlas.getContext('2d');
      a.font = '500 54px ui-monospace, "SFMono-Regular", Menlo, monospace';
      a.textAlign = 'center';
      a.textBaseline = 'middle';
      a.fillStyle = '#ffffff';
      for (let i = 0; i < GLYPHS.length; i++) {
        const col = i % 8;
        const row = Math.floor(i / 8);
        a.fillText(GLYPHS[i], col * 96 + 48, row * 96 + 48);
      }
      return atlas;
    }

    function makeGPU() {
      const gl = cv.getContext('webgl2', {
        alpha: true,
        antialias: true,
        premultipliedAlpha: false,
        preserveDrawingBuffer: false,
        powerPreference: 'high-performance',
      });
      if (!gl) throw new Error('WebGL2 unavailable');

      const vsSrc = `#version 300 es
        precision highp float;
        layout(location = 0) in vec2 aQuad;
        layout(location = 1) in vec4 aCell; // x, z, baseH, glyphId
        layout(location = 2) in vec2 aMeta; // seed, isAccent

        uniform vec2 uRes;
        uniform vec3 uCam;   // yaw, pitch, distance
        uniform float uTime;
        uniform vec2 uPointer;
        uniform vec4 uQuiet[16];
        uniform int uQuietN;
        uniform float uQuietFade;
        uniform float uPortraitLift;

        out vec2 vUv;
        out float vAlpha;
        out float vAccent;

        void main() {
          float seed = aMeta.x;
          // Letterfall cycle: ~11% of glyphs rise, tumble in 3D, and settle back
          float period = 8.5 + seed * 12.5;
          float phase = fract(uTime / period + seed * 29.0);
          float isFlying = step(0.89, seed);
          float arc = isFlying * sin(phase * 3.14159265);
          float lift = pow(arc, 0.85) * (17.0 + seed * 13.0);
          float spin = isFlying * phase * (seed > 0.94 ? 10.0 : -8.5);
          float tilt = cos(isFlying * phase * 6.28318 * (1.0 + floor(seed * 2.0)));

          // Gentle travelling terrain wave
          float wave = sin(aCell.x * 0.08 + uTime * 0.55) * cos(aCell.y * 0.08 - uTime * 0.42) * 1.15;

          float ca = cos(uCam.x), sa = sin(uCam.x);
          float cp = cos(uCam.y), sp = sin(uCam.y);

          float x = aCell.x * ca - aCell.y * sa;
          float z = aCell.x * sa + aCell.y * ca;
          float y = aCell.z + wave + lift;

          // Subtle interactive elevation ripple near pointer
          float pDist = length(vec2(aCell.x, aCell.y) - uPointer * 38.0);
          y += exp(-pDist * pDist * 0.004) * 2.2 * isFlying;

          float yy = y * cp + z * sp;
          float zz = -y * sp + z * cp + uCam.z;

          if (zz < 20.0) {
            gl_Position = vec4(2.0, 2.0, 0.0, 1.0);
            vAlpha = 0.0;
            vUv = vec2(0.0);
            vAccent = 0.0;
            return;
          }

          float focal = min(uRes.x, uRes.y * 1.38) * 1.06;
          float size = clamp((focal * 2.35) / zz, 3.5, 46.0) * (1.34 + arc * 0.22);

          float elevation = focal * (yy - 5.2) / zz;
          vec2 center = vec2(
            uRes.x * 0.5 + focal * x / zz,
            uRes.y * 0.54 - elevation * (elevation > 0.0 ? uPortraitLift : 1.0)
          );

          vec2 local = aQuad;
          local.y *= mix(1.0, max(0.28, abs(tilt)), isFlying * 0.65);
          float cs = cos(spin), sn = sin(spin);
          vec2 rotated = mat2(cs, sn, -sn, cs) * (local * size);

          vec2 screen = center + rotated;
          gl_Position = vec4((screen.x / uRes.x) * 2.0 - 1.0, 1.0 - (screen.y / uRes.y) * 2.0, 0.0, 1.0);

          float id = aCell.w;
          vec2 cellOrigin = vec2(mod(id, 8.0), floor(id / 8.0));
          // Inset UV slightly (0.04..0.96) to eliminate atlas neighbor bleed
          vec2 insetQuad = aQuad * 0.94 + vec2(0.5);
          vUv = (cellOrigin + insetQuad) / 8.0;

          // Exponential depth fog + subtle radial center calmness behind hero headline
          float fog = clamp(exp(-max(0.0, zz - 56.0) * 0.017), 0.0, 1.0);
          float heightShade = 0.20 + clamp(aCell.z / 19.0, 0.0, 0.55) + arc * 0.34;
          float quiet = 1.0;
          for (int i = 0; i < 16; i++) {
            if (i >= uQuietN) break;
            vec4 q = uQuiet[i];
            vec2 d = vec2(max(max(q.x - center.x, 0.0), center.x - q.z), max(max(q.y - center.y, 0.0), center.y - q.w));
            quiet = min(quiet, mix(0.07, 1.0, smoothstep(0.0, uQuietFade, length(d))));
          }
          vAlpha = min(fog * heightShade, 0.8) * quiet;
          vAccent = clamp(aMeta.y * (0.45 + arc * 0.55), 0.0, 1.0);
        }
      `;

      const fsSrc = `#version 300 es
        precision mediump float;
        in vec2 vUv;
        in float vAlpha;
        in float vAccent;
        uniform sampler2D uAtlas;
        uniform vec3 uColor;
        uniform vec3 uAccent;
        out vec4 outColor;

        void main() {
          float glyphAlpha = texture(uAtlas, vUv).a;
          float a = glyphAlpha * vAlpha;
          if (a < 0.01) discard;
          vec3 col = mix(uColor, uAccent, vAccent * 0.85);
          outColor = vec4(col, a);
        }
      `;

      function compile(type, src) {
        const sh = gl.createShader(type);
        gl.shaderSource(sh, src);
        gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
          throw new Error(gl.getShaderInfoLog(sh) || 'Shader error');
        }
        return sh;
      }

      const program = gl.createProgram();
      gl.attachShader(program, compile(gl.VERTEX_SHADER, vsSrc));
      gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fsSrc));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(program) || 'Program link error');
      }
      gl.useProgram(program);

      const atlasCanvas = buildAtlasCanvas();
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlasCanvas);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

      const quadBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, -0.5, 0.5, 0.5, -0.5, 0.5, 0.5]),
        gl.STATIC_DRAW
      );
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

      const instBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 24, 0);
      gl.vertexAttribDivisor(1, 1);

      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 24, 16);
      gl.vertexAttribDivisor(2, 1);

      const uniforms = {
        res: gl.getUniformLocation(program, 'uRes'),
        cam: gl.getUniformLocation(program, 'uCam'),
        time: gl.getUniformLocation(program, 'uTime'),
        pointer: gl.getUniformLocation(program, 'uPointer'),
        quiet: gl.getUniformLocation(program, 'uQuiet'),
        quietN: gl.getUniformLocation(program, 'uQuietN'),
        quietFade: gl.getUniformLocation(program, 'uQuietFade'),
        portraitLift: gl.getUniformLocation(program, 'uPortraitLift'),
        color: gl.getUniformLocation(program, 'uColor'),
        accent: gl.getUniformLocation(program, 'uAccent'),
      };

      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

      let totalCount = 0;

      return {
        upload(items) {
          totalCount = items.length;
          const data = new Float32Array(totalCount * 6);
          for (let i = 0; i < totalCount; i++) {
            const k = items[i];
            const o = i * 6;
            data[o] = k.x;
            data[o + 1] = k.z;
            data[o + 2] = k.h;
            data[o + 3] = k.id;
            data[o + 4] = k.seed;
            data[o + 5] = k.isAccent;
          }
          gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
          gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
        },
        draw() {
          gl.viewport(0, 0, cv.width, cv.height);
          gl.clearColor(0, 0, 0, 0);
          gl.clear(gl.COLOR_BUFFER_BIT);
          gl.useProgram(program);
          gl.uniform2f(uniforms.res, W, H);
          gl.uniform3f(
            uniforms.cam,
            yaw + smoothMouseX * 0.045,
            pitch + smoothMouseY * 0.025,
            88.0
          );
          gl.uniform1f(uniforms.time, elapsed / 1000);
          gl.uniform2f(uniforms.pointer, smoothMouseX, smoothMouseY);
          gl.uniform4fv(uniforms.quiet, quietData);
          gl.uniform1i(uniforms.quietN, quietN);
          gl.uniform1f(uniforms.quietFade, quietFade);
          gl.uniform1f(uniforms.portraitLift, portraitLift);
          gl.uniform3f(uniforms.color, glyphColor[0], glyphColor[1], glyphColor[2]);
          gl.uniform3f(uniforms.accent, accColor[0], accColor[1], accColor[2]);
          const activeCount = Math.max(200, Math.round(totalCount * qualityFactor));
          gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, activeCount);
        },
      };
    }

    function activateCanvasFallback(reason) {
      const replacement = cv.cloneNode(false);
      cv.replaceWith(replacement);
      cv = replacement;
      engine = null;
      ctx2d = cv.getContext('2d');
      hero.dataset.renderer = 'canvas';
      if (reason) hero.dataset.rendererReason = String(reason);
      resize();
    }

    const forceCanvas = new URLSearchParams(location.search).get('renderer') === 'canvas';
    if (forceCanvas) {
      activateCanvasFallback('Requested Canvas2D fallback');
    } else {
      try {
        engine = makeGPU();
        hero.dataset.renderer = 'webgl2';
        cv.addEventListener('webglcontextlost', (e) => {
          e.preventDefault();
          activateCanvasFallback('webglcontextlost');
        });
      } catch (err) {
        activateCanvasFallback(err && err.message ? err.message : err);
      }
    }

    function quietFactor(x, y) {
      let f = 1;
      for (let i = 0; i < quietN; i++) {
        const o = i * 4;
        const dx = Math.max(quietData[o] - x, 0, x - quietData[o + 2]);
        const dy = Math.max(quietData[o + 1] - y, 0, y - quietData[o + 3]);
        const t = Math.min(1, Math.hypot(dx, dy) / quietFade);
        f = Math.min(f, 0.07 + 0.93 * (t * t * (3 - 2 * t)));
      }
      return f;
    }

    function measureQuiet() {
      const hr = hero.getBoundingClientRect();
      const boxes = [];
      const add = (b) => { if (b.width > 2 && b.height > 2) boxes.push({ l: b.left, t: b.top, r: b.right, b: b.bottom }); };
      hero.querySelectorAll('.in .eyebrow, .in h1, .in p').forEach((el) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        [...range.getClientRects()].forEach(add);
      });
      const row = hero.querySelector('.in .row');
      if (row) {
        const rs = [...row.children].map((c) => c.getBoundingClientRect());
        if (rs.length) boxes.push({ l: Math.min(...rs.map((b) => b.left)), t: Math.min(...rs.map((b) => b.top)), r: Math.max(...rs.map((b) => b.right)), b: Math.max(...rs.map((b) => b.bottom)) });
      }
      // merge fragments that sit on the same line
      boxes.sort((a, b) => a.t - b.t || a.l - b.l);
      const lines = [];
      for (const b of boxes) {
        const last = lines[lines.length - 1];
        if (last && Math.abs(b.t - last.t) < 8) {
          last.l = Math.min(last.l, b.l); last.r = Math.max(last.r, b.r);
          last.t = Math.min(last.t, b.t); last.b = Math.max(last.b, b.b);
        } else lines.push({ ...b });
      }
      const pad = hr.width <= 600 ? 6 : 14;
      quietN = Math.min(QUIET_MAX, lines.length);
      for (let i = 0; i < quietN; i++) {
        const q = lines[i];
        quietData[i * 4] = q.l - hr.left - pad;
        quietData[i * 4 + 1] = q.t - hr.top - pad;
        quietData[i * 4 + 2] = q.r - hr.left + pad;
        quietData[i * 4 + 3] = q.b - hr.top + pad;
      }
    }

    function resize() {
      measureQuiet();
      W = Math.max(1, hero.clientWidth);
      H = Math.max(1, hero.clientHeight);
      quietFade = W <= 600 ? 58 : 130;
      portraitLift = W <= 600 ? Motion.clamp(1.12 * H / W, 1, 2.5) : 1;
      const tier = Motion.getDeviceTier();
      const maxDpr = tier === 'high' ? 1.85 : tier === 'medium' ? 1.5 : 1.25;
      dpr = Math.min(window.devicePixelRatio || 1, maxDpr) * (qualityFactor < 0.75 ? 0.85 : 1);
      const width = Math.round(W * dpr);
      const height = Math.round(H * dpr);
      if (cv.width !== width) cv.width = width;
      if (cv.height !== height) cv.height = height;

      let n = 44;
      if (engine) {
        n = tier === 'high' ? 58 : tier === 'medium' ? 46 : 30;
      } else {
        n = tier === 'high' ? 44 : tier === 'medium' ? 36 : 26;
      }
      if (n !== density) buildCells(n);
      paint();
    }

    function paint() {
      if (engine) {
        engine.draw();
        return;
      }
      if (!ctx2d) return;

      ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx2d.clearRect(0, 0, W, H);
      ctx2d.textAlign = 'center';
      ctx2d.textBaseline = 'middle';

      const ya = yaw + smoothMouseX * 0.045;
      const pi = pitch + smoothMouseY * 0.025;
      const cy = Math.cos(ya);
      const sy = Math.sin(ya);
      const cp = Math.cos(pi);
      const sp = Math.sin(pi);
      const focal = Math.min(W, H * 1.38) * 1.08;
      const timeSec = elapsed / 1000;
      const step = qualityFactor < 0.7 ? 2 : 1;

      const view = [];
      for (let i = 0; i < cells.length; i += step) {
        const c = cells[i];
        const period = 8.5 + c.seed * 12.5;
        const phase = (timeSec / period + c.seed * 29) % 1;
        const active = c.seed > 0.89 ? 1 : 0;
        const arc = active ? Math.sin(phase * Math.PI) : 0;
        const lift = active ? Math.pow(arc, 0.85) * (18 + c.seed * 14) : 0;
        const spin = active ? phase * (c.seed > 0.94 ? 10 : -8.5) : 0;
        const wave = Math.sin(c.x * 0.08 + timeSec * 0.55) * Math.cos(c.z * 0.08 - timeSec * 0.42) * 1.15;

        const x1 = c.x * cy - c.z * sy;
        const z1 = c.x * sy + c.z * cy;
        const y = c.h + wave + lift;
        const yy = y * cp + z1 * sp;
        const zz = -y * sp + z1 * cp + 88;
        if (zz < 20) continue;

        const fog = Math.max(0, Math.min(1, Math.exp(-Math.max(0, zz - 56) * 0.017)));
        const shade = 0.2 + Math.max(0, Math.min(0.55, c.h / 19)) + arc * 0.34;
        const alpha = Math.min(fog * shade, 0.8);
        if (alpha <= 0.015) continue;

        const px = W * 0.5 + (focal * x1) / zz;
        const elevation = (focal * (yy - 5.2)) / zz;
        const py = H * 0.54 - elevation * (elevation > 0 ? portraitLift : 1);
        if (px < -40 || px > W + 40 || py < -40 || py > H + 40) continue;

        const size = Math.min(44, Math.max(4, Math.round(((focal * 2.35) / zz) * (1.22 + arc * 0.2))));
        const qf = quietFactor(px, py);
        if (alpha * qf <= 0.015) continue;
        view.push({ c, px, py, zz, alpha: alpha * qf, size, spin, active });
      }

      view.sort((a, b) => b.zz - a.zz);

      let lastFontSize = -1;
      let lastColor = '';
      for (const item of view) {
        const useAcc = item.c.isAccent && item.active;
        const col = useAcc ? accCss : glyphCss;
        if (col !== lastColor) {
          ctx2d.fillStyle = col;
          lastColor = col;
        }
        if (item.size !== lastFontSize) {
          ctx2d.font = `500 ${item.size}px ui-monospace, Menlo, monospace`;
          lastFontSize = item.size;
        }
        ctx2d.globalAlpha = Math.min(1, item.alpha);
        if (item.active) {
          ctx2d.save();
          ctx2d.translate(item.px, item.py);
          ctx2d.rotate(item.spin);
          ctx2d.fillText(GLYPHS[item.c.id], 0, 0);
          ctx2d.restore();
        } else {
          ctx2d.fillText(GLYPHS[item.c.id], item.px, item.py);
        }
      }
      ctx2d.globalAlpha = 1;
    }

    function loop(now) {
      rafId = 0;
      if (paused || !visible || document.hidden) return;

      const rawDt = prevTime ? now - prevTime : 16;
      const dt = Math.min(48, rawDt);
      prevTime = now;
      elapsed += dt;

      // Adaptive performance monitor: gently adjust density if sustained slow frames occur
      if (rawDt > 30 && rawDt < 150) {
        slowFrameAccum += rawDt;
        if (slowFrameAccum > 900) {
          qualityFactor = Math.max(0.58, qualityFactor - 0.14);
          slowFrameAccum = 0;
        }
      } else {
        slowFrameAccum = Math.max(0, slowFrameAccum - dt * 0.5);
      }

      // Smooth pointer parallax
      const blend = 1 - Math.exp(-(dt / 1000) * 6.5);
      smoothMouseX += (targetMouseX - smoothMouseX) * blend;
      smoothMouseY += (targetMouseY - smoothMouseY) * blend;

      if (!dragging) {
        yaw += (inertiaYaw * dt) / 16 + dt * 0.000065 * spinGain;
        pitch = Motion.clamp(pitch + (inertiaPitch * dt) / 16, 0.22, 1.18);
        const decay = Math.pow(0.935, dt / 16);
        inertiaYaw *= decay;
        inertiaPitch *= decay;
      }

      paint();
      rafId = requestAnimationFrame(loop);
    }

    function reconcile() {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      prevTime = 0;
      if (!paused && visible && !document.hidden) {
        rafId = requestAnimationFrame(loop);
      } else if (visible && !document.hidden) {
        paint();
      }
    }

    refreshPalette();
    resize();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { measureQuiet(); paint(); });
    setTimeout(() => { measureQuiet(); paint(); }, 1200);

    let resizeFrame = 0;
    window.addEventListener('resize', () => {
      if (resizeFrame) return;
      resizeFrame = requestAnimationFrame(() => {
        resizeFrame = 0;
        resize();
      });
    }, { passive: true });
    document.addEventListener('visibilitychange', reconcile);
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      reconcile();
    }, { threshold: 0.02 }).observe(hero);

    new MutationObserver(() => {
      refreshPalette();
      paint();
    }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
      refreshPalette();
      paint();
    });

    if (motionInput) {
      motionInput.addEventListener('change', () => {
        paused = !motionInput.checked || Motion.reduce;
        reconcile();
      });
    }

    Motion.onChange((st) => {
      if (motionInput) {
        motionInput.disabled = st.reduce;
        if (st.reduce) motionInput.checked = false;
      }
      paused = st.reduce || (motionInput ? !motionInput.checked : false);
      reconcile();
    });

    function beginDrag(id) {
      dragging = true;
      inertiaYaw = 0;
      inertiaPitch = 0;
      document.body.classList.add('orbiting');
      try { hero.setPointerCapture(id); } catch (_) {}
    }

    hero.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary || e.button !== 0 || e.target.closest('a, button, input, label')) return;
      dragPointer = e.pointerId;
      lastX = e.clientX;
      lastY = e.clientY;
      if (e.pointerType !== 'touch') beginDrag(e.pointerId);
    });

    hero.addEventListener('pointermove', (e) => {
      if (!Motion.reduce && e.pointerType === 'mouse') {
        targetMouseX = (e.clientX / W - 0.5) * 2;
        targetMouseY = (e.clientY / H - 0.5) * 2;
      }
      if (e.pointerId !== dragPointer) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      // Native pan-y cancels the pointer *after* its first move. Don't feed
      // that move into the camera or its inertia until horizontal intent wins.
      if (!dragging) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 7) return;
        if (Math.abs(dx) <= Math.abs(dy)) {
          dragPointer = null;
          return;
        }
        beginDrag(e.pointerId);
      }
      lastX = e.clientX;
      lastY = e.clientY;
      yaw -= dx * 0.0058;
      inertiaYaw = -dx * 0.0058;
      pitch = Motion.clamp(pitch + dy * 0.0038, 0.22, 1.18);
      inertiaPitch = dy * 0.0022;
      if (paused) paint();
    }, { passive: true });

    const endDrag = (e) => {
      if (e.type !== 'blur' && e.pointerId !== dragPointer) return;
      // A child can lose its implicit touch capture when the hero takes over.
      if (e.type === 'lostpointercapture' && e.target !== hero) return;
      dragPointer = null;
      if (!dragging) return;
      if (e.type !== 'pointerup') inertiaYaw = inertiaPitch = 0;
      dragging = false;
      document.body.classList.remove('orbiting');
    };

    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((evt) =>
      hero.addEventListener(evt, endDrag)
    );
    window.addEventListener('blur', endDrag);
    hero.addEventListener('pointerleave', () => {
      targetMouseX = 0;
      targetMouseY = 0;
    });

    reconcile();

    window.PortfolioTerrain = {
      get renderer() { return hero.dataset.renderer; },
      get cellCount() { return cells.length; },
      get yaw() { return yaw; },
      get pitch() { return pitch; },
      get spin() { return spinGain; },
      set spin(v) { spinGain = Math.max(0, Number(v) || 0); },
    };
  }

  window.PortfolioTerrainInit = init;
})();
