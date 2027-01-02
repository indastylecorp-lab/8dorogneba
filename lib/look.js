// Оформление нового сайта: фото, подписи, фильтры, главная. Если в базе чего-то нет, подставляется набор по умолчанию.
// Снимок: u — большой файл, s — маленькая копия, h — копия для плитки главной, f — видимая часть [слева %, сверху %],
// c:1 — копии уже обрезаны под свои места (набор из assets/new), сдвигать их не нужно.
const { MED } = require('./med');
const P = '/assets/new/';
const pic = (n, x = 50, y = 50, o = {}) => Object.assign({ u: P + n + '.webp', s: o.big ? '' : P + n + '-c.webp', h: o.home ? P + n + '-h.webp' : '', f: [x, y], c: o.big ? 0 : 1 });
const H = { home: 1 }, B = { big: 1 };
const EXC = {
  e1: ['romance', 78, 0, H], e2: ['nanshan1', 50, 0, H], e3: ['gates', 50, 14], e4: ['monkey', 50, 45, H], e5: ['nantian', 50, 0], e6: ['hilton', 50, 0],
  e7: ['monkeys', 50, 0], e8: ['yanoda', 50, 0], e9: ['yalong4', 85, 0, H], e10: ['baihua', 50, 0], e11: ['fuli1', 50, 0], e12: ['seafish', 50, 0], e13: ['lakefish', 50, 0],
  e14: ['limiao2', 50, 0], e15: ['slides', 52, 0], e16: ['ocean', 50, 0], e17: ['reef', 50, 0], e18: ['panda', 50, 0], e19: ['elephant', 50, 0], e20: ['phoenix', 50, 0, H],
  e21: ['yacht2', 78, 0, H], e22: ['evening1', 100, 0, H], e23: ['rafting', 0, 0, H], e25: ['obzor', 50, 0],
};
const BAYS = {
  'Тяньли': ['tianli', 'Камерная, западнее аэропорта'], 'Саньябэй': ['sanyabay', 'Городской курорт, всё под рукой'], 'Дадунхай': ['dadonghai', 'Активная, для первой поездки'],
  'Сяодунхай': ['xiaodonghai', 'Тихая, рядом с Дадунхаем'], 'Ялонгбэй': ['yalong', 'Престижный пляжный курорт'], 'Хайтанбэй': ['haitang', 'Премиальные отели, не для купания'],
  'Туфу': ['tufu', 'Премиальная, купаться можно'], 'Циньшуй': ['qingshui', '«Бухта чистой воды», спокойная'], 'Сяншуй': ['xiangshui', 'Самая дальняя и тихая'],
};
const COMBO = [[/хайкоу/i, 'haikou', 'Количество дней выбираете вы, из них 2 дня и 1 ночь в Хайкоу'], [/чунцин/i, 'chongqing', 'Количество дней выбираете вы, из них 3 дня и 2 ночи в Чунцине'], [/комби/i, 'combo', 'Несколько бухт и отелей']];
// Дети: f — бесплатно до, см; t — детский билет до, см; age — ограничение по возрасту вместо детских билетов
const KIDS = [[/рафтинг/i, 0, 0, 'возраст старше 13 лет'], [/atlantis|атлантис/i, 90, 120], [/янода|фули|ли и мяо/i, 120, 0], [/романтич|наньшан|буддизм|обезьян|ялунван|сафари|феникс/i, 120, 140]];
const FILTERS = [
  ['Природа', 'e4 e7 e8 e9 e10 e20 e23 e18 e19 e13'], ['Море', 'e21 e22 e12'], ['Культура', 'e2 e3 e14 e25'],
  ['Парки и шоу', 'e1 e11 e15 e16 e17 e18'], ['Источники', 'e5 e6 e7'],
];
const HOME = {
  t1: 'Хайнань', t2: 'начинается', t3: 'с нас', p: 'Расскажите, о каком отдыхе мечтаете. Остальное сделаем мы',
  bayT: 'Какую бухту выбрать', bayP: 'Чем отличаются и кому подойдут', popT: 'Куда съездить', pop: ['e2', 'e4', 'e21', 'e1', 'e20', 'e9', 'e22', 'e23'],
  whyT: 'Почему отдых на Хайнане лучше забронировать у нас',
  why: [
    { t: 'Свой гид на острове', p: 'Экскурсии проводит гид нашего агентства, а не случайный подрядчик.' },
    { t: 'Поддержка 24/7', p: 'Мы на связи в любое время дня и ночи, без выходных и праздников.' },
    { t: 'Экскурсии без предоплаты', p: 'Оплата на месте в юанях.' },
    { t: 'Только Китай', p: 'Наша специализация — Китай. Подписывайтесь на наш Telegram-канал.' },
  ],
  teamT: 'Мы и наша команда онлайн', rvT: 'Ваши отзывы', safeT: '«8 дорог неба» — это безопасно',
};
// Тексты кнопок связи. Пустое поле в админке возвращает текст отсюда.
const BTN = { tourWa: 'Отправить в WhatsApp', tourTg: 'Отправить в Telegram', exc: 'Забронировать', excBot: 'Заявка через бота', excDay: 'Заказывайте экскурсию не позднее чем за сутки до желаемой даты.', healWa: 'Написать в WhatsApp', healTg: 'Написать в Telegram', comboWa: 'Написать в WhatsApp', comboTg: 'Написать в Telegram' };
const TOUR = { t: 'Туры на Хайнань', text: '<p>Подбираем туры на Хайнань, в курортный город Санья, с вылетом из Казахстана. Хайнань — наше главное направление, на острове работает свой гид агентства. Заполните форму выше и отправьте заявку: подберём бухту, отель и даты под ваши пожелания.</p>'
  + '<p><strong>Какие бывают туры:</strong><br>· Санья: отдых у моря в одной из бухт<br>· Комби-тур Санья: несколько бухт и отелей за одну поездку<br>· Санья + Хайкоу: 2 дня и 1 ночь в столице острова<br>· Санья + Чунцин: 3 дня и 2 ночи в городе на холмах</p>'
  + '<p><strong>Что вы получаете:</strong><br>· Помощь в выборе бухты: у каждой свой характер, пляж и отели<br>· Экскурсии в Санья без предоплаты, оплата на месте в юанях<br>· Связь с нами в любое время, без выходных<br>· Памятку туриста: приложения, оплата, такси, документы</p>' };
