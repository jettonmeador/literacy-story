/* Shared data helpers for every page in this project.
   Parses data/literacy.csv (embedded as window.LITERACY_CSV by build-data.cjs)
   and fills every [data-v] and [data-y] element from it, so no page can show
   a number that isn't in the CSV. */
window.Literacy = (function () {
  'use strict';

  function parseCsv(text) {
    const lines = text.split(/\r?\n/);
    const rows = [];
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      if (!line.trim()) continue;
      const cells = [];
      let cur = '', q = false;
      for (let j = 0; j < line.length; j++) {
        const c = line[j];
        if (q) {
          if (c === '"' && line[j + 1] === '"') { cur += '"'; j++; }
          else if (c === '"') q = false;
          else cur += c;
        } else if (c === '"') q = true;
        else if (c === ',') { cells.push(cur); cur = ''; }
        else cur += c;
      }
      cells.push(cur);
      // line: 1-based line number in the CSV file (header is line 1)
      rows.push({ series: cells[0], entity: cells[1], year: +cells[2], value: +cells[3], line: i + 1 });
    }
    return rows;
  }

  const rows = parseCsv(window.LITERACY_CSV || '');
  const WORLD = rows.filter(r => r.series === 'world').sort((a, b) => a.year - b.year);
  const COUNTRIES = new Map();
  rows.filter(r => r.series === 'country').forEach(r => {
    if (!COUNTRIES.has(r.entity)) COUNTRIES.set(r.entity, []);
    COUNTRIES.get(r.entity).push(r);
  });
  COUNTRIES.forEach(list => list.sort((a, b) => a.year - b.year));

  const seriesOf = name => (name === 'World' ? WORLD : COUNTRIES.get(name) || []);
  const valueAt = (name, year) => {
    const r = seriesOf(name).find(d => d.year === year);
    if (!r) throw new Error('No row for ' + name + ' ' + year);
    return r;
  };
  const first = name => seriesOf(name)[0];
  const last = name => { const s = seriesOf(name); return s[s.length - 1]; };
  const pct = v => Math.round(v) + '%';
  const pct1 = v => v.toFixed(1) + '%';

  // Fill text from the CSV. data-v="Entity|year" shows the rounded value,
  // data-fmt="n" drops the % sign, data-y="Entity|year" shows the row's year.
  function fill(root) {
    root.querySelectorAll('[data-v]').forEach(el => {
      const [name, year] = el.dataset.v.split('|');
      const r = valueAt(name, +year);
      const text = el.dataset.fmt === 'n' ? String(Math.round(r.value)) : pct(r.value);
      if (el.textContent.trim() !== text) console.warn('Text value updated from CSV:', el.dataset.v, el.textContent, '->', text);
      el.textContent = text;
    });
    root.querySelectorAll('[data-y]').forEach(el => {
      const [name, year] = el.dataset.y.split('|');
      el.textContent = String(valueAt(name, +year).year);
    });
  }

  return { rows, WORLD, COUNTRIES, seriesOf, valueAt, first, last, pct, pct1, fill };
})();
