// Хранилище: на Vercel это Vercel Blob. Для локальной проверки (STORE_DRIVER=fs) — обычные файлы в папке .devdata.
const fs = require('fs');
const path = require('path');
const FS = process.env.STORE_DRIVER === 'fs';
const DIR = process.env.STORE_DIR || path.join(process.cwd(), '.devdata');

async function findBlob(p) {
  const { list } = require('@vercel/blob');
  const r = await list({ prefix: p, limit: 10 });
  return r.blobs.find((b) => b.pathname === p) || null;
}

async function readJSON(p) {
  if (FS) {
    try { return JSON.parse(fs.readFileSync(path.join(DIR, p), 'utf8')); } catch (e) { return null; }
  }
  const b = await findBlob(p);
  if (!b) return null;
  const t = new Date(b.uploadedAt).getTime();
  const r = await fetch(b.url + '?t=' + t, { cache: 'no-store' });
  return r.ok ? r.json() : null;
}

async function writeJSON(p, obj) {
  const body = JSON.stringify(obj);
  if (FS) {
    const f = path.join(DIR, p);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, body);
    return;
  }
  const { put } = require('@vercel/blob');
  await put(p, body, { access: 'public', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json', cacheControlMaxAge: 60 });
}

async function listNames(prefix) {
  if (FS) {
    const dirRel = prefix.endsWith('/') ? prefix.slice(0, -1) : path.dirname(prefix);
    try { return fs.readdirSync(path.join(DIR, dirRel)).map((n) => dirRel + '/' + n).filter((n) => n.startsWith(prefix)); } catch (e) { return []; }
  }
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
  const b = await findBlob(p);
  if (b) { const { del } = require('@vercel/blob'); await del(b.url); }
}

async function putImage(name, buf, type) {
  if (FS) {
    fs.mkdirSync(path.join(DIR, 'img'), { recursive: true });
    fs.writeFileSync(path.join(DIR, 'img', name), buf);
    return '/__img/' + name;
  }
  const { put } = require('@vercel/blob');
  const r = await put('img/' + name, buf, { access: 'public', addRandomSuffix: true, contentType: type, cacheControlMaxAge: 31536000 });
  return r.url;
}

module.exports = { readJSON, writeJSON, listNames, remove, putImage, DIR };
