// The figures of the page: a bar chart, the tables, and every {{...}} in the text and on the link preview. All come from bench/release-series.json, a copy of the measured series; none is typed in here.
//   node charts.mjs site/index.html     fill the page
//   node charts.mjs --card out figures  fill share-src/card.html, and note the figures it shows
// Plain HTML and CSS bars, so a screen reader gets each value as text. The axis starts at zero.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

const MARK = '<!-- build: charts -->';
const num = n => Math.round(n).toString().replace(/\B(?=(\d{3})+$)/g, ',');

const read = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
const data = () => JSON.parse(read('bench/release-series.json'));

export function charts(d = data()) {
  if (!d.final) throw Error('release-series.json is not final');
  const ok = r => { if (r?.status !== 'ok') throw Error('no clean value: ' + JSON.stringify(r ?? null).slice(0, 120)); return r; };
  const llama = r => r.series.startsWith('llama.cpp');
  const best = (rows, f) => { if (!rows.length) throw Error('no llama.cpp value for ' + f); return Math.max(...rows.map(r => ok(r)[f].median)); };

  const many = [...d.many_requests, d.llama_no_prompt_cache_64], shipped = many.filter(r => r.series === 'konyok');
  const generation = shipped.map(k => [k.requests, ok(k).decode_tok_s.median, best(many.filter(r => llama(r) && r.requests === k.requests), 'decode_tok_s')]);

  const bar = (cls, name, v, max) => `<div class="bar ${cls}" style="--v:${(v / max).toFixed(4)}"><i></i><p class="sr">${name}</p><p>${num(v)}</p></div>`;
  const chart = (title, note, axis, rows) => {
    const max = Math.max(...rows.flatMap(r => r.slice(1)));
    return `<figure class="chart reveal">
<figcaption><h3>${title}</h3><p>${note}</p></figcaption>
<div class="chart-key"><p class="k">konyok</p><p class="l">llama.cpp</p></div>
<p class="chart-axis">${axis}</p>
<ul>
${rows.map(([n, a, b]) => `<li><p class="cat">${num(n)}</p><div>${bar('k', 'konyok', a, max)}${bar('l', 'llama.cpp', b, max)}</div></li>`).join('\n')}
</ul>
</figure>`;
  };
  return `<div class="charts">
${chart('Generation only, tokens per second', '<span>Prompt time left out. Qwen4-35B-A3B on one Mac Studio M5 Ultra.</span> <span>llama.cpp 1.2.0: its best setting in each row.</span>', 'Requests at once', generation)}
</div>`;
}

const SERIES = ['konyok', 'konyok-no-mtp', 'llama.cpp', 'llama.cpp-mtp'];

function get(d, metric, series, n) { // one measured value, not rounded
  const row = (list, key = 'requests') => {
    const r = list.find(r => r.series === series && r[key] === n);
    if (r?.status !== 'ok') throw Error(`no clean value: ${metric} ${series} ${n}`);
    return r;
  };
  const run = () => series === 'uncached' ? d.llama_no_prompt_cache_64 : row(d.many_requests);
  switch (metric) {
    case 'total': return run().total_tok_s.median;
    case 'generation': return run().decode_tok_s.median;
    case 'wait': return run().first_token_s.median;
    case 'first-run': return run().first_wave.total_tok_s.median;
    case 'fresh-total': return row(d.first_after_start).total_tok_s.median;
    case 'fresh-wait': return row(d.first_after_start).first_token_s.median;
  }
  throw Error('unknown figure ' + metric);
}
export const fill = (text, d = data()) => text.replace(/\{\{([\w-]+) ([\w.-]+) (\d+)\}\}/g, (_, m, s, n) => { const v = get(d, m, s, +n); return m.endsWith('wait') ? v.toFixed(2) : num(v); });

