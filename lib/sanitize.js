// Очистка HTML из редактора: оставляем только безопасные теги, атрибуты и стили. Без внешних библиотек.
const ALLOWED = {
  p: [], br: [], hr: [], strong: [], b: [], em: [], i: [], u: [], s: [], sub: [], sup: [], ul: [], ol: [], li: [],
  blockquote: [], h2: [], h3: [], h4: [], div: [], span: [], a: ['href'], img: ['src', 'alt'],
  table: [], thead: [], tbody: [], tfoot: [], tr: [], th: ['colspan', 'rowspan'], td: ['colspan', 'rowspan'],
};
const VOID = new Set(['br', 'hr', 'img']);
const NO_STYLE = new Set(['br', 'hr', 'img']);
const DROP = new Set(['script', 'style', 'iframe', 'object', 'embed', 'noscript', 'template', 'svg', 'math', 'textarea', 'select', 'option', 'head', 'title', 'form', 'button', 'frame', 'frameset', 'applet']);
const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", colon: ':', tab: '\t', newline: '\n', nbsp: '\u00a0', lpar: '(', rpar: ')', sol: '/', bsol: '\\', semi: ';', equals: '=', comma: ',', period: '.' };

function decode(s) {
  return String(s).replace(/&(?:#x([0-9a-f]+)|#(\d+)|([a-z][a-z0-9]*));?/gi, (m, hx, dc, nm) => {
    try {
      if (hx) return String.fromCodePoint(parseInt(hx, 16));
      if (dc) return String.fromCodePoint(parseInt(dc, 10));
    } catch (e) { return ''; }
    const v = NAMED[nm.toLowerCase()];
    return v === undefined ? m : v;
  });
}
const escAttr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escText = (s) => s.replace(/&(?!(?:#\d+|#x[0-9a-f]+|[a-z][a-z0-9]+);)/gi, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function safeUrl(v, kind) {
  v = decode(v).replace(/[\u0000-\u0020\u007f-\u009f\u200b-\u200f\u2028\u2029\ufeff]/g, '');
  if (!v) return '';
  if (/^https?:/i.test(v)) return v;
  if (kind === 'a' && /^(mailto:|tel:)/i.test(v)) return v;
  if (/^[\/#]/.test(v) && !/^\/[\/\\]/.test(v) && !/^\/\\/.test(v)) return v;
  return '';
}
function cleanStyle(v) {
  const out = [];
  decode(v).split(';').forEach((d) => {
    const i = d.indexOf(':'); if (i < 0) return;
    const p = d.slice(0, i).trim().toLowerCase(), val = d.slice(i + 1).trim().toLowerCase();
    let m;
    if (p === 'font-size' && (m = /^(\d+(?:\.\d+)?)px$/.exec(val)) && +m[1] >= 8 && +m[1] <= 72) out.push('font-size:' + m[1] + 'px');
    else if (p === 'text-align' && /^(left|right|center|justify)$/.test(val)) out.push('text-align:' + val);
    else if (p === 'color' && /^(#[0-9a-f]{3}|#[0-9a-f]{6}|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\))$/.test(val)) out.push('color:' + val);
    else if (p === 'font-weight' && /^(bold|normal|[1-9]00)$/.test(val)) out.push('font-weight:' + val);
    else if (p === 'font-style' && /^(italic|normal)$/.test(val)) out.push('font-style:' + val);
    else if ((p === 'text-decoration' || p === 'text-decoration-line') && /^(underline|line-through|none)$/.test(val)) out.push('text-decoration:' + val);
  });
  return out.join(';');
}
function attrs(raw) {
  const res = {};
  const re = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m;
  while ((m = re.exec(raw))) { const k = m[1].toLowerCase(); if (!(k in res)) res[k] = m[2] !== undefined ? m[2] : m[3] !== undefined ? m[3] : m[4] !== undefined ? m[4] : ''; }
  return res;
}

function sanitize(html) {
  html = String(html || '');
  let i = 0, out = '';
  const stack = [];
  const TAG = /^<(\/?)([a-zA-Z][a-zA-Z0-9-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/;
  while (i < html.length) {
    if (html[i] !== '<') {
      let j = html.indexOf('<', i); if (j < 0) j = html.length;
      out += escText(html.slice(i, j)); i = j; continue;
    }
    if (html.startsWith('<!--', i)) { const e = html.indexOf('-->', i + 4); i = e < 0 ? html.length : e + 3; continue; }
    const m = TAG.exec(html.slice(i, i + 4000));
    if (!m) { out += '&lt;'; i += 1; continue; }
    i += m[0].length;
    const closing = m[1] === '/', name = m[2].toLowerCase();
    if (DROP.has(name)) {
      if (!closing) { const re = new RegExp('</' + name + '\\b[^>]*>', 'i'); const rest = html.slice(i); const f = re.exec(rest); i = f ? i + f.index + f[0].length : html.length; }
      continue;
    }
    if (!(name in ALLOWED)) continue;
    if (closing) {
      const k = stack.lastIndexOf(name);
      if (k >= 0) { while (stack.length > k) out += '</' + stack.pop() + '>'; }
      continue;
    }
    const a = attrs(m[3]); let s = '<' + name;
    ALLOWED[name].forEach((k) => {
      if (!(k in a)) return;
      if (k === 'href') { const u = safeUrl(a[k], 'a'); if (u) { s += ' href="' + escAttr(u) + '"'; if (/^https?:/i.test(u)) s += ' target="_blank" rel="noopener noreferrer"'; } }
      else if (k === 'src') { const u = safeUrl(a[k], 'img'); if (u) s += ' src="' + escAttr(u) + '"'; }
      else if (k === 'colspan' || k === 'rowspan') { const n = parseInt(decode(a[k]), 10); if (n >= 1 && n <= 20) s += ' ' + k + '="' + n + '"'; }
      else if (k === 'alt') s += ' alt="' + escAttr(decode(a[k]).slice(0, 200)) + '"';
    });
    if (name === 'img' && !/ src=/.test(s)) continue;
    if (!NO_STYLE.has(name) && 'style' in a) { const st = cleanStyle(a.style); if (st) s += ' style="' + escAttr(st) + '"'; }
    out += s + '>';
    if (!VOID.has(name)) stack.push(name);
  }
  while (stack.length) out += '</' + stack.pop() + '>';
  return out;
}
// Обычный текст (без тегов) превращаем в абзацы; текст с тегами оставляем как есть
function toHtml(s) {
  s = String(s || '');
  if (/<\/?[a-z!][^>]*>/i.test(s)) return s;
  return s.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)
    .map((p) => '<p>' + p.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>') + '</p>').join('');
}
module.exports = { sanitize, toHtml };
