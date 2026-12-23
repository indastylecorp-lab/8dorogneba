const { load } = require('../lib/content');
module.exports = async (req, res) => {
  const c = await load();
  res.setHeader('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=600');
  res.status(200).json(c);
};
