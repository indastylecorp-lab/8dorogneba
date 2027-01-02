// Страницы для поисковиков: адреса, заголовки, описания и текст каждой страницы собираются из данных админки.
const imp = require('../import/descriptions.json');
const { MED } = require('./med');
const SITE = (process.env.SITE_URL || 'https://www.8dorog.kz').replace(/\/+$/, '');
const INDEXNOW_KEY = 'a9d4c879b3ae0eb9aaf8abc73aa782f4'; // не секрет: по этому ключу поисковики сверяют файл на сайте
const BRAND = '8 дорог неба';
const on = (a) => (Array.isArray(a) ? a : []).filter((x) => x && x.active !== false);
const low = (t) => String(t || '').toLowerCase().replace(/ё/g, 'е');
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const ENT = { '&nbsp;': ' ', '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" };
const plain = (h) => String(h || '').replace(/<(br|\/p|\/li|\/h\d|\/div)[^>]*>/gi, ' ').replace(/<[^>]*>/g, '').replace(/&(nbsp|amp|lt|gt|quot|#39);/g, (m) => ENT[m]).replace(/\s+/g, ' ').trim();
const cut = (t, n = 155) => { if (t.length <= n) return t; const s = t.slice(0, n + 1); return s.slice(0, s.lastIndexOf(' ')).replace(/[\s,;:—–-]+$/, '') + '…'; };
const DAYS = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];

// Данные для страницы: только то, что нужно показать
function norm(c) {
  const from = (n) => (imp.items || []).find((it) => !(it.exclude || []).some((x) => low(n).includes(x)) && (it.match || []).some((g) => g.every((x) => low(n).includes(x))));
  const item = (b) => ({ n: String(b.n || ''), t: b.text || '' });
  const pic = (b) => Object.assign(item(b), { cap: b.cap || '', img: b.img }, b.dates ? { dates: b.dates } : {});
  const cities = on(c.cities).map((x) => ({ n: x.n, mode: x.mode, days: x.days || [], nights: x.nights || [], extra: x.extra || [], blocked: x.blocked || [] }));
  const fly = cities.map((x) => '· ' + esc(x.n) + ': ' + (x.mode === 'request' ? 'по запросу' : x.days.map((d) => DAYS[d]).join(', ') || 'по запросу')).join('<br>');
  const tour = c.tour || {};
  return {
    contacts: c.contacts || {}, legal: c.legal || {}, social: on(c.social).filter((x) => /^https:\/\//.test(x.url || '')).map((x) => ({ k: x.k, n: x.n, url: x.url })),
    team: (c.team || []).map((m) => [m.name || '?', m.role || '', m.photo || '']), reviews: on(c.reviews).filter((x) => plain(x.text)).map((x) => ({ n: x.n, srcName: x.srcName, text: x.text })),
    tours: (c.tours || []).filter(Boolean), cities, tour: { t: tour.t || 'Подбор тура', text: (tour.text || '') + (plain(tour.text) && fly ? '<p><strong>Города и дни вылета:</strong><br>' + fly + '</p>' : '') },
    bays: on(c.bays).filter((b) => !/^(санья сити|яджоу)$/i.test(String(b.n || '').trim())).map(pic), combo: on(c.combo).map(pic), cruises: on(c.cruises).map(pic),
    apps: on(c.apps).map(item), info: on(c.info).map(item), heal: (c.heal && c.heal.text) || '', healImg: c.heal && c.heal.img, healCap: (c.heal && c.heal.cap) || 'Традиционная китайская медицина', med: Object.assign({}, MED, c.med || {}),
    home: c.home || {}, btn: c.btn || {}, filters: (c.filters || []).filter((f) => f && f.n),
    exc: on(c.excursions).map((e) => ({ id: String(e.id).replace(/[^\w]/g, ''), n: String(e.n || ''), s: e.short || String(e.n || '').replace(/\s*\([^)]*\)/g, '').trim(), d: plain(e.desc) ? e.desc : (from(e.n) || {}).desc || '', img: e.img, kid: e.kid || {}, v: (e.variants || []).map((v) => [v.n, +v.price || 0, v.unit || 0]) })).filter((e) => e.v.length),
  };
}

// Адреса. Известным экскурсиям они заданы раз и навсегда: переименование в админке адрес не меняет.
const SLUG = { e1: 'romanticheskiy-park', e2: 'nanshan', e3: 'nanshan-nebesnye-groty', e4: 'ostrov-obezyan', e5: 'istochniki-nantyan', e6: 'istochniki-hilton', e7: 'ostrov-obezyan-i-istochniki', e8: 'yanoda', e9: 'park-yalunvan', e10: 'park-baihua', e11: 'park-fuli', e12: 'morskaya-rybalka', e13: 'rybalka-na-ozere', e14: 'derevnya-li-i-myao', e15: 'akvapark-atlantis', e16: 'okeanarium-atlantis', e17: 'akvapark-i-okeanarium-atlantis', e18: 'zoopark-safari', e19: 'safari-i-vulkan', e20: 'park-feniks', e21: 'yahta', e22: 'vechernyaya-progulka-na-yahte', e23: 'rafting', e25: 'obzornaya' };
const TR = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya' };
const slug = (t) => String(t).toLowerCase().replace(/[а-яё]/g, (x) => TR[x]).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '') || 'str';
const PER = ['', ' за лодку', ' за машину', ' за группу'];
const price = (v) => (v[1] ? v[1] + ' ¥' + (PER[v[2]] || '') : 'бесплатно');

function pages(c) {
  const D = norm(c), out = [], used = new Set();
  const put = (key, path, title, desc, h1, html, o = {}) => {
    let p = path, i = 2; while (used.has(p)) p = path + '-' + i++; used.add(p);
    out.push(Object.assign({ key, path: p, title: title + ' | ' + BRAND, desc: cut(plain(desc)), h1, html }, o)); return p;
  };
  const list = (a) => '<ul>' + a.map(([p, t, s]) => `<li><a href="${p}">${esc(t)}</a>${s ? ' ' + esc(s) : ''}</li>`).join('') + '</ul>';
  const org = D.cities.filter((x) => x.mode !== 'request').map((x) => x.n).join(', ');
  const rows = [], bays = [], combos = [], ships = [], memo = { apps: [], info: [] };
  const X = '/ekskursii', B = '/buhty', K = '/kombinirovannye-tury', V = '/kruizy', M = '/pamyatka', H = '/lechenie';
  const sub = [];
  const keep = (fn) => sub.push(fn);
  D.exc.forEach((e) => keep(() => {
    const m = Math.min(...e.v.map((v) => v[1])), from = (e.v.length > 1 ? 'от ' : '') + m + ' ¥' + (e.v[0][2] ? PER[e.v[0][2]] : '');
    const p = put('trip-' + e.id, X + '/' + (SLUG[e.id] || slug(e.s)), `${e.s}: экскурсия в Санья, Хайнань${m ? ', цена ' + from : ''}`, `${e.s}, Хайнань: ${m ? 'цена ' + from : 'есть бесплатный вариант'}, оплата на месте. ${plain(e.d)}`, e.s,
      `${e.d}<h2>Цена</h2><ul>${e.v.map((v) => `<li>${esc(e.v.length > 1 ? v[0] + ': ' : '')}${price(v)}</li>`).join('')}</ul><p>Оплата на месте, без предоплаты.</p>`, { up: ['Экскурсии', X], img: e.img, exc: e });
    rows.push([p, e.s, m ? from : 'есть бесплатный вариант']);
  }));
  D.bays.forEach((b, i) => keep(() => bays.push([put('bay-' + i, B + '/' + slug(b.n), `Бухта ${b.n}, Санья, Хайнань${b.cap ? ': ' + b.cap[0].toLowerCase() + b.cap.slice(1) : ''}`, b.t, b.n, b.t, { up: ['Бухты Санья', B], img: b.img }), b.n, b.cap])));
  D.combo.forEach((b, i) => keep(() => combos.push([put('combo-' + i, K + '/' + slug(b.n), `${b.n}: комбинированный тур на Хайнань`, b.t, b.n, b.t, { up: ['Комбинированные туры', K], img: b.img }), b.n, b.cap])));
  D.cruises.forEach((b, i) => keep(() => ships.push([put('cruise-' + i, V + '/' + slug(b.n), `${/круиз/i.test(b.n) ? '' : 'Круиз '}${b.n}${b.cap ? ': ' + b.cap.replace(/\u00a0/g, ' ') : ''}`, b.t, b.n, b.t, { up: ['Круизы', V], img: b.img }), b.n, b.cap])));
  [['apps', 'prilozheniya', 'приложения для поездки в Китай'], ['info', 'o-strane', 'памятка туристу, Китай']].forEach(([k, s, t]) => D[k].forEach((b, i) => keep(() => memo[k].push([put(`memo-${k}-${i}`, `${M}/${s}/${slug(b.n)}`, `${b.n}: ${t}`, b.t, b.n, b.t, { up: ['Памятка туриста', k === 'info' ? M + '/' + s : M] }), b.n]))));
  sub.forEach((f) => f());
  const min = Math.min(...D.exc.map((e) => Math.min(...e.v.map((v) => v[1] || 1e9))));
  const heads = [
    ['home', '/', 'Туры на Хайнань, экскурсии и лечение в Санья из Казахстана', `Туры на Хайнань из Казахстана (${org}), экскурсии в Санья с русскоговорящим гидом без предоплаты, помощь в выборе клиники. Агентство «8 дорог неба».`, '', '', {}],
    ['tour', '/tury-hainan', 'Туры на Хайнань, туры в Санья из Казахстана: подбор тура', `Туры на Хайнань, в Санья. Вылеты: ${org}. Поможем выбрать бухту, отель и даты, отправьте заявку в WhatsApp или Telegram.`, D.tour.t, D.tour.text, {}],
    ['trips', X, `Экскурсии на Хайнане, экскурсии в Санья: цены от ${min} ¥, русскоговорящий гид`, `Экскурсии в Санья и по острову Хайнань, программ: ${D.exc.length}. Цены в юанях, русскоговорящий гид, без предоплаты, оплата на месте.`, 'Экскурсии', '<p>Экскурсии в Санья и по острову Хайнань. Оплата на месте, без предоплаты.</p>' + list(rows), {}],
    ['bays', B, 'Бухты Санья, Хайнань: какую выбрать для отдыха', `Какую бухту выбрать на Хайнане: ${D.bays.map((b) => b.n).join(', ')}. Чем отличаются, пляж, отели, кухня и дорога.`, 'Бухты Санья', list(bays), {}],
    ['combo', K, 'Комбинированные туры на Хайнань: Санья, Хайкоу, Чунцин', 'Комбинированные туры на Хайнань: несколько бухт и отелей Санья, Санья + Хайкоу, Санья + Чунцин. Круизы по Китаю. Программа по дням.', 'Комби-туры и круизы', list(combos) + (ships.length ? `<h2><a href="${V}">Круизы</a></h2>` + list(ships) : ''), {}],
    ...(ships.length ? [['cruise', V, 'Круизы по Китаю: маршруты, даты и программа', `Круизы по Китаю: ${D.cruises.map((b) => b.n).join(', ')}. Программа по дням, теплоход, даты заездов. Цена по запросу в WhatsApp или Telegram.`, 'Круизы', list(ships), { up: ['Комби-туры и круизы', K] }]] : []),
    ['heal', H, 'Лечение на Хайнане: лечение в Санья и чекап в Лэчэне', 'Лечение на Хайнане: традиционная китайская медицина в Санья и чекап в больнице медицинской зоны Боао Лэчэн. Помощь в подборе и записи.', 'Лечение на Хайнане', list([[H + '/sanya', 'Лечение в Санья', D.healCap], [H + '/chekap-lechen', D.med.n, [D.med.sub, D.med.cap].filter(Boolean).join(' ')]]), { img: D.healImg }],
    ['heal-sanya', H + '/sanya', 'Лечение в Санья, китайская медицина: как выбрать клинику', 'Лечение в Санья, Хайнань: какие клиники обходить стороной, какие лицензии проверить у клиники и врача. Помощь в подборе клиники.', 'Лечение в Санья', D.heal, { img: D.healImg, up: ['Лечение на Хайнане', H] }],
    ['heal-check', H + '/chekap-lechen', 'Чекап на Хайнане, Боао Лэчэн: углублённое медицинское обследование', 'Чекап в медицинской зоне Боао Лэчэн, Хайнань: анализы, УЗИ, КТ, онкомаркеры. Мужская и женская программы, запись, переводчик и поездка.', D.med.n, D.med.check + '<h2>Мужская программа</h2>' + D.med.men + '<h2>Женская программа</h2>' + D.med.women + D.med.cost + '<h2>Как всё проходит</h2>' + D.med.how + D.med.prep + '<h2>О Лэчэне</h2>' + D.med.about, { img: D.med.img, up: ['Лечение на Хайнане', H] }],
    ['memo', M, 'Памятка туриста: поездка на Хайнань, Китай', 'Памятка туристу перед поездкой на Хайнань: приложения для Китая, связь, оплата, такси, карты и переводчики.', 'Памятка туриста', list(memo.apps) + `<p><a href="${M}/o-strane">О стране</a></p>`, {}],
    ['memo-info', M + '/o-strane', 'Китай, Хайнань: въезд, документы, деньги, таможня', 'Что знать перед поездкой в Китай: въезд и документы, багаж, отель, деньги, таможня, транспорт, здоровье и правила.', 'О стране', list(memo.info), { up: ['Памятка туриста', M] }],
  ];
  const deep = out.splice(0); used.clear();
  heads.forEach((h) => put(...h));
  out.push(...deep);
  return { D, list: out };
}

const abs = (u) => (/^https:/.test(u) ? u : SITE + u);
const photo = (i) => (!i || !i.u ? SITE + '/assets/og/hero.jpg' : /^\/assets\/new\/([\w-]+)\.webp$/.test(i.u) ? SITE + i.u.replace('/assets/new/', '/assets/og/').replace(/webp$/, 'jpg') : abs(i.u));

function ld(D, p) {
  const id = SITE + '/#agency', g = [{
    '@type': 'TravelAgency', '@id': id, name: BRAND, url: SITE + '/', logo: SITE + '/assets/og/logo.png', image: photo(D.home.hero), telephone: D.contacts.whatsapp ? '+' + D.contacts.whatsapp : undefined,
    description: 'Туры на Хайнань, экскурсии в Санья, помощь в выборе клиники для лечения на Хайнане.', address: D.legal.address ? { '@type': 'PostalAddress', addressCountry: 'KZ', streetAddress: D.legal.address } : undefined,
    areaServed: 'KZ', sameAs: D.social.length ? D.social.map((x) => x.url) : ['https://www.instagram.com/8dorog.travel', 'https://www.tiktok.com/@8dorog.travel'],
  }];
  if (p.key === 'home') g.push({ '@type': 'WebSite', name: BRAND, url: SITE + '/', inLanguage: 'ru', publisher: { '@id': id } });
  else g.push({ '@type': 'BreadcrumbList', itemListElement: [['Главная', '/'], ...(p.up ? [p.up] : []), [p.h1, p.path]].map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: SITE + u })) });
  if (p.exc) g.push({ '@type': 'TouristTrip', name: p.h1, description: p.desc, url: SITE + p.path, image: photo(p.img), provider: { '@id': id }, offers: p.exc.v.map((v) => ({ '@type': 'Offer', name: v[0], price: v[1], priceCurrency: 'CNY' })) });
  return { '@context': 'https://schema.org', '@graph': g };
}
const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, ' ');

