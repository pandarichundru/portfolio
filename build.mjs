// Generate six static pages from the same templates the two dialogs read.
// Use exact file routes so unknown work paths reach the host's real 404.
import {cpSync, mkdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';

const source = readFileSync('index.html', 'utf8');
const origin = new URL(source.match(/rel="canonical" href="([^"]+)"/)[1]).origin;
const urls = new Set([origin + '/']);
rmSync('public/work', {recursive:true, force:true});
mkdirSync('public/work', {recursive:true});
for (const file of ['404.html', 'index.html', 'assets', 'css', 'js', 'sw.js']) {
  cpSync(file, 'public/' + file, {recursive: true});
}

const decode = value => value.replaceAll('&amp;', '&').replaceAll('&quot;', '"');
for (const [,slug,article] of source.matchAll(/<article data-slug="([a-z0-9-]+)"([\s\S]*?)<\/article>/g)) {
  const url = origin + '/work/' + slug;
  const title = article.match(/data-title="([^"]+)"/)[1];
  const description = article.match(/<p>([^<]+)<\/p>/)[1];
  const label = title + ' — Pandari Chundru';
  const schema = {
    '@context':'https://schema.org', '@type':'CreativeWork', url,
    name:decode(title), description:decode(description),
    author:{'@type':'Person', name:'Pandari Chundru', url:origin + '/'},
  };
  const html = source
    .replace(/<title>[^<]+<\/title>/, '<title>' + label + '</title>')
    .replace(/((?:og|twitter):title" content=")[^"]+/g, '$1' + label)
    .replace(/(description" content=")[^"]+/g, '$1' + description)
    .replace(/((?:canonical" href|og:url" content)=")[^"]+/g, '$1' + url)
    .replace('og:type" content="website"', 'og:type" content="article"')
    .replace('</head>', '  <script type="application/ld+json">' + JSON.stringify(schema) + '</script>\n</head>');
  writeFileSync('public/work/' + slug + '.html', html);
  urls.add(url);
}
if (urls.size !== 7) throw new Error('Expected six unique case study paths');
writeFileSync('public/robots.txt', 'User-agent: *\nAllow: /\nSitemap: ' + origin + '/sitemap.xml\n');
writeFileSync('public/sitemap.xml', [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...Array.from(urls, url => '  <url><loc>' + url + '</loc></url>'),
  '</urlset>', '',
].join('\n'));
