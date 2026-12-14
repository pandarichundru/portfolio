// Local preview of the static Vercel output, including clean URLs and 404s.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname, resolve, sep} from 'node:path';

const root = resolve('public');
const types = {'.html':'text/html', '.js':'text/javascript', '.css':'text/css',
  '.woff2':'font/woff2', '.pdf':'application/pdf', '.svg':'image/svg+xml',
  '.png':'image/png', '.xml':'application/xml', '.txt':'text/plain'};
createServer(async (req, res) => {
  try {
    const path = new URL(req.url, 'http://localhost').pathname;
    const file = resolve(root, '.' + (path === '/' ? '/index.html' : path + (extname(path) ? '' : '.html')));
    if (!file.startsWith(root + sep)) throw Error('Unknown file');
    const body = await readFile(file);
    res.writeHead(200, {'content-type': types[extname(file)] || 'application/octet-stream'});
    res.end(body);
  } catch {
    res.writeHead(404, {'content-type':'text/html'});
    res.end(await readFile('public/404.html'));
  }
}).listen(4173, '127.0.0.1', () => console.log('http://127.0.0.1:4173'));
