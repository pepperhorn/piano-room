// A small local server for site/, because browsers will not load modules from a folder.
import http from 'http'; import fs from 'fs'; import path from 'path';
const root = path.resolve(import.meta.dirname, '../site'), port = +process.env.PORT || 8080;
const types = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.json': 'application/json', '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.txt': 'text/plain', '.xml': 'application/xml' };
http.createServer((q, r) => {
  let f; try { f = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname)); } catch { r.writeHead(400).end(); return; }
  if (f !== root && !f.startsWith(root + path.sep)) { r.writeHead(403).end(); return; }
  if (f === root || f.endsWith(path.sep)) f = path.join(f, 'index.html');
  fs.readFile(f, (e, b) => { if (e) r.writeHead(404).end('Not found'); else r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }).end(b); });
}).listen(port, '127.0.0.1', () => console.log(`Piano workshop: http://localhost:${port}`));
