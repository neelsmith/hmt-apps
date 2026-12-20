// Browser UI for hmt-mom: assemble a release from the repository above this page (or a folder the user chooses), parse it,
// and offer its codices and their pages.  Uses the shared sources inlined ahead of this file (see index.html).
//
// With <body data-source="archive"> (hmt-mom-archive.html) no release is built: the current release of the archive is loaded
// (or one dropped on the page, or one the opening app holds), and only the menus and the links are offered.
(function () {
  const $ = id => document.getElementById(id);
  const ARCHIVE = document.body.dataset.source === 'archive';
  const n = x => x.toLocaleString('en');
  const plural = (k, one, many) => `${n(k)} ${k === 1 ? one : many}`;

  /** @type {string} */ let cex = '';
  /** @type {Codex[]} */ let cx = [];
  /** @type {Map<string, Set<string>>} */ let passagesOn = new Map();     // page URN -> the passages the DSE indexes to it

  /**
   * The apps a chosen page is opened in, each with the release in use and the page as its `page` parameter, in three lists.
   * `count` names the kind of problem of `momProblems` that the Validate links report in parentheses; the summary link
   * reports the total.
   */
  const TARGETS = [
    { list: 'validate-list', name: 'charusage', count: 'invalidChars', label: 'Character set usage', what: 'the code points of the texts on the page' },
    { list: 'validate-list', name: 'dsecheck-paginated', count: 'dse', label: 'DSE check by page', what: 'scholia the DSE does not index, and DSE records for scholia the editions lack, on the page' },
    { list: 'validate-list', name: 'commentary-check', count: 'unindexed', label: 'Commentary check: scholia not indexed', what: 'scholia on the page that the commentary index does not name' },
    { list: 'validate-list', name: 'commentary-check', count: 'offPage', label: 'Commentary check: indexed to another page', what: 'scholia on the page indexed to an Iliad passage on a different page' },
    { list: 'verify-list', name: 'manuscripts', label: 'DSE completeness', what: 'the page image with its indexed text regions' },
    { list: 'verify-list', name: 'text-image', label: 'DSE accuracy', what: 'the Iliad lines and scholia on the page, with the images of their regions' },
    { list: 'verify-list', name: 'propernames', label: 'Named entity tagging', what: 'the forms of the proper names on the page' },
  ];

  /** @type {import('./hmt-release.js').HmtRelease | null} */ let current = null;
  /** @type {Map<string, Map<string, import('./mom-problems.js').MomPageProblems>> | null} */ let problemsByPage = null;

  /** The problems of every page of the release in use, found on first need. */
  function problemsOf(/** @type {string} */ pageUrn) {
    if (!problemsByPage && current) {
      problemsByPage = new Map();
      for (const c of momProblems(current)) for (const [u, pr] of c.byPage) problemsByPage.set(u, new Map(Object.entries(pr)));
    }
    return problemsByPage?.get(pageUrn) ?? null;
  }

  /** @type {Map<string, {commentary: number, byBook: number}>} */ let totalsCache = new Map();

  /**
   * The totals of the two checks that are made for the whole release, limited to the pages of a codex.  `commentary`: the
   * findings of the commentary check on those pages (scholia the index of scholia to Iliad lines does not name, names that are
   * not in the editions, passages on another page, entries that cannot be resolved).  `byBook`: the errors the DSE check by
   * book lists for those pages (scholia without a DSE record that comment on lines on the page, and DSE records for lines
   * the text lacks), a scholion on lines of several pages counting on each.  Found on first need for each codex.
   * @param {Codex} c
   */
  function totalsOf(c) {
    if (!current) return null;
    let t = totalsCache.get(c.urn);
    if (!t) {
      const pages = new Set(c.pages.map(q => q.urn));
      t = { commentary: commentaryTotal(current, buildTextIndex(current), pages), byBook: byBookTotal(errorPagesByBook(current), pages) };
      totalsCache.set(c.urn, t);
    }
    return t;
  }

  function setStatus(msg) { $('status').textContent = msg; }

  function showPicker(msg) {
    $('built').hidden = true; $('choose').hidden = true;
    $('problem').textContent = msg;
    $('source').hidden = false;
  }

  function fillTable(id, rows) {
    const body = $(id).querySelector('tbody');
    body.textContent = '';
    for (const cells of rows) {
      const tr = document.createElement('tr');
      cells.forEach((c, i) => { const td = document.createElement('td'); td.textContent = c; if (typeof c === 'number') { td.className = 'num'; td.textContent = n(c); } tr.appendChild(td); });
      body.appendChild(tr);
    }
  }

  /** Show what was put together. @param {MomReport} report @param {string[]} parseWarnings @param {Record<string, string[]>} [parseDetails] */
  function showReport(report, parseWarnings, parseDetails = {}) {
    const passages = report.editions.reduce((s, e) => s + e.passages, 0);
    $('built-sum').textContent = `${plural(report.files.length, 'CEX file', 'CEX files')} concatenated, then ${plural(report.editions.length, 'edition', 'editions')} (${plural(passages, 'passage', 'passages')}) made from TEI XML${report.commentary ? `, and an index of ${plural(report.commentary.scholia, 'scholion', 'scholia')} to Iliad passages (${plural(report.commentary.records, 'record', 'records')})` : ''}${report.names && (report.names.pers || report.names.place || report.names.ethnic) ? `, and indexes of names (${plural(report.names.pers, 'personal-name row', 'personal-name rows')}, ${plural(report.names.place, 'place-name row', 'place-name rows')}, ${plural(report.names.ethnic, 'ethnic-group row', 'ethnic-group rows')})` : ''}: ${n(cex.split('\n').length)} lines in all.${report.merged.length ? ' ' + report.merged.map(m => `${plural(m.blocks, 'block', 'blocks')} of the relation set ${m.urn} were merged into one.`).join(' ') : ''}`;
    $('files-sum').textContent = `CEX files (${report.files.length})`;
    fillTable('files', report.files.map(f => [f.path, f.lines]));
    $('eds-sum').textContent = `Editions made from XML (${report.editions.length})`;
    fillTable('eds', report.editions.map(e => [e.urn, e.file, e.passages]));
    const warns = [...report.warnings, ...parseWarnings.map(w => `release: ${w}`)];
    const details = { ...report.details };
    for (const [w, d] of Object.entries(parseDetails)) details[`release: ${w}`] = d;
    $('warn-box').hidden = warns.length === 0;
    $('warn-sum').textContent = `${plural(warns.length, 'warning', 'warnings')}`;
    const ul = $('warn');
    ul.textContent = '';
    for (const w of warns) {
      const li = document.createElement('li');
      const list = details[w];
      if (list?.length) {     // a warning about passages unfolds to list them
        const d = document.createElement('details');
        const sm = document.createElement('summary'); sm.textContent = w;
        const inner = document.createElement('ul'); inner.className = 'passages';
        for (const u of list) { const x = document.createElement('li'); const c = document.createElement('code'); c.textContent = u.length > 400 ? u.slice(0, 400) + '…' : u; x.appendChild(c); inner.appendChild(x); }
        d.append(sm, inner); li.appendChild(d);
      } else li.textContent = w;
      ul.appendChild(li);
    }
    $('built').hidden = false;
  }

  /** Menu of the codices; if there is only one, it is chosen. */
  function showCodices(release) {
    cx = codices(release);
    const sel = $('codex');
    sel.textContent = '';
    if (cx.length !== 1) sel.appendChild(new Option(cx.length ? 'Choose a codex…' : 'No codex in this release', ''));
    cx.forEach((c, i) => sel.appendChild(new Option(`${c.label} (${plural(c.pages.length, 'page', 'pages')})`, String(i))));
    sel.disabled = cx.length === 0;
    $('choose').hidden = false;
    $('selection').hidden = true;
    $('links').hidden = true;
    if (cx.length === 1) sel.value = '0';
    showPages();
  }

  /** The `page` parameter of the address: a page URN chooses that page (and its codex); a codex URN chooses the codex. */
  function applyAddress() {
    const want = (readParams(location.search, ['page']).page ?? '').trim();
    if (!want) return;
    const ci = cx.findIndex(c => c.urn === want || c.pages.some(p => p.urn === want));
    if (ci < 0) { setStatus(`${$('status').textContent}.  “${want}” is not a codex or a page of this release.`); return; }
    $('codex').value = String(ci);
    showPages();
    const pi = cx[ci].pages.findIndex(p => p.urn === want);
    if (pi >= 0) { $('page').value = String(pi); showSelection(); }
  }

  /** The Page summaries: the light table of the chosen codex, with the chosen page (if any) marked. */
  function showSummary() {
    const c = cx[Number($('codex').value)];
    const p = c && $('page').value !== '' ? c.pages[Number($('page').value)] : null;
    $('summaries').hidden = !c;
    const ul = $('summary-list');
    ul.textContent = '';
    if (!c) return;
    const li = document.createElement('li');
    const a = document.createElement('a');
    appLink(a, 'hmt-mom-viz', p ? { page: p.urn } : { codex: c.urn });
    a.target = '_blank'; a.rel = 'noopener';
    a.textContent = 'MOM light table';
    li.append(a);
    const found = p ? [problemsOf(p.urn)] : c.pages.map(q => problemsOf(q.urn));
    if (found.every(Boolean)) {
      const k = document.createElement('span'); k.className = 'count';
      k.textContent = ` (${n(found.reduce((t, f) => t + /** @type {number} */ (f.get('total')), 0))})`;
      li.append(k);
    }
    const what = document.createElement('span'); what.className = 'what';
    what.textContent = p ? 'the codex as thumbnails badged with the problems on each page, this page marked' : 'the codex as thumbnails badged with the problems on each page';
    li.append(what);
    ul.appendChild(li);
    // The characters of the whole codex: `page` is the collection-level URN, never the chosen page.
    const cu = document.createElement('li');
    const ca = document.createElement('a');
    appLink(ca, 'charusage', { page: c.urn });
    ca.target = '_blank'; ca.rel = 'noopener';
    ca.textContent = 'Character set usage';
    cu.append(ca);
    const all = c.pages.map(q => problemsOf(q.urn));
    if (all.every(Boolean)) {
      const k = document.createElement('span'); k.className = 'count';
      k.textContent = ` (${n(all.reduce((t, f) => t + /** @type {number} */ (f.get('invalidChars')), 0))})`;
      cu.append(k);
    }
    const cw = document.createElement('span'); cw.className = 'what'; cw.textContent = 'the code points of the texts on all the pages of the codex';
    cu.append(cw);
    ul.appendChild(cu);
    // The commentary check takes the codex as its `page`, like the character set; the DSE check by book takes no page or
    // codex, only the release, but its total is that of the pages of the chosen codex.
    const totals = totalsOf(c);
    /** @param {string} app @param {Record<string, string>} params @param {string} label @param {number | undefined} count @param {string} text */
    const checkItem = (app, params, label, count, text) => {
      const item = document.createElement('li');
      const link = document.createElement('a');
      appLink(link, app, params);
      link.target = '_blank'; link.rel = 'noopener';
      link.textContent = label;
      item.append(link);
      if (count !== undefined) { const k = document.createElement('span'); k.className = 'count'; k.textContent = ` (${n(count)})`; item.append(k); }
      const w = document.createElement('span'); w.className = 'what'; w.textContent = text;
      item.append(w);
      ul.appendChild(item);
    };
    checkItem('commentary-check', { page: c.urn }, 'Commentary check', totals?.commentary,
      'scholia on all the pages of the codex that the index of scholia to Iliad lines does not name, or whose entries are wrong');
    checkItem('dsecheck-books', {}, 'DSE check by book', totals?.byBook,
      'scholia without a DSE record, grouped by the book of the Iliad they comment on (the total is for the pages of the codex)');
  }

  /** Menu of the pages of the chosen codex. */
  function showPages() {
    const sel = $('page');
    sel.textContent = '';
    $('selection').hidden = true;
    $('links').hidden = true;
    const c = cx[Number($('codex').value)];
    $('page-box').hidden = !c;
    showSummary();
    if (!c) return;
    sel.appendChild(new Option('Choose a page…', ''));
    c.pages.forEach((p, i) => { const o = new Option(p.short, String(i)); o.title = p.label; sel.appendChild(o); });
  }

  /** List the chosen page. */
  function showSelection() {
    const c = cx[Number($('codex').value)];
    const p = c && $('page').value !== '' ? c.pages[Number($('page').value)] : null;
    $('selection').hidden = !p;
    $('links').hidden = !p;
    showSummary();
    if (!p) return;
    $('s-codex').textContent = `${c.label} (${c.urn})`;
    $('s-page').textContent = p.label;
    $('s-urn').textContent = p.urn;
    $('s-seq').textContent = String(p.sequence);
    $('s-psg').textContent = n((passagesOn.get(p.urn) ?? new Set()).size);
    $('s-img').textContent = p.image || '(none)';
    for (const id of ['validate-list', 'verify-list']) $(id).textContent = '';
    const found = problemsOf(p.urn);
    for (const t of TARGETS) {
      const ul = $(t.list);
      const li = document.createElement('li');
      const a = document.createElement('a');
      appLink(a, t.name, { page: p.urn });
      a.target = '_blank'; a.rel = 'noopener';     // a plain click is taken over by app-links.js, which passes the release on
      a.textContent = t.label;
      const what = document.createElement('span'); what.className = 'what'; what.textContent = t.what;
      li.append(a);
      if (t.count && found) { const k = document.createElement('span'); k.className = 'count'; k.textContent = ` (${n(/** @type {number} */ (found.get(t.count)))})`; li.append(k); }
      li.append(what);
      ul.appendChild(li);
    }
  }

  /** The passages the DSE records index to each page, by page URN. @param {import('./hmt-release.js').HmtRelease} release */
  function indexedPassages(release) {
    /** @type {Map<string, Set<string>>} */
    const out = new Map();
    for (const row of release.relationSets().find(r => r.urn === DSE_URN)?.rows ?? []) {
      const page = (row.surface ?? '').trim(), key = dseKey(row.passage ?? '');
      if (!page || !key) continue;
      if (!out.has(page)) out.set(page, new Set());
      out.get(page).add(key);
    }
    return out;
  }

  /** Build the release from a source and show the menus. @param {RepoSource} source @param {string} where */
  async function run(source, where) {
    setStatus(`Reading the repository ${where}…`);
    const { cex: text, report } = await assembleRelease(source);
    if (!report.files.some(f => f.path.startsWith('header/'))) throw new Error('no CEX files found in header/ (a web server must list directories for this page to read them)');
    cex = text;
    setSharedRelease('built from the repository', text);      // the links carry it to the apps they open
    const release = parseRelease(text);
    $('source').hidden = true;
    current = release; problemsByPage = null; totalsCache = new Map();
    passagesOn = indexedPassages(release);
    showReport(report, release.validate(), release.warningDetails());
    showCodices(release);
    setStatus(`${release.library.name}: ${plural(release.ctsData().length, 'passage', 'passages')} of text, ${plural(cx.reduce((s, c) => s + c.pages.length, 0), 'page', 'pages')}`);
    applyAddress();
  }

  function save() {
    const blob = new Blob([cex], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'hmt-mom.cex';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  async function fromFolder(files) {
    try { await run(folderSource(files), 'you chose'); }
    catch (e) { showPicker(`${e.message || e}. Is this the repository folder?`); setStatus(''); }
  }

  $('codex').addEventListener('change', () => { showPages(); setQuery({}, true); });
  $('page').addEventListener('change', () => {
    showSelection();
    const c = cx[Number($('codex').value)];
    const p = c && $('page').value !== '' ? c.pages[Number($('page').value)] : null;
    setQuery(p ? { page: p.urn } : {}, true);
  });
  if (!ARCHIVE) {
    $('pick').addEventListener('change', e => { const f = [...e.target.files]; if (f.length) fromFolder(f); });
    $('save').addEventListener('click', save);
    $('again').addEventListener('click', () => { $('pick').value = ''; init(); });
  }

  // --- the archive version: a release loaded or dropped, not built ---

  /** Show the menus for a release. @param {import('./hmt-release.js').HmtRelease} release */
  function startArchive(release) {
    $('drop').hidden = true;
    current = release; problemsByPage = null; totalsCache = new Map();
    passagesOn = indexedPassages(release);
    showCodices(release);
    setStatus(`${release.library.name}: ${plural(release.ctsData().length, 'passage', 'passages')} of text, ${plural(cx.reduce((s, c) => s + c.pages.length, 0), 'page', 'pages')}`);
    applyAddress();
  }

  function showArchiveProblem(msg) {
    setStatus('');
    $('problem').textContent = msg;
    $('drop').hidden = false;
  }

  async function loadFile(file) {
    setStatus(`Reading ${file.name}…`);
    try { startArchive(await readDroppedRelease(file)); }
    catch (e) { showArchiveProblem(`${file.name}: ${e.message || e}`); }
  }

  async function initArchive() {
    $('file').addEventListener('change', e => { if (e.target.files[0]) loadFile(e.target.files[0]); });
    window.addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('dragging'); });
    window.addEventListener('dragleave', () => document.body.classList.remove('dragging'));
    window.addEventListener('drop', e => {
      e.preventDefault(); document.body.classList.remove('dragging');
      if (e.dataTransfer.files[0]) loadFile(e.dataTransfer.files[0]);
    });
    try { startArchive(await loadRelease()); }
    catch (e) { showArchiveProblem(`Could not load the HMT release (${e.message || e}). If you are offline, load a copy of the release from your computer.`); }
  }

  async function init() {
    if (location.protocol === 'http:' || location.protocol === 'https:') {
      try {
        await run(webSource(new URL('../', location.href).href), 'above this page');
        return;
      } catch (e) {
        showPicker(`Could not read the repository above this page (${e.message || e}).`);
        setStatus('');
        return;
      }
    }
    showPicker('This page was opened from a file, so the browser does not let it read the folder above it.');
    setStatus('');
  }
  if (ARCHIVE) initArchive(); else init();
})();
