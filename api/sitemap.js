const { load } = require('../lib/content');
const { sitemap } = require('../lib/seo');
module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=3600');
  res.status(200).send(sitemap(await load()));
};
