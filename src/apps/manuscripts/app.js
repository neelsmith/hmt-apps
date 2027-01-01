// Browser UI for the manuscripts app: choose a codex, browse its pages as a light box of thumbnails, open one; the page image
// of the DSE records is shown with a rectangle over each indexed text passage,
// hovering a rectangle shows the diplomatic text, and clicking it copies the
// text to the clipboard.  Uses the shared sources
// inlined ahead of this file (see index.html).
//
// With <body data-layers="documents"> (the codices-docs page) the Iliad / Scholia / Other checkboxes are replaced by a
// list of the documents on the open page (each text version with a region there: the Iliad of the Venetus A, each zone
// of its scholia, ...), each with its own colour, region count and checkbox.
//
// Address (no `#`), in this order of priority: `?page=<codex URN>` opens the light box of the codex, `?page=<page URN>` the
// page; `?image=<image URN>` the page with that image (a region on the URN, `…@x,y,w,h`, is marked and every text group
// starts off); `?text=<passage URN>` the page of the passage (of the start of a range).  The address of an `image` is
// kept as given; the others become `?page=…`.  Links, bookmarks and Back work.
(function () {
  initMarksSwitch();
  const $ = id => document.getElementById(id);
  const DOCS = document.body.dataset.layers === 'documents';
  /** One colour per document, in the order of `docOrder`. */
  const DOC_COLORS = ['#e0452c', '#2f7de1', '#2fa36b', '#c9891a', '#9b4fd1', '#d1478f', '#1fa3b5', '#7a8a1f', '#e0702c', '#5a63d6', '#b0523a', '#4d8f5d'];
  const proto = location.protocol;
  const THUMB_W = 240;
  const TIP_MAX_CHARS = 700;
  const TIP_MAX_ITEMS = 4;
  const NS = 'http://www.w3.org/2000/svg';

  /** @type {Codex[]} */ let books = [];
  /** @type {Codex | null} */ let book = null;
  /** @type {any} */ let release = null;
  /** The quire analyses of the release, and the page whose quire is linked. @type {QuireAnalysis[]} */ let quireList = [];
  let quirePage = '';
  /** @type {any} */ let locator = null;
  /** @type {Map<string, any>} */ let textIndex = new Map();
  /** @type {Map<string, string>} */ let titles = new Map();
  /** @type {Map<string, PageRegion[]>} */ let bySurface = new Map();
  /** @type {Set<string>} */ let catalogImages = new Set();
  /** @type {Map<string, string[]>} */ let illustrations = new Map();   // page URN to the URNs of its images in the illustration index
  /** @type {Map<string, Promise<{width: number, height: number}>>} */ const sizes = new Map();
  /** @type {any} */ let viewer = null;
  /** @type {any} */ let roiUi = null;   // regions of interest drawn on the open page image
  /** @type {any} */ let regionSelect = null;   // the region a click selected, and what goes with it (roi-select.js)
  /** @type {any} */ let commentaryLinks = null;   // scholia and the Iliad passages they comment on, found when first needed
  let current = -1;            // index of the page in `book.pages`; -1 while the light box shows
  /** @type {Codex | null} */ let gridOf = null;   // the codex whose thumbnails are in the grid
  let renderToken = 0;         // identifies the latest grid, so late thumbnail events can be ignored
  let tableScroll = 0;         // scroll position of the light box, kept while a page is open
  let openToken = 0;
  let lastTipKey = '';
  /** @type {Map<string, string>} */ let docLabels = new Map();   // version URN to "Work — version"
  /** @type {Map<string, number>} */ let docOrder = new Map();      // every document with a region in the release, in display order
  /** @type {Set<string>} */ let hiddenDocs = new Set();            // documents the reader has switched off (kept from page to page)

  const plural = (n, one, many) => `${n.toLocaleString('en')} ${n === 1 ? one : many}`;
  const urlFor = (service, region, size) => matchProtocol(iiifImageUrl(service, region, size), proto);
  const setStatus = msg => { $('status').textContent = msg; };
  const regionsOn = p => bySurface.get(p.urn) ?? [];

  // --- loading ---------------------------------------------------------------

  function start(rel) {
    release = rel;
    commentaryLinks = null;
    textIndex = buildTextIndex(rel);
    quireList = quireAnalyses(rel);
    titles = catalogTitles(rel);
    bySurface = indexRegionsBySurface(rel).bySurface;
    illustrations = illustrationsOf(rel);
    if (DOCS) setupDocuments(rel);
    catalogImages = new Set(imageCollections(rel).flatMap(c => c.items.map(i => i.urn)));
    books = codices(rel);
    locator = createLocator(rel);
    book = null; current = -1; gridOf = null; $('grid').textContent = '';
    const sel = $('codex');
    sel.textContent = '';
    sel.appendChild(new Option('Choose a codex…', ''));
    for (const c of books) {
      const n = c.pages.filter(p => pageView(p, regionsOn(p), catalogImages).regions.length).length;
      const o = new Option(`${c.label} (${plural(c.pages.length, 'page', 'pages')}${n ? `, ${n.toLocaleString('en')} with indexed text` : ', no indexed text'})`, c.urn);
      o.disabled = c.pages.length === 0;
      sel.appendChild(o);
    }
    sel.disabled = books.length === 0;
    setStatus(books.length ? `${rel.library.name}: ${plural(books.length, 'codex', 'codices')}` : `${rel.library.name}: no codices found`);
    $('drop').hidden = true;
    route();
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

  // --- menus -------------------------------------------------------------------

  /** Make a codex the one whose pages are shown (or none). */
  function selectBook(c) {
    if (c !== book) { book = c; gridOf = null; $('grid').textContent = ''; $('find').value = ''; $('only-text').checked = false; tableScroll = 0; }
    $('codex').value = c ? c.urn : '';
  }

  function syncControls() {
    $('prev').disabled = !book || current <= 0;
    $('next').disabled = !book || current < 0 || current >= book.pages.length - 1;
  }

  // --- navigation (address of the page) ----------------------------------------------

  /** Show a page (by URN) and put it in the address of the page. */
  function go(urn, replace) {
    focusKey = '';
    startRoi = null;
    setQuery({ page: urn }, replace);
    showPage(urn);
  }


  /** Passage (DSE key) the address asks for with `text`: its regions stay visible, and the layers start off. */
  let focusKey = '';
  /** The region of an `image` address (`…@x,y,w,h`), to mark on that image when its page opens. @type {{image: string, roi: any} | null} */
  let startRoi = null;
  /** Every text group (document) off, so a marked region is easy to see. */
  function hideLayers() {
    if (DOCS) hiddenDocs = new Set(docOrder.keys());
    else for (const k of ['iliad', 'scholia', 'other']) $(`show-${k}`).checked = false;
  }
  function setFocus(text) {
    focusKey = text ? firstPassageKey(text) || '' : '';
    if (focusKey) hideLayers();   // the passage's own region stays
  }

  function route() {
    const params = readParams(location.search);
    startRoi = null;
    setFocus(params.text);
    const codex = params.page ? books.find(c => c.urn === params.page) : null;
    if (codex) { selectBook(codex); showTable(); return; }   // the address names a codex: its light box
    const r = resolvePage(locator, params);
    if (!r) { selectBook(null); showTable(); return; }
    if ('error' in r) { selectBook(null); showTable(r.error); return; }
    if (r.via === 'image') {   // the address stays the address of the image
      const placed = parseImageRoi(/** @type {string} */ (params.image));
      if (placed) { startRoi = placed; hideLayers(); }
    } else {
      const canon = { page: r.page, text: focusKey ? params.text : null };
      if (decodeURIComponent(location.search) !== decodeURIComponent(formatQuery(canon))) setQuery(canon, true);   // the canonical address
    }
    showPage(r.page);
  }

  // --- light box ----------------------------------------------------------------

  /** @param {string} [message]  A note above the grid (or instead of it, when no codex is chosen). */
  function showTable(message) {
    openToken++;
    if (viewer) { viewer.close(); roiUi.close(); }
    current = -1;
    hideTip();
    $('viewer-view').hidden = true;
    $('table-view').hidden = false;
    renderGrid(message);
    $('table-view').scrollTop = tableScroll;
    document.title = book ? `${book.label} – Codices` : 'Codices';
  }

    /** Label the thumbnails with the caption of the page, or with the range of Iliad lines indexed on it ("None" if there are none). */
  function applyLabelMode() {
    const lines = $('label-mode').value === 'lines';
    for (const l of $('grid').querySelectorAll('.lbl')) l.textContent = lines ? l.dataset.lines : l.dataset.caption;
  }

  /** Every page of the codex as a thumbnail (the browser loads them as they scroll into view). */
  function renderGrid(message) {
    const grid = $('grid');
    $('note').hidden = !message;
    $('note').textContent = message || '';
    const controls = ['find', 'only-text', 'cell-size', 'label-mode'];
    if (!book) {
      grid.textContent = '';
      gridOf = null;
      $('intro').hidden = !!message;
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
        if (mine !== renderToken || loaded > 0 || failed < 6) return;   // the first thumbnails all failed
        $('note').textContent = 'None of the thumbnails loaded. The image server may be unreachable, or these pages may not be served where this app expects them.';
        $('note').hidden = false;
      };
      book.pages.forEach((page, k) => {
        const view = pageView(page, regionsOn(page), catalogImages);
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'cell'; b.dataset.index = String(k); b.dataset.n = String(view.regions.length);
        b.title = page.label || page.id;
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
        lbl.dataset.lines = iliadRange(regionsOn(page)) || 'None';
        b.append(thumb, lbl);
        if (view.regions.length) {
          const n = document.createElement('span');
          n.className = 'badge'; n.textContent = String(view.regions.length);
          n.title = `${plural(view.regions.length, 'indexed passage', 'indexed passages')}`;
          b.appendChild(n);
        }
        frag.appendChild(b);
      });
      grid.appendChild(frag);
    }
    applyLabelMode();
    applyFilter();
  }

  /** Show the thumbnails that match the Find box and the "only pages with indexed text" box. */
  function applyFilter() {
    if (!book) return;
    const q = $('find').value.trim().toLowerCase();
    const only = $('only-text').checked;
    const cells = $('grid').children;
    let shown = 0;
    book.pages.forEach((p, k) => {
      const ok = (!q || `${p.short} ${p.label} ${p.id}`.toLowerCase().includes(q)) && (!only || cells[k].dataset.n !== '0');
      cells[k].hidden = !ok;
      if (ok) shown++;
    });
    $('shown').textContent = shown === book.pages.length
      ? plural(book.pages.length, 'page', 'pages')
      : `${shown.toLocaleString('en')} of ${plural(book.pages.length, 'page', 'pages')} shown`;
    $('empty').hidden = shown > 0;
  }

  // --- the page ------------------------------------------------------------------

  /** Pixel size of an image, from its IIIF info.json (asked once per image). */
  function imageSize(service) {
    let p = sizes.get(service);
    if (!p) {
      p = fetch(matchProtocol(`${service}/info.json`, proto))
        .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
        .then(j => parseInfo(j) || Promise.reject(new Error('no width and height in the image information')));
      p.catch(() => sizes.delete(service));
      sizes.set(service, p);
    }
    return p;
  }

  async function showPage(urn) {
    const owner = books.find(c => c.urn === (collectionOfObject(urn) ?? ''));
    const idx = owner ? owner.pages.findIndex(p => p.urn === urn) : -1;
    if (idx < 0) { selectBook(null); showTable(`No page ${urn} in this release.`); return; }
    selectBook(owner);
    if (current < 0) tableScroll = $('table-view').scrollTop;
    current = idx;
    syncControls();
    const page = book.pages[idx];
    const token = ++openToken;
    $('table-view').hidden = true;
    $('viewer-view').hidden = false;
    const title = $('viewer-title');
    title.textContent = page.label || page.id;
    const u = document.createElement('span');
    u.className = 'urn'; u.textContent = page.urn;
    title.append(' ', u);
    $('viewer-count').textContent = `${idx + 1} of ${book.pages.length} · ${book.label}`;
    $('viewer-error').hidden = true;
    if (DOCS) $('doc-bar').textContent = '';
    hideTip();
    const more = $('more-images');
    const imgs = illustrations.get(page.urn) ?? [];
    more.hidden = imgs.length === 0;
    if (imgs.length) { more.textContent = plural(imgs.length, 'image', 'images'); appLink(more, 'images', { images: imgs.join(',') }); }
    document.title = `${page.label || page.id} – Codices`;
    quirePage = page.urn;
    showQuireLink();
    const view = pageView(page, regionsOn(page), catalogImages);
    if (!viewer) { viewer = new IiifViewer($('viewer')); viewer.overlay.id = 'rois'; bindHover(); roiUi = new RoiUi(viewer, { button: $('roi-select'), panel: $('roi-panel') });
      regionSelect = new RegionSelect(viewer, {
        getLinks: () => {
          if (!commentaryLinks && release) commentaryLinks = buildCommentaryLinks(commentaryPairs(release), iliadVersions(release, textIndex), textIndex);
          return commentaryLinks;
        },
        label: passage => passageLabel(passage, titles),
        toast,
      });
    }
    viewer.close();
    roiUi.close();
    const note = $('viewer-note');
    note.hidden = false;
    note.textContent = page.label || page.id;
    const service = view.image ? imageService(view.image) : null;
    try {
      if (!service) throw new Error(view.image ? `cannot work out where ${view.image} is served` : 'the release names no image for this page');
      const { width, height } = await imageSize(service);
      if (token !== openToken) return;
      viewer.open({
        width, height,
        urlFor: (region, size) => urlFor(service, region, size),
        placeholders: [urlFor(service, 'full', `${THUMB_W},`)],
      });
      drawRegions(view.regions, width, height);
      if (DOCS) renderDocs(view.regions);
      roiUi.open(view.image, startRoi && startRoi.image === view.image ? [startRoi.roi] : []);
      startRoi = null;
      viewer.root.focus({ preventScroll: true });
      const bits = [page.label || page.id];
      if (view.regions.length) bits.push(plural(view.regions.length, 'indexed passage', 'indexed passages'));
      else bits.push(release && view.source !== 'none' ? 'no indexed text on this page' : '');
      if (view.elsewhere) bits.push(`${plural(view.elsewhere, 'region', 'regions')} on another image not shown`);
      note.textContent = bits.filter(Boolean).join(' · ');
    } catch (e) {
      if (token !== openToken) return;
      $('viewer-error').textContent = `Could not load the image of ${page.label || page.id} (${e.message || e}).`;
      $('viewer-error').hidden = false;
    }
  }

  function drawRegions(regions, width, height) {
    const overlay = viewer.overlay;
    overlay.textContent = '';
    const frag = document.createDocumentFragment();
    for (const r of regions) {
      const rect = document.createElementNS(NS, 'rect');
      const p = roiToRect(r.roi, width, height);
      rect.setAttribute('x', p.x); rect.setAttribute('y', p.y);
      rect.setAttribute('width', p.w); rect.setAttribute('height', p.h);
      rect.setAttribute('class', `${DOCS ? 'roi doc' : `roi ${passageKind(r.passage)}`}${focusKey && dseKey(r.passage) === focusKey ? ' target' : ''}`);
      rect.dataset.passage = r.passage;
      if (DOCS) { const d = docOf(r.passage); rect.dataset.doc = d; rect.style.setProperty('--c', docColor(d)); }
      frag.appendChild(rect);
    }
    overlay.appendChild(frag);
    applyLayers();
  }

  function applyLayers() {
    if (!viewer) return;
    if (DOCS) for (const el of viewer.overlay.querySelectorAll('.roi')) el.classList.toggle('doc-hidden', hiddenDocs.has(el.dataset.doc));
    else for (const k of ['iliad', 'scholia', 'other']) viewer.overlay.classList.toggle(`hide-${k}`, !$(`show-${k}`).checked);
    hideTip();
  }

  // --- documents on a page (codices-docs) ------------------------------------------

  /** The document of a passage: its version URN (`urn:cts:greekLit:tlg5026.msAint.hmt:`). @param {string} passage */
  const docOf = passage => ctsVersionOf(passage) || passage;
  const docColor = d => DOC_COLORS[(docOrder.get(d) ?? 0) % DOC_COLORS.length];
  const docLabel = d => docLabels.get(d) || d;

  /** Names and an order for the documents of the release: the Iliad, then scholia, then other texts, each in catalog order. */
  function setupDocuments(rel) {
    docLabels = new Map(rel.ctsCatalog().map(c => [c.urn, `${c.workTitle} — ${c.versionLabel}`]));
    const catalogAt = new Map(rel.ctsCatalog().map((c, i) => [c.urn, i]));
    const rank = { iliad: 0, scholia: 1, other: 2 };
    const all = new Set();
    for (const regions of bySurface.values()) for (const r of regions) all.add(docOf(r.passage));
    const sorted = [...all].sort((a, b) => rank[passageKind(a)] - rank[passageKind(b)]
      || (catalogAt.get(a) ?? 1e9) - (catalogAt.get(b) ?? 1e9) || a.localeCompare(b));
    docOrder = new Map(sorted.map((d, i) => [d, i]));
  }

  /**
   * List the documents that have a region on the open page, with a checkbox, a colour and a count for each.
   * @param {PageRegion[]} regions
   */
  /** The list of documents is folded up (kept from page to page). */
  let docsFolded = false;
  function renderDocs(regions) {
    const bar = $('doc-bar');
    bar.textContent = '';
    /** @type {Map<string, number>} */
    const counts = new Map();
    for (const r of regions) counts.set(docOf(r.passage), (counts.get(docOf(r.passage)) ?? 0) + 1);
    const docs = [...counts.keys()].sort((a, b) => (docOrder.get(a) ?? 1e9) - (docOrder.get(b) ?? 1e9));
    if (!docs.length) { const n = document.createElement('span'); n.className = 'none'; n.textContent = 'No indexed documents on this page.'; bar.appendChild(n); return; }
    const head = document.createElement('button');
    head.type = 'button'; head.className = 'doc-head';
    head.title = 'Fold up or unfold the list of documents';
    const sayHead = () => {
      const shown = docs.filter(d => !hiddenDocs.has(d)).length;
      head.textContent = `${docsFolded ? '▸' : '▾'} ${plural(docs.length, 'document', 'documents')}${docsFolded ? ` · ${shown} shown` : ':'}`;
      head.setAttribute('aria-expanded', String(!docsFolded));
      bar.classList.toggle('folded', docsFolded);
    };
    head.addEventListener('click', () => { docsFolded = !docsFolded; sayHead(); });
    bar.appendChild(head);
    for (const d of docs) {
      const label = document.createElement('label');
      label.title = d;
      const cb = document.createElement('input');
      cb.type = 'checkbox'; cb.checked = !hiddenDocs.has(d); cb.dataset.doc = d;
      cb.addEventListener('change', () => { if (cb.checked) hiddenDocs.delete(d); else hiddenDocs.add(d); applyLayers(); sayHead(); });
      const chip = document.createElement('span');
      chip.className = 'chip'; chip.style.setProperty('--c', docColor(d));
      const n = document.createElement('span');
      n.className = 'n'; n.textContent = `(${counts.get(d)})`;
      label.append(cb, chip, ' ', docLabel(d), ' ', n);
      bar.appendChild(label);
    }
    for (const [text, on] of [['All', true], ['None', false]]) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'btn'; b.textContent = text;
      b.addEventListener('click', () => {
        for (const d of docs) if (on) hiddenDocs.delete(d); else hiddenDocs.add(d);
        for (const cb of bar.querySelectorAll('input[type=checkbox]')) cb.checked = on;
        applyLayers();
        sayHead();
      });
      bar.appendChild(b);
    }
    sayHead();
  }

  /** The text shown on hover and copied on click: `diplomatic` or `normalized`. */
  function kind() { return /** @type {HTMLInputElement} */ (document.querySelector('input[name=kind]:checked')).value; }

  // --- hover tooltip ---------------------------------------------------------------

  function hideTip() {
    $('tip').hidden = true;
    lastTipKey = '';
    if (viewer) for (const el of viewer.overlay.querySelectorAll('.hot')) el.classList.remove('hot');
  }

  function renderTipItem(passage) {
    const div = document.createElement('div');
    div.className = 'item';
    const what = document.createElement('div');
    what.className = 'what';
    const b = document.createElement('b');
    b.textContent = passageLabel(passage, titles);
    what.appendChild(b);
    div.appendChild(what);
    const body = document.createElement('div');
    body.className = 'greek'; body.lang = 'grc';
    const { parts } = passageText(textIndex, passage, kind());
    if (!parts.length) {
      body.className = 'none';
      body.textContent = 'Text not available in this release.';
    } else {
      let remaining = TIP_MAX_CHARS;
      for (const p of parts) {
        if (remaining <= 0) break;
        const text = p.text.length > remaining ? p.text.slice(0, remaining) + '…' : p.text;
        remaining -= text.length;
        const span = document.createElement('span');
        if (p.part === 'lemma') span.className = 'lemma';
        span.textContent = text;
        if (body.childNodes.length) body.append(' ');
        body.appendChild(span);
      }
    }
    codeify(body);
    div.appendChild(body);
    return div;
  }

  /** Full diplomatic text of a passage (lemma and comment of a scholion with a space between), or "". */
  function passageString(passage) {
    return passageText(textIndex, passage, kind()).parts.map(p => p.text).join(' ');
  }

  /** Copy to the clipboard; falls back to a hidden textarea where the clipboard API is missing (e.g. some file:// pages). */
  async function copyText(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(text); return true; }
    } catch (e) { /* try the fallback */ }
    const ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    ta.remove();
    return ok;
  }

  let toastTimer = 0;
  function toast(msg, bad) {
    const t = $('copied');
    t.textContent = msg;
    t.classList.toggle('bad', !!bad);
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 2200);
  }
  /** "Quire N" for the page shown, if its manuscript has a quire analysis that puts the page in a sheet: a link to the quire app chosen beside it. */
  function showQuireLink() {
    const box = $('quire-box');
    const loc = quirePage ? locatePage(quireList, quirePage) : null;
    box.hidden = !loc || !loc.quire;
    if (box.hidden) return;
    const q = quireList[loc.index].quires.find(x => x.id === loc.quire);
    const link = $('quire-link');
    link.textContent = q ? q.label : `Quire ${loc.quire}`;
    appLink(link, 'quireanalysis', { ms: quireList[loc.index].urn, quire: loc.quire, page: loc.page, ...($('quire-app').value === 'pages' ? { view: 'pages' } : {}) });
  }
  const QUIRE_KEY = 'hmt-apps.codices.quire-app';
  try { const saved = localStorage.getItem(QUIRE_KEY); if (saved && [...$('quire-app').options].some(o => o.value === saved)) $('quire-app').value = saved; } catch (e) { /* no storage */ }
  $('quire-app').addEventListener('change', () => { try { localStorage.setItem(QUIRE_KEY, $('quire-app').value); } catch (e) { /* no storage */ } showQuireLink(); });
  const BROWSE_KEY = 'hmt-apps.codices.browse-app';
  try { const saved = localStorage.getItem(BROWSE_KEY); if (saved && [...$('browse-app').options].some(o => o.value === saved)) $('browse-app').value = saved; } catch (e) { /* no storage */ }
  $('browse-app').addEventListener('change', () => { try { localStorage.setItem(BROWSE_KEY, $('browse-app').value); } catch (e) { /* no storage */ } });


  /**
   * Option-click: open the passage of the topmost rectangle under the pointer in the text browsing app chosen in the menu,
   * with the passage URN as its `text` parameter.  All the apps in the menu read any text of a manuscript.
   */
  function openAt(clientX, clientY) {
    const el = document.elementsFromPoint(clientX, clientY).find(e => e.classList && e.classList.contains('roi'));
    if (!el) return;
    const passage = /** @type {string} */ (el.dataset.passage);
    const app = $('browse-app').value;
    openApp(appUrl(app, { text: passage }));
    toast(`Opened ${passageLabel(passage, titles)} in ${app}.html`, false);
  }

  /** Copy the text of the topmost rectangle under the pointer, and select it (with the passages that go with it). A click elsewhere clears the selection. */
  async function copyAt(clientX, clientY) {
    const el = document.elementsFromPoint(clientX, clientY).find(e => e.classList && e.classList.contains('roi'));
    if (!el) { if (regionSelect) regionSelect.clear(); return; }
    const note = regionSelect ? regionSelect.select(el) : '';
    const passage = el.dataset.passage;
    const label = passageLabel(passage, titles);
    const text = passageString(passage);
    if (!text) { toast(`No text of ${label} in this release${note}`, true); return; }
    // the passage URN, then its text
    toast((await copyText(`${passage}\n${text}`)) ? `Copied the URN and text of ${label} to the clipboard${note}` : `Could not copy ${label}${note}`, false);
  }

  function showTipAt(clientX, clientY) {
    const els = document.elementsFromPoint(clientX, clientY).filter(el => el.classList && el.classList.contains('roi'));
    const key = els.map(el => el.dataset.passage).join('\n') + '|' + kind();
    const tip = $('tip');
    if (!els.length) { hideTip(); return; }
    if (key !== lastTipKey) {
      lastTipKey = key;
      for (const el of viewer.overlay.querySelectorAll('.hot')) el.classList.remove('hot');
      for (const el of els) el.classList.add('hot');
      tip.textContent = '';
      for (const el of els.slice(0, TIP_MAX_ITEMS)) tip.appendChild(renderTipItem(el.dataset.passage));
      if (els.length > TIP_MAX_ITEMS) {
        const more = document.createElement('div');
        more.className = 'what'; more.textContent = `+ ${els.length - TIP_MAX_ITEMS} more here`;
        tip.appendChild(more);
      }
    }
    tip.hidden = false;
    const wrap = $('viewer-wrap').getBoundingClientRect();
    const x0 = clientX - wrap.left, y0 = clientY - wrap.top;
    let x = x0 + 14, y = y0 + 18;
    if (x + tip.offsetWidth > wrap.width - 4) x = x0 - 14 - tip.offsetWidth;
    if (y + tip.offsetHeight > wrap.height - 4) y = y0 - 14 - tip.offsetHeight;
    tip.style.left = Math.max(4, x) + 'px';
    tip.style.top = Math.max(4, y) + 'px';
  }

  function bindHover() {
    const root = viewer.root;
    let pending = null;
    root.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse' || viewer.dragging) return;
      pending = e;
      requestAnimationFrame(() => { if (pending) { showTipAt(pending.clientX, pending.clientY); pending = null; } });
    });
    root.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { pending = null; hideTip(); } });
    root.addEventListener('pointerdown', () => { if (viewer.pointers.size === 0) $('tip').hidden = true; });
    root.addEventListener('click', e => {
      if (viewer.dragging) return;
      if (e.target instanceof Element && e.target.closest('.roi-layer')) return;   // clicking a region of interest of your own
      if (e.pointerType !== 'mouse') showTipAt(e.clientX, e.clientY);   // touch has no hover: a tap shows the text too
      if (e.altKey) { openAt(e.clientX, e.clientY); return; }   // Option-click opens the passage in a text app
      copyAt(e.clientX, e.clientY);
    });
    root.addEventListener('wheel', () => hideTip(), { passive: true });
  }

  // --- wiring ----------------------------------------------------------------------

  $('codex').addEventListener('change', e => {
    tableScroll = 0;
    const urn = e.target.value;
    setQuery(urn ? { page: urn } : {}, false);
    route();
  });
  $('find').addEventListener('input', applyFilter);
  $('only-text').addEventListener('change', applyFilter);
  $('cell-size').addEventListener('input', e => { $('grid').style.setProperty('--cell-w', e.target.value + 'px'); });
  $('label-mode').addEventListener('change', applyLabelMode);
  $('grid').addEventListener('click', e => {
    const cell = e.target.closest('.cell');
    if (cell && book) go(book.pages[Number(cell.dataset.index)].urn, false);
  });
  $('back').addEventListener('click', () => { if (book) { setQuery({ page: book.urn }, false); route(); } });
  const step = d => { if (book && current >= 0 && book.pages[current + d]) go(book.pages[current + d].urn, true); };
  $('prev').addEventListener('click', () => step(-1));
  $('next').addEventListener('click', () => step(1));
  $('zoom-in').addEventListener('click', () => viewer && viewer.zoomBy(1.5));
  $('zoom-out').addEventListener('click', () => viewer && viewer.zoomBy(1 / 1.5));
  $('fit').addEventListener('click', () => viewer && viewer.fit());
  if (!DOCS) for (const k of ['iliad', 'scholia', 'other']) $(`show-${k}`).addEventListener('change', applyLayers);
  for (const r of document.querySelectorAll('input[name=kind]')) r.addEventListener('change', hideTip);

  window.addEventListener('popstate', () => { if (books.length) route(); });   // Back, Forward
  document.addEventListener('keydown', e => {
    if (current < 0 || e.target.closest('input, select') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape' && book) { setQuery({ page: book.urn }, false); route(); }
    else if (e.key === '[' || e.key === 'PageUp') { e.preventDefault(); step(-1); }
    else if (e.key === ']' || e.key === 'PageDown') { e.preventDefault(); step(1); }
  });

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
