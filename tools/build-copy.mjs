/**
 * copy.csv → copy.js
 *
 * Тексти живуть в одному CSV із колонками key,uk,en,pl — його редагують
 * без розробника. Сторінка читає не CSV, а згенерований copy.js: файл
 * відкривають подвійним кліком з диска, а fetch() із file:// заборонений
 * браузером. Тому збірка, а не завантаження на льоту.
 *
 * Запуск:  node tools/build-copy.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';

const SRC = new URL('../copy.csv', import.meta.url);
const OUT = new URL('../copy.js', import.meta.url);

/* Мінімальний парсер CSV: підтримує лапки й коми всередині них — саме те,
   що ламає наївний split(','). */
function parse(text) {
  const rows = [];
  let row = [], field = '', quoted = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else quoted = false;
      } else field += c;
      continue;
    }
    if (c === '"') { quoted = true; continue; }
    if (c === ',') { row.push(field); field = ''; continue; }
    if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; continue; }
    if (c === '\r') continue;
    field += c;
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.length > 1 && r[0]);
}

const rows = parse(readFileSync(SRC, 'utf8'));
const head = rows.shift();
const langs = head.slice(1);

const dict = {};
langs.forEach((l) => { dict[l] = {}; });

const missing = [];
for (const r of rows) {
  const key = r[0].trim();
  langs.forEach((l, i) => {
    const v = (r[i + 1] || '').trim();
    if (!v) missing.push(`${l}: ${key}`);
    dict[l][key] = v;
  });
}

writeFileSync(OUT, `/* ЗГЕНЕРОВАНО: node tools/build-copy.mjs з copy.csv.
   Правки робимо в CSV — усе, що вписано сюди руками, зникне. */
window.COPY = ${JSON.stringify(dict, null, 2)};
window.LANGS = ${JSON.stringify(langs)};
`);

console.log(`copy.js зібрано: ${rows.length} ключів × ${langs.length} мови`);
if (missing.length) {
  console.log(`\n⚠ порожні клітинки — ${missing.length}:`);
  missing.slice(0, 12).forEach((m) => console.log('   ' + m));
  if (missing.length > 12) console.log(`   … і ще ${missing.length - 12}`);
}
