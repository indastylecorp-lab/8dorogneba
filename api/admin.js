const auth = require('../lib/auth');
const store = require('../lib/store');
const content = require('../lib/content');
const { ping } = require('../lib/seo');
const bot = require('../lib/bot');

const fail = (status, msg) => { const e = new Error(msg); e.status = status; return e; };
const stamp = () => new Date().toISOString().replace(/[:.]/g, '-');
const MAGIC = { 'image/jpeg': [0xff, 0xd8], 'image/png': [0x89, 0x50, 0x4e, 0x47], 'image/webp': [0x52, 0x49, 0x46, 0x46] };
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

async function snapshot() {
  const cur = await store.readJSON(content.CURRENT, { fresh: true });
  if (!cur) return;
  await store.writeJSON('versions/' + stamp() + '.json', cur);
  const names = (await store.listNames('versions/')).sort();
  for (const n of names.slice(0, Math.max(0, names.length - 10))) await store.remove(n);
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const a = (req.query && req.query.a) || '';
    const post = req.method === 'POST';
    if (post) { // защита от запросов с чужих сайтов
      const o = req.headers.origin;
      if (o && new URL(o).host !== req.headers.host) throw fail(403, 'Запрос с другого сайта');
    }
    const body = (post && req.body && typeof req.body === 'object') ? req.body : {};
    const rec = await auth.getRecord();

    if (a === 'status') {
      const me = await auth.session(req);
      return res.status(200).json({ configured: !!rec, authed: !!me, login: me ? me.login : '', envOk: !!process.env.SESSION_SECRET, setupCodeSet: !!process.env.SETUP_CODE });
    }
    if (a === 'setup' && post) {
      if (rec) throw fail(409, 'Администратор уже создан');
      if (!process.env.SETUP_CODE) throw fail(500, 'Не задана переменная SETUP_CODE');
      if (String(body.code || '') !== process.env.SETUP_CODE) { await auth.sleep(800); throw fail(403, 'Неверный код настройки'); }
      const login = String(body.login || '').trim(); const pw = String(body.password || '');
      if (login.length < 3) throw fail(400, 'Логин не короче 3 символов');
      if (pw.length < 8) throw fail(400, 'Пароль не короче 8 символов');
      const r = await auth.saveRecord(login, pw);
      res.setHeader('Set-Cookie', auth.cookie(req, auth.makeToken(r), 1209600));
      return res.status(200).json({ ok: true });
    }
    if (a === 'login' && post) {
      if (!rec) throw fail(409, 'Сначала создайте администратора');
      if (!(await auth.check(rec, String(body.login || '').trim(), body.password || ''))) { await auth.sleep(1000); throw fail(401, 'Неверный логин или пароль'); }
      res.setHeader('Set-Cookie', auth.cookie(req, auth.makeToken(rec), 1209600));
      return res.status(200).json({ ok: true });
    }
    if (a === 'logout' && post) {
      res.setHeader('Set-Cookie', auth.cookie(req, '', 0));
      return res.status(200).json({ ok: true });
    }

    // дальше только для вошедшего администратора
    const me = await auth.session(req);
    if (!me) throw fail(401, 'Нужно войти');

    if (a === 'content') return res.status(200).json({ content: await content.load({ fresh: true }) });
    if (a === 'save' && post) {
      const c = content.clean(body.content);
      const before = await content.load({ fresh: true });
      await snapshot();
      await store.writeJSON(content.CURRENT, c);
      // первый раз поисковикам уходят все страницы, дальше только изменившиеся
      const first = !(await store.readJSON('seo.json', { fresh: true }).catch(() => null));
      if ((await ping(first ? null : before, await content.load({ fresh: true }))) && first) await store.writeJSON('seo.json', { at: new Date().toISOString() }).catch(() => {});
      return res.status(200).json({ ok: true, savedAt: new Date().toISOString() });
    }
    if (a === 'defaultapps') return res.status(200).json({ apps: content.DEFAULT.apps });
    if (a === 'versions') {
      const names = (await store.listNames('versions/')).sort().reverse();
      return res.status(200).json({ versions: names.map((n) => ({ id: n.replace(/^versions\//, '').replace(/\.json$/, ''), at: n.replace(/^versions\//, '').replace(/\.json$/, '') })) });
    }
    if (a === 'restore' && post) {
      const id = String(body.id || '');
      if (!/^[\w-]+$/.test(id)) throw fail(400, 'Неверная версия');
      const v = await store.readJSON('versions/' + id + '.json', { fresh: true });
      if (!v) throw fail(404, 'Версия не найдена');
      await snapshot();
      await store.writeJSON(content.CURRENT, content.clean(v));
      return res.status(200).json({ ok: true });
    }
    if (a === 'upload' && post) {
      const type = String(body.type || '');
      if (!EXT[type]) throw fail(400, 'Допустимы JPG, PNG и WEBP');
      const buf = Buffer.from(String(body.data || ''), 'base64');
      if (!buf.length || buf.length > 3.5 * 1024 * 1024) throw fail(413, 'Файл слишком большой (до 3,5 МБ)');
      const m = MAGIC[type];
      if (!m.every((x, i) => buf[i] === x)) throw fail(400, 'Файл не похож на изображение');
      const name = Date.now().toString(36) + '.' + EXT[type];
      return res.status(200).json({ url: await store.putImage(name, buf, type) });
    }
    if (a === 'bot') return res.status(200).json(await bot.status());
    if (a === 'botfind' && post) return res.status(200).json({ groups: await bot.groups() });
    if (a === 'botset' && post) return res.status(200).json({ title: await bot.connect(body.id) });
    if (a === 'bottest' && post) { await bot.send('✅ Проверка связи: заявки с сайта 8dorog.kz приходят сюда.'); return res.status(200).json({ ok: true }); }
    if (a === 'botoff' && post) { await bot.off(); return res.status(200).json({ ok: true }); }
    if (a === 'password' && post) {
      const next = String(body.next || '');
      if (next.length < 8) throw fail(400, 'Новый пароль не короче 8 символов');
      if (!(await auth.check(me, me.login, body.current || ''))) { await auth.sleep(1000); throw fail(403, 'Текущий пароль неверен'); }
      const r = await auth.saveRecord(me.login, next);
      res.setHeader('Set-Cookie', auth.cookie(req, auth.makeToken(r), 1209600));
      return res.status(200).json({ ok: true });
    }
    throw fail(404, 'Неизвестное действие');
  } catch (e) {
    res.status(e.status || 500).json({ error: e.message || 'Ошибка сервера' });
  }
};
