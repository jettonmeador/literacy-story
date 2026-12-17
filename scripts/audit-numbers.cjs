#!/usr/bin/env node
/*
  Number audit: proves every data number on the page comes from data/literacy.csv.

    node scripts/audit-numbers.cjs          # prints the report, exits 1 on a problem
    node scripts/audit-numbers.cjs --write  # also writes data/NUMBERS.md

  It opens the page in Chromium, walks the 5 steps, and collects every number in
  the visible text, the chart summaries and the chart labels. Each number must be
  a value or year from a CSV row the page references, or one of the fixed
  non-data numbers listed in ALLOWED (axis ticks, step counts and so on).
*/
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const csvLines = fs.readFileSync(path.join(root, 'data', 'literacy.csv'), 'utf8').trim().split('\n');
const rows = csvLines.slice(1).map((l, i) => {
  const m = l.match(/^(\w+),("?)(.*)\2,(\d+),([\d.]+)$/);
  return { line: i + 2, series: m[1], entity: m[3], year: +m[4], value: +m[5], raw: l };
});
const find = (entity, year) => rows.find(r => r.entity === entity && r.year === year);

// Non-data numbers: axis ticks, "Step n of 5", "15+", "up to 3", "20 years", "in every 100", "1 decimal", "4.0" license.
const ALLOWED = new Set(['0', '25', '50', '75', '100', '1', '2', '3', '4', '5', '15', '20', '1850', '4.0',
  '2026', // the dataset's update date, "12 May 2026" (12 is already allowed as a CSV value)
  String(new Set(rows.filter(r => r.series === 'country').map(r => r.entity)).size), // "N countries and territories to choose from"
]);

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto('file://' + path.join(root, 'index.html'));
  const shown = new Map(); // "Entity|year" -> set of places
  const add = (key, where) => { if (!shown.has(key)) shown.set(key, new Set()); shown.get(key).add(where); };

  // 1. Text spans (filled from the CSV by story.js).
  const spans = await page.$$eval('[data-v],[data-y]', els => els.map(e => ({ key: e.dataset.v || e.dataset.y, kind: e.dataset.v ? 'value' : 'year', text: e.textContent, step: (e.closest('.step') || {}).dataset ? e.closest('.step').dataset.step : null })));
  spans.forEach(s => { if (s.step) add(s.key, `step ${s.step} text`); });
  (await page.$$eval('.about [data-v], .about [data-y], .intro [data-v], .intro [data-y]', els => els.map(e => e.dataset.v || e.dataset.y))).forEach(k => add(k, 'intro or About the data'));

  // 2. Chart labels, annotations and summaries in each step state.
  const loose = [];
  for (let n = 1; n <= 5; n++) {
    await page.evaluate(n => window.__story.setStep(n, { force: true, noAnimate: true }), n);
    const t = await page.evaluate(() => ({
      svg: [...document.querySelectorAll('#chart-svg text:not(.c-tick)')].map(e => e.textContent),
      summary: document.getElementById('chart-summary').textContent,
    }));
    [...t.svg, t.summary].forEach(s => loose.push({ where: `step ${n} chart`, text: s }));
  }
  // Open the teacher answer key so its text is checked too.
  await page.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; }));
  const keySpans = await page.$$eval('.teachers [data-v], .teachers [data-y]', els => els.map(e => e.dataset.v || e.dataset.y));
  keySpans.forEach(k => add(k, 'For teachers'));
  // Whole visible text of the page (catches any hard-coded number).
  let bodyText = await page.evaluate(() => document.body.innerText);
  loose.push({ where: 'page text', text: bodyText });

  // The worksheet and answer key: every number must also trace to the CSV.
  for (const [file, label] of [['worksheet.html', 'worksheet'], ['answer-key.html', 'answer key']]) {
    await page.goto('file://' + path.join(root, file));
    const spansHere = await page.$$eval('[data-v],[data-y]', els => els.map(e => e.dataset.v || e.dataset.y));
    spansHere.forEach(k => add(k, label));
    // The worksheet prints the story's own address, which is not data.
    const text = (await page.evaluate(() => document.body.innerText)).replace(/\(file:[^)]*\)|\(https?:[^)]*\)/g, '');
    loose.push({ where: label + ' text', text });
    bodyText += '\n' + text;
  }
  await browser.close();

  // Match loose numbers: "NN% in YYYY", "YYYY: NN%", "from NN% in YYYY".
  const problems = [];
  const entityNames = [...new Set(rows.map(r => r.entity))].sort((a, b) => b.length - a.length);
  for (const { where, text } of loose) {
    const re = /(\d+(?:\.\d+)?)%\s+(?:in|by)\s+(\d{4})|(\d{4}):\s+(\d+)%/g;
    let m;
    while ((m = re.exec(text))) {
      const v = +(m[1] || m[4]), y = +(m[2] || m[3]);
      const before = text.slice(0, m.index);
      // The place a number belongs to is the nearest place named before it ("world" counts as World).
      const ent = entityNames.concat(['world']).map(e => ({ e, i: before.lastIndexOf(e) })).filter(o => o.i >= 0)
        .sort((a, b) => (b.i + b.e.length) - (a.i + a.e.length) || b.e.length - a.e.length)[0];
      const name = !ent || ent.e === 'world' ? 'World' : ent.e;
      const r = find(name, y);
      if (!r || Math.round(r.value) !== v) problems.push(`${where}: "${m[0]}" has no matching row`);
      else add(`${r.entity}|${r.year}`, where);
    }
  }
  // Every number token on the page must be allowed, a CSV year, or a rounded CSV value.
  const years = new Set(rows.map(r => String(r.year)));
  const keys = [...shown.keys()];
  const rounded = new Set(keys.map(k => { const [e, y] = k.split('|'); const r = find(e, +y); return r ? String(Math.round(r.value)) : null; }));
  const tokens = bodyText.replace(/\d+ estimates?, \d{4}(–\d{4})?/g, '').replace(/\d+ estimates, (\d{4}) to (\d{4})/g, '$1 $2').replace(/Only 1 estimate/g, '').replace(/\b\d{4}s\b/g, '').match(/\d+(?:\.\d+)?/g) || [];
  tokens.forEach(tok => { if (!ALLOWED.has(tok) && !years.has(tok) && !rounded.has(tok)) problems.push(`page text: number "${tok}" is not traced to the CSV`); });

  const table = keys.map(k => { const [e, y] = k.split('|'); return { k, r: find(e, +y) }; })
    .sort((a, b) => a.r.line - b.r.line);
  let md = '# Every number on the page, and the CSV row it comes from\n\n' +
    'Generated by `node scripts/audit-numbers.cjs --write`. Line numbers are lines of `data/literacy.csv` (line 1 is the header).\n' +
    'Percentages are shown rounded to whole numbers on the page and to 1 decimal place in the Show table dialogs.\n\n' +
    '| Shown on the page | CSV line | CSV row | Where |\n| --- | --- | --- | --- |\n';
  table.forEach(({ r }) => {
    md += `| ${r.entity}, ${r.year}: ${Math.round(r.value)}% | ${r.line} | \`${r.raw}\` | ${[...shown.get(r.entity + '|' + r.year)].join(', ')} |\n`;
  });
  md += '\nThe Show table dialogs list every row for the places in that chart state. In step 5 the numbers depend on which countries a learner picks; they are read from the same CSV at run time.\n\n' +
    'Numbers that are not data: axis ticks (0% to 100%, and 1850 as a year tick), “Step n of 5”, “up to 3 countries”, “adults (15+)”, “more than 20 years apart”, “in every 100”, “1 decimal place”, “CC BY 4.0”, the dataset’s update date (“12 May 2026”), centuries and decades (“the 1800s”, “the 1960s”), the count of countries and territories in the explore list (the number of distinct country names in the CSV), and estimate counts in explore mode (“6 estimates, 1950 to 2021”), which count CSV rows.\n';
  console.log(md);
  if (process.argv.includes('--write')) fs.writeFileSync(path.join(root, 'data', 'NUMBERS.md'), md);
  if (problems.length) { console.log('PROBLEMS:\n' + problems.join('\n')); process.exit(1); }
  console.log('Number audit passed: every number traces to a CSV row.');
})();
