const { load } = require('../lib/content');
const { SITE } = require('../lib/seo');
module.exports = async (req, res) => {
  const c = await load();
  const closed = !c.settings || c.settings.noindex !== false;
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
  res.status(200).send(closed ? 'User-agent: *\nDisallow: /\n' : 'User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\n\nSitemap: ' + SITE + '/sitemap.xml\n');
};
