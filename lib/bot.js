// Заявки на экскурсии в группу Telegram через бота.
// Ключ бота лежит только в переменной окружения TELEGRAM_BOT_TOKEN, номер группы — в хранилище (bot.json). На сайт не попадает ни то, ни другое.
const store = require('./store');
const CONF = 'bot.json';
const token = () => (process.env.TELEGRAM_BOT_TOKEN || '').trim();
const API = process.env.TELEGRAM_API || 'https://api.telegram.org';
const fail = (status, msg) => { const e = new Error(msg); e.status = status; return e; };

async function call(method, body) {
  if (!token()) throw fail(400, 'На Vercel не задана переменная TELEGRAM_BOT_TOKEN');
  let j;
  try {
    const r = await fetch(API + '/bot' + token() + '/' + method, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}), signal: AbortSignal.timeout(8000) });
    j = await r.json();
  } catch (e) { throw fail(502, 'Telegram не отвечает, попробуйте ещё раз'); } // текст ошибки не показываем: в адресе есть ключ
  if (j.ok) return j.result;
  const e = fail(502, j.error_code === 401 || j.error_code === 404 ? 'Telegram не принял ключ бота. Проверьте TELEGRAM_BOT_TOKEN на Vercel' : 'Telegram: ' + String(j.description || 'ошибка').slice(0, 200));
  e.moveTo = j.parameters && j.parameters.migrate_to_chat_id; e.code = j.error_code;
  throw e;
}
const conf = (opts) => store.readJSON(CONF, opts);
async function ready() { try { return !!token() && !!((await conf()) || {}).chat; } catch (e) { return false; } }

async function send(html) {
  const c = await conf();
  if (!c || !c.chat) throw fail(503, 'Группа для заявок не выбрана');
  const msg = (chat) => call('sendMessage', { chat_id: chat, text: html, parse_mode: 'HTML', link_preview_options: { is_disabled: true } });
  try { return await msg(c.chat); } catch (e) {
    if (!e.moveTo) throw e; // обычная группа стала супергруппой: у неё новый номер
    await store.writeJSON(CONF, Object.assign({}, c, { chat: e.moveTo }));
    return msg(e.moveTo);
  }
}

// Для админки
async function status() {
  if (!token()) return { token: false };
  const c = (await conf({ fresh: true })) || {};
  try { const me = await call('getMe'); return { token: true, bot: me.username, chat: c.chat ? c.title || 'группа' : '' }; } catch (e) { return { token: true, error: e.message, chat: c.chat ? c.title : '' }; }
}
async function groups() {
  let up;
  try { up = await call('getUpdates', { limit: 100, allowed_updates: ['message', 'my_chat_member'] }); } catch (e) { throw e.code === 409 ? fail(409, 'Этот бот уже подключён к другой программе. Для сайта нужен отдельный бот') : e; }
  const m = new Map();
  up.forEach((u) => {
    const x = u.my_chat_member || u.message, ch = x && x.chat;
    if (!ch || !/group$/.test(ch.type)) return;
    if (u.my_chat_member && /^(left|kicked)$/.test((x.new_chat_member || {}).status)) { m.delete(ch.id); return; }
    if (x.migrate_to_chat_id) { m.delete(ch.id); return; }
    m.set(ch.id, { id: ch.id, title: String(ch.title || 'Группа').slice(0, 120) });
  });
  return [...m.values()];
}
async function connect(id) {
  const g = (await groups()).find((x) => String(x.id) === String(id));
  if (!g) throw fail(404, 'Группа не найдена, нажмите «Найти группу» ещё раз');
  const text = '✅ Бот подключён. Сюда будут приходить заявки на экскурсии с сайта 8dorog.kz';
  let chat = g.id;
  try { await call('sendMessage', { chat_id: chat, text }); } catch (e) { if (!e.moveTo) throw e; chat = e.moveTo; await call('sendMessage', { chat_id: chat, text }); }
  await store.writeJSON(CONF, { chat, title: g.title });
  return g.title;
}
const off = () => store.remove(CONF).then(() => store.readJSON(CONF, { fresh: true }));
module.exports = { ready, send, status, groups, connect, off };
