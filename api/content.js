const { load } = require('../lib/content');
module.exports = async (req, res) => {
  const c = await load();
  res.setHeader('Cache-Control', 'public, s-maxage=20, stale-while-revalidate=120');
  res.status(200).json(c);
};
