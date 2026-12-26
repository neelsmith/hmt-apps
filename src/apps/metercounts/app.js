// Browser UI for the meter counts app: enter a metrical position (3.2) or a range (3.2-5.2), see a bar chart of how often each word
// token that lies there occurs in the scanned lines of one manuscript, click a bar to list the passages with that token, click a
// passage to see its page, scanned.  The table can be downloaded as CSV.  Uses the shared sources inlined ahead of this file.
//
// Location hash: `#q=<position or range>[&mode=<begins|ends|follows|precedes>][&m=<version URN>][&order=count][&min=<n>][&b=<token>][&p=<passage>]`.
(function () {
  const $ = id => document.getElementById(id);
  const LIMIT = 60;                // passages listed at once
  const DEBOUNCE = 250;
  const SVG = 'http://www.w3.org/2000/svg';
  const MODES = ['begins', 'ends', 'follows', 'precedes'];

  /** @type {any} */ let release = null;
  /** @type {Map<string, any>} */ let textIndex = new Map();
  /** @type {Map<string, string>} */ let versionLabels = new Map();
  /** @type {Map<string, string>} */ let pageLabels = new Map();
  /** @type {Map<string, string[]>} */ let surfacesOf = new Map();
  /** @type {any} */ let pageView = null;
  /** The accepted scansion records by passage. @type {Map<string, Record<string, string>[]>} */ let scanIdx = new Map();
  /** The versions of the Iliad (manuscripts) that have at least one accepted scansion. @type {Set<string>} */ let scannedVersions = new Set();
  /** The scanned lines of a version, in text order, made when it is first searched. @type {Map<string, {pk: string, line: ScannedLine}[]>} */ const linesOf = new Map();
  /** @type {{query: SlotQuery, mode: string} | null} */ let current = null;   // the count on show
  /** The tokens that match, by word (folded) and passage; and by passage. @type {Map<string, Map<string, LineToken>>} */ let occ = new Map();
  /** @type {Map<string, LineToken[]>} */ let hitsByKey = new Map();
  /** @type {TokenCount[]} */ let allCounts = [];    // every word form found
  /** @type {TokenCount[]} */ let counts = [];       // those shown: at least `minCount` times, in the chosen order
  let typed = '';                  // as the user typed it
  let selBar = '';                 // folded token of the chosen bar
  let selPassage = '';
  let ownHash = null;
  let timer = 0;
  let serial = 0;                  // each count has one: a slower one that is overtaken is dropped

  const plural = (n, one, many) => `${n.toLocaleString('en')} ${n === 1 ? one : many}`;
  const radio = name => document.querySelector(`input[name=${name}]:checked`).value;
  const textKind = () => 'normalized';      // the text that was scanned
  const mode = () => radio('mode');
  const order = () => radio('order');
  const minCount = () => Math.max(1, Math.floor(Number($('minc').value)) || 1);
  const setStatus = msg => { $('status').textContent = msg; };

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function svg(tag, attrs, text) {
    const e = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs || {})) e.setAttribute(k, String(v));
    if (text !== undefined) e.textContent = text;
    return e;
  }

  // --- loading -------------------------------------------------------------------

  function start(rel) {
    release = rel;
    setStatus('Reading the texts…');
    setTimeout(() => {
      textIndex = buildTextIndex(rel);
      versionLabels = new Map(rel.ctsCatalog().map(c => [c.urn, `${c.workTitle} — ${c.versionLabel}`]));
      const ip = indexPages(rel);
      surfacesOf = ip.surfacesOf;
      pageLabels = new Map();
      for (const c of codices(rel)) for (const p of c.pages) pageLabels.set(p.urn, `${c.label}, ${p.short}`);
      pageView = createPageView({ release: rel, textIndex, versionLabels, pageLabels, surfacesOf, passagesOn: ip.passagesOn });
      scanIdx = scansionRecords(rel);
      scannedVersions = new Set([...scanIdx.keys()].map(k => versionOf(k)));
      linesOf.clear();
      // the menu of manuscripts: those with at least one scanned line of the Iliad, the Venetus A to start with
      const menu = $('ms');
      menu.textContent = '';
      const vs = [...scannedVersions].sort((x, y) => (versionLabels.get(x) ?? x).localeCompare(versionLabels.get(y) ?? y));
      for (const v of vs) menu.appendChild(new Option((versionLabels.get(v) ?? v).replace(/^.*? — /, ''), v));
      const venetusA = vs.find(v => /Venetus A\b/.test(versionLabels.get(v) ?? '')) ?? vs[0];
      if (venetusA) menu.value = venetusA;
      setStatus(vs.length
        ? `${rel.library.name}: ${plural(vs.length, 'manuscript', 'manuscripts')} with scanned lines of the Iliad`
        : `${rel.library.name}: this release has no scansions of the Iliad, so there is nothing to count`);
      menu.disabled = vs.length === 0;
      for (const e of [$('q'), $('go')]) e.disabled = vs.length === 0;
      $('drop').hidden = true;
      route();
      if (!current) $('q').focus();
    }, 0);
  }

  function showProblem(msg) {
    setStatus('');
    $('problem').textContent = msg;
    $('drop').hidden = false;
  }

  async function loadFile(file) {
    setStatus(`Reading ${file.name}…`);
    try { start(await readDroppedRelease(file)); }
    catch (e) { showProblem(`${file.name}: ${e.message || e}`); }
  }

  // --- the scanned lines of a manuscript -----------------------------------------------

  /** The scanned lines of a version with the positions of their tokens: made in pieces, so that the page stays alive. */
  function scannedLines(version) {
    const done = linesOf.get(version);
    if (done) return Promise.resolve(done);
    const texts = textsOfVersion(textIndex, version);
    const x = texts.find(t => t.kind === textKind()) ?? texts[0];
    const t = x && textIndex.get(x.urn);
    /** @type {{pk: string, line: ScannedLine}[]} */ const out = [];
    if (!t) { linesOf.set(version, out); return Promise.resolve(out); }
    const refs = hexameterRefs(t.refs);
    return new Promise(resolve => {
      let at = 0;
      const step = () => {
        const end = Math.min(refs.length, at + 400);
        setStatus(`Reading the scansions of ${(versionLabels.get(version) ?? version).replace(/^.*? — /, '')}… ${Math.round(100 * at / refs.length)}%`);
        for (; at < end; at++) {
          const ref = refs[at];
          const records = scanIdx.get(version + ref);
          if (!records) continue;
          const raw = (t.raw || t.texts)[t.pos.get(ref)];
          for (const r of records) {
            if (!recordScansText(r, raw)) continue;
            const line = scannedLine(raw, recordReading(r));
            if (line) { out.push({ pk: version + ref, line }); break; }
          }
        }
        if (at < refs.length) setTimeout(step, 0);
        else { linesOf.set(version, out); setStatus(`${release.library.name}: ${plural(scannedVersions.size, 'manuscript', 'manuscripts')} with scanned lines of the Iliad`); resolve(out); }
      };
      step();
    });
  }

  // --- the page ---------------------------------------------------------------------------

  /** An Iliad line that has an accepted scansion of its text, drawn as scansion.html draws it, with the matching words' syllables marked. */
  function fillScanned(box, pk) {
    const m = /^(urn:cts:[^:]+:[^:]+:)(.*)$/.exec(pk);
    const version = m && ctsVersionOf(m[1]);
    if (!m || !version || sectionOf(pk) !== 'iliad') return false;
    const texts = textsOfVersion(textIndex, version);
    const x = texts.find(t => t.kind === textKind()) ?? texts[0];
    const t = x && textIndex.get(x.urn);
    const i = t ? t.pos.get(m[2]) : undefined;
    if (!t || i === undefined) return false;
    const raw = (t.raw || t.texts)[i];
    const ok = (scanIdx.get(version + m[2]) || []).filter(r => recordScansText(r, raw));
    // only the word of the chosen bar in the chosen passage is marked, not every word of the line (or of the page) at that position
    const tok = pk === selPassage ? occ.get(selBar)?.get(pk) : null;
    const matches = tok ? [{ start: tok.start, end: tok.end }] : [];
    let done = false;
    for (const r of ok) {
      const reading = recordReading(r);
      const line = renderScannedLine(reading, { showCaesura: $('show-caes').checked });
      const hit = matchedSyllables(raw, reading, matches);
      if (!hit) continue;
      [...line.querySelectorAll('.sc-syl')].forEach((s, k) => { if (hit.has(k)) s.classList.add('hit'); });
      const w = el('div');
      w.appendChild(line);
      box.appendChild(w);
      done = true;
    }
    if (done) box.classList.add('scanned');
    return done;
  }

  /** The text of a passage in a container; a scholion's lemma and comment in their own parts. */
  function fillText(box, pk) {
    box.lang = 'grc';
    if (fillScanned(box, pk)) return;
    const parts = passageText(textIndex, pk, textKind()).parts;
    if (!parts.length) { box.appendChild(el('span', 'hint', '(text not available in this release)')); return; }
    parts.forEach((p, i) => {
      if (parts.length === 1 && !p.part) { box.append(p.text); return; }
      if (i) box.appendChild(document.createTextNode(' '));
      box.appendChild(el('span', p.part === 'lemma' ? 'lemma' : '', p.text));
    });
  }

  const isHit = pk => pk === selPassage;

  // --- counting ---------------------------------------------------------------------

  const ABOUT = $('about').innerHTML;
  function setAbout(msg) { $('about').textContent = msg; }

  function clearResults(note) {
    current = null; allCounts = []; counts = []; selBar = ''; selPassage = ''; occ = new Map(); hitsByKey = new Map();
    $('chartbox').hidden = true;
    $('chart').replaceChildren();
    $('tablebox').replaceChildren();
    $('passages').replaceChildren(el('p', 'hint', 'Click a bar to list the passages with that word.'));
    $('page').replaceChildren(el('p', 'hint', 'Choose a passage to see its page.'));
    if (note === null) $('about').innerHTML = ABOUT; else setAbout(note);
  }

  /** Run the count in the form; `how`: 'push' to add a history entry, 'replace' to replace it, 'none' for none. */
  async function search(how) {
    clearTimeout(timer);
    const mine = ++serial;
    typed = $('q').value.trim();
    const parsed = parseSlotQuery(typed);
    const modes = document.querySelectorAll('input[name=mode]');
    if (!typed || 'error' in parsed) {
      clearResults(!typed ? null : /** @type {any} */ (parsed).error);
      for (const r of modes) r.disabled = false;
      go(how);
      return;
    }
    const q = parsed.query;
    for (const r of modes) r.disabled = q.to !== null;      // a range has no mode
    const version = $('ms').value;
    if (!version) return;
    const keepBar = selBar;
    clearResults('Counting…');
    const lines = await scannedLines(version);
    if (mine !== serial) return;
    current = { query: q, mode: mode() };
    /** @type {Map<string, {form: Map<string, number>, count: number, passages: string[]}>} */ const byToken = new Map();
    for (const { pk, line } of lines) {
      for (const tok of tokensAt(line, q, current.mode)) {
        const key = fold(tok.text);
        let g = byToken.get(key);
        if (!g) byToken.set(key, g = { form: new Map(), count: 0, passages: [] });
        g.count++;
        if (g.passages[g.passages.length - 1] !== pk) g.passages.push(pk);
        const f = tok.text.toLowerCase();
        g.form.set(f, (g.form.get(f) ?? 0) + 1);
        let o = occ.get(key);
        if (!o) occ.set(key, o = new Map());
        if (!o.has(pk)) o.set(pk, tok);
        const h = hitsByKey.get(pk);
        if (h) h.push(tok); else hitsByKey.set(pk, [tok]);
      }
    }
    allCounts = sortCounts([...byToken].map(([token, g]) => ({
      token, count: g.count, passages: g.passages,
      form: [...g.form].sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1))[0][0],
    })), 'alpha');
    const total = allCounts.reduce((n, r) => n + r.count, 0);
    const what = q.to !== null ? `at ${q.from}–${q.to}` : ({ begins: `beginning at ${q.from}`, ends: `ending at ${q.from}`, follows: `following ${q.from}`, precedes: `preceding ${q.from}` })[current.mode];
    setAbout(total
      ? `${plural(total, 'word', 'words')} ${what}, in ${plural(hitsByKey.size, 'line', 'lines')}, as ${plural(allCounts.length, 'different word form', 'different word forms')}.`
      : `No word ${what} in the scanned lines of this manuscript.`);
    $('chartbox').hidden = !total;
    $('page').replaceChildren(el('p', 'hint', 'Choose a passage to see its page.'));
    if (!total) { counts = []; drawChart(); drawTable(); $('passages').replaceChildren(el('p', 'hint', 'No matches.')); }
    else showCounts(keepBar);
    go(how);
  }

  /** Show the word forms that pass the cutoff, in the chosen order; keep the chosen bar if it is still there. */
  function showCounts(keepBar, preservePage = false) {
    const min = minCount();
    counts = sortCounts(atLeast(allCounts, min), order());
    const sorted = order() === 'count' ? 'by count' : 'alphabetically';
    $('chartnote').textContent = counts.length
      ? `${min > 1 ? `${plural(counts.length, 'word form', 'word forms')} of ${allCounts.length} occur ${min} or more times. ` : ''}Occurrences of each word form, sorted ${sorted}. Click a bar to list its passages.`
      : `No word form occurs ${min} or more times; the most frequent occurs ${Math.max(...allCounts.map(c => c.count))} times.`;
    $('csv').disabled = !counts.length;
    drawChart();
    drawTable();
    if (keepBar && counts.some(c => c.token === keepBar)) {
      if (preservePage) { selBar = keepBar; markBar(); } else selectBar(keepBar);   // the list and page of a bar still shown stay as they are
    } else { selBar = ''; selPassage = ''; $('passages').replaceChildren(el('p', 'hint', 'Click a bar to list the passages with that word.')); $('page').replaceChildren(el('p', 'hint', 'Choose a passage to see its page.')); }
  }

  // --- the chart -------------------------------------------------------------------------------

  function drawChart() {
    const box = $('chart');
    box.textContent = '';
    if (!counts.length) return;
    const step = 30, left = 44, right = 12, top = 20, plot = 190, labelRoom = 120;
    const width = Math.max(box.clientWidth || 0, left + right + counts.length * step);
    const height = top + plot + labelRoom;
    const ticks = niceTicks(Math.max(...counts.map(c => c.count)));
    const top_ = ticks[ticks.length - 1];
    const y = v => top + plot - (v / top_) * plot;
    const s = svg('svg', { width, height, viewBox: `0 0 ${width} ${height}` });
    const axis = svg('g', { class: 'axis' });
    for (const t of ticks) {
      axis.appendChild(svg('line', { class: 'grid', x1: left, x2: width - right, y1: y(t), y2: y(t) }));
      axis.appendChild(svg('text', { x: left - 6, y: y(t) + 4, 'text-anchor': 'end' }, t.toLocaleString('en')));
    }
    s.appendChild(axis);
    counts.forEach((c, i) => {
      const cx = left + step * i + step / 2;
      const g = svg('g', { class: 'barg', tabindex: 0, role: 'button', 'data-token': c.token,
        'aria-label': `${c.form}: ${plural(c.count, 'occurrence', 'occurrences')} in ${plural(c.passages.length, 'passage', 'passages')}` });
      g.appendChild(svg('title', {}, `${c.form}: ${c.count} (${plural(c.passages.length, 'passage', 'passages')})`));
      const bh = Math.max(1, (c.count / top_) * plot);
      g.appendChild(svg('rect', { class: 'hitarea', x: cx - step / 2, y: top, width: step, height: plot + 4, fill: 'transparent' }));
      g.appendChild(svg('rect', { class: 'bar', x: cx - step * 0.35, y: top + plot - bh, width: step * 0.7, height: bh, rx: 2 }));
      g.appendChild(svg('text', { class: 'val', x: cx, y: top + plot - bh - 4, 'text-anchor': 'middle' }, String(c.count)));
      const lab = svg('text', { class: 'tick', x: cx + 4, y: top + plot + 12, 'text-anchor': 'end', lang: 'grc',
        transform: `rotate(-55 ${cx + 4} ${top + plot + 12})` }, c.form);
      g.appendChild(lab);
      s.appendChild(g);
    });
    s.appendChild(svg('line', { class: 'grid', x1: left, x2: width - right, y1: y(0), y2: y(0), stroke: 'var(--muted)' }));
    box.appendChild(s);
    markBar();
  }

  /** Fold the chart up (or open it again): the bars and their controls go, leaving the passages more room. */
  function setFolded(folded) {
    $('chartbox').classList.toggle('folded', folded);
    $('fold').textContent = folded ? 'Show chart' : 'Fold up chart';
    $('fold').setAttribute('aria-expanded', String(!folded));
    $('fold').title = folded ? 'Show the bar chart again' : 'Fold the chart up to leave more room for the passages';
    updateFoldNote();
  }

  /** While the chart is folded, say which word form is chosen. */
  function updateFoldNote() {
    const c = counts.find(x => x.token === selBar);
    $('foldnote').textContent = !counts.length ? '' : c ? `Chosen: ${c.form} (${plural(c.count, 'occurrence', 'occurrences')})` : 'No bar chosen';
    $('foldnote').lang = c ? 'grc' : 'en';
  }

  function markBar() {
    updateFoldNote();
    for (const g of $('chart').querySelectorAll('.barg')) {
      const on = g.dataset.token === selBar;
      g.classList.toggle('on', on);
      g.setAttribute('aria-pressed', String(on));
    }
  }

  function drawTable() {
    const box = $('tablebox');
    box.textContent = '';
    if (!counts.length) return;
    const t = el('table');
    const head = t.createTHead().insertRow();
    for (const [h, num] of [['Word form', false], ['Occurrences', true], ['Passages', true]]) {
      const th = el('th', num ? 'num' : '', h);
      th.scope = 'col';
      head.appendChild(th);
    }
    const body = t.createTBody();
    for (const c of counts) {
      const r = body.insertRow();
      const b = el('button', '', c.form);
      b.type = 'button'; b.lang = 'grc'; b.dataset.token = c.token;
      r.insertCell().appendChild(b);
      for (const v of [c.count, c.passages.length]) {
        const td = r.insertCell();
        td.className = 'num';
        td.textContent = v.toLocaleString('en');
      }
    }
    box.appendChild(t);
  }

  function downloadCsv() {
    if (!counts.length) return;
    const blob = new Blob(['﻿', toCsv(counts)], { type: 'text/csv;charset=utf-8' });   // BOM: spreadsheets read UTF-8 right
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = csvFile();
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // --- passages of a bar and the page ---------------------------------------------------------------

  function selectBar(token) {
    selBar = token;
    selPassage = '';
    markBar();
    renderList();
    $('page').replaceChildren(el('p', 'hint', 'Choose a passage to see its page.'));
  }

  function renderList() {
    const box = $('passages');
    box.textContent = '';
    const c = counts.find(x => x.token === selBar);
    if (!c) { box.appendChild(el('p', 'hint', 'Click a bar to list the passages with that word.')); return; }
    const h = el('div', 'vh');
    h.lang = 'grc';
    h.appendChild(document.createTextNode(c.form));
    h.appendChild(el('span', 'n', ` — ${plural(c.count, 'occurrence', 'occurrences')} in ${plural(c.passages.length, 'passage', 'passages')}`));
    box.appendChild(h);
    const rows = el('div');
    box.appendChild(rows);
    let shown = 0;
    const more = el('button', 'btn more');
    more.type = 'button';
    const step = upTo => {
      const end = Math.min(c.passages.length, upTo ?? shown + LIMIT);
      for (; shown < end; shown++) rows.appendChild(rowFor(c.passages[shown], c.token));
      more.hidden = shown >= c.passages.length;
      more.textContent = `Show more (${c.passages.length - shown} left)`;
    };
    more.addEventListener('click', () => step());
    box.appendChild(more);
    const at = selPassage ? c.passages.indexOf(selPassage) : -1;
    step(at >= 0 ? Math.max(LIMIT, at + 1) : undefined);
  }

  /** A row: the position of the word in bold and the passage in parentheses, the page, and the line around the word. */
  function rowFor(pk, token) {
    const tok = /** @type {LineToken} */ (occ.get(token)?.get(pk));
    const b = pvRowEl();
    b.dataset.passage = pk;
    if (pk === selPassage) b.classList.add('on');
    const ref = el('span', 'ref');
    ref.append(el('strong', 'slots', tok.label), ' (', pvPassageLink(pk, refOf(pk)), ')');
    b.appendChild(ref);
    const pages = surfacesOf.get(pk);
    b.appendChild(el('span', 'pg', `${versionLabels.get(versionOf(pk)) ?? versionOf(pk)} · ${pages ? (pageLabels.get(pages[0]) ?? pages[0]) : 'no page in the DSE records'}`));
    const text = lineText(pk);
    const from = Math.max(0, tok.start - 36), to = Math.min(text.length, tok.end + 36);
    const s = el('span', 'snip');
    s.lang = 'grc';
    s.append((from > 0 ? '…' : '') + text.slice(from, tok.start));
    s.appendChild(el('mark', 'hit', text.slice(tok.start, tok.end)));
    s.append(text.slice(tok.end, to) + (to < text.length ? '…' : ''));
    b.appendChild(s);
    return b;
  }

  /** The text of a scanned line. @param {string} pk */
  function lineText(pk) {
    const hit = linesOf.get(versionOf(pk))?.find(x => x.pk === pk);
    return hit ? hit.line.text : '';
  }

  function showPassage(pk) {
    selPassage = pk;
    for (const r of $('passages').querySelectorAll('.row')) r.classList.toggle('on', r.dataset.passage === pk);
    pageView.show($('page'), pk, { textKind, fillText, isHit, hitLabel: `“${typed}”`, hitNoun: 'match' });
  }

  /** File name for the CSV: the query and the mode in plain ASCII. */
  function csvFile() {
    const slug = `${typed}-${current && current.query.to === null ? current.mode : 'range'}`.replace(/[^a-z0-9.]+/gi, '-').replace(/^-|-$/g, '');
    return `meter-counts-${slug || 'all'}.csv`;
  }

  // --- navigation (location hash) --------------------------------------------------------------------

  function go(how) {
    if (how === 'none') return;
    let hash = '';
    if (current) {
      const p = new URLSearchParams({ q: typed, mode: current.mode, m: $('ms').value });
      if (order() !== 'alpha') p.set('order', order());
      if (minCount() > 1) p.set('min', String(minCount()));
      if (selBar) p.set('b', selBar);
      if (selPassage) p.set('p', selPassage);
      hash = `#${p.toString()}`;
    }
    ownHash = hash || '#';
    if (how === 'replace') history.replaceState(null, '', hash || location.pathname + location.search);
    else if (hash) location.hash = hash;
    else history.pushState(null, '', location.pathname + location.search);
  }

  async function route() {
    const p = new URLSearchParams(location.hash.replace(/^#/, ''));
    const q = p.get('q');
    if (!q) { if (current) { $('q').value = ''; await search('none'); } return; }
    $('q').value = q;
    const m = p.get('m');
    if (m && [...$('ms').options].some(o => o.value === m)) $('ms').value = m;
    const md = p.get('mode');
    if (md && MODES.includes(md)) /** @type {HTMLInputElement} */ (document.querySelector(`input[name=mode][value=${md}]`)).checked = true;
    /** @type {HTMLInputElement} */ (document.querySelector(`input[name=order][value=${p.get('order') === 'count' ? 'count' : 'alpha'}]`)).checked = true;
    $('minc').value = String(Math.max(1, Math.floor(Number(p.get('min'))) || 1));
    selBar = p.get('b') ?? '';
    await search('none');
    const bar = p.get('b'), sel = p.get('p');
    if (bar && counts.some(c => c.token === bar)) {
      selectBar(bar);
      const c = counts.find(x => x.token === bar);
      if (sel && c && c.passages.includes(sel)) { selPassage = sel; renderList(); showPassage(sel); }
    }
  }

  // --- wiring ------------------------------------------------------------------------------------------

  function pick(token) { selectBar(token); go('push'); }

  $('controls').addEventListener('submit', e => { e.preventDefault(); search('push'); });
  $('q').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => search('replace'), DEBOUNCE); });
  $('ms').addEventListener('change', () => { if (release) search('push'); });
  for (const r of document.querySelectorAll('input[name=mode]')) r.addEventListener('change', () => { if (release) search('push'); });
  $('show-caes').addEventListener('change', () => { if (selPassage) showPassage(selPassage); });
  for (const r of document.querySelectorAll('input[name=order]')) {
    r.addEventListener('change', () => {
      if (allCounts.length) showCounts(selBar, true);
      go('replace');
    });
  }
  $('minc').addEventListener('input', () => {
    if (!allCounts.length) return;
    clearTimeout(timer);
    timer = setTimeout(() => { showCounts(selBar, true); go('replace'); }, DEBOUNCE);
  });
  $('fold').addEventListener('click', () => setFolded(!$('chartbox').classList.contains('folded')));
  $('chart').addEventListener('click', e => {
    const g = e.target.closest('.barg');
    if (g) pick(g.dataset.token);
  });
  $('chart').addEventListener('keydown', e => {
    const g = e.target.closest?.('.barg');
    if (!g) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(g.dataset.token); }
    else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      const bars = [...$('chart').querySelectorAll('.barg')];
      const n = bars[bars.indexOf(g) + (e.key === 'ArrowRight' ? 1 : -1)];
      if (n) { e.preventDefault(); n.focus(); }
    }
  });
  $('tablebox').addEventListener('click', e => {
    const b = e.target.closest('button[data-token]');
    if (b) pick(b.dataset.token);
  });
  $('csv').addEventListener('click', downloadCsv);
  $('passages').addEventListener('click', e => {
    const row = e.target.closest('.row');
    if (!row || e.target.closest('a.plink')) return;   // a passage link is the link's own click
    showPassage(row.dataset.passage);
    go('push');
  });
  window.addEventListener('hashchange', () => {
    const h = location.hash || '#';
    if (ownHash === h) { ownHash = null; return; }
    ownHash = null;
    if (release) route();
  });
  window.addEventListener('resize', () => { if (counts.length) drawChart(); });
  $('file').addEventListener('change', e => { if (e.target.files[0]) loadFile(e.target.files[0]); });
  window.addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('dragging'); });
  window.addEventListener('dragleave', () => document.body.classList.remove('dragging'));
  window.addEventListener('drop', e => {
    e.preventDefault(); document.body.classList.remove('dragging');
    if (e.dataTransfer.files[0]) loadFile(e.dataTransfer.files[0]);
  });

  (async function init() {
    try { start(await loadRelease()); }
    catch (e) { showProblem(`Could not load the HMT release (${e.message || e}). If you are offline, load a copy of the release from your computer.`); }
  })();
})();
