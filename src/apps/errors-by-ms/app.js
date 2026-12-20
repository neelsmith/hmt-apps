// Browser UI for "Errors by manuscript": a table of the error counts of the Page summaries of hmt-mom.html, a column for each
// manuscript with edited text.  Uses the shared sources inlined ahead of this file (see index.html).  The app has no parameters.
(function () {
  const $ = id => document.getElementById(id);
  const n = x => x.toLocaleString('en');
  const plural = (x, one, many) => `${n(x)} ${x === 1 ? one : many}`;
  function setStatus(msg) { $('status').textContent = msg; }

  /**
   * The rows: the count of `MsErrors` they show, the app that reports it (with the parameters for a manuscript), and what it counts.
   * `labelApp`, if there is one, is an app the row label links to.
   * The light table is the sum of the other three rows, so it is left out of the total (the Total row equals it).
   */
  const ROWS = [
    { key: 'lightTable', label: 'MOM light table', app: 'hmt-mom-viz', params: urn => ({ codex: urn }), inTotal: false,
      what: 'problems on the pages, all kinds together: the sum of the three rows below, so it is not added to the total' },
    { key: 'charset', label: 'Character set usage', app: 'charusage', params: urn => ({ page: urn }), inTotal: true,
      what: 'characters of the texts on the pages that are not valid' },
    { key: 'commentary', label: 'Commentary check', app: 'commentary-check', params: urn => ({ page: urn }), inTotal: true,
      what: 'scholia on the pages that the index of scholia to Iliad lines does not name, or whose entries are wrong' },
    { key: 'byBook', label: 'DSE check by book', labelApp: 'dsecheck-viz', app: 'dsecheck-books', params: () => ({}), inTotal: true,
      what: 'scholia without a DSE record, and DSE records for lines the text lacks, on the pages' },
  ];

  /** @param {string} tag @param {string} [cls] @param {string} [text] */
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  /** The total of a manuscript: the rows that are added. @param {MsErrors} m */
  const totalOf = m => ROWS.reduce((t, r) => t + (r.inTotal ? m[r.key] : 0), 0);

  function start(release) {
    $('drop').hidden = true;
    const list = errorsByMs(release);
    $('report').hidden = false;
    $('intro').textContent = list.length
      ? `${plural(list.length, 'manuscript', 'manuscripts')} of the release ${list.length === 1 ? 'has' : 'have'} edited text.`
      : 'No manuscript of this release has edited text: no DSE record puts a passage of the texts on a page.';
    const [thead, tbody, tfoot] = ['thead', 'tbody', 'tfoot'].map(t => { const e = $('table').querySelector(t); e.textContent = ''; return e; });
    $('table').hidden = list.length === 0;
    $('note').textContent = '';
    if (!list.length) { setStatus(`${release.library.name}: no manuscript with edited text`); return; }

    const hr = el('tr');
    hr.appendChild(el('th', '', 'Errors'));
    for (const m of list) {
      const th = el('th', 'num', m.label);
      th.scope = 'col';
      th.appendChild(el('span', 'pg', `${plural(m.pages, 'page', 'pages')} (${n(m.editedPages)} with edited text)`));
      hr.appendChild(th);
    }
    thead.appendChild(hr);

    for (const r of ROWS) {
      const tr = el('tr', r.inTotal ? '' : 'included');
      const th = el('th');
      th.scope = 'row';
      if (r.labelApp) {      // the label links to an app too; it takes no manuscript, so the link is to the app itself
        const la = document.createElement('a');
        appLink(la, r.labelApp);
        la.target = '_blank'; la.rel = 'noopener';
        la.textContent = r.label;
        th.append(la);
      } else th.append(r.label);
      th.append(el('span', 'what', r.what));
      tr.appendChild(th);
      for (const m of list) {
        const td = el('td', m[r.key] === 0 ? 'num zero' : 'num');
        const a = document.createElement('a');
        appLink(a, r.app, r.params(m.urn));
        a.target = '_blank'; a.rel = 'noopener';
        a.textContent = n(m[r.key]);
        td.appendChild(a);
        tr.appendChild(td);
      }
      tbody.appendChild(tr);
    }

    const fr = el('tr');
    const fh = el('th');
    fh.scope = 'row';
    fh.append('Total', el('span', 'what', 'the sum of Character set usage, Commentary check and DSE check by book'));
    fr.appendChild(fh);
    for (const m of list) fr.appendChild(el('td', 'num', n(totalOf(m))));
    tfoot.appendChild(fr);

    $('note').textContent = 'The MOM light table counts the same errors as the three rows below it, so it equals the Total; it is shown but not added again.';
    setStatus(`${release.library.name}: ${plural(list.length, 'manuscript', 'manuscripts')} with edited text`);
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
