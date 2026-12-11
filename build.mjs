/* Package the reviewed portfolio as a standalone HTML file. */
import { readFileSync, writeFileSync } from 'node:fs';

const read = path => readFileSync(new URL(path, import.meta.url));
const mime = { svg: 'image/svg+xml', png: 'image/png', pdf: 'application/pdf', woff2: 'font/woff2', js: 'text/javascript' };
function embed(path) {
  return 'data:' + mime[path.split('.').pop()] + ';base64,' + read(path).toString('base64');
}

let html = read('index.html').toString();
html = html.replace(/\s*<link rel="(manifest|apple-touch-icon)"[^>]*>/g, '');
html = html.replace(/href="(css\/[^"]+)"/g, (_, path) => {
  const css = read(path).toString().replace(/\.\.\/(assets\/fonts\/[\w.-]+)/g, (_, font) => embed(font));
  return 'href="data:text/css;base64,' + Buffer.from(css).toString('base64') + '"';
});
html = html.replace(/"(assets\/[^"]+|js\/[\w.-]+)"/g, (_, path) => '"' + embed(path) + '"');
writeFileSync(new URL('Pandari-Chundru-Portfolio.html', import.meta.url), html);
