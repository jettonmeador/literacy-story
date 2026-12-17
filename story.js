/* Two centuries of learning to read: scroll story and explore tool.
   Plain JavaScript and SVG, no libraries. Every value comes from
   data/literacy.csv (embedded as window.LITERACY_CSV by build-data.cjs). */
(function () {
  'use strict';

  /* ---------------- Data ---------------- */
  const L = window.Literacy;
  const { WORLD, COUNTRIES, seriesOf, valueAt, first, last, pct } = L;
  const X0 = WORLD[0].year;
  const X1 = Math.max(last('World').year, ...[...COUNTRIES.values()].map(s => s[s.length - 1].year));
  L.fill(document);

  /* ---------------- Motion ---------------- */
  const rootStyle = getComputedStyle(document.documentElement);
  function drawDuration() {
    // --tl-duration-scene is 0ms when someone asks for reduced motion.
    const ms = parseFloat(rootStyle.getPropertyValue('--tl-duration-scene')) || 0;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    return reduce ? 0 : ms;
  }

  /* ---------------- Chart ---------------- */
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.getElementById('chart-svg');
  const chartBox = document.getElementById('chart');
  const GAP_YEARS = 20;

  function el(name, attrs, parent) {
    const n = document.createElementNS(NS, name);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }

  let dims = null;
  function measure() {
    const w = chartBox.clientWidth, h = chartBox.clientHeight;
    const phone = w < 560;
    const m = { top: 14, right: phone ? 84 : 128, bottom: 28, left: phone ? 36 : 44 };
    const pw = Math.max(80, w - m.left - m.right), ph = Math.max(80, h - m.top - m.bottom);
    dims = {
      w, h, m, phone, pw, ph,
      x: yr => m.left + ((yr - X0) / (X1 - X0)) * pw,
      y: v => m.top + (1 - v / 100) * ph,
    };
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.setAttribute('width', w);
    svg.setAttribute('height', h);
  }

  function drawAxes(g) {
    const { x, y, m, pw, phone } = dims;
    [0, 25, 50, 75, 100].forEach(v => {
      el('line', { class: v === 0 ? 'c-baseline' : 'c-grid', x1: m.left, x2: m.left + pw, y1: y(v), y2: y(v) }, g);
      const t = el('text', { class: 'c-tick', x: m.left - 8, y: y(v), 'text-anchor': 'end', 'dominant-baseline': 'middle' }, g);
      t.textContent = v + '%';
    });
    const years = phone ? [X0, 1900, 1950, 2000] : [X0, 1850, 1900, 1950, 2000, X1];
    years.forEach((yr, i) => {
      const t = el('text', { class: 'c-tick', x: x(yr), y: y(0) + 18, 'text-anchor': i === 0 ? 'start' : i === years.length - 1 ? 'end' : 'middle' }, g);
      t.textContent = String(yr);
    });
  }

  // A series as two paths: solid between close estimates, dashed across long gaps.
  function drawSeries(g, data, role) {
    const { x, y } = dims;
    const grp = el('g', { class: 'c-series c-' + role }, g);
    let solid = '', gap = '';
    for (let i = 1; i < data.length; i++) {
      const a = data[i - 1], b = data[i];
      const seg = `M${x(a.year).toFixed(1)},${y(a.value).toFixed(1)}L${x(b.year).toFixed(1)},${y(b.value).toFixed(1)}`;
      if (b.year - a.year > GAP_YEARS) gap += seg; else solid += seg;
    }
    if (solid) el('path', { class: 'c-line', d: solid }, grp);
    if (gap) el('path', { class: 'c-line c-line--gap', d: gap }, grp);
    // Dots mark each estimate; where yearly estimates crowd together they shrink so the line stays clean.
    const r = role === 'world' ? 3 : 2.5;
    data.forEach((d, i) => {
      const near = Math.min(i > 0 ? x(d.year) - x(data[i - 1].year) : Infinity, i < data.length - 1 ? x(data[i + 1].year) - x(d.year) : Infinity);
      const rr = data.length === 1 ? r + 1.5 : near < 7 ? r * 0.6 : r;
      el('circle', { class: 'c-dot', cx: x(d.year), cy: y(d.value), r: rr }, grp);
    });
    return grp;
  }

  function wrapName(name, maxChars) {
    if (name.length <= maxChars) return [name];
    const words = name.split(' ');
    const out = [];
    let cur = '';
    words.forEach(w => {
      if (cur && (cur + ' ' + w).length > maxChars) { out.push(cur); cur = w; }
      else cur = cur ? cur + ' ' + w : w;
    });
    if (cur) out.push(cur);
    return out;
  }

  // Direct labels in the right-hand column, nudged apart so they never overlap.
  function drawLabels(g, items) {
    const { x, y, m, pw, ph, phone } = dims;
    // Series whose estimates stop well before the end get their label beside the last dot,
    // so an old value can't be mistaken for a recent one.
    const early = items.filter(it => it.end.year < X1 - 20);
    items = items.filter(it => it.end.year >= X1 - 20);
    drawInlineLabels(g, early);
    const colX = m.left + pw + 10;
    const maxChars = phone ? 10 : 15;
    const NAME_H = phone ? 15 : 17, VAL_H = phone ? 14 : 15, PAD = 6;
    const blocks = items.map(it => {
      const lines = wrapName(it.name, maxChars);
      const height = lines.length * NAME_H + VAL_H;
      return { ...it, lines, height, want: y(it.end.value) - NAME_H * 0.7 };
    }).sort((a, b) => a.want - b.want);
    let cursor = m.top - 4;
    blocks.forEach(b => { b.top = Math.max(b.want, cursor); cursor = b.top + b.height + PAD; });
    const overflow = cursor - PAD - (m.top + ph + 10);
    if (overflow > 0) {
      let limit = m.top + ph + 10;
      for (let i = blocks.length - 1; i >= 0; i--) {
        const b = blocks[i];
        b.top = Math.min(b.top, limit - b.height);
        limit = b.top - PAD;
      }
    }
    blocks.forEach(b => {
      const px = x(b.end.year), py = y(b.end.value);
      const labelMid = b.top + NAME_H * 0.7;
      el('line', { class: 'c-leader', x1: px + 6, y1: py, x2: colX - 4, y2: labelMid }, g);
      const t = el('text', { class: 'c-label c-label--' + b.role, x: colX, y: b.top + NAME_H - 4 }, g);
      b.lines.forEach((ln, i) => {
        const s = el('tspan', { class: 'c-label__name', x: colX, dy: i === 0 ? 0 : NAME_H }, t);
        s.textContent = ln;
      });
      const v = el('tspan', { class: 'c-label__value', x: colX, dy: VAL_H }, t);
      v.textContent = pct(b.end.value) + ' in ' + b.end.year;
    });
  }

  function drawInlineLabels(g, items) {
    const { x, y, m } = dims;
    const placed = [];
    items.sort((a, b) => y(a.end.value) - y(b.end.value)).forEach(it => {
      const px = x(it.end.year);
      // Below-right of the dot, where a rising line leaves space; pushed down past earlier labels.
      let ty = y(it.end.value) + 18;
      placed.forEach(p => { if (Math.abs(p.x - px) < 120 && ty < p.y + 32) ty = p.y + 32; });
      placed.push({ x: px, y: ty });
      const t = el('text', { class: 'c-label c-label--' + it.role, x: px + 6, y: ty }, g);
      const a = el('tspan', { class: 'c-label__name' }, t); a.textContent = it.name;
      const b = el('tspan', { class: 'c-label__value', x: px + 6, dy: 14 }, t); b.textContent = pct(it.end.value) + ' in ' + it.end.year;
      void m;
    });
  }

  function drawInlineLabel(g, r) {
    const { x, y } = dims;
    const t = el('text', { class: 'c-label c-label--world', x: x(r.year) + 12, y: y(r.value) - 10 }, g);
    const a = el('tspan', { class: 'c-label__name' }, t); a.textContent = 'World';
    const b = el('tspan', { class: 'c-label__value', x: x(r.year) + 12, dy: 16 }, t); b.textContent = pct(r.value) + ' in ' + r.year;
  }

  function drawAnnotations(g, notes) {
    const { x, y } = dims;
    notes.forEach(n => {
      const r = valueAt('World', n.year);
      const px = x(r.year), py = y(r.value);
      el('circle', { class: 'c-annot-ring', cx: px, cy: py, r: 6 }, g);
      // Notes sit where the rising line leaves empty space: below-right, or above-left.
      const left = n.pos === 'above-left';
      const sx = left ? -1 : 1;
      el('line', { class: 'c-annot-leader', x1: px + 4 * sx, y1: py + (left ? -5 : 5), x2: px + 10 * sx, y2: py + (left ? -14 : 14) }, g);
      const tx = px + 12 * sx;
      const t = el('text', { class: 'c-annot', x: tx, y: left ? py - 33 : py + 24, 'text-anchor': left ? 'end' : 'start' }, g);
      const a = el('tspan', { class: 'c-annot__year' }, t); a.textContent = r.year + ': ' + pct(r.value);
      const b = el('tspan', { x: tx, dy: 15 }, t); b.textContent = n.text;
    });
  }

  let drawnTo = null;     // last world year drawn, for the draw-forward animation
  let animFrame = null;

  function render(state, animate) {
    if (!dims) measure();
    cancelAnimationFrame(animFrame);
    svg.querySelectorAll(':scope > g, :scope > defs').forEach(n => n.remove());
    const { x, m, h } = dims;
    const root = el('g', {}, svg);
    drawAxes(el('g', { class: 'c-axes' }, root));

    // Comparison countries under the world line, highlighted country on top.
    const others = (state.countries || []).filter(c => c.role === 'other');
    const hi = (state.countries || []).filter(c => c.role === 'highlight');
    const countryLayer = el('g', { class: 'c-fade' }, root);
    others.concat(hi).forEach(c => drawSeries(countryLayer, seriesOf(c.name).filter(d => d.year >= X0), c.role));

    // World line, clipped so it can draw itself forward.
    const worldData = WORLD.filter(d => d.year <= state.worldTo);
    const defs = el('defs', {}, svg);
    const clip = el('clipPath', { id: 'world-clip' }, defs);
    const endX = x(state.worldTo) + 8;
    const startX = animate && drawnTo != null && drawnTo < state.worldTo ? x(drawnTo) + 8 : endX;
    const rect = el('rect', { x: 0, y: 0, width: startX, height: h }, clip);
    const worldG = el('g', { 'clip-path': 'url(#world-clip)' }, root);
    if (worldData.length === 1) el('circle', { class: 'c-dot-start', cx: x(worldData[0].year), cy: dims.y(worldData[0].value), r: 7 }, worldG);
    else drawSeries(worldG, worldData, 'world');

    // Gold marker on the highlighted country's latest estimate.
    hi.forEach(c => { const e = last(c.name); el('circle', { class: 'c-marker', cx: x(e.year), cy: dims.y(e.value), r: 6 }, root); });

    // Labels and notes appear once the line has finished drawing.
    const after = el('g', { class: 'c-fade' }, root);
    if (state.annotations) drawAnnotations(after, state.annotations);
    if (state.labels === 'inline') drawInlineLabel(after, worldData[worldData.length - 1]);
    else {
      const items = [{ name: 'World', role: 'world', end: worldData[worldData.length - 1] }]
        .concat((state.countries || []).map(c => ({ name: c.name, role: c.role, end: last(c.name) })));
      drawLabels(after, items);
    }

    const dur = startX < endX ? drawDuration() : 0;
    if (dur > 0) {
      after.style.opacity = '0';
      const t0 = performance.now();
      const tick = now => {
        const p = Math.min(1, (now - t0) / dur);
        const eased = 1 - Math.pow(1 - p, 3);
        rect.setAttribute('width', startX + (endX - startX) * eased);
        if (p < 1) animFrame = requestAnimationFrame(tick);
        else after.style.opacity = '1';
      };
      animFrame = requestAnimationFrame(tick);
    }
    if (state.fadeCountries && drawDuration() > 0) {
      countryLayer.style.opacity = '0';
      requestAnimationFrame(() => requestAnimationFrame(() => { countryLayer.style.opacity = '1'; }));
    }
    drawnTo = state.worldTo;
    // Points the pointer can inspect: everything drawn in this state.
    hits = worldData.map(d => ({ d, name: 'World' }))
      .concat(...(state.countries || []).map(c => seriesOf(c.name).filter(d => d.year >= X0).map(d => ({ d, name: c.name }))));
    hideTip();
    void m;
  }

  /* ---------------- Exact values on hover and tap ----------------
     Pointer users see the value of the nearest dot. Keyboard and screen reader
     users get the same values from each step's Show table button. */
  let hits = [];
  const tip = document.getElementById('chart-tip');
  const tipRing = () => svg.querySelector('.c-tip-ring');
  function hideTip() {
    tip.hidden = true;
    const r = tipRing(); if (r) r.remove();
  }
  function showTipAt(clientX, clientY) {
    const box = svg.getBoundingClientRect();
    const px = clientX - box.left, py = clientY - box.top;
    let best = null, bestD = 28;
    hits.forEach(h => {
      const dx = dims.x(h.d.year) - px, dy = dims.y(h.d.value) - py;
      const dist = Math.hypot(dx, dy);
      if (dist < bestD) { best = h; bestD = dist; }
    });
    if (!best) { hideTip(); return; }
    const cx = dims.x(best.d.year), cy = dims.y(best.d.value);
    // Dots that sit almost on top of each other are listed together, so a tap can't pick the wrong one.
    const group = hits.filter(h => Math.hypot(dims.x(h.d.year) - cx, dims.y(h.d.value) - cy) < 10)
      .sort((a, b) => b.d.value - a.d.value).slice(0, 4);
    let ring = tipRing();
    if (!ring) ring = el('circle', { class: 'c-tip-ring', r: group.length > 1 ? 11 : 7 }, svg);
    ring.setAttribute('r', group.length > 1 ? 11 : 7);
    ring.setAttribute('cx', cx); ring.setAttribute('cy', cy);
    tip.replaceChildren(...group.map(h => {
      const row = document.createElement('span'); row.className = 'chart-tip__row';
      const place = document.createElement('span'); place.className = 'chart-tip__place'; place.textContent = `${h.name}, ${h.d.year}`;
      const value = document.createElement('span'); value.className = 'chart-tip__value'; value.textContent = `${L.pct1(h.d.value)} could read`;
      row.append(place, value);
      return row;
    }));
    tip.hidden = false;
    const tw = tip.offsetWidth, th = tip.offsetHeight;
    const left = Math.max(0, Math.min(dims.w - tw, cx - tw / 2));
    const top = cy - th - 14 < 0 ? cy + 14 : cy - th - 14;
    tip.style.left = left + 'px';
    tip.style.top = top + 'px';
  }
  svg.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') showTipAt(e.clientX, e.clientY); });
  svg.addEventListener('pointerdown', e => showTipAt(e.clientX, e.clientY));
  svg.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') hideTip(); });
  document.addEventListener('pointerdown', e => { if (!svg.contains(e.target)) hideTip(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') hideTip(); });

  /* ---------------- Steps ---------------- */
  const W = y => valueAt('World', y);
  const span = name => { const a = first(name), b = last(name); return { a, b }; };
  function describeCountry(name) {
    const { a, b } = span(name);
    if (a === b) return `${name} has 1 estimate, ${pct(a.value)} in ${a.year}`;
    return `${name} goes from ${pct(a.value)} in ${a.year} to ${pct(b.value)} in ${b.year}`;
  }

  const explore = { picked: ['Brazil'], highlight: 'Brazil' };

  const STEPS = {
    1: {
      state: () => ({ worldTo: X0, labels: 'inline' }),
      summary: () => `The chart shows a single point: in ${W(X0).year}, ${pct(W(X0).value)} of the world's adults could read and write.`,
      table: () => ({ title: `World, ${X0}`, names: ['World'], to: X0 }),
    },
    2: {
      state: () => ({ worldTo: 1900, labels: 'inline' }),
      summary: () => `The world line rises slowly, from ${pct(W(X0).value)} in ${X0} to ${pct(W(1900).value)} in 1900.`,
      table: () => ({ title: `World, ${X0} to 1900`, names: ['World'], to: 1900 }),
    },
    3: {
      state: () => ({ worldTo: last('World').year, labels: 'column',
        annotations: [{ year: 1910, text: 'growth speeds up', pos: 'above-left' }, { year: 1950, text: 'measures change' }, { year: 1975, text: 'more than half' }] }),
      summary: () => `The world line climbs from ${pct(W(1900).value)} in 1900 to ${pct(W(1940).value)} in 1940, dips to ${pct(W(1950).value)} in 1950, most likely because of changes in how literacy was measured, then rises to ${pct(W(1975).value)} in 1975 and ${pct(last('World').value)} in ${last('World').year}.`,
      table: () => ({ title: `World, ${X0} to ${last('World').year}`, names: ['World'] }),
    },
    4: {
      state: () => ({ worldTo: last('World').year, labels: 'column', fadeCountries: true,
        countries: [{ name: 'Italy', role: 'other' }, { name: 'Mexico', role: 'other' }, { name: 'India', role: 'highlight' }] }),
      summary: () => `Next to the world line, ${['Italy', 'Mexico', 'India'].map(n => `${n} rises from ${pct(first(n).value)} in ${first(n).year} to ${pct(last(n).value)} in ${last(n).year}`).join(', ').replace(/, (India)/, ', and $1')}.`,
      table: () => ({ title: 'Italy, Mexico and India, with the world', names: ['Italy', 'Mexico', 'India', 'World'] }),
    },
    5: {
      state: () => ({ worldTo: last('World').year, labels: 'column',
        countries: explore.picked.map(n => ({ name: n, role: n === explore.highlight ? 'highlight' : 'other' })) }),
      summary: () => {
        const w = `The world line rises from ${pct(W(X0).value)} in ${X0} to ${pct(last('World').value)} in ${last('World').year}`;
        if (!explore.picked.length) return w + '; no countries are picked yet.';
        const order = [explore.highlight, ...explore.picked.filter(n => n !== explore.highlight)];
        return w + '; ' + order.map(describeCountry).join('; ') + '.';
      },
      table: () => ({ title: explore.picked.length ? 'Your countries, with the world' : 'World', names: [...explore.picked, 'World'] }),
    },
  };

  const stepEls = [...document.querySelectorAll('.step')];
  const liveSummary = document.getElementById('chart-summary');
  let active = 0;

  function updateSummaries() {
    stepEls.forEach(s => { s.querySelector('.summary-text').textContent = STEPS[s.dataset.step].summary(); });
  }

  function setStep(n, opts) {
    opts = opts || {};
    if (n === active && !opts.force) return;
    const prev = active;
    active = n;
    stepEls.forEach(s => s.classList.toggle('is-active', +s.dataset.step === n));
    const forward = n > prev;
    if (!forward) drawnTo = null;
    render(STEPS[n].state(), forward && !opts.noAnimate);
    liveSummary.textContent = STEPS[n].summary();
  }

  /* ---------------- Scroll ---------------- */
  const figure = document.getElementById('figure');
  function pickStep() {
    const vh = window.innerHeight;
    const phone = window.matchMedia('(max-width: 760px)').matches;
    const fb = figure.getBoundingClientRect().bottom;
    const line = phone ? fb + (vh - fb) * 0.4 : vh * 0.55;
    let n = 1;
    stepEls.forEach(s => { if (s.querySelector('.step__card').getBoundingClientRect().top <= line) n = +s.dataset.step; });
    // Keyboard focus wins while the focused step's card is still on screen.
    const focused = document.activeElement && document.activeElement.closest && document.activeElement.closest('.step');
    if (focused) {
      const r = focused.querySelector('.step__card').getBoundingClientRect();
      if (r.bottom > 0 && r.top < vh) n = +focused.dataset.step;
    }
    setStep(n);
  }
  let ticking = false;
  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { ticking = false; pickStep(); });
  }, { passive: true });

  // Keyboard: moving focus into a step makes it the active one.
  stepEls.forEach(s => s.addEventListener('focusin', () => setStep(+s.dataset.step)));

  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { measure(); render(STEPS[active].state(), false); pickStep(); }, 120);
  });

  /* ---------------- Tables ---------------- */
  const dialog = document.getElementById('table-dialog');
  const dialogTitle = document.getElementById('table-dialog-title');
  const dialogBody = document.getElementById('table-dialog-body');
  let opener = null;

  function buildTable(spec) {
    const table = document.createElement('table');
    table.className = 'data-table';
    const cap = table.createCaption();
    cap.textContent = 'Share of adults (15+) who can read and write. Source: Our World in Data, CC BY 4.0.';
    const thead = table.createTHead().insertRow();
    ['Place', 'Year', 'Share who can read'].forEach((h, i) => {
      const th = document.createElement('th'); th.scope = 'col'; th.textContent = h;
      if (i > 0) th.className = 'num';
      thead.appendChild(th);
    });
    const tbody = table.createTBody();
    spec.names.forEach(name => {
      seriesOf(name).filter(d => d.year >= X0 && (spec.to == null || d.year <= spec.to)).forEach(d => {
        const tr = tbody.insertRow();
        const th = document.createElement('th'); th.scope = 'row'; th.textContent = name; tr.appendChild(th);
        const y = tr.insertCell(); y.className = 'num'; y.textContent = d.year;
        const v = tr.insertCell(); v.className = 'num'; v.textContent = d.value.toFixed(1) + '%';
      });
    });
    return table;
  }

  document.querySelectorAll('[data-table]').forEach(btn => btn.addEventListener('click', () => {
    const n = +btn.dataset.table;
    const spec = STEPS[n].table();
    opener = btn;
    dialogTitle.textContent = `Step ${n} table: ${spec.title}`;
    dialogBody.replaceChildren(buildTable(spec));
    const note = document.createElement('p');
    note.className = 'tl-small';
    note.textContent = 'Values are shown to 1 decimal place. The chart and text round them to whole numbers.';
    dialogBody.appendChild(note);
    dialog.showModal();
    dialogBody.scrollTop = 0;
  }));
  document.getElementById('table-dialog-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => { if (opener) opener.focus(); });

  /* ---------------- Explore ---------------- */
  const MAX = 3;
  const search = document.getElementById('country-search');
  const list = document.getElementById('country-list');
  const status = document.getElementById('picker-status');
  const picked = document.getElementById('picked');
  const names = [...COUNTRIES.keys()]
    .filter(n => COUNTRIES.get(n).some(d => d.year >= X0))
    .sort((a, b) => a.localeCompare(b, 'en'));
  const fold = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  // Plain-language coverage for a picked country, so sparse or old data is obvious.
  function coverageNote(name) {
    const s = seriesOf(name).filter(d => d.year >= X0);
    const latest = s[s.length - 1];
    const span = s.length === 1 ? `Only 1 estimate, from ${s[0].year}.` : `${s.length} estimates, ${s[0].year} to ${latest.year}.`;
    const recentCut = last('World').year - 15;
    return latest.year < recentCut ? `${span} No estimate since ${latest.year}.` : span;
  }

  function metaFor(name) {
    const s = seriesOf(name).filter(d => d.year >= X0);
    return s.length === 1 ? `1 estimate, ${s[0].year}` : `${s.length} estimates, ${s[0].year}–${s[s.length - 1].year}`;
  }

  function buildList() {
    const q = fold(search.value.trim());
    list.replaceChildren();
    const shown = names.filter(n => !q || fold(n).includes(q));
    if (!shown.length) {
      const p = document.createElement('p'); p.className = 'picker__empty';
      p.textContent = `No country matches “${search.value.trim()}”. Try a shorter search.`;
      list.appendChild(p);
      return;
    }
    const full = explore.picked.length >= MAX;
    shown.forEach(n => {
      const label = document.createElement('label');
      label.className = 'picker__option';
      const box = document.createElement('input');
      box.type = 'checkbox'; box.value = n;
      box.checked = explore.picked.includes(n);
      box.disabled = full && !box.checked;
      const name = document.createElement('span'); name.textContent = n;
      const meta = document.createElement('span'); meta.className = 'picker__option-meta'; meta.textContent = metaFor(n);
      box.tabIndex = -1;
      label.append(box, name, meta);
      list.appendChild(label);
    });
    setRoving(lastFocused);
  }

  // One Tab stop for the whole list; arrow keys move within it.
  let lastFocused = null;
  function setRoving(value) {
    const boxes = [...list.querySelectorAll('input:not(:disabled)')];
    if (!boxes.length) return;
    const target = boxes.find(b => b.value === value) || boxes[0];
    boxes.forEach(b => { b.tabIndex = b === target ? 0 : -1; });
  }

  function updateStatus() {
    const k = explore.picked.length;
    status.textContent = k >= MAX
      ? `You've picked ${MAX} of ${MAX}. Remove one to swap in another.`
      : `${k} of ${MAX} picked. ${names.length} countries and territories to choose from.`;
  }

  function buildPicked() {
    picked.replaceChildren();
    if (explore.picked.length) {
      const h = document.createElement('p'); h.className = 'tl-label-text'; h.style.margin = '0'; h.textContent = 'Your countries';
      picked.appendChild(h);
    }
    explore.picked.forEach(n => {
      const row = document.createElement('div');
      row.className = 'picked__item' + (n === explore.highlight ? ' is-highlight' : '');
      const sw = document.createElement('span'); sw.className = 'picked__swatch'; sw.setAttribute('aria-hidden', 'true');
      const nm = document.createElement('span'); nm.className = 'picked__name'; nm.textContent = n;
      const cov = document.createElement('span'); cov.className = 'picked__meta';
      cov.textContent = coverageNote(n);
      const btns = document.createElement('span'); btns.className = 'picked__btns';
      const hb = document.createElement('button');
      hb.type = 'button'; hb.className = 'tl-btn tl-btn--quiet tl-btn--sm';
      hb.textContent = n === explore.highlight ? 'Highlighted' : 'Highlight';
      hb.setAttribute('aria-pressed', String(n === explore.highlight));
      hb.setAttribute('aria-label', `Highlight ${n}`);
      hb.addEventListener('click', () => { explore.highlight = n; refreshExplore(`${n} is now highlighted.`, `[aria-label="Highlight ${CSS.escape(n)}"]`); });
      const rb = document.createElement('button');
      rb.type = 'button'; rb.className = 'tl-btn tl-btn--quiet tl-btn--sm';
      rb.textContent = 'Remove';
      rb.setAttribute('aria-label', `Remove ${n}`);
      rb.addEventListener('click', () => { removeCountry(n); search.focus(); });
      btns.append(hb, rb);
      row.append(sw, nm, btns, cov);
      picked.appendChild(row);
    });
  }

  // The picks live in the page address, so a teacher can share a set comparison.
  function writeHash() {
    const parts = explore.picked.map(encodeURIComponent).join(',');
    const hl = explore.highlight ? '&highlight=' + encodeURIComponent(explore.highlight) : '';
    history.replaceState(null, '', '#explore=' + parts + hl);
  }
  function readHash() {
    const m = location.hash.match(/^#explore=([^&]*)(?:&highlight=(.*))?$/);
    if (!m) return false;
    const picks = m[1].split(',').map(decodeURIComponent).filter(n => COUNTRIES.has(n));
    explore.picked = [...new Set(picks)].slice(0, MAX);
    const hl = m[2] ? decodeURIComponent(m[2]) : null;
    explore.highlight = explore.picked.includes(hl) ? hl : explore.picked[0] || null;
    return true;
  }
  function shareUrl() {
    writeHash();
    return location.href;
  }

  function refreshExplore(message, refocus) {
    buildList(); buildPicked(); updateStatus(); updateSummaries();
    if (active === 5 || location.hash.startsWith('#explore=')) writeHash();
    if (message) status.textContent = message + ' ' + status.textContent;
    if (active === 5) { render(STEPS[5].state(), false); liveSummary.textContent = STEPS[5].summary(); }
    if (refocus) { const b = picked.querySelector(refocus); if (b) b.focus(); }
  }
  function addCountry(n) {
    if (explore.picked.includes(n) || explore.picked.length >= MAX) return;
    explore.picked.push(n);
    if (!explore.highlight) explore.highlight = n;
  }
  function removeCountry(n) {
    explore.picked = explore.picked.filter(p => p !== n);
    if (explore.highlight === n) explore.highlight = explore.picked[0] || null;
    refreshExplore(`Removed ${n}.`);
  }

  list.addEventListener('change', e => {
    const box = e.target;
    if (box.type !== 'checkbox') return;
    const n = box.value;
    if (box.checked) addCountry(n); else { explore.picked = explore.picked.filter(p => p !== n); if (explore.highlight === n) explore.highlight = explore.picked[0] || null; }
    refreshExplore(box.checked ? `Added ${n}.` : `Removed ${n}.`);
    const again = list.querySelector(`input[value="${CSS.escape(n)}"]`);
    if (again) again.focus();
  });
  search.addEventListener('input', () => { buildList(); });
  search.addEventListener('focus', () => {
    if (!window.matchMedia('(max-width: 760px)').matches) return;
    setTimeout(() => {
      const fb = figure.getBoundingClientRect().bottom;
      const top = search.getBoundingClientRect().top;
      if (top < fb + 8 || top > window.innerHeight * 0.75) window.scrollBy(0, top - fb - 48);
    }, 50);
  });
  search.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { const b = list.querySelector('input:not(:disabled)'); if (b) { e.preventDefault(); b.focus(); } }
  });
  list.addEventListener('keydown', e => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const boxes = [...list.querySelectorAll('input:not(:disabled)')];
    const i = boxes.indexOf(document.activeElement);
    if (i < 0) return;
    e.preventDefault();
    if (e.key === 'ArrowUp' && i === 0) { search.focus(); return; }
    const next = boxes[Math.max(0, Math.min(boxes.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))];
    lastFocused = next.value;
    setRoving(lastFocused);
    next.focus();
  });
  list.addEventListener('focusin', e => { if (e.target.type === 'checkbox') { lastFocused = e.target.value; setRoving(lastFocused); } });

  const copyBtn = document.getElementById('copy-link');
  const copyStatus = document.getElementById('copy-status');
  copyBtn.addEventListener('click', async () => {
    const url = shareUrl();
    try {
      await navigator.clipboard.writeText(url);
      copyStatus.textContent = 'Link copied. Anyone who opens it sees these countries.';
    } catch (e) {
      copyStatus.textContent = 'Copy this link: ' + url;
    }
  });

  /* ---------------- Start ---------------- */
  const sharedPicks = readHash();
  buildList(); buildPicked(); updateStatus(); updateSummaries();
  measure();
  setStep(1, { force: true, noAnimate: true });
  pickStep();
  if (location.hash === '#explore' || sharedPicks) {
    document.getElementById('step-5').scrollIntoView({ block: 'start' });
    setStep(5, { noAnimate: true });
  }
  document.querySelector('.skip-link').addEventListener('click', () => {
    setTimeout(() => { setStep(5); document.getElementById('explore').focus({ preventScroll: true }); }, 0);
  });

  // For the automated tests.
  window.__story = { setStep, explore, refreshExplore, addCountry, showTipAt, get active() { return active; } };
})();
