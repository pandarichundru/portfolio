const {test, expect} = require('@playwright/test');
const {readFileSync} = require('node:fs');

const button = '.hero .row a[href="#contact"]';
const mri = '[data-slug="mri-classification"]';
const panels = 'dialog[open], [role="dialog"][data-open]';
const sizes = [320,375,390,430,768,1024,1280,1440,1920];
const domain = 'https://pandarichundru.vercel.app';

test.beforeEach(async ({page}) => {
  page.on('pageerror', err => { throw err; });
  await page.addInitScript(() => {
    window.ready = false;
    addEventListener('portfolio-ready', () => { window.ready = true; });
    Object.defineProperty(navigator, 'clipboard', {value:{writeText: async text => { window.copied = text; }}});
  });
});

async function visit(page, url = '/') {
  await page.goto(url);
  await page.waitForFunction(() => window.ready);
  await page.evaluate(() => document.fonts.ready);
}

async function disableGPU(page) {
  await page.addInitScript(() => {
    const context = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
      return kind === 'webgl2' ? null : context.call(this, kind, ...args);
    };
  });
}

// Instrument actual backdrop draws, including detached scratch canvases.
// A DOM count cannot detect the copy that travels with the glass.
function captureTrace() {
  window.copies = [];
  window.framesPainted = 0;
  window.activations = 0;
  const intoView = Element.prototype.scrollIntoView;
  Element.prototype.scrollIntoView = function (...args) {
    if (this.id === 'contact') window.activations++;
    return intoView.apply(this, args);
  };
  const proto = CanvasRenderingContext2D.prototype;
  for (const method of ['drawImage','fillText']) {
    const draw = proto[method];
    proto[method] = function (arg, ...rest) {
      if (this.canvas.id !== 'terrain') {
        if (method === 'drawImage' && arg.src?.startsWith('data:image/svg')
            && decodeURIComponent(arg.src).includes('M9 36V8')) window.copies.push(['PC',scrollY]);
        if (method === 'fillText' && /^(Home|Work|About|Contact|Skip to selected work)$/.test(arg)) window.copies.push([arg,scrollY]);
        window.framesPainted++;
      }
      return draw.call(this, arg, ...rest);
    };
  }
}

async function cross(page, selector, offsets) {
  await page.evaluate(async ({selector, offsets}) => {
    const target = document.querySelector(selector);
    const y = scrollY + target.getBoundingClientRect().top;
    const header = document.querySelector('.brand');
    const top = header.getBoundingClientRect().top;
    for (const offset of offsets) {
      scrollTo({top:y - offset, behavior:'instant'});
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      if (Math.abs(header.getBoundingClientRect().top - top) > 1) throw Error('Fixed logo moved');
    }
  }, {selector, offsets});
}

