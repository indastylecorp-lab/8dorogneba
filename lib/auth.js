const crypto = require('crypto');
const store = require('./store');

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 16) { const e = new Error('Не задана переменная SESSION_SECRET (не короче 16 символов)'); e.status = 500; throw e; }
  return s;
}
const hm = (d) => crypto.createHmac('sha256', secret()).update(d).digest('hex');
// файл с паролем лежит под непредсказуемым именем, его нельзя угадать без SESSION_SECRET
const authPath = () => 'auth-' + hm('auth-path').slice(0, 40) + '.json';
const scrypt = (pw, salt) => new Promise((ok, no) => crypto.scrypt(pw, salt, 64, (e, k) => (e ? no(e) : ok(k.toString('hex')))));

async function getRecord() { return store.readJSON(authPath()); }
async function saveRecord(login, pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  const rec = { login, salt, hash: await scrypt(pw, salt) };
  await store.writeJSON(authPath(), rec);
  return rec;
}
async function check(rec, login, pw) {
  if (!rec || rec.login !== login) { await scrypt(String(pw), 'x'); return false; }
  const h = await scrypt(String(pw), rec.salt);
  return crypto.timingSafeEqual(Buffer.from(h, 'hex'), Buffer.from(rec.hash, 'hex'));
}
function makeToken(rec) {
  const p = Buffer.from(JSON.stringify({ u: rec.login, k: rec.hash.slice(0, 12), e: Date.now() + 14 * 864e5 })).toString('base64url');
  return p + '.' + hm(p);
}
async function session(req) {
  const m = /(?:^|;\s*)sess=([^;]+)/.exec(req.headers.cookie || '');
  if (!m) return null;
  const [p, sig] = m[1].split('.');
  if (!p || !sig) return null;
  const good = hm(p);
  if (sig.length !== good.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good))) return null;
  let o; try { o = JSON.parse(Buffer.from(p, 'base64url').toString()); } catch (e) { return null; }
  if (!o || o.e < Date.now()) return null;
  const rec = await getRecord();
  if (!rec || rec.login !== o.u || rec.hash.slice(0, 12) !== o.k) return null; // после смены пароля старые входы закрываются
  return rec;
}
function cookie(req, token, maxAge) {
  const secure = (req.headers['x-forwarded-proto'] || '').includes('https') ? '; Secure' : '';
  return 'sess=' + token + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' + maxAge + secure;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
module.exports = { getRecord, saveRecord, check, makeToken, session, cookie, sleep };
