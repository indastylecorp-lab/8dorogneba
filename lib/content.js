const store = require('./store');
const { sanitize, toHtml } = require('./sanitize');
const { fix } = require('./fix');
const { look, cleanLook } = require('./look');
const DEFAULT = look(fix(require('../content.default.json')));
const CURRENT = 'content/current.json';
// Прежние короткие описания бухт из кода: если в базе остался именно такой текст, показываем новый
const OLD_BAYS = ["Основная бухта для туристов из СНГ: небольшая и активная, много кафе и ресторанов, персонал говорит по-русски. Море часто с волнами, купаться можно только в огороженных местах.", "Городская бухта с самой длинной береговой линией, около 20 км. Купаться можно где хочешь, но вода темнее из-за цвета песка. Кухня в основном китайская, русскоязычных кафе нет.", "Бухта примерно в 30 минутах от Дадунхая: пляж больше, море спокойнее, отели с большими зелёными территориями. Кафе собраны в одном месте, от дальнего отеля придётся ехать на такси."];

// Виджет 2ГИС: из вставленного кода берём только адрес (https, widget.2gis.*) и размеры, остальное отбрасываем
function gis(v) {
  const t = String(v == null ? '' : v);
  const m = /src\s*=\s*["']([^"']+)["']/i.exec(t);
  if (!m) return '';
  let u;
  try { u = new URL(m[1].replace(/&amp;/g, '&')); } catch (e) { return ''; }
  if (u.protocol !== 'https:' || !/^widget\.2gis\.[a-z]{2,3}$/.test(u.hostname)) return '';
  const num = (re, d, lo, hi) => { const r = re.exec(t); const n = r ? parseInt(r[1], 10) : d; return Math.max(lo, Math.min(hi, isFinite(n) ? n : d)); };
  const w = num(/width\s*=\s*["']?(\d+)/i, 150, 60, 320), h = num(/height\s*=\s*["']?(\d+)/i, 50, 30, 200);
  const href = u.href.replace(/&/g, '&amp;').replace(/</g, '%3C').replace(/>/g, '%3E').replace(/"/g, '%22');
  return '<iframe width="' + w + '" height="' + h + '" src="' + href + '"></iframe>';
}

async function load(opts) {
  try { const c = await store.readJSON(CURRENT, opts); if (c && typeof c === 'object') { c.texts = Object.assign({}, DEFAULT.texts, c.texts || {}); const OLD = ['Связь', 'Такси', 'Оплата', 'Карты', 'Переводчик', 'Еда и доставка'];
      if (!Array.isArray(c.apps) || (c.apps.length === 6 && c.apps.every((x, i) => x && x.n === OLD[i] && !x.text))) c.apps = DEFAULT.apps; if (!Array.isArray(c.info)) c.info = DEFAULT.info; if (!Array.isArray(c.combo)) c.combo = DEFAULT.combo; if (!Array.isArray(c.cruises)) c.cruises = DEFAULT.cruises; if (!Array.isArray(c.bays)) c.bays = DEFAULT.bays; else c.bays.forEach((b) => { if (b && typeof b.n === 'string') { const t = String(b.text || '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim(); if (!t || OLD_BAYS.includes(t)) { const d = DEFAULT.bays.find((x) => x.n === b.n); if (d) b.text = d.text; } } }); if (!c.heal || typeof c.heal.text !== 'string' || !c.heal.text.replace(/<[^>]*>/g, '').trim() || /скоро появится/.test(c.heal.text)) c.heal = Object.assign({}, c.heal || {}, { title: (c.heal && c.heal.title) || DEFAULT.heal.title, text: DEFAULT.heal.text }); if (!Array.isArray(c.social)) c.social = DEFAULT.social; if (!Array.isArray(c.reviews)) c.reviews = []; if (c.legal && typeof c.legal.address !== 'string') c.legal.address = DEFAULT.legal.address; if (c.legal && typeof c.legal.gis !== 'string') c.legal.gis = DEFAULT.legal.gis; return look(fix(c)); } } catch (e) {}
  return DEFAULT;
}
const str = (v, n = 4000) => (typeof v === 'string' ? v.slice(0, n) : '');
const html = (v) => sanitize(toHtml(str(v, 100000)));
const arr = (v) => (Array.isArray(v) ? v : []);
const url = (v) => { v = str(v, 600); return /^(https:\/\/|\/)/.test(v) ? v : ''; };
const nums = (v, lo, hi) => arr(v).map(Number).filter((x) => Number.isFinite(x) && x >= lo && x <= hi);
const dates = (v) => arr(v).map((x) => str(x, 10)).filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x));

// Приводим присланный из админки контент к допустимому виду
function clean(c) {
  if (!c || typeof c !== 'object') { const e = new Error('Пустой контент'); e.status = 400; throw e; }
  const o = { v: 1 };
  o.settings = { noindex: c.settings ? c.settings.noindex !== false : true, reviewDelay: Math.max(1, Math.min(30, Number(c.settings && c.settings.reviewDelay) || 3)) };
  const k = c.contacts || {};
  o.contacts = {};
  ['whatsapp', 'waHeal', 'waExc', 'telegram', 'channel'].forEach((f) => { o.contacts[f] = str(k[f], 60).replace(/[^\w.+@-]/g, ''); });
  o.contacts.whatsapp = o.contacts.whatsapp.replace(/\D/g, '');
  o.contacts.waHeal = o.contacts.waHeal.replace(/\D/g, '');
  o.contacts.waExc = o.contacts.waExc.replace(/\D/g, '');
  o.contacts.max = /^https:\/\//.test(str(k.max, 300)) ? str(k.max, 300) : '';
  o.texts = {};
  Object.keys(c.texts || {}).slice(0, 200).forEach((key) => { o.texts[str(key, 40)] = str(c.texts[key], 1500); });
  const L = c.legal || {};
  o.legal = { ip: str(L.ip, 120), bin: str(L.bin, 40), notice: str(L.notice, 80), address: str(L.address, 300), gis: gis(L.gis) };
  o.team = arr(c.team).slice(0, 12).map((m) => ({ name: str(m.name, 120), role: str(m.role, 120), photo: url(m.photo) }));
  o.cities = arr(c.cities).slice(0, 40).map((x) => ({ n: str(x.n, 60), mode: x.mode === 'request' ? 'request' : 'schedule', active: x.active !== false, days: nums(x.days, 0, 6), nights: nums(x.nights, 1, 60), extra: dates(x.extra), blocked: dates(x.blocked) }));
  o.tours = arr(c.tours).slice(0, 30).map((x) => str(x, 80)).filter(Boolean);
  o.bays = arr(c.bays).slice(0, 60).map((b) => ({ n: str(b.n, 80), text: html(b.text), active: b.active !== false }));
  const lst = (v) => arr(v).slice(0, 80).map((b) => ({ n: str(b.n, 120), text: html(b.text), active: b.active !== false }));
  o.apps = lst(c.apps);
  o.info = lst(c.info);
  o.combo = arr(c.combo).slice(0, 80).map((b) => ({ n: str(b.n, 120), text: html(b.text), active: b.active !== false, photos: arr(b.photos).slice(0, 8).map(url).filter(Boolean) }));
  if (Array.isArray(c.cruises)) o.cruises = c.cruises.slice(0, 30).map((b) => ({ n: str((b || {}).n, 120), dates: str((b || {}).dates, 4000), text: html((b || {}).text), active: (b || {}).active !== false }));
  const SK = ['youtube', 'vkvideo', 'vk', 'tiktok', 'instagram', 'dzen', 'rutube', 'telegram', 'whatsapp', 'link'];
  o.social = arr(c.social).slice(0, 20).map((x) => ({ k: SK.indexOf(x.k) >= 0 ? x.k : 'link', n: str(x.n, 40), url: /^https:\/\//.test(str(x.url, 600).trim()) ? str(x.url, 600).trim() : '', active: x.active !== false }));
  const RS = ['whatsapp', 'instagram', 'telegram', 'gis', 'google', 'yandex', 'vk', 'tiktok', 'youtube', 'other'];
  o.reviews = arr(c.reviews).slice(0, 100).map((r) => ({ n: str(r.n, 80), src: RS.indexOf(r.src) >= 0 ? r.src : '', srcName: str(r.srcName, 40), avatar: url(r.avatar), text: str(r.text, 3000), active: r.active !== false }));
  const h = c.heal || {};
  o.heal = { title: str(h.title, 150), text: html(h.text) };
  o.excursions = arr(c.excursions).slice(0, 150).map((e, i) => ({
    id: str(e.id, 30) || 'e' + Date.now() + i, n: str(e.n, 200), short: str(e.short, 120), active: e.active !== false, pop: !!e.pop, desc: html(e.desc),
    photos: arr(e.photos).slice(0, 8).map(url).filter(Boolean), childCm: Math.max(0, Math.min(250, Number(e.childCm) || 100)), childNote: str(e.childNote, 400),
    variants: arr(e.variants).slice(0, 20).map((v) => ({ n: str(v.n, 120), price: Math.max(0, Math.min(1e7, Number(v.price) || 0)), perBoat: !!v.perBoat })),
  }));
  const pct = (n) => Math.max(0, Math.min(100, Math.round(Number(n) || 0)));
  o.excursions.forEach((x, i) => {
    const src = arr(c.excursions)[i] || {};
    const fm = src.focus && typeof src.focus === 'object' && !Array.isArray(src.focus) ? src.focus : {};
    x.focus = {};
    Object.keys(fm).slice(0, 16).forEach((k) => {
      const u = url(k), f = fm[k];
      if (u && x.photos.includes(u) && Array.isArray(f)) x.focus[u] = [pct(f[0]), pct(f[1])];
    });
    const cv = url(src.cover);
    x.cover = cv && x.photos.includes(cv) ? cv : '';
  });
  cleanLook(c, o, { str, arr, url, html });
  if (JSON.stringify(o).length > 1500000) { const e = new Error('Слишком большой объём данных'); e.status = 413; throw e; }
  return o;
}
module.exports = { load, clean, CURRENT, DEFAULT };
