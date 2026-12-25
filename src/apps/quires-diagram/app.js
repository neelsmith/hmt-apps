// Browser UI for "Quire diagrams": a menu of the manuscripts of the release that have a quire analysis, their quires, and for the
// quire chosen a diagram of its folios with the bifolio sheets that join them.  Uses the shared sources inlined ahead of this file.
// Address: `?ms=<collection URN of the quire analysis>&quire=<quire ID>` chooses a manuscript and a quire; `?page=<URN of a codex or of a page>`
// chooses the manuscript of the codex and, for a page, the quire that has it, with the folio of the page highlighted.
(function () {
  const $ = id => document.getElementById(id);
  const n = x => x.toLocaleString('en');
  const plural = (x, one, many) => `${n(x)} ${x === 1 ? one : many}`;
  const NS = 'http://www.w3.org/2000/svg';
  function setStatus(msg) { $('status').textContent = msg; }

  /** @type {QuireAnalysis[]} */ let list = [];
  /** @type {Map<string, PageRegion[]>} */ let regionsOf = new Map();
  let chosen = '';   // ID of the quire shown
  let targetPage = '';   // the page the address asked for: highlighted in its quire

  /** @param {string} tag @param {string} [cls] @param {string} [text] */
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  /** @param {string} tag @param {Record<string, string | number>} [attrs] @param {string} [text] */
  function svg(tag, attrs = {}, text) {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
    if (text !== undefined) e.textContent = text;
    return e;
  }

  const ROW = 46, SPINE = 34, STUB = 230, TOP = 84, LEFT = 24, QW = 60;   // QW: room for the quire number at the left

  /** DSE regions of some pages. @param {string[]} urns */
  const regionsOn = urns => urns.flatMap(u => regionsOf.get(u) ?? []);

  /** Add *Iliad* and the range, the range linked to the lines in `physical-text.html`, to an SVG text element. @param {Element} text @param {{passage: string}[]} regions */
  function addRange(text, regions) {
    const range = iliadRange(regions);
    if (!range) return false;
    text.appendChild(svg('tspan', { 'font-style': 'italic' }, 'Iliad'));
    text.append(' ');
    const a = appLink(svg('a', { class: 'rng' }), 'physical-text', { text: iliadRangeUrn(regions) });
    a.appendChild(svg('tspan', {}, range));
    text.appendChild(a);
    return true;
  }

  /** The diagram of a quire: its folios one under another, each bifolio sheet a bracket joining its two folios. */
  function diagram(a, q) {
    const { rows, pairs } = quireFolios(q);
    const depth = Math.max(1, pairs.length);
    const x0 = LEFT + QW, xLabel = x0 + (depth - 1) * SPINE + STUB + 16;
    const height = TOP + rows.length * ROW + 10;
    const width = xLabel + 400;
    const s = svg('svg', { viewBox: `0 0 ${width} ${height}`, width, role: 'img', 'aria-label': `${a.manuscript}, ${q.label}: ${rows.map(r => r.folio).join(', ')}` });
    const title = svg('text', { class: 'title', x: x0, y: 30 });
    title.textContent = `${a.manuscript}, ${q.label}`;
    s.appendChild(title);
    const sub = svg('text', { class: 'sub', x: x0, y: 54 });
    if (addRange(sub, regionsOn(q.sheets.flatMap(sh => Object.values(sh.pages))))) s.appendChild(sub);
    const yOf = i => TOP + i * ROW + ROW / 2;
    // the number of the quire, at the left of the diagram: a link to the same quire (and page, if it is in this quire) in quires.html
    const inQuire = !!targetPage && rows.some(r => r.recto === targetPage || r.verso === targetPage);
    const qn = appLink(svg('a', { class: 'qnum' }), 'quires', { ms: a.urn, quire: q.id, ...(inQuire ? { page: targetPage } : {}) });
    const qt = svg('text', { x: LEFT, y: TOP + rows.length * ROW / 2 + 8 }, q.id);
    qn.appendChild(qt);
    qn.appendChild(svg('title', {}, `${q.label} in quires.html`));
    s.appendChild(qn);
    // the folio of the page the address asked for: a band behind its row
    rows.forEach((r, i) => {
      if (targetPage && (r.recto === targetPage || r.verso === targetPage)) {
        s.appendChild(svg('rect', { class: 'hit', x: LEFT - 8, y: yOf(i) - ROW / 2 + 3, width: width - LEFT, height: ROW - 6, rx: 6 }));
      }
    });
    // a bracket for each sheet: the outermost sheet has the spine farthest left
    for (const p of pairs) {
      const x = x0 + p.sheet * SPINE;
      const xe = xLabel - 6;
      const y1 = yOf(p.top);
      const d = p.bottom === null ? `M${x},${y1} H${xe}` : `M${xe},${y1} H${x} V${yOf(p.bottom)} H${xe}`;
      const path = svg('path', { class: 'bracket', d });
      const t = svg('title', {}, `Sheet ${q.sheets[p.sheet].sheet}: folios ${rows[p.top].folio}${p.bottom === null ? '' : ` and ${rows[p.bottom].folio}`}`);
      path.appendChild(t);
      s.appendChild(path);
    }
    rows.forEach((r, i) => {
      const y = yOf(i);
      const text = svg('text', { class: 'folio', x: xLabel, y: y + 7 });
      text.textContent = r.folio;
      s.appendChild(text);
      const rt = svg('text', { class: 'range', x: xLabel + 12 + 12 * r.folio.length, y: y + 6 });
      // (recto, verso): each side a link to that page in the manuscripts app
      const sides = [['recto', r.recto], ['verso', r.verso]].filter(([, urn]) => urn);
      if (sides.length) {
        rt.append('(');
        sides.forEach(([name, urn], k) => {
          if (k) rt.append(', ');
          const a = appLink(svg('a', { class: urn === targetPage ? 'rng side-hit' : 'rng' }), 'manuscripts', { page: urn });
          a.appendChild(svg('tspan', {}, name));
          rt.appendChild(a);
        });
        rt.append(')');
      }
      const regions = regionsOn([r.recto, r.verso].filter(Boolean));
      if (iliadRange(regions)) { if (sides.length) rt.append('\u00a0\u00a0\u00a0'); addRange(rt, regions); }
      if (rt.childNodes.length) s.appendChild(rt);
      const tip = svg('title', {}, `folio ${r.folio}: ${[r.recto, r.verso].filter(Boolean).map(u => u.slice(u.lastIndexOf(':') + 1)).join(', ')}`);
      text.appendChild(tip);
    });
    return s;
  }

  function showDiagram() {
    const a = list[Number($('ms').value)];
    const box = $('diagram');
    box.textContent = '';
    const q = a && a.quires.find(x => x.id === chosen);
    if (q) box.appendChild(diagram(a, q));
    for (const li of $('quire-list').children) li.classList.toggle('cur', /** @type {HTMLElement} */ (li).dataset.quire === chosen);
    for (const b of $('quire-list').querySelectorAll('button')) b.setAttribute('aria-current', String(b.dataset.quire === chosen));
  }

  /** List the quires of the chosen manuscript. */
  function showQuires() {
    const a = list[Number($('ms').value)];
    const ul = $('quire-list');
    ul.textContent = '';
    $('summary').hidden = !a;
    $('warning').hidden = !a || a.problems.length === 0;
    if (!a) { showDiagram(); return; }
    $('summary').textContent = `${a.manuscript}: ${plural(a.quires.length, 'quire', 'quires')}, ${plural(a.sheets, 'sheet', 'sheets')}`;
    if (a.problems.length) $('warning').textContent = `${plural(a.problems.length, 'sheet has', 'sheets have')} an ID that is not of the form QUIRE.SHEET and ${a.problems.length === 1 ? 'is' : 'are'} left out: ${a.problems.slice(0, 5).join(', ')}${a.problems.length > 5 ? ', …' : ''}.`;
    if (!a.quires.some(q => q.id === chosen)) chosen = '';
    for (const q of a.quires) {
      const li = el('li');
      li.dataset.quire = q.id;
      const b = el('button', '', q.label);
      b.type = 'button'; b.dataset.quire = q.id;
      b.appendChild(el('span', 'n', plural(q.sheets.length, 'sheet', 'sheets')));
      b.addEventListener('click', () => { chosen = q.id; showDiagram(); setQuery({ ms: a.urn, quire: q.id }, true); });
      li.appendChild(b);
      // the range of *Iliad* lines of the quire, a link (outside the button, which cannot hold one)
      const regions = regionsOn(q.sheets.flatMap(sh => Object.values(sh.pages)));
      const range = iliadRange(regions);
      const line = el('span', 'n rg');
      if (range) {
        line.appendChild(el('i', '', 'Iliad'));
        line.append(' ');
        line.appendChild(appLink(el('a', 'rng', range), 'physical-text', { text: iliadRangeUrn(regions) }));
      }
      li.appendChild(line);
      ul.appendChild(li);
    }
    showDiagram();
  }

  function start(rel) {
    $('drop').hidden = true;
    list = quireAnalyses(rel);
    regionsOf = indexRegionsBySurface(rel).bySurface;
    $('app').hidden = false;
    const menu = $('ms');
    menu.textContent = '';
    $('intro').textContent = list.length
      ? `${plural(list.length, 'manuscript', 'manuscripts')} of the release ${list.length === 1 ? 'has' : 'have'} a quire analysis.`
      : 'No manuscript of this release has a quire analysis: no collection follows the quire model.';
    $('ms-box').hidden = list.length === 0;
    if (list.length !== 1) menu.appendChild(new Option(list.length ? 'Choose a manuscript…' : 'No manuscript', ''));
    list.forEach((a, i) => menu.appendChild(new Option(`${a.manuscript} (${plural(a.quires.length, 'quire', 'quires')})`, String(i))));
    const params = readParams(location.search, ['ms', 'quire', 'page']);
    let wi = list.findIndex(a => a.urn === (params.ms ?? '').trim());
    targetPage = '';
    const found = params.page ? locatePage(list, params.page) : null;   // a codex, or a page of one, outranks `ms` and `quire`
    if (found) { wi = found.index; targetPage = found.page; if (found.quire) params.quire = found.quire; }
    if (wi >= 0) menu.value = String(wi); else if (list.length === 1) menu.value = '0';
    chosen = (params.quire ?? '').trim();
    showQuires();
    setStatus(`${rel.library.name}: ${plural(list.length, 'manuscript', 'manuscripts')} with a quire analysis`);
  }

  $('ms').addEventListener('change', () => {
    chosen = '';
    targetPage = '';
    showQuires();
    const a = list[Number($('ms').value)];
    setQuery(a ? { ms: a.urn } : {}, true);
  });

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