// Готовая страница: шаблон + заголовки + текст, который видят и поисковики, и телефон без JavaScript
function render(tpl, c, path, extra) {
  const { D, list } = pages(c);
  Object.assign(D, extra);
  let p = list.find((x) => x.path === path), status = 200;
  if (!p) { status = 404; p = list.find((x) => x.path === '/' + path.split('/')[1]) || list[0]; }
  const v = (c.settings && c.settings.verify) || {}, img = photo(p.img || (p.key === 'home' ? D.home.hero : null)), url = SITE + p.path;
  const head = [`<title>${esc(p.title)}</title>`, `<meta name="description" content="${esc(p.desc)}">`, status === 404 ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${esc(url)}">`,
    v.g ? `<meta name="google-site-verification" content="${esc(v.g)}">` : '', v.y ? `<meta name="yandex-verification" content="${esc(v.y)}">` : '', v.b ? `<meta name="msvalidate.01" content="${esc(v.b)}">` : '',
    '<meta property="og:type" content="website"><meta property="og:locale" content="ru_RU">', `<meta property="og:site_name" content="${BRAND}">`, `<meta property="og:title" content="${esc(p.title.replace(' | ' + BRAND, ''))}">`,
    `<meta property="og:description" content="${esc(p.desc)}">`, `<meta property="og:url" content="${esc(url)}">`, `<meta property="og:image" content="${esc(img)}">`, '<meta name="twitter:card" content="summary_large_image">',
    `<script type="application/ld+json">${json(ld(D, p))}</script>`].filter(Boolean).join('\n');
  const U = {}, T = {}; list.forEach((x) => { U[x.key] = x.path; T[x.key] = x.title; });
  const home = p.key === 'home';
  const body = home ? '' : `<div class="pg flat"><h1>${esc(p.h1)}</h1>${p.img && p.img.u ? `<img src="${esc(p.img.u)}" alt="${esc(p.h1)}, Хайнань" style="width:100%;border-radius:24px">` : ''}<div class="tx">${p.html}</div>${p.up ? `<p><a href="${p.up[1]}">${esc(p.up[0])}</a></p>` : ''}</div>`;
  const pop = home ? D.exc.map((e) => `<a class="tile" href="${U['trip-' + e.id]}"><span>${esc(e.s)}</span></a>`).join('') : '';
  const html = tpl.replace('<!--HEAD-->', () => head).replace('<!--PAGE-->', () => body).replace('<!--POP-->', () => pop)
    .replace('<!--DATA-->', () => `<script id="data" type="application/json">${json({ D, U, T })}</script>`)
    .replace(/href="#([\w-]+)"/g, (m, k) => (U[k] ? `href="${U[k]}"` : m)).replace('id="s-home"', home ? 'id="s-home"' : 'id="s-home" hidden').replace('id="s-page" hidden', home ? 'id="s-page" hidden' : 'id="s-page"');
  return { status, html };
}

const sitemap = (c) => '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + pages(c).list.map((p) => `<url><loc>${esc(SITE + p.path)}</loc></url>`).join('\n') + '\n</urlset>\n';

// Сообщить Яндексу, Bing и другим участникам IndexNow, какие страницы изменились. Ошибка никогда не мешает сохранению.
async function ping(before, after) {
  try {
    if (!after || !after.settings || after.settings.noindex !== false || process.env.STORE_DRIVER === 'fs') return 0;
    const sig = (c) => new Map(pages(c).list.map((p) => [SITE + p.path, p.title + p.desc + p.html]));
    const a = before && before.settings && before.settings.noindex === false ? sig(before) : new Map(), b = sig(after);
    const urlList = [...new Set([...a.keys(), ...b.keys()])].filter((u) => a.get(u) !== b.get(u));
    if (!urlList.length) return 0;
    await fetch('https://api.indexnow.org/indexnow', { method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: JSON.stringify({ host: new URL(SITE).host, key: INDEXNOW_KEY, keyLocation: `${SITE}/${INDEXNOW_KEY}.txt`, urlList }), signal: AbortSignal.timeout(4000) });
    return urlList.length;
  } catch (e) { return 0; }
}
module.exports = { SITE, pages, render, sitemap, ping };
