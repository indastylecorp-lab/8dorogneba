// Локальный запуск для проверки без Vercel:  npm run dev  →  http://localhost:3100
const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');
const store = require('./lib/store');
const H = { content: require('./api/content'), robots: require('./api/robots'), page: require('./api/page'), sitemap: require('./api/sitemap'), admin: require('./api/admin'), order: require('./api/order') };
const MIME = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.js': 'text/javascript', '.txt': 'text/plain; charset=utf-8' };
const PORT = process.env.PORT || 3100;

http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://localhost');
  res.status = (c) => { res.statusCode = c; return res; };
  res.json = (o) => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(o)); };
  res.send = (t) => res.end(t);
  req.query = Object.fromEntries(u.searchParams);
  if (req.method === 'POST') {
    const chunks = []; for await (const c of req) chunks.push(c);
    try { req.body = JSON.parse(Buffer.concat(chunks).toString() || '{}'); } catch (e) { req.body = {}; }
  }
  const p = u.pathname;
  try {
    if (p === '/api/content') return H.content(req, res);
    if (p === '/api/admin') return H.admin(req, res);
    if (p === '/api/order') return await H.order(req, res);
    if (p === '/robots.txt' || p === '/api/robots') return H.robots(req, res);
    if (p === '/sitemap.xml') return await H.sitemap(req, res);
    if (/^\/(tury-hainan|lechenie|ekskursii|buhty|kombinirovannye-tury|kruizy|pamyatka)?(\/|$)/.test(p)) { req.query = { p }; return await H.page(req, res); }
    let f = p === '/admin' ? '/admin.html' : p === '/old' ? '/old.html' : p;
    let file = path.join(__dirname, f);
    if (p.startsWith('/__img/')) file = path.join(store.DIR, 'img', path.basename(p));
    if (!file.startsWith(__dirname) && !file.startsWith(store.DIR)) { res.statusCode = 403; return res.end(); }
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.statusCode = 404; return res.end('Not found'); }
    res.setHeader('Content-Type', MIME[path.extname(file)] || 'application/octet-stream');
    fs.createReadStream(file).pipe(res);
  } catch (e) { res.statusCode = 500; res.end(String(e)); }
}).listen(PORT, () => console.log('http://localhost:' + PORT));
