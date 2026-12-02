// Browser UI for hmt-mom: assemble a release from the repository above this page (or a folder the user chooses), parse it,
// and offer its codices and their pages.  Uses the shared sources inlined ahead of this file (see index.html).
(function () {
  const $ = id => document.getElementById(id);
  const n = x => x.toLocaleString('en');
  const plural = (k, one, many) => `${n(k)} ${k === 1 ? one : many}`;

  /** @type {string} */ let cex = '';
  /** @type {Codex[]} */ let cx = [];
  /** @type {Map<string, Set<string>>} */ let passagesOn = new Map();     // page URN -> the passages the DSE indexes to it

  /** The apps a chosen page is opened in, each with the release built here and the page as its `page` parameter. */
  const TARGETS = [
    { name: 'charusage', label: 'Character set usage', what: 'the code points of the texts on the page' },
    { name: 'codices', label: 'DSE completeness', what: 'the page image with its indexed text regions' },
    { name: 'iliad-scholia-image', label: 'DSE accuracy', what: 'the Iliad lines and scholia on the page, with the images of their regions' },
    { name: 'dsecheck-paginated', summary: true, label: 'DSE check by page', what: 'scholia the DSE does not index, and DSE records for scholia the editions lack, on the page' },
    { name: 'dsecheck-viz', summary: true, label: 'DSE check, light table', what: 'the codex as thumbnails badged with the DSE problems on each page, this page marked' },
    { name: 'propernames', label: 'Named entity tagging', what: 'the forms of the proper names on the page' },
  ];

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

  /** Show what was put together. @param {MomReport} report @param {string[]} parseWarnings */
  function showReport(report, parseWarnings) {
    const passages = report.editions.reduce((s, e) => s + e.passages, 0);
    $('built-sum').textContent = `${plural(report.files.length, 'CEX file', 'CEX files')} concatenated, then ${plural(report.editions.length, 'edition', 'editions')} (${plural(passages, 'passage', 'passages')}) made from TEI XML: ${n(cex.split('\n').length)} lines in all.${report.merged.length ? ' ' + report.merged.map(m => `${plural(m.blocks, 'block', 'blocks')} of the relation set ${m.urn} were merged into one.`).join(' ') : ''}`;
    $('files-sum').textContent = `CEX files (${report.files.length})`;
    fillTable('files', report.files.map(f => [f.path, f.lines]));
    $('eds-sum').textContent = `Editions made from XML (${report.editions.length})`;
    fillTable('eds', report.editions.map(e => [e.urn, e.file, e.passages]));
    const warns = [...report.warnings, ...parseWarnings.map(w => `release: ${w}`)];
    $('warn-box').hidden = warns.length === 0;
    $('warn-sum').textContent = `${plural(warns.length, 'warning', 'warnings')}`;
    const ul = $('warn');
    ul.textContent = '';
    for (const w of warns) { const li = document.createElement('li'); li.textContent = w; ul.appendChild(li); }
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

  /** Menu of the pages of the chosen codex. */
  function showPages() {
    const sel = $('page');
    sel.textContent = '';
    $('selection').hidden = true;
    $('links').hidden = true;
    const c = cx[Number($('codex').value)];
    $('page-box').hidden = !c;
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
    if (!p) return;
    $('s-codex').textContent = `${c.label} (${c.urn})`;
    $('s-page').textContent = p.label;
    $('s-urn').textContent = p.urn;
    $('s-seq').textContent = String(p.sequence);
    $('s-psg').textContent = n((passagesOn.get(p.urn) ?? new Set()).size);
    $('s-img').textContent = p.image || '(none)';
    $('link-list').textContent = '';
    $('summary-list').textContent = '';
    for (const t of TARGETS) {
      const ul = $(t.summary ? 'summary-list' : 'link-list');
      const li = document.createElement('li');
      const a = document.createElement('a');
      appLink(a, t.name, { page: p.urn });
      a.target = '_blank'; a.rel = 'noopener';     // a plain click is taken over by app-links.js, which passes the release on
      a.textContent = t.label;
      const what = document.createElement('span'); what.className = 'what'; what.textContent = t.what;
      li.append(a, what);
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
    passagesOn = indexedPassages(release);
    showReport(report, release.validate());
    showCodices(release);
    setStatus(`${release.library.name}: ${plural(release.ctsData().length, 'passage', 'passages')} of text, ${plural(cx.reduce((s, c) => s + c.pages.length, 0), 'page', 'pages')}`);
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

  $('pick').addEventListener('change', e => { const f = [...e.target.files]; if (f.length) fromFolder(f); });
  $('codex').addEventListener('change', showPages);
  $('page').addEventListener('change', showSelection);
  $('save').addEventListener('click', save);
  $('again').addEventListener('click', () => { $('pick').value = ''; init(); });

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
  init();
})();
