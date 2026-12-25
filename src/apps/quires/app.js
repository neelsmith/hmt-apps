// Browser UI for "Quires of a manuscript": a menu of the manuscripts of the release that have a quire analysis, and the
// quires of the one chosen.  Uses the shared sources inlined ahead of this file (see index.html).
// Address: `?ms=<collection URN of the quire analysis>` chooses a manuscript; `?page=<URN of a codex or of a page>` chooses the manuscript
// of the codex and, for a page, opens its quire and highlights it; `&quire=<quire ID>` opens that quire.
(function () {
  const $ = id => document.getElementById(id);
  const n = x => x.toLocaleString('en');
  const plural = (x, one, many) => `${n(x)} ${x === 1 ? one : many}`;
  function setStatus(msg) { $('status').textContent = msg; }

  /** @type {QuireAnalysis[]} */ let list = [];
  let release = null;

  /** @param {string} tag @param {string} [cls] @param {string} [text] */
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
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
      const d = el('details');
      if (q.id === target.quire) { d.open = true; d.dataset.target = '1'; }
      const s = el('summary');
      // the label is a link to the diagram of the quire (and the requested page, if it is in this quire)
      s.appendChild(appLink(el('a', 'qlink', q.label), 'quires-diagram', { ms: a.urn, quire: q.id, ...(target.page && q.id === target.quire ? { page: target.page } : {}) }));
      s.appendChild(el('span', 'n', `(${plural(q.sheets.length, 'sheet', 'sheets')})`));
      const range = el('span', 'n');
      const pages = q.sheets.flatMap(sh => Object.values(sh.pages));
      const total = pages.flatMap(u => regionsOf.get(u) ?? []);
      if (iliadRange(total)) { range.appendChild(iliadLink(total)); s.appendChild(range); }
      d.appendChild(s);
      d.appendChild(sheetTable(q));
      li.appendChild(d);
      ul.appendChild(li);
    }
    const hit = ul.querySelector('td.target') ?? ul.querySelector('details[data-target]');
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
    const params = readParams(location.search, ['ms', 'quire', 'page']);
    const want = (params.ms ?? '').trim();
    let wi = list.findIndex(a => a.urn === want);
    target = { page: '', quire: (params.quire ?? '').trim() };
    const found = params.page ? locatePage(list, params.page) : null;   // a codex, or a page of one, outranks `ms`
    if (found) { wi = found.index; target = { page: found.page, quire: found.quire }; }
    if (wi >= 0) menu.value = String(wi); else if (list.length === 1) menu.value = '0';
    showQuires();
    setStatus(`${rel.library.name}: ${plural(list.length, 'manuscript', 'manuscripts')} with a quire analysis`);
  }

  $('thumb-size').addEventListener('input', e => { $('quires').style.setProperty('--thumb-w', e.target.value + 'px'); });

  $('ms').addEventListener('change', () => {
    target = { page: '', quire: '' };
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
