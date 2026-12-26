// Проверка заявки и текст сообщения. Цены берутся с сервера, а не из браузера.
const { pages } = require('./seo');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const bad = (msg, field) => { const e = new Error(msg); e.status = 400; e.field = field; return e; };
const line = (v, n) => String(typeof v === 'string' ? v : '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2060-\u2069]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(Number(v)) || 0));
const MON = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const OTHER = 'Другое место / пока не знаю';
const p2 = (n) => String(n).padStart(2, '0');
const sanya = (now) => new Date(now + 8 * 36e5); // в Санья UTC+8 круглый год, читать через getUTC…

function phone(v) {
  const s = line(v, 40); let d = s.replace(/\D/g, '');
  if (/[^\d\s()+.-]/.test(s) || d.length < 10 || d.length > 15) throw bad('Проверьте номер телефона', 'phone');
  if (s[0] !== '+') { if (d.length === 11 && d[0] === '8') d = '7' + d.slice(1); else if (d.length === 10 && /[79]/.test(d[0])) d = '7' + d; else if (!(d.length === 11 && d[0] === '7')) return d; }
  return '+' + d;
}
function account(v) {
  const s = line(v, 100).replace(/^(https?:\/\/)?(www\.)?(t\.me|telegram\.me)\//i, '').replace(/^@+/, '').replace(/[/?].*$/, '');
  if (!/^[a-z][a-z0-9_]{3,31}$/i.test(s)) throw bad('Проверьте аккаунт: латинские буквы, цифры и «_», например @marina_k', 'tg');
  return s;
}

function build(c, b, now = Date.now()) {
  const { D } = pages(c), e = D.exc.find((x) => x.id === b.id), v = e && e.v[Number(b.v)];
  if (!v || v[1] !== b.price) { const x = new Error('Экскурсия или цена изменилась. Обновите страницу и отправьте заявку ещё раз'); x.status = 409; throw x; }
  const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(b.date || ''), t = sanya(now), day = m && Date.UTC(+m[3], m[2] - 1, +m[1]), dd = new Date(day || 0);
  if (!m || dd.getUTCDate() !== +m[1] || dd.getUTCMonth() !== m[2] - 1) throw bad('Выберите дату экскурсии', 'date');
  const today = Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate());
  if (day <= today) throw bad('Экскурсию нужно заказывать не позднее чем за сутки. Выберите другую дату', 'date');
  if (day > today + 730 * 864e5) throw bad('Выберите более близкую дату', 'date');
  const name = line(b.name, 60); if (!/\p{L}/u.test(name)) throw bad('Напишите, как к вам обращаться', 'name');
  const ph = phone(b.phone), tg = account(b.tg), bay = line(b.bay, 80);
  if (bay !== OTHER && !D.bays.some((x) => x.n === bay)) throw bad('Выберите бухту', 'bay');
  // те же правила для детей, что и в форме на странице
  const k = e.kid || {}, kids = v[1] && !v[2] && !k.age, R = k.f ? [k.t > k.f ? `${k.f}–${k.t} см` : '', `до ${k.f} см`] : null;
  const n = int(b.n, 1, 15), bk = kids && (!R || R[0]) ? int(b.k, 0, 9) : 0, bf = kids && R ? int(b.f, 0, 9) : 0;
  const sum = v[1] * (v[2] ? 1 : n);
  return [
    '🆕 <b>Заявка на экскурсию</b>', '', `<b>${esc(e.n)}</b>`, e.v.length > 1 && `Вариант: ${esc(v[0])}`, `Дата: ${+m[1]} ${MON[m[2] - 1]} ${m[3]}`,
    kids ? `Взрослые: ${n} × ${v[1]} ¥` : `Количество человек: ${n}`, bk && (R ? `Детский билет (рост ${R[0]}): ${bk}` : `Дети: ${bk}`), bf && `Дети бесплатно (рост ${R[1]}): ${bf}`,
    v[1] ? `<b>Итого: ${sum} ¥</b>${bk ? ' + дети, цену уточнить' : ''}, оплата на месте` : '<b>Итого: бесплатно</b>', '',
    `<b>Клиент:</b> ${esc(name)}`, `<b>Telegram:</b> <a href="https://t.me/${tg}">@${tg}</a>`, `<b>Телефон:</b> ${ph}`, `<b>Бухта:</b> ${esc(bay)}`, '',
    `Заявка с сайта 8dorog.kz, ${p2(t.getUTCDate())}.${p2(t.getUTCMonth() + 1)}.${t.getUTCFullYear()}, ${p2(t.getUTCHours())}:${p2(t.getUTCMinutes())} (время Санья)`,
  ].filter((x) => x !== false && x !== 0 && x !== undefined).join('\n');
}
module.exports = { build, OTHER };
