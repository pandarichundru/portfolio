# Pandari Chundru’s portfolio

Static HTML, CSS and browser JavaScript. The original glyph terrain, physics and glass controls run locally without a third-party service. Node.js 20 or newer is needed for the static build. Playwright is a development dependency.

## Run locally

```sh
npm start
```

Open [the local site](http://127.0.0.1:4173/). Restart after editing to rebuild. Opening index.html from disk skips clean URL routing and root-relative assets.

## Verify the build

```sh
npm ci
npx playwright install --with-deps chromium webkit firefox
npm test
```

Stop any existing server on port 4173 first. The suite starts its own server. Chromium uses software WebGL2 where necessary. The Chromium glass tests require an active component renderer. Other engines exercise the supported path, and tests also force WebGL2 off. Reduced transparency emulation uses Chromium’s debugging protocol.

For a focused run, use `npm test -- --project=chromium -g "glass captures"`. The test wraps canvas calls before page code runs and observes the renderer drawing SVGs and text, including on detached scratch surfaces. It checks for real drawing activity, a stationary logo, menu dismissal and one Contact activation. A count of fixed DOM nodes alone would miss the old defect.

### Manual checks

- Start in System at 390 × 844. Scroll vertically from the glyphs, through MRI, About and Toolkit. Reverse slowly and flick back. Repeat after resizing, filtering, changing theme, expanding Toolkit and closing a case. Check horizontal orbit and pinch zoom separately.
- Record the top of the screen during motion. Move both hero links through the header at 390 and 768 px. Close the sheet with its button and Escape during separate passes, reverse immediately, then tap Get in touch. Check both colour schemes, landscape and browser chrome changes on a physical device.
- Repeat in a context without WebGL2. Check keyboard focus, 200% text zoom and 320 CSS px reflow. Try T for theme, F for category, arrow keys and Escape in search, the résumé slider and a draft without sending anything.
- Open each case from Work, copy its URL and use Back and Forward. Refresh a deep link, then close to Work. On a preview, check the raw HTML for the project title, description, canonical, social tags and JSON-LD. Verify fonts, styles, the résumé and the social image load, and /work/unknown returns HTTP 404.

## Implementation notes

- The glass renderer samples fixed elements while constructing the canvas behind a moving surface. The brand, navigation, burger, fullscreen sheet and translated keyboard skip link opt out of those samples with `data-glass-skip` in the source markup. The real header keeps its own glass. The skip link still appears on focus.
- The checked-in component runtime and its generated stylesheet have no corresponding editable module tree or bundler configuration in this repository. The runtime mounts shared controls and overlays as one unit. A reliable per-component split needs the original source and build. The site loads it once after the terrain selects WebGL2, and avoids it for Canvas 2D or reduced transparency. Native HTML provides the underlying controls, including search, cases, contact and theme selection.
- The System, Light and Dark selection uses `pc-portfolio-theme`. A stored `ec.theme` choice is read before paint and migrated. The glass segment and the native radio group represent the same setting. The terrain switch controls animation independently.
- Edit project facts and outcomes in the articles and templates in index.html. Keep each data-slug stable. Both dialogs and the build use these templates. The build emits six clean paths, per-project metadata, robots.txt and sitemap.xml. Share links use the production canonical origin, including when testing a preview. Direct visits close to Work. In-page visits restore the preceding URL, scroll position and focus.
- Assets and fonts are self-hosted. The résumé slider downloads the original PDF. Press Enter on the glass slider or End on the native range control to download with a keyboard. The legacy service worker retirement script stays available at its old URL. No service worker is registered by the page.

## Deployment

Run `npm run build` to generate public/. Vercel uses the same Node script, clean URLs and the static 404 page defined by vercel.json. No package installation, external API or environment secret is required to serve the site. Only the site files are copied. Tests and review media stay outside the output. Check the branch preview before merging. Production is [pandarichundru.vercel.app](https://pandarichundru.vercel.app/).
