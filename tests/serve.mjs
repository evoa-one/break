// usage: node tests/serve.mjs <dir> <port>; static server that applies the _headers "/*" block.
import h from 'node:http'; import fs from 'node:fs'; import p from 'node:path';
const [dir, port] = process.argv.slice(2); const root = p.resolve(dir);
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.txt': 'text/plain' };
const hdr = {}; let cur = '';
for (const line of fs.readFileSync(p.join(root, '_headers'), 'utf8').split('\n')) { if (line.startsWith('/*')) cur = 'all'; else if (line.startsWith('/')) cur = ''; else if (cur && line.includes(':')) { const i = line.indexOf(':'); hdr[line.slice(0, i).trim()] = line.slice(i + 1).trim(); } }
const isFile = (f) => fs.existsSync(f) && fs.statSync(f).isFile();
h.createServer((q, s) => {
  const f = p.join(root, decodeURIComponent(q.url.split('?')[0]));
  const c = [f, p.join(f, 'index.html')].find(isFile);
  for (const k in hdr) s.setHeader(k, hdr[k]);
  if (!c || !c.startsWith(root)) { s.statusCode = 404; return s.end(fs.readFileSync(p.join(root, '404.html'))); }
  s.setHeader('content-type', types[p.extname(c)] || 'application/octet-stream'); s.end(fs.readFileSync(c));
}).listen(+port, '127.0.0.1');
