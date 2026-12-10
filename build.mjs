#!/usr/bin/env node
/* Generates Pandari-Chundru-Portfolio.html (single portable file) from the modular sources.
   Usage: node build.mjs   — zero dependencies. */
import { readFileSync, writeFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
let html = read('./index.html');

html = html.replace(/<link rel="stylesheet" href="(css\/[^"]+)">/g, (_, href) => `<style>\n${read('./' + href)}\n</style>`);
html = html.replace(/<script defer src="(js\/[^"]+)"><\/script>/g, (_, src) => `<script>\n${read('./' + src).replace(/<\/script/gi, '<\\/script')}\n</script>`);

html = html.replace(/url\('\.\.\/(assets\/fonts\/[^']+)'\)/g, (_, f) => `url(data:font/woff2;base64,${readFileSync(new URL('./' + f, import.meta.url)).toString('base64')})`);

const cv = readFileSync(new URL('./assets/Pandari_Chundru_CV.pdf', import.meta.url)).toString('base64');
html = html.replace('data-resume="assets/Pandari_Chundru_CV.pdf"', () => `data-resume="data:application/pdf;base64,${cv}"`).replace('id="resumeBtn"', 'id="resumeBtn" download="Pandari_Chundru_CV.pdf"');

const favicon = 'data:image/svg+xml,' + encodeURIComponent(read('./assets/favicon.svg'));
html = html.replace('href="assets/favicon.svg"', () => `href="${favicon}"`);
// Files the single-page build cannot ship alongside itself:
html = html.replace(/\s*<link rel="(manifest|apple-touch-icon)"[^>]*>/g, '');

writeFileSync(new URL('./Pandari-Chundru-Portfolio.html', import.meta.url), html);
console.log(`Built Pandari-Chundru-Portfolio.html (${(html.length / 1024).toFixed(0)} KB)`);
