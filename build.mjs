// Builds the site: the English page from index.html, and one page per language that has a file in i18n/. No dependencies.
//   node build.mjs site        write the pages and the sitemap into site/
//   node build.mjs --cards      write the translated sources of the link previews, share-src/.card-<lang>.html, for share-src/render.sh
//   node build.mjs --keys      print the English strings a translation has to cover
//   node build.mjs --check     list what is missing or left over in each language, exit 1 if anything is
//
// index.html is both the template and the English text. i18n/<lang>.json maps an English string to its translation.
// In these strings a tag has no attributes (<a>, <code>) and a number is {1}, {2}, ... in the order of the English text:
// attributes and numbers always come from index.html, so a figure cannot differ between languages.
// When an English string changes, its translation no longer matches: the page shows the English one and the build warns.
import fs from 'node:fs';
import { putCharts, fill as figuresIn } from './charts.mjs';

const BASE = 'https://oy-ai.dev/';
const LANGS = [ // code, own name, og:locale, thousands separator, decimal mark
  ['en', 'English', 'en_US', ',', '.'], ['ru', 'Русский', 'ru_RU', '\u00a0', ','], ['zh', '简体中文', 'zh_CN', ',', '.', 'zh-Hans'],
  ['es', 'Español', 'es_ES', '\u00a0', ','], ['fr', 'Français', 'fr_FR', '\u202f', ','], ['de', 'Deutsch', 'de_DE', '.', ','], ['cs', 'Čeština', 'cs_CZ', '\u00a0', ',']].filter(l => l[0] === 'en' || fs.existsSync(`i18n/${l[0]}.json`));
const KEEP = new Set(['konyok', 'Koschei', 'FAQ', 'GitHub', 'Metal', 'CUDA', 'Vulkan', 'Norm', 'RoPE', 'KV cache', '2b', 'llama.cpp']);
const INLINE = /^<\/?(a|strong|b|em|code|span)\b/;
const META = /^<meta (?:name|property)="(?:description|(?:og|twitter):(?:title|description|image:alt))"/;
const NUMBER = /(?<![\w.:\-–/]|Bonsai |Dory |Gemma |macOS |Windows |glibc |Apache-)\d+(?:,\d{3})*(?:\.\d+)?(?![\w%]|[.,]\d|-\w)/g;
const letters = s => /\p{L}/u.test(s.replace(/<[^>]*>/g, ''));
const COVER = 'share/2x-llama-cpp.png', cover = l => l[0] === 'en' ? COVER : COVER.replace('.png', `-${l[0]}.png`);
const hreflang = l => l[5] || l[0];
const home = l => l[0] === 'en' ? BASE : BASE + l[0] + '/';

function keyOf(s) { let n = 0; return s.replace(/\s+/g, ' ').replace(/<(\w+)\s[^>]*>/g, '<$1>').replace(/<[^>]*>|[^<]+/g, t => t[0] === '<' ? t : t.replace(NUMBER, () => `{${++n}}`)); }

function fill(source, text, lang) { // put the numbers and tag attributes of the English source into the translation
  const nums = [], tags = {};
  source.replace(/<[^>]*>|[^<]+/g, t => { if (t[0] === '<') { const m = /^<(\w+)/.exec(t); if (m) (tags[m[1]] ??= []).push(t); } else nums.push(...(t.match(NUMBER) || [])); });
  if (lang[0] === 'ru') text = text.replace(/\{(\d+)\} токен(?:а|ов)?(?=[ \u00a0]в секунду)/g, (_, i) => { // the word follows the figure
    const n = +nums[i - 1].replace(/\D/g, ''); return `{${i}} токен${n % 100 > 10 && n % 100 < 20 || n % 10 > 4 || n % 10 === 0 ? 'ов' : n % 10 === 1 ? '' : 'а'}`;
  });
  return text.replace(/\{(\d+)\}/g, (_, i) => nums[i - 1].replace(/[,.]/g, c => c === ',' ? lang[3] : lang[4])).replace(/<(\w+)>/g, (t, n) => tags[n]?.shift() ?? t);
}

