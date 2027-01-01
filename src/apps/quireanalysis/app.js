// Browser UI for "Quire analysis": a menu of the manuscripts of the release that have a quire analysis and the quires of the one chosen; a
// quire unfolds as a diagram of its folios (the default) or as a table of its sheets with facing pages.  Uses the shared sources inlined
// ahead of this file (see index.html).
// Address: `?ms=<collection URN of the quire analysis>` chooses a manuscript; `?page=<URN of a codex or of a page>` chooses the manuscript
// of the codex and, for a page, opens its quire and highlights it; `&quire=<quire ID>` opens that quire; `&view=pages` chooses the facing-page
// display (the diagram is the default).
(function () {
  const $ = id => document.getElementById(id);
  const n = x => x.toLocaleString('en');
  const plural = (x, one, many) => `${n(x)} ${x === 1 ? one : many}`;
  const NS = 'http://www.w3.org/2000/svg';
  function setStatus(msg) { $('status').textContent = msg; }

  /** @type {QuireAnalysis[]} */ let list = [];
  let release = null;
  let lastOpened = '';   // the quire whose ID the address has
  /** 'diagram' or 'pages' (facing pages). */
  let view = 'diagram';
  /** IDs of the quires unfolded. @type {Set<string>} */ const openIds = new Set();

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

  const THUMB_W = 300;      // width asked of the image server: the largest the slider shows
  const proto = location.protocol;
  /** Page URN to the page (label, image) in its codex. @type {Map<string, CodexPage>} */
  let pageOf = new Map();
  /** Page URN to its DSE regions. @type {Map<string, PageRegion[]>} */
  let regionsOf = new Map();
  /** The page the address asked for, and its quire, to open and highlight. */
  let target = { page: '', quire: '' };

  /** DSE regions of some pages. @param {string[]} urns */
  const regionsOn = urns => urns.flatMap(u => regionsOf.get(u) ?? []);

  const ROW = 46, SPINE = 34, STUB = 230, TOP = 84, LEFT = 24, QW = 60;   // QW: room for the quire number at the left

  /** The page of a sheet as a short name: the object ID of its URN (`12r`). */
  const pageName = urn => urn ? urn.slice(urn.lastIndexOf(':') + 1) : '';

  /** The text of an *Iliad* range, linked to the lines in `physical-text.html`: *Iliad* 1.5–1.38. */
  function iliadLink(regions) {
    const range = iliadRange(regions);
    const frag = document.createDocumentFragment();
    if (!range) return frag;
    frag.appendChild(el('i', '', 'Iliad'));
    frag.append(' ');
    frag.appendChild(appLink(el('a', 'rng', range), 'physical-text', { text: iliadRangeUrn(regions) }));
    return frag;
  }

  /** Add ` (*Iliad* range)` to an element, if there is a range. */
  function withRange(node, regions) {
    const f = iliadLink(regions);
    if (!f.childNodes.length) return;
    node.append(' (', f, ')');
  }

  /** One cell: the thumbnail of a page (the catalog's image of it) with its name under it; empty if the sheet has no such page. */
  function pageCell(urn) {
    const td = el('td', 'pg');
    if (!urn) return td;
    if (urn === target.page) td.classList.add('target');
    const page = pageOf.get(urn);
    td.title = page && page.label ? `${page.label} (${urn})` : urn;
    const service = page && page.image ? imageService(page.image) : null;
    const box = el('span', 'thumb');
    if (service) {
      const img = document.createElement('img');
      img.loading = 'lazy'; img.decoding = 'async'; img.alt = page.label || pageName(urn);
      img.onerror = () => box.classList.add('missing');
      img.src = matchProtocol(iiifImageUrl(service, 'full', `${THUMB_W},`), proto);
      box.appendChild(img);
    } else box.classList.add('missing');
    const lbl = el('span', 'lbl', pageName(urn));
    withRange(lbl, regionsOf.get(urn) ?? []);
    const link = appLink(el('a', 'thumb-link'), 'manuscripts', { page: urn });
    link.title = `Open ${page && page.label ? page.label : pageName(urn)} in the manuscripts app`;
    link.appendChild(box);
    td.append(link, lbl);
    return td;
  }

  /** A table with a row for each sheet of a quire: the exterior and the interior of the sheet, each with its verso (left) and recto (right). */
  function sheetTable(q) {
    const t = el('table');
    const h1 = el('tr');
    h1.appendChild(el('th', '', 'Sheet'));
    for (const [i, h] of ['Exterior', 'Interior'].entries()) {
      if (i) h1.appendChild(el('th', 'gap'));
      const th = el('th', '', h); th.colSpan = 2; h1.appendChild(th);
    }
    t.appendChild(h1);
    const h2 = el('tr', 'sub');
    h2.appendChild(el('th', 'sh', ''));
    for (let i = 0; i < 2; i++) {
      if (i) h2.appendChild(el('th', 'gap'));
      for (const h of ['Verso', 'Recto']) h2.appendChild(el('th', '', h));
    }
    t.appendChild(h2);
    for (const s of q.sheets) {
      const tr = el('tr');
      const th = el('th', 'sh', s.sheet);
      th.title = `${s.urn}${s.type ? ` (${s.type})` : ''}`;
      tr.appendChild(th);
      tr.appendChild(pageCell(s.pages.extverso));
      tr.appendChild(pageCell(s.pages.extrecto));
      tr.appendChild(el('td', 'gap'));
      tr.appendChild(pageCell(s.pages.intverso));
      tr.appendChild(pageCell(s.pages.intrecto));
      t.appendChild(tr);
    }
    return t;
  }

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
    // the number of the quire, at the left of the diagram
    const qn = svg('g', { class: 'qnum' });
    qn.appendChild(svg('text', { x: LEFT, y: TOP + rows.length * ROW / 2 + 8 }, q.id));
    s.appendChild(qn);
    // the folio of the page the address asked for: a band behind its row
    rows.forEach((r, i) => {
      if (target.page && (r.recto === target.page || r.verso === target.page)) {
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
          const a = appLink(svg('a', { class: urn === target.page ? 'rng side-hit' : 'rng' }), 'manuscripts', { page: urn });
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

  /** The query-string parameters of the display: the view only if it is not the default. */
  const viewParams = () => view === 'pages' ? { view: 'pages' } : {};

  /** Draw the body of an unfolded quire in the display chosen. */
  function fillBody(body, a, q) {
    body.textContent = '';
    body.className = view === 'diagram' ? 'diagram' : 'facing';
    body.appendChild(view === 'diagram' ? diagram(a, q) : sheetTable(q));
    body.dataset.view = view;
  }

  /** List the quires of the chosen manuscript. */
  function showQuires() {
    const a = list[Number($('ms').value)];
    const ul = $('quires');
    ul.textContent = '';
    $('summary').hidden = !a;
    $('warning').hidden = !a || a.problems.length === 0;
    if (!a) return;
    $('summary').textContent = `${a.manuscript}: ${plural(a.quires.length, 'quire', 'quires')}, ${plural(a.sheets, 'sheet', 'sheets')}`;
    if (a.problems.length) $('warning').textContent = `${plural(a.problems.length, 'sheet has', 'sheets have')} an ID that is not of the form QUIRE.SHEET and ${a.problems.length === 1 ? 'is' : 'are'} left out: ${a.problems.slice(0, 5).join(', ')}${a.problems.length > 5 ? ', …' : ''}.`;
    for (const q of a.quires) {
      const li = el('li');
      li.dataset.quire = q.id;
      const d = el('details');
      if (openIds.has(q.id)) { d.open = true; if (q.id === target.quire) d.dataset.target = '1'; }
      const s = el('summary', '', q.label);
      s.appendChild(el('span', 'n', `(${plural(q.sheets.length, 'sheet', 'sheets')})`));
      const range = el('span', 'n');
      const total = regionsOn(q.sheets.flatMap(sh => Object.values(sh.pages)));
      if (iliadRange(total)) { range.appendChild(iliadLink(total)); s.appendChild(range); }
      d.appendChild(s);
      // the body is drawn when the quire is first opened, and again if the display changes
      const body = el('div');
      d.appendChild(body);
      d.addEventListener('toggle', () => {
        if (!d.open) { openIds.delete(q.id); return; }
        openIds.add(q.id);
        if (body.dataset.view !== view) fillBody(body, a, q);
        if (q.id !== lastOpened) { lastOpened = q.id; setQuery({ ms: a.urn, quire: q.id, ...viewParams() }, true); }
      });
      if (d.open) fillBody(body, a, q);
      li.appendChild(d);
      ul.appendChild(li);
    }
    const hit = ul.querySelector('td.target') ?? ul.querySelector('rect.hit') ?? ul.querySelector('details[data-target]');
    if (hit) hit.scrollIntoView({ block: 'center' });
  }

  function start(rel) {
    release = rel;
    $('drop').hidden = true;
    list = quireAnalyses(rel);
    regionsOf = indexRegionsBySurface(rel).bySurface;
    pageOf = new Map(codices(rel).flatMap(c => c.pages.map(p => [p.urn, p])));
    $('app').hidden = false;
    const menu = $('ms');
    menu.textContent = '';
    $('intro').textContent = list.length
      ? `${plural(list.length, 'manuscript', 'manuscripts')} of the release ${list.length === 1 ? 'has' : 'have'} a quire analysis.`
      : 'No manuscript of this release has a quire analysis: no collection follows the quire model.';
    $('ms-box').hidden = list.length === 0;
    if (list.length !== 1) menu.appendChild(new Option(list.length ? 'Choose a manuscript…' : 'No manuscript', ''));
    list.forEach((a, i) => menu.appendChild(new Option(`${a.manuscript} (${plural(a.quires.length, 'quire', 'quires')})`, String(i))));
    const params = readParams(location.search, ['ms', 'quire', 'page', 'view']);
    view = params.view === 'pages' ? 'pages' : 'diagram';
    $('view').value = view;
    $('size-box').hidden = view !== 'pages';
    const want = (params.ms ?? '').trim();
    let wi = list.findIndex(a => a.urn === want);
    target = { page: '', quire: (params.quire ?? '').trim() };
    const found = params.page ? locatePage(list, params.page) : null;   // a codex, or a page of one, outranks `ms`
    if (found) { wi = found.index; target = { page: found.page, quire: found.quire }; }
    openIds.clear();
    lastOpened = target.quire;
    if (target.quire) openIds.add(target.quire);
    if (wi >= 0) menu.value = String(wi); else if (list.length === 1) menu.value = '0';
    showQuires();
    setStatus(`${rel.library.name}: ${plural(list.length, 'manuscript', 'manuscripts')} with a quire analysis`);
  }

  $('thumb-size').addEventListener('input', e => { $('quires').style.setProperty('--thumb-w', e.target.value + 'px'); });

  $('ms').addEventListener('change', () => {
    target = { page: '', quire: '' };
    openIds.clear(); lastOpened = '';
    showQuires();
    const a = list[Number($('ms').value)];
    setQuery(a ? { ms: a.urn, ...viewParams() } : {}, true);
  });

  $('view').addEventListener('change', () => {
    view = $('view').value === 'pages' ? 'pages' : 'diagram';
    $('size-box').hidden = view !== 'pages';
    showQuires();      // the quires that are open stay open, drawn in the other display
    const a = list[Number($('ms').value)];
    setQuery(a ? { ms: a.urn, ...(lastOpened && openIds.has(lastOpened) ? { quire: lastOpened } : {}), ...viewParams() } : {}, true);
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
