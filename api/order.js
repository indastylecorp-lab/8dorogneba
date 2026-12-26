// Заявка на экскурсию с сайта: проверить, оформить и отправить в группу Telegram.
const crypto = require('crypto');
const store = require('../lib/store');
const content = require('../lib/content');
const bot = require('../lib/bot');
const { build } = require('../lib/order');
const LIMIT = 'orders-limit.json', PER_IP = 6, PER_ALL = 40; // заявок в час с одного адреса и всего
const fail = (status, msg) => { const e = new Error(msg); e.status = status; return e; };

// Счётчик на текущий час. Адреса хранятся только в виде короткого отпечатка и через час стираются.
async function limit(req) {
  const ip = String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || '').split(',')[0].trim(), h = Math.floor(Date.now() / 36e5);
  const key = crypto.createHmac('sha256', process.env.SESSION_SECRET || 'local').update(h + ip).digest('hex').slice(0, 12);
  let s = null; try { s = await store.readJSON(LIMIT, { fresh: true }); } catch (e) {}
  if (!s || s.h !== h) s = { h, all: 0, ip: {} };
  if (s.all >= PER_ALL || (s.ip[key] || 0) >= PER_IP) throw fail(429, 'Слишком много заявок подряд. Попробуйте позже или напишите в WhatsApp');
  s.all++; s.ip[key] = (s.ip[key] || 0) + 1;
  try { await store.writeJSON(LIMIT, s); } catch (e) {}
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method !== 'POST') throw fail(405, 'Только отправка заявки');
    let host = ''; try { host = new URL(req.headers.origin).host; } catch (e) {}
    if (host !== req.headers.host) throw fail(403, 'Запрос с другого сайта');
    const b = req.body && typeof req.body === 'object' ? req.body : {};
    if (b.site) return res.status(200).json({ ok: true }); // скрытое поле заполняют только роботы
    if (!(await bot.ready())) throw fail(503, 'Приём заявок через бота сейчас не работает. Напишите в WhatsApp');
    const text = build(await content.load(), b);
    await limit(req);
    try { await bot.send(text); } catch (e) { console.error('order:', e.message); throw fail(502, 'Не получилось отправить заявку. Попробуйте ещё раз или напишите в WhatsApp'); }
    res.status(200).json({ ok: true });
  } catch (e) {
    if (!e.status) console.error('order:', e.message);
    res.status(e.status || 500).json({ error: e.status ? e.message : 'Ошибка сервера', field: e.field });
  }
};