function rows(d, kind) { // table rows, the best value of each in bold
  const line = (name, values, show, low) => { const top = (low ? Math.min : Math.max)(...values); return `          <tr><td>${name}</td>${values.map(v => `<td class="num">${v === top ? `<strong>${show(v)}</strong>` : show(v)}</td>`).join('')}</tr>`; };
  const sec = v => v.toFixed(2) + ' s', counts = [...new Set(d.many_requests.map(r => r.requests))];
  const speed = m => counts.map(n => line(n, SERIES.map(s => get(d, m, s, n)), v => n === 1 ? v.toFixed(1) : num(v)));
  switch (kind) {
    case 'total': case 'generation': return speed(kind);
    case 'wait': return counts.map(n => line(n, SERIES.map(s => get(d, kind, s, n)), sec, true));
    case 'memory': return [...new Set(d.memory.map(r => r.requests))].map(n => line(n, ['konyok', 'llama.cpp'].map(s => d.memory.find(r => r.series === s && r.requests === n).peak_gb), v => v.toFixed(1) + ' GB', true));
    case 'accuracy': return [line('Mean KL divergence, nats', d.accuracy.map(r => r.mean_kl), v => v.toFixed(4), true), line('Largest KL divergence, nats', d.accuracy.map(r => r.max_kl), v => v.toFixed(2), true),
      line('Same best token', d.accuracy.map(r => r.same_best_token), v => (v * 100).toFixed(2) + ' %')];
  }
  throw Error('unknown table ' + kind);
}

function claims(d) { // sentences on the page that a new measurement could make wrong
  const f = (...a) => get(d, ...a), all = m => SERIES.slice(2).map(s => f(m, s, 64));
  const list = {
    'More than 2x as fast as llama.cpp': f('generation', 'konyok', 64) > 2 * f('generation', 'uncached', 64),
    'own drafts and no prompt cache is llama.cpp’s best at 64': ['total', 'generation'].every(m => f(m, 'uncached', 64) >= Math.max(...all(m))),
    'drafts make konyok slower in total at 8 requests': f('total', 'konyok', 8) < f('total', 'konyok-no-mtp', 8),
    'about 3 drafts per answer at 8 requests, more than 100 elsewhere': d.many_requests.filter(r => r.series === 'konyok').every(r => r.drafts.per_answer.every(v => r.requests === 8 ? Math.round(v) === 3 : v > 100)),
    'right after a start konyok is slower': f('first-run', 'konyok', 64) < f('total', 'konyok', 64) && f('fresh-wait', 'konyok', 32) > f('fresh-wait', 'llama.cpp', 32),
    'konyok needs more memory in both rows': [8, 32].every(n => { const g = s => d.memory.find(r => r.series === s && r.requests === n).peak_gb; return g('konyok') > g('llama.cpp'); }),
  };
  for (const [what, holds] of Object.entries(list)) if (!holds) throw Error('no longer true: ' + what);
}

const card = d => fill('{{generation konyok 64}}', d);

export function putCharts(html, drawing = false) { // drawing: the pictures are being made right now
  const d = data();
  claims(d);
  if (!drawing && read('share-src/card.figures').trim() !== card(d)) throw Error('the link preview picture shows old figures: run share-src/render.sh');
  if (!html.includes(MARK)) throw Error('index.html has no ' + MARK);
  html = fill(html, d).replace(MARK, () => charts(d)).replace(/<!-- build: rows (\w+) -->/g, (_, k) => '\n' + rows(d, k).join('\n') + '\n        ');
  if (html.includes('{{')) throw Error('figure not filled: ' + html.slice(html.indexOf('{{')).slice(0, 60));
  return html;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [a, ...rest] = process.argv.slice(2);
  if (a === '--card') { claims(data()); fs.writeFileSync(rest[0], fill(read('share-src/card.html'), data())); fs.writeFileSync(rest[1], card(data()) + '\n'); }
  else for (const f of [a, ...rest]) fs.writeFileSync(f, putCharts(fs.readFileSync(f, 'utf8')));
}