function translate(html, lang, dict, seen) {
  const figures = s => s.replace(NUMBER, n => n.replace(/[,.]/g, c => c === ',' ? lang[3] : lang[4])); // text that is only a number, such as a table cell
  const t = s => { // one string
    const lead = /^\s*/.exec(s)[0], tail = /\s*$/.exec(s)[0], core = s.trim();
    if (!letters(core)) return figures(s);
    if (KEEP.has(core)) return s;
    const k = keyOf(core); seen.add(k);
    return lang[0] === 'en' || dict[k] === undefined ? s : lead + fill(core, dict[k], lang) + tail;
  };
  const balanced = toks => { let d = 0; return toks.every(x => x[0] !== '<' || (d += x[1] === '/' ? -1 : 1) >= 0) && !d; };
  const run = toks => { // text with inline tags in it: one string, or several when only the tags hold text
    if (!balanced(toks)) return toks.map(x => x[0] === '<' ? x : t(x)).join(''); // a link around a picture
    let depth = 0, direct = false; const parts = []; let cur = [];
    for (const x of toks) {
      const tag = x[0] === '<';
      if (!tag && !depth && letters(x)) direct = true;
      if (tag && x[1] !== '/' && !depth++) { parts.push([...cur]); cur = []; }
      cur.push(x);
      if (tag && x[1] === '/' && !--depth) { parts.push(cur); cur = []; }
    }
    parts.push(cur);
    const inner = p => p[0]?.[0] === '<' ? p[0] + run(p.slice(1, -1)) + p.at(-1) : p.join('');
    if (!direct) return parts.map(inner).join('');
    let head = ''; while (parts.length && !letters(parts[0].join(''))) head += parts.shift().join('');
    return head + t(parts.flat().join(''));
  };
  let out = '', buf = [];
  const flush = () => { if (buf.length) out += letters(buf.join('')) ? run(buf) : buf.map(x => x[0] === '<' ? x : figures(x)).join(''); buf = []; };
  for (const x of html.split(/(<!--.*?-->|<(?:script|style|pre)\b.*?<\/(?:script|style|pre)>|<[^>]+>)/s)) {
    if (!x) continue;
    if (x[0] !== '<') { buf.push(x); continue; }
    let y = x;
    if (!/^<(!--|script|style|pre)/.test(x)) y = x.replace(META.test(x) ? /( content=")([^"]+)/ : /( (?:aria-label|aria-roledescription|alt|data-copied)=")([^"]+)/g, (_, a, v) => a + t(v));
    if (INLINE.test(x)) buf.push(y); else { flush(); out += y; }
  }
  flush();
  const list = /<div class="faq-list">.*?<\/section>/s.exec(out)?.[0] ?? '';
  const faq = [...list.matchAll(/<summary>([^<]*)<svg class="arr".*?<div class="faq-body">(.*?)<\/div>\s*(?:<\/div>\s*)?<\/details>/gs)].map(([, q, a]) => ({
    '@type': 'Question', name: q.trim(), // the FAQ as it is on the page, without the drawings
    acceptedAnswer: { '@type': 'Answer', text: a.replace(/<div class="faq-mini">.*$/s, '').replace(/ rel="noopener"/g, '').replace(/href="#/g, `href="${home(lang)}#`).replace(/\s+/g, ' ').replace(/> </g, '><').trim() },
  }));
  if (faq.length !== (list.match(/<summary>/g) || []).length) throw Error('FAQ: not every question was read');
  return out.replace(/(<script type="application\/ld\+json">)(.*?)(<\/script>)/s, (_, a, json, c) => {
    const d = JSON.parse(json);
    for (const n of d['@graph']) { if (n.description) n.description = t(n.description); if (n.inLanguage) n.inLanguage = hreflang(lang); }
    if (faq.length) d['@graph'].push({ '@type': 'FAQPage', '@id': home(lang) + '#faq', url: home(lang) + '#faq', inLanguage: hreflang(lang), isPartOf: { '@id': BASE + '#website' }, mainEntity: faq });
    return a + '\n' + JSON.stringify(d, null, 1).replace(/<\//g, '<\\/') + '\n' + c;
  });
}

function page(src, lang, dict, seen) {
  const [code, name, locale] = lang;
  let h = translate(src, lang, dict, seen);
  const put = (a, b) => { if (!h.includes(a)) throw Error('index.html has no ' + a); h = h.replace(a, () => b); };
  put('<!-- build: alternates -->', [...LANGS.map(l => [hreflang(l), home(l)]), ['x-default', BASE]].map(([l, u]) => `<link rel="alternate" hreflang="${l}" href="${u}">`).join('\n')
    + '\n' + LANGS.filter(l => l !== lang).map(l => `<meta property="og:locale:alternate" content="${l[2]}">`).join('\n'));
  const root = code === 'en' ? '' : '../';
  put('<!-- build: languages -->', `<details class="langs"><summary aria-label="${name}">${code.toUpperCase()}</summary><ul>`
    + LANGS.map(l => `<li><a href="${l[0] === 'en' ? root || './' : root + l[0] + '/'}" lang="${hreflang(l)}" hreflang="${hreflang(l)}"${l === lang ? ' aria-current="page"' : ''}>${l[1]}</a></li>`).join('') + '</ul></details>');
  if (code === 'en') return h;
  put('<html lang="en">', `<html lang="${hreflang(lang)}">`);
  put(`rel="canonical" href="${BASE}"`, `rel="canonical" href="${home(lang)}"`);
  put(`"og:url" content="${BASE}"`, `"og:url" content="${home(lang)}"`);
  put('"og:locale" content="en_US"', `"og:locale" content="${locale}"`);
  h = h.replaceAll(COVER, cover(lang));
  return h.replace(/ (href|src|srcset)="([^"]+)"/g, (m, a, v) => ` ${a}="${a === 'srcset' ? v.split(/,\s*/).map(u => '../' + u).join(', ') : /^([a-z]+:|#|\/|\.\.\/|\.\/)/.test(v) ? v : '../' + v}"`);
}

const arg = process.argv[2], src = putCharts(fs.readFileSync('index.html', 'utf8'), arg === '--cards'), pages = {};
const keys = new Set(); pages[''] = page(src, LANGS[0], {}, keys);
let bad = 0;
for (const lang of LANGS.slice(1)) {
  const file = `i18n/${lang[0]}.json`;
  const dict = JSON.parse(fs.readFileSync(file, 'utf8')); pages[lang[0] + '/'] = page(src, lang, dict, new Set());
  const report = (what, list) => list.forEach(k => { bad++; if (arg !== '--keys') console.log(`::warning file=${file}::${what}: ${k}`); });
  report('not translated', [...keys].filter(k => !(k in dict)));
  report('no longer on the page', Object.keys(dict).filter(k => !keys.has(k)));
  const marks = s => (s.match(/\{\d+\}|<\/?\w+>/g) || []).sort().join();
  report('numbers or tags differ', Object.keys(dict).filter(k => marks(k) !== marks(dict[k])));
}
if (arg === '--keys') console.log(JSON.stringify([...keys], null, 1));
else if (arg === '--cards') for (const lang of LANGS.slice(1)) { // the words of the cover are those at the top of the page
  const hook = c => new RegExp(`<p class="${c}">(?:<a [^>]*>)?(.*?)(?:</a>)?</p>`).exec(pages[lang[0] + '/'])[1];
  const fact = hook('hook-fact').replace(/[.。]$/, '').split(/, |，/);
  if (fact.length !== 5) throw Error(`${lang[0]}: the conditions are not five parts: ${fact}`);
  const put = (h, re, v) => { if (!re.test(h)) throw Error('card.html has no ' + re); return h.replace(re, (_, a, b) => a + v + b); };
  let h = put(figuresIn(fs.readFileSync('share-src/card.html', 'utf8')), /(<html lang=")en(")/, hreflang(lang));
  h = put(h, /(<h1>).*?(<\/h1>)/s, hook('hook')); h = put(h, /(<p class="number">).*?(<\/p>)/s, hook('hook-number').replace(/[.。]$/, ''));
  fs.writeFileSync(`share-src/.card-${lang[0]}.html`, put(h, /(<p class="fact">).*?(<\/p>)/s, fact.slice(0, 3).join(' · ') + '\n' + fact.slice(3).join(' · ')));
}
else if (arg === '--check') process.exitCode = bad ? 1 : 0;
else {
  for (const [dir, html] of Object.entries(pages)) { fs.mkdirSync(`${arg}/${dir}`, { recursive: true }); fs.writeFileSync(`${arg}/${dir}index.html`, html); }
  fs.writeFileSync(`${arg}/llms.txt`, figuresIn(fs.readFileSync('llms.txt', 'utf8')));
  const alt = LANGS.map(l => `    <xhtml:link rel="alternate" hreflang="${hreflang(l)}" href="${home(l)}"/>\n`).join('') + `    <xhtml:link rel="alternate" hreflang="x-default" href="${BASE}"/>\n`;
  fs.writeFileSync(`${arg}/sitemap.xml`, '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n'
    + LANGS.map(l => `  <url>\n    <loc>${home(l)}</loc>\n    <lastmod>${new Date().toISOString().slice(0, 10)}</lastmod>\n${alt}    <image:image><image:loc>${BASE + cover(l)}</image:loc></image:image>\n  </url>\n`).join('') + '</urlset>\n');
}
