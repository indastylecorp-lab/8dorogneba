// Хранилище: Supabase (если заданы SUPABASE_URL и SUPABASE_SERVICE_KEY), иначе Vercel Blob (запасной вариант). Для локальной проверки (STORE_DRIVER=fs) — обычные файлы в папке .devdata.
const fs = require('fs');
const path = require('path');
const FS = process.env.STORE_DRIVER === 'fs';
const DIR = process.env.STORE_DIR || path.join(process.cwd(), '.devdata');


// ---------- Supabase (REST, без библиотек) ----------
const SB_URL = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const SB_KEY = process.env.SUPABASE_SERVICE_KEY || '';
const SB = !FS && !!(SB_URL && SB_KEY);
// новые ключи вида sb_secret_… передаются только в apikey, старые (JWT) ещё и в Authorization
const sbHead = (extra) => Object.assign({ apikey: SB_KEY }, /^sb_/.test(SB_KEY) ? {} : { Authorization: 'Bearer ' + SB_KEY }, extra || {});
async function sbCall(url, init) {
  const r = await fetch(url, init);
  if (!r.ok) { const t = await r.text().catch(() => ''); throw new Error('Supabase ' + r.status + ' ' + t.slice(0, 200)); }
  return r;
}
async function sbRead(p) {
  const r = await sbCall(SB_URL + '/rest/v1/kv?select=value&path=eq.' + encodeURIComponent(p), { headers: sbHead(), cache: 'no-store' });
  const rows = await r.json();
  return rows.length ? rows[0].value : null;
}
async function sbWrite(p, obj) {
  await sbCall(SB_URL + '/rest/v1/kv?on_conflict=path', { method: 'POST', headers: sbHead({ 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' }), body: JSON.stringify({ path: p, value: obj, updated_at: new Date().toISOString() }) });
}
async function sbList(prefix) {
  const r = await sbCall(SB_URL + '/rest/v1/kv?select=path&path=like.' + encodeURIComponent(prefix.replace(/[*%_]/g, '') + '*') + '&limit=1000', { headers: sbHead(), cache: 'no-store' });
  return (await r.json()).map((x) => x.path);
}
async function sbRemove(p) {
  await sbCall(SB_URL + '/rest/v1/kv?path=eq.' + encodeURIComponent(p), { method: 'DELETE', headers: sbHead() });
}
async function sbImage(name, buf, type) {
  await sbCall(SB_URL + '/storage/v1/object/img/' + encodeURIComponent(name), { method: 'POST', headers: sbHead({ 'Content-Type': type, 'Cache-Control': 'max-age=31536000' }), body: buf });
  return SB_URL + '/storage/v1/object/public/img/' + encodeURIComponent(name);
}

async function findBlob(p) {
  const { list } = require('@vercel/blob');
  const r = await list({ prefix: p, limit: 10 });
  return r.blobs.find((b) => b.pathname === p) || null;
}

// Лимит Vercel Blob на бесплатном тарифе: 2000 «расширенных» операций в месяц (list, put, del).
// Поэтому чтение идёт по прямой ссылке (без list), а результат запоминается в памяти на минуту.
const MEM = new Map();
const MEM_TTL = 60 * 1000;

function directUrl(p) {
  const m = /^vercel_blob_rw_([a-z0-9]+)_/i.exec(process.env.BLOB_READ_WRITE_TOKEN || '');
  return m ? 'https://' + m[1].toLowerCase() + '.public.blob.vercel-storage.com/' + p : null;
}

async function fetchBlobJSON(p) {
  const d = directUrl(p);
  if (d) {
    try {
      const r = await fetch(d + '?t=' + Date.now(), { cache: 'no-store' });
      if (r.ok) return await r.json();
    } catch (e) {}
  }
  // запасной путь, если прямая ссылка не сработала или файла ещё нет
  const b = await findBlob(p);
  if (!b) return null;
  const r = await fetch(b.url + '?t=' + new Date(b.uploadedAt).getTime(), { cache: 'no-store' });
  return r.ok ? r.json() : null;
}

async function readJSON(p, opts) {
  if (FS) {
    try { return JSON.parse(fs.readFileSync(path.join(DIR, p), 'utf8')); } catch (e) { return null; }
  }
  const fresh = opts && opts.fresh;
  const hit = MEM.get(p);
  if (!fresh && hit && Date.now() - hit.t < MEM_TTL) return JSON.parse(hit.v);
  const v = SB ? await sbRead(p) : await fetchBlobJSON(p);
  MEM.set(p, { t: Date.now(), v: JSON.stringify(v) });
  return v;
}

async function writeJSON(p, obj) {
  const body = JSON.stringify(obj);
  if (FS) {
    const f = path.join(DIR, p);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, body);
    return;
  }
  if (SB) { MEM.delete(p); await sbWrite(p, obj); MEM.delete(p); return; }
  const { put } = require('@vercel/blob');
  MEM.delete(p);
  await put(p, body, { access: 'public', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json', cacheControlMaxAge: 60 });
  MEM.delete(p);
}

async function listNames(prefix) {
  if (FS) {
    const dirRel = prefix.endsWith('/') ? prefix.slice(0, -1) : path.dirname(prefix);
    try { return fs.readdirSync(path.join(DIR, dirRel)).map((n) => dirRel + '/' + n).filter((n) => n.startsWith(prefix)); } catch (e) { return []; }
  }
  if (SB) return sbList(prefix);
  const { list } = require('@vercel/blob');
  const out = [];
  let cursor;
  do {
    const r = await list({ prefix, cursor, limit: 100 });
    r.blobs.forEach((b) => out.push(b.pathname));
    cursor = r.hasMore ? r.cursor : null;
  } while (cursor);
  return out;
}

async function remove(p) {
  if (FS) { try { fs.unlinkSync(path.join(DIR, p)); } catch (e) {} return; }
  if (SB) { await sbRemove(p); return; }
  const b = await findBlob(p);
  if (b) { const { del } = require('@vercel/blob'); await del(b.url); }
}

async function putImage(name, buf, type) {
  if (FS) {
    fs.mkdirSync(path.join(DIR, 'img'), { recursive: true });
    fs.writeFileSync(path.join(DIR, 'img', name), buf);
    return '/__img/' + name;
  }
  if (SB) return sbImage(name, buf, type);
  const { put } = require('@vercel/blob');
  const r = await put('img/' + name, buf, { access: 'public', addRandomSuffix: true, contentType: type, cacheControlMaxAge: 31536000 });
  return r.url;
}

module.exports = { readJSON, writeJSON, listNames, remove, putImage, DIR };