const obj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const list = (v) => (Array.isArray(v) ? v.filter(obj) : []);
const ok = (i) => obj(i) && typeof i.u === 'string' && !!i.u;

function look(c) {
  if (!obj(c)) return c;
  list(c.excursions).forEach((e) => {
    if (!ok(e.img)) {
      const d = EXC[e.id], ph = (Array.isArray(e.photos) ? e.photos : []).filter(Boolean), u = ph.includes(e.cover) ? e.cover : ph[0];
      if (d) e.img = pic(...d); else if (u) e.img = { u, s: '', h: '', f: (obj(e.focus) && e.focus[u]) || [50, 50], c: 0 }; else delete e.img;
    }
    if (!obj(e.kid)) { const k = KIDS.find((x) => x[0].test(String(e.n || ''))); e.kid = { f: k ? k[1] : 0, t: k ? k[2] : 0, age: (k && k[3]) || '' }; }
    if (!e.short && e.id === 'e3') e.short = 'Наньшань + Небесные Гроты';
    if (!e.short && e.id === 'e10') e.short = 'Тропический парк Байхуа';
    list(e.variants).forEach((v) => { if (typeof v.unit !== 'number') v.unit = /обзорная/i.test(String(e.n)) && +v.price ? 2 : v.perBoat ? 1 : 0; });
  });
  list(c.bays).forEach((b) => { const d = BAYS[String(b.n || '').trim()]; if (!ok(b.img)) b.img = pic(d ? d[0] : 'bay', 50, 50, B); if (typeof b.cap !== 'string') b.cap = d ? d[1] : ''; });
  list(c.combo).forEach((b) => { const d = COMBO.find((x) => x[0].test(String(b.n || ''))); if (!ok(b.img)) b.img = pic(d ? d[1] : 'combo'); if (typeof b.cap !== 'string') b.cap = d ? d[2] : ''; });
  if (obj(c.heal) && !ok(c.heal.img)) c.heal.img = pic('heal', 50, 50, B);
  if (obj(c.heal) && !String(c.heal.cap || '').trim()) c.heal.cap = 'Традиционная китайская медицина';
  // чекап: пустое поле возвращает текст из lib/med.js, подпись к фото можно убрать совсем
  const m = (c.med = obj(c.med) ? c.med : {});
  Object.keys(MED).forEach((k) => {
    if (k === 'img') { if (!ok(m.img)) m.img = JSON.parse(JSON.stringify(MED.img)); return; }
    if (typeof m[k] !== 'string' || (k !== 'note' && !m[k].replace(/<[^>]*>|&nbsp;/g, '').trim())) m[k] = MED[k];
  });
  if (!Array.isArray(c.filters)) c.filters = FILTERS.map(([n, ids]) => ({ n, ids: ids.split(' ') }));
  c.btn = obj(c.btn) ? c.btn : {};
  Object.keys(BTN).forEach((k) => { if (typeof c.btn[k] !== 'string' || !c.btn[k].trim()) c.btn[k] = BTN[k]; });
  c.tour = obj(c.tour) ? c.tour : {};
  Object.keys(TOUR).forEach((k) => { if (typeof c.tour[k] !== 'string') c.tour[k] = TOUR[k]; });
  if (!c.tour.t.trim()) c.tour.t = TOUR.t;
  const h = (c.home = obj(c.home) ? c.home : {});
  Object.keys(HOME).forEach((k) => { if (typeof h[k] !== typeof HOME[k] || Array.isArray(h[k]) !== Array.isArray(HOME[k])) h[k] = JSON.parse(JSON.stringify(HOME[k])); });
  if (!ok(h.hero)) h.hero = pic('hero-sanyabay', 25, 50, B);
  if (!ok(h.bay)) h.bay = pic('choose', 50, 50, B);
  return c;
}