for (const width of [390,768]) {
  test('glass captures exclude navigation at ' + width, async ({page,browserName}) => {
    await page.setViewportSize({width, height:844});
    await page.addInitScript(captureTrace);
    await visit(page);
    const enhanced = await page.evaluate(() => !!window.PortfolioGlass?.ready);
    if (browserName === 'chromium') expect(enhanced).toBe(true);
    for (const selector of ['.skip','.brand','#nav','#burger','#sheet'])
      await expect(page.locator(selector)).toHaveAttribute('data-glass-skip','');
    await cross(page, button, [115,71,40,8,-23,-65,-16,22,66,84]);
    await page.locator('#burger').tap();
    await expect(page.locator('#sheet')).not.toHaveAttribute('inert','');
    await page.locator('#burger').tap();
    await cross(page, button, [80,120]);
    await page.locator('#burger').tap();
    await page.keyboard.press('Escape');
    await expect(page.locator('#burger')).toBeFocused();
    await expect(page.locator('#sheet')).toHaveAttribute('inert','');
    await cross(page, mri, [-100,-200,-280,-230,-140,-30,66]);
    if (enhanced) await expect(page.locator(mri)).toHaveAttribute('data-glass-ready','');
    await page.locator(mri + ' .case-btn').evaluate(b => b.click());
    await expect(page.locator(panels)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page).toHaveURL(/\/$/);
    for (const el of ['.toolkit','.about-intro',mri,button]) {
      await cross(page, el, [-110,-60,-40,10,52,115,200]);
    }
    await page.evaluate(() => scrollTo({top:0, behavior:'instant'}));
    await page.locator(button).tap();
    await expect(page).toHaveURL(/#contact$/);
    await expect.poll(() => page.locator('#contact').evaluate(e => e.getBoundingClientRect().top)).toBeLessThan(200);
    expect(await page.evaluate(() => window.activations)).toBe(1);
    await page.locator('.brand').tap();
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
    if (enhanced) expect(await page.evaluate(() => window.framesPainted)).toBeGreaterThan(0);
    expect(await page.evaluate(() => window.copies)).toEqual([]);
  });
}

for (const fallback of [true,false]) {
  test.describe(fallback ? 'Canvas' : 'default', () => {
    test.beforeEach(async ({page}) => {
      await page.emulateMedia({reducedMotion:'reduce'});
      if (fallback) await disableGPU(page);
    });

    test('case history, clipboard, scroll and focus', async ({page}) => {
      await visit(page, '/#work');
      const opener = page.locator(mri + ' .case-btn');
      await opener.evaluate(e => e.scrollIntoView({block:'center',behavior:'instant'}));
      await opener.focus();
      const y = await page.evaluate(() => scrollY);
      await opener.press('Enter');
      const dlg = page.locator(panels);
      await expect(dlg).toContainText('Result');
      await dlg.locator('.case-copy').click();
      expect(await page.evaluate(() => window.copied)).toBe(domain + '/work/mri-classification');
      await page.goBack();
      await expect(opener).toBeFocused();
      await expect.poll(() => page.evaluate(() => scrollY)).toBeCloseTo(y,0);
      await page.goForward();
      await expect(dlg).toContainText('MRI Brain');
      await page.keyboard.press('Escape');
      await expect(page).toHaveURL(/#work$/);
      await expect(opener).toBeFocused();
      await expect.poll(() => page.evaluate(() => scrollY)).toBeCloseTo(y,0);
    });

    test('filters, reset, shortcuts, Toolkit and conversation draft', async ({page}) => {
      await visit(page);
      if (fallback) {
        await expect(page.locator('#top')).toHaveAttribute('data-renderer','canvas');
        expect(await page.evaluate(() => performance.getEntriesByType('resource').some(e => e.name.endsWith('liquid-glass-ui.js')))).toBe(false);
      }
      await page.locator('#toolsToggle').evaluate(e => e.scrollIntoView({block:'center',behavior:'instant'}));
      const y = await page.evaluate(() => scrollY);
      await page.locator('#toolsToggle').tap();
      expect(await page.evaluate(() => scrollY)).toBe(y);
      await page.locator('#find').fill('MRI');
      await expect(page.locator('#projectCount')).toContainText('1 entry');
      await page.keyboard.press('ArrowDown');
      await expect(page.locator('#matches button').first()).toBeFocused();
      await page.keyboard.press('Escape');
      await page.locator('#resetTools').click();
      await page.locator('#sort').selectOption('az');
      await expect(page.locator('.proj').first()).toHaveAttribute('data-slug','ai-model-evaluation');
      await page.locator('#publicOnly').check();
      await expect(page.locator('.proj:visible')).toHaveCount(1);
      await page.locator('#toolsToggle').tap();
      await expect(page.locator('#activeTools')).toContainText('Public work only');
      await page.locator('#resetTools').click();
      await page.keyboard.press('f');
      await expect(page.locator('#projectCount')).toContainText('2 entries');
      await page.keyboard.press('t');
      await expect(page.locator('html')).toHaveAttribute('data-theme','light');
      if (await page.evaluate(() => !!window.PortfolioGlass)) {
        await page.getByRole('button',{name:'Applications',exact:true}).click();
        await expect(page.locator('#gl-toolkit')).toContainText('Troubleshooting');
      } else await expect(page.getByText('Troubleshooting',{exact:true})).toBeVisible();
      await page.getByRole('button',{name:'Plan a conversation'}).click();
      const dlg = page.locator(panels);
      await dlg.locator('[name=name]').fill('Test');
      await dlg.locator('[name=topic]').fill('data engineering');
      await dlg.getByRole('button',{name:'Copy note'}).click();
      await expect.poll(() => page.evaluate(() => window.copied)).toContain('data engineering');
      await expect(page.locator('#mailBtn')).toHaveAttribute('href', /^mailto:pandarichundru@/);
      await expect(page.locator('#linkedinBtn')).toHaveAttribute('href', /^https:\/\/www.linkedin.com\/in\//);
    });

    test('the résumé slider is the only download control and delivers one original PDF per activation', async ({page}) => {
      await visit(page);
      let total = 0;
      page.on('download', () => total++);
      const file = readFileSync('assets/Pandari_Chundru_CV.pdf');
      async function check(action) {
        const [download] = await Promise.all([page.waitForEvent('download',{timeout:20000}), action()]);
        expect(readFileSync(await download.path()).equals(file)).toBe(true);
        await download.delete();
      }
      await expect(page.locator('#contact a[download]')).toHaveCount(0);
      const slider = page.locator('#contact').getByRole('slider');
      await expect(slider).toHaveCount(1);
      await expect(slider).toHaveAccessibleName('Slide to download résumé');
      await slider.evaluate(e => e.scrollIntoView({block:'center',behavior:'instant'}));
      const box = await slider.boundingBox();
      await check(async () => {
        const y = box.y + box.height/2;
        await page.mouse.move(box.x + 12,y);
        await page.mouse.down();
        await page.mouse.move(box.x + box.width - 2,y,{steps:16});
        await page.mouse.up();
      });
      expect(total).toBe(1);
      const native = await slider.evaluate(el => el.matches('input[type=range]'));
      // The glass control stays in its Downloaded state for the current visit.
      if (!native) {
        await expect(slider).toHaveAttribute('data-state','success');
        await visit(page);
      }
      await check(() => slider.press(native ? 'End' : 'Enter'));
      expect(total).toBe(2);
    });
  });
}

test('six clean routes, refresh, metadata, assets and genuine 404', async ({page,request}) => {
  await disableGPU(page);
  await visit(page);
  const routes = await page.locator('.proj').evaluateAll(cards => cards.map(card =>
    ['/work/' + card.dataset.slug, card.querySelector('template').dataset.title]));
  expect(routes).toHaveLength(6);
  const assets = await page.locator('link[rel=stylesheet], link[rel=icon], link[rel=preload], script[src]')
    .evaluateAll(nodes => nodes.map(n => new URL(n.href || n.src).pathname));
  assets.push(await page.locator('#contact').getAttribute('data-resume'));
  for (const path of new Set([...assets, '/js/liquid-glass-ui.js', '/assets/og.png'])) {
    const asset = await request.get(path);
    expect(asset.status(), path).toBe(200);
    expect(asset.headers()['content-type']).not.toContain('text/html');
  }
  const descriptions = new Set();
  const sitemap = await (await request.get('/sitemap.xml')).text();
  for (const [url, title] of routes) {
    expect(sitemap).toContain(domain + url);
    await visit(page,url);
    await expect(page.locator(panels)).toContainText(title);
    await page.reload();
    await expect(page.locator(panels)).toContainText(title);
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href',domain + url);
    for (const selector of ['[property="og:title"]','[name="twitter:title"]']) {
      await expect(page.locator('meta' + selector)).toHaveAttribute('content',title + ' — Pandari Chundru');
    }
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content',domain + url);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content',domain + '/assets/og.png');
    const description = await page.locator('meta[property="og:description"]').getAttribute('content');
    descriptions.add(description);
    const schema = JSON.parse(await page.locator('script[type="application/ld+json"]').last().textContent());
    expect(schema).toMatchObject({name:title, url:domain + url, description});
    await page.keyboard.press('Escape');
    await expect(page.locator('#work')).toBeFocused();
  }
  expect(descriptions.size).toBe(routes.length);
  for (const path of ['/unknown', '/work/unknown']) expect((await request.get(path)).status()).toBe(404);
});

test('system, OS updates, migration, single transitions and reflow', async ({page}) => {
  await page.emulateMedia({reducedMotion:'reduce',colorScheme:'light'});
  await visit(page);
  await page.evaluate(() => localStorage.setItem('ec.theme','dark'));
  await page.reload();
  await page.waitForFunction(() => window.ready);
  await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
  expect(await page.evaluate(() => localStorage.getItem('ec.theme'))).toBeNull();
  await page.evaluate(() => {
    window.changes = 0;
    document.querySelector('#themeSeg').addEventListener('change', () => window.changes++);
  });
  await page.keyboard.press('t');
  expect(await page.evaluate(() => window.changes)).toBe(1);
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', /.+/);
  for (const colorScheme of ['dark','light']) {
    await page.emulateMedia({colorScheme});
    await expect(page.locator('html')).toHaveCSS('color-scheme',colorScheme);
    for (const width of sizes) {
      await page.setViewportSize({width,height:844});
      await expect.poll(() => page.evaluate(() => {
        const name = document.querySelector('h1 em');
        return document.documentElement.scrollWidth <= innerWidth && name.scrollWidth <= name.clientWidth &&
          Math.abs(name.offsetHeight * 2 - name.parentElement.offsetHeight) < 3;
      })).toBe(true);
    }
  }
  await expect(page.locator('ec-theme-switch')).toHaveCount(0);
});

test('low transparency keeps the fallback usable with native touch and zoom', async ({page,browserName}) => {
  test.skip(browserName !== 'chromium', 'Uses Chromium media emulation');
  const client = await page.context().newCDPSession(page);
  await client.send('Emulation.setEmulatedMedia', {features:[{name:'prefers-reduced-transparency',value:'reduce'}]});
  await visit(page);
  expect(await page.evaluate(() => !!window.PortfolioGlass)).toBe(false);
  await expect(page.locator('.hero')).toHaveCSS('touch-action',/pan-y pinch-zoom/);
  await expect(page.locator('meta[name=viewport]')).not.toHaveAttribute('content', /maximum-scale|user-scalable=no/);
  await page.locator(button).tap();
  await expect(page).toHaveURL(/#contact$/);
  await expect(page.getByRole('slider',{name:'Slide to download résumé'})).toBeVisible();
});
