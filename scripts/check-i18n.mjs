// Verifica las traducciones. Uso: node scripts/check-i18n.mjs
import { readFileSync, readdirSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8').replace(/\r\n/g, '\n');
const html = read('index.html');
const engine = read('js/i18n.js');
const sitemap = read('sitemap.xml');
const DEFAULT = engine.match(/var DEFAULT = '([\w-]+)'/)[1];

const flatten = (node, prefix = '', out = {}) => {
  for (const [k, v] of Object.entries(node)) {
    if (v && typeof v === 'object') flatten(v, `${prefix}${k}.`, out);
    else out[prefix + k] = v;
  }
  return out;
};

const errors = [];
const codes = readdirSync(new URL('locales/', root)).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
const dicts = Object.fromEntries(codes.map((c) => [c, flatten(JSON.parse(read(`locales/${c}.json`)))]));
const base = dicts[DEFAULT];
const registered = [...engine.match(/var LOCALES = \{([\s\S]*?)\n {2}\};/)[1].matchAll(/^\s*'?([\w-]+)'?:/gm)].map((m) => m[1]);

for (const c of registered) if (!codes.includes(c)) errors.push(`${c}: registrado en LOCALES pero falta locales/${c}.json`);
for (const c of codes) {
  if (!registered.includes(c)) errors.push(`${c}: existe el archivo pero no está en LOCALES (js/i18n.js)`);
  if (c !== DEFAULT && !sitemap.includes(`hreflang="${c}"`)) errors.push(`${c}: falta en sitemap.xml`);
  const marks = (s) => (String(s).match(/\{\w+\}/g) || []).sort().join();
  for (const [key, value] of Object.entries(base)) {
    if (!dicts[c][key]) errors.push(`${c}: falta o está vacía "${key}"`);
    else if (marks(dicts[c][key]) !== marks(value)) errors.push(`${c}: marcadores distintos en "${key}"`);
  }
  for (const key of Object.keys(dicts[c])) if (!(key in base)) errors.push(`${c}: clave sobrante "${key}"`);
}

// Claves usadas en el HTML y en el script de la página
const used = new Set();
for (const m of html.matchAll(/data-(?:i18n|i18n-html|wa-key|title-key|name-key)="([^"]+)"/g)) used.add(m[1]);
for (const m of html.matchAll(/data-i18n-attr="([^"]+)"/g)) m[1].split(';').forEach((p) => used.add(p.slice(p.indexOf(':') + 1)));
for (const m of html.matchAll(/'((?:a11y|demo|form|whatsapp)\.[\w.]*\w)'/g)) used.add(m[1]);
for (const key of used) if (!(key in base)) errors.push(`index.html usa una clave inexistente: "${key}"`);

// El texto escrito en index.html (SEO / sin JavaScript) debe coincidir con el idioma base
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').trim();
const markup = html.slice(0, html.indexOf('<script src="js/i18n.js">'));
for (const m of markup.matchAll(/<[\w-]+\s[^<>]*?data-i18n="([^"]+)"(?![^<>]*data-i18n-params)[^<>]*>(?:\s*<(?:svg|i)\b[^>]*>(?:<use[^>]*\/>)?<\/(?:svg|i)>)?([^<]+)/g)) {
  if (decode(m[2]) && decode(m[2]) !== base[m[1]]) errors.push(`index.html y ${DEFAULT}.json difieren en "${m[1]}"`);
}

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`OK: ${codes.join(', ')} · ${Object.keys(base).length} claves`);
