// Browser UI for the MOM light table: choose a codex, see all its pages as thumbnails, each with a badge with
// the number of problems found on the page (DSE problems, commentary index problems, invalid characters), or a check
// mark if there are none (see src/mom-problems.js).  Choosing a page opens it in hmt-mom-archive.html, with the same release.  Uses the shared sources inlined ahead of this file (see index.html).
//
// Address: `?codex=<codex URN>` opens the light table of a codex; `?page=<page URN>` opens the light table of the codex the page
// is in and marks the page (a codex URN as `page` opens that codex, as `codex` does).
(function () {
  const $ = id => document.getElementById(id);
  const proto = location.protocol;
  const THUMB_W = 240;

  /** @type {MomCodexProblems[]} */ let list = [];
  /** @type {MomCodexProblems | null} */ let book = null;
  /** @type {Set<string>} */ let catalogImages = new Set();
  /** @type {Map<string, PageRegion[]>} */ let bySurface = new Map();
  let gridOf = null;
  let renderToken = 0;

  const plural = (n, one, many) => `${n.toLocaleString('en')} ${n === 1 ? one : many}`;
  const urlFor = (service, region, size) => matchProtocol(iiifImageUrl(service, region, size), proto);
  const setStatus = msg => { $('status').textContent = msg; };

  function start(rel) {
    list = momProblems(rel);
    bySurface = indexRegionsBySurface(rel).bySurface;
    catalogImages = new Set(imageCollections(rel).flatMap(c => c.items.map(i => i.urn)));
    book = null; gridOf = null; $('grid').textContent = '';
    const sel = $('codex');
    sel.textContent = '';
    sel.appendChild(new Option('Choose a codex…', ''));
    for (const c of list) {
      sel.appendChild(new Option(`${c.label} (${plural(c.pages.length, 'page', 'pages')}, ${c.total ? `${plural(c.total, 'problem', 'problems')} on ${plural(c.pagesWithProblems, 'page', 'pages')}` : 'no problems'})`, c.urn));
    }
    sel.disabled = list.length === 0;
    const total = list.reduce((s, c) => s + c.total, 0);
    setStatus(list.length ? `${rel.library.name}: ${plural(list.length, 'codex', 'codices')}, ${plural(total, 'problem', 'problems')} on their pages` : `${rel.library.name}: no codices found`);
    $('drop').hidden = true;
    const q = new URLSearchParams(location.search);
    const wantPage = q.get('page');
    const want = q.get('codex') || (wantPage && /^urn:cite2:[^:]+:[^:]+:$/.test(wantPage) ? wantPage : null);
    const withPage = wantPage ? list.find(c => c.byPage.has(wantPage)) : null;
    selectBook(list.find(c => c.urn === want) ?? withPage ?? null);
    renderGrid();
    if (wantPage && book && book.byPage.has(wantPage)) markPage(wantPage);
  }

  /** Mark a page of the light table and bring it into view. @param {string} urn */
  function markPage(urn) {
    for (const cell of $('grid').children) cell.classList.toggle('current', cell.dataset.page === urn);
    const cell = [...$('grid').children].find(c => c.dataset.page === urn);
    if (cell) cell.scrollIntoView({ block: 'center' });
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

  function selectBook(c) {
    if (c !== book) { book = c; gridOf = null; $('grid').textContent = ''; $('find').value = ''; $('only-bad').checked = false; }
    $('codex').value = c ? c.urn : '';
    document.title = c ? `${c.label} – MOM light table` : 'MOM light table';
  }

  /** Words for the tooltip of a page. @param {MomPageProblems} pr */
  function describe(pr) {
    if (!pr.total) return pr.records ? `${plural(pr.records, 'DSE record', 'DSE records')}; no problems` : 'no DSE records (no indexed text); no problems';
    const bits = [];
    if (pr.missingScholia) bits.push(`${plural(pr.missingScholia, 'scholion', 'scholia')} without a DSE record`);
    if (pr.unknownScholia) bits.push(`${plural(pr.unknownScholia, 'DSE record', 'DSE records')} for a scholion not in the editions`);
    if (pr.unindexed) bits.push(`${plural(pr.unindexed, 'scholion', 'scholia')} not indexed to an Iliad passage`);
    if (pr.offPage) bits.push(`${plural(pr.offPage, 'scholion', 'scholia')} indexed to an Iliad passage on another page`);
    if (pr.unknownLines) bits.push(`${plural(pr.unknownLines, 'DSE record', 'DSE records')} for an Iliad line not in the text`);
    if (pr.unresolved) bits.push(`${plural(pr.unresolved, 'index entry', 'index entries')} whose Iliad passage cannot be found`);
    if (pr.missingIndexed) bits.push(`${plural(pr.missingIndexed, 'index entry', 'index entries')} for a scholion not in the editions`);
    if (pr.invalidChars) bits.push(`${plural(pr.invalidChars, 'invalid character', 'invalid characters')}`);
    return `${plural(pr.total, 'problem', 'problems')}: ${bits.join('; ')}`;
  }

    /** Label the thumbnails with the caption of the page, or with the range of Iliad lines indexed on it ("None" if there are none). */
  function applyLabelMode() {
    const lines = $('label-mode').value === 'lines';
    for (const l of $('grid').querySelectorAll('.lbl')) l.textContent = lines ? l.dataset.lines : l.dataset.caption;
  }

  function renderGrid(message) {
    const grid = $('grid');
    $('note').hidden = !message;
    $('note').textContent = message || '';
    const controls = ['find', 'only-bad', 'cell-size', 'label-mode'];
    if (!book) {
      grid.textContent = '';
      gridOf = null;
      $('intro').hidden = false;
      $('shown').textContent = '';
      $('empty').hidden = true;
      for (const id of controls) $(id).disabled = true;
      return;
    }
    $('intro').hidden = true;
    for (const id of controls) $(id).disabled = false;
    if (gridOf !== book) {
      gridOf = book;
      grid.textContent = '';
      const frag = document.createDocumentFragment();
      let loaded = 0, failed = 0;
      const mine = ++renderToken;
      const check = () => {
        if (mine !== renderToken || loaded > 0 || failed < 6) return;
        $('note').textContent = 'None of the thumbnails loaded. The image server may be unreachable, or these pages may not be served where this app expects them.';
        $('note').hidden = false;
      };
      book.pages.forEach(page => {
        const pr = /** @type {MomPageProblems} */ (book.byPage.get(page.urn));
        const view = pageView(page, bySurface.get(page.urn) ?? [], catalogImages);
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'cell'; b.dataset.n = String(pr.total); b.dataset.page = page.urn;
        b.title = `${page.label || page.id} — ${describe(pr)}`;
        b.setAttribute('aria-label', b.title);
        const thumb = document.createElement('span');
        thumb.className = 'thumb';
        const img = document.createElement('img');
        img.loading = 'lazy'; img.decoding = 'async'; img.alt = '';
        const service = view.image ? imageService(view.image) : null;
        img.onload = () => {
          loaded++;
          if (img.naturalWidth && img.naturalHeight) thumb.style.aspectRatio = `${img.naturalWidth} / ${img.naturalHeight}`;
        };
        img.onerror = () => { failed++; thumb.classList.add('missing'); check(); };
        if (service) img.src = urlFor(service, 'full', `${THUMB_W},`); else { thumb.classList.add('missing'); failed++; check(); }
        thumb.appendChild(img);
        const lbl = document.createElement('span');
        lbl.className = 'lbl'; lbl.textContent = page.short;
        lbl.dataset.caption = page.short;
        lbl.dataset.lines = iliadRange((bySurface.get(page.urn) ?? [])) || 'None';
        const badge = document.createElement('span');
        const clean = !pr.total && pr.records > 0;   // edited text, nothing wrong; a page without text just shows 0
        badge.className = `badge ${pr.total ? 'bad' : clean ? 'ok' : 'none'}`;
        badge.textContent = clean ? '✓' : String(pr.total);
        b.append(thumb, lbl, badge);
        b.addEventListener('click', () => openApp(appUrl('hmt-mom-archive', { page: page.urn })));
        frag.appendChild(b);
      });
      grid.appendChild(frag);
    }
    applyLabelMode();
    applyFilter();
  }

  function applyFilter() {
    if (!book) return;
    const q = $('find').value.trim().toLowerCase();
    const only = $('only-bad').checked;
    const cells = $('grid').children;
    let shown = 0;
    book.pages.forEach((p, k) => {
      const ok = (!q || `${p.short} ${p.label} ${p.id}`.toLowerCase().includes(q)) && (!only || cells[k].dataset.n !== '0');
      cells[k].hidden = !ok;
      if (ok) shown++;
    });
    const n = book.pages.length;
    $('shown').textContent = shown === n
      ? `${plural(n, 'page', 'pages')}, ${plural(book.pagesWithProblems, 'page', 'pages')} with problems`
      : `${shown.toLocaleString('en')} of ${plural(n, 'page', 'pages')} shown`;
    $('empty').hidden = shown > 0;
  }

  $('codex').addEventListener('change', () => {
    const c = list.find(x => x.urn === $('codex').value) ?? null;
    selectBook(c);
    const u = new URL(location.href);
    u.searchParams.delete('page');
    if (c) u.searchParams.set('codex', c.urn); else u.searchParams.delete('codex');
    history.replaceState(null, '', u.pathname + u.search.replace(/%3A/gi, ':'));
    renderGrid();
  });
  $('find').addEventListener('input', applyFilter);
  $('only-bad').addEventListener('change', applyFilter);
  const setCellWidth = () => $('grid').style.setProperty('--cell-w', `${$('cell-size').value}px`);
  $('cell-size').addEventListener('input', setCellWidth);
  $('label-mode').addEventListener('change', applyLabelMode);
  setCellWidth();       // the slider starts at its minimum, which is not the width the shared style gives the grid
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
