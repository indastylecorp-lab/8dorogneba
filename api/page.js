const fs = require('fs');
const path = require('path');
const { load } = require('../lib/content');
const { render } = require('../lib/seo');
const bot = require('../lib/bot');
const TPL = fs.readFileSync(path.join(__dirname, '..', 'views', 'site.html'), 'utf8');
module.exports = async (req, res) => {
  let p = String((req.query && req.query.p) || '/').replace(/\/+$/, '') || '/';
  if (p[0] !== '/') p = '/' + p;
  const [c, on] = await Promise.all([load(), bot.ready()]);
  const r = render(TPL, c, p, { bot: on }); // кнопка заявки видна, только когда бот подключён
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=600');
  res.status(r.status).send(r.html);
};