// Проверка того, что прислала админка
function cleanLook(src, o, { str, arr, url, html }) {
  const pct = (n) => Math.max(0, Math.min(100, Math.round(Number(n) || 0)));
  const cm = (n) => Math.max(0, Math.min(250, Math.round(Number(n) || 0)));
  const img = (i) => { if (!obj(i) || !url(i.u)) return undefined; const f = arr(i.f); return { u: url(i.u), s: url(i.s), h: url(i.h), f: f.length === 2 ? [pct(f[0]), pct(f[1])] : [50, 50], c: i.c ? 1 : 0 }; };
  const S = (k) => arr(src[k]);
  o.excursions.forEach((e, i) => {
    const x = S('excursions')[i] || {}, k = obj(x.kid) ? x.kid : null;
    e.img = img(x.img);
    if (k) e.kid = { f: cm(k.f), t: cm(k.t), age: str(k.age, 80) };
    e.variants.forEach((v, j) => { const u = Number((arr(x.variants)[j] || {}).unit); v.unit = [0, 1, 2, 3].includes(u) ? u : v.perBoat ? 1 : 0; v.perBoat = v.unit > 0; });
  });
  ['bays', 'combo', 'cruises'].forEach((key) => (o[key] || []).forEach((b, i) => { const x = S(key)[i] || {}; b.img = img(x.img); if (typeof x.cap === 'string') b.cap = str(x.cap, 120); }));
  o.heal.img = img((src.heal || {}).img);
  o.heal.cap = str((src.heal || {}).cap, 120);
  if (obj(src.med)) { o.med = { img: img(src.med.img) }; Object.keys(MED).forEach((k) => { if (k !== 'img') o.med[k] = /^(n|cap|note|menCap|womenCap)$/.test(k) ? str(src.med[k], 120).trim() : html(src.med[k]); }); }
  const id = (v) => str(v, 30);
  if (Array.isArray(src.filters)) o.filters = src.filters.filter(obj).slice(0, 20).map((f) => ({ n: str(f.n, 40), ids: arr(f.ids).slice(0, 150).map(id).filter(Boolean) }));
  if (obj(src.btn)) { o.btn = {}; Object.keys(BTN).forEach((k) => { o.btn[k] = str(src.btn[k], { exc: 20, excBot: 24, excDay: 160 }[k] || 34).trim(); }); }
  if (obj(src.tour)) o.tour = { t: str(src.tour.t, 60).trim(), text: html(src.tour.text) };
  // коды подтверждения для поисковиков: можно вставить и код, и весь тег целиком
  const ver = (src.settings || {}).verify, code = (v) => { v = str(v, 500).trim(); const m = /content\s*=\s*["']?([\w-]+)/i.exec(v); return (m ? m[1] : v).replace(/[^\w-]/g, '').slice(0, 100); };
  if (obj(ver)) o.settings.verify = { g: code(ver.g), y: code(ver.y), b: code(ver.b) };
  if (obj(src.home)) {
    const h = src.home, r = (o.home = {});
    Object.keys(HOME).forEach((k) => { if (typeof HOME[k] === 'string' && typeof h[k] === 'string') r[k] = str(h[k], 300); });
    if (Array.isArray(h.pop)) r.pop = h.pop.slice(0, 30).map(id).filter(Boolean);
    if (Array.isArray(h.why)) r.why = h.why.filter(obj).slice(0, 12).map((x) => ({ t: str(x.t, 120), p: str(x.p, 600) }));
    r.hero = img(h.hero); r.bay = img(h.bay);
  }
  return o;
}
module.exports = { look, cleanLook };
