// Browser UI for the text catalog check: the catalog (`#!ctscatalog`) against the texts in `#!ctsdata`.
// Uses the shared sources inlined ahead of this file (see index.html).
(function () {
  const $ = id => document.getElementById(id);
  const n = x => x.toLocaleString('en');
  const plural = (x, one, many) => `${n(x)} ${x === 1 ? one : many}`;
  function setStatus(msg) { $('status').textContent = msg; }
  /** @param {string} tag @param {string} [cls] @param {string} [text] */
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }

  const label = c => [c.groupName, c.workTitle, c.versionLabel, c.exemplarLabel].filter(Boolean).join(' — ');

  /** A folding item for one check; open when it has findings. */
  function section(box, title, count, open) {
    const d = el('details', 'entry check');
    d.open = open;
    const s = el('summary');
    s.appendChild(el('h2', '', title));
    s.appendChild(el('span', 'n', count));
    d.appendChild(s);
    const body = el('div', 'checkbody');
    d.appendChild(body);
    box.appendChild(d);
    return body;
  }

  function table(rows, head) {
    const t = el('table', 'found');
    const tr = el('tr');
    for (const h of head) tr.appendChild(el('th', '', h));
    t.appendChild(tr);
    for (const r of rows) {
      const row = el('tr');
      for (const c of r) { const td = el('td'); if (c instanceof Node) td.appendChild(c); else td.textContent = c; row.appendChild(td); }
      t.appendChild(row);
    }
    return t;
  }
  const urnCell = u => el('span', 'urnl', u);

  function draw(r) {
    const box = $('checks');
    box.textContent = '';

    // 0. valid, online, and with passages in the release
    let b = section(box, '0. Online texts with passages in the editions', `${plural(r.online.length, 'entry', 'entries')}`, false);
    if (!r.online.length) b.appendChild(el('p', 'note', 'No catalog entry marked online has passages in the editions.'));
    else {
      b.appendChild(el('p', 'note', 'Catalog entries marked online whose text (or an exemplar of it) has passages in the editions, with the first passages of each text.'));
      const rows = r.online.map(o => {
        const texts = el('div');
        for (const t of o.texts) { const d = el('div'); d.appendChild(urnCell(t.urn)); d.appendChild(document.createTextNode(` — ${plural(t.passages, 'passage', 'passages')}`)); texts.appendChild(d); }
        const desc = el('div'); desc.textContent = label(o.entry);
        if (o.entry.selections) desc.appendChild(el('div', 'note', `Selections: ${o.entry.selections}`));
        return [urnCell(o.entry.urn), desc, o.entry.citationScheme, texts, o.texts[0].examples.join(', ')];
      });
      b.appendChild(table(rows, ['Catalog URN', 'Description', 'Citation scheme', 'Texts in the editions', 'Example passages']));
    }

    // 1. cataloged, not in the editions
    const online = r.missing.filter(m => m.online), offline = r.missing.filter(m => !m.online);
    b = section(box, '1. Cataloged texts that are not in the editions', `${plural(online.length, 'text', 'texts')}${offline.length ? `, and ${plural(offline.length, 'text', 'texts')} marked not online` : ''}`, online.length > 0);
    if (!r.missing.length) b.appendChild(el('p', 'note', 'Every cataloged text has passages in the editions.'));
    const cols = ['URN', 'Description', 'Citation scheme', 'Online'];
    const rows = list => list.map(m => [urnCell(m.entry.urn), label(m.entry), m.entry.citationScheme, m.entry.online]);
    if (online.length) { b.appendChild(el('p', 'note', 'Marked online, with no passage in the editions:')); b.appendChild(table(rows(online), cols)); }
    if (offline.length) { b.appendChild(el('p', 'note', 'Marked not online (no text is expected):')); b.appendChild(table(rows(offline), cols)); }

    // 2. in the editions, not cataloged
    b = section(box, '2. Texts in the editions that are not cataloged', plural(r.uncataloged.length, 'text', 'texts'), r.uncataloged.length > 0);
    if (!r.uncataloged.length) b.appendChild(el('p', 'note', 'Every text in the editions has a catalog entry.'));
    else b.appendChild(table(r.uncataloged.map(t => [urnCell(t.urn), n(t.passages), [...t.depths].sort((x, y) => x[0] - y[0]).map(([d, v]) => `depth ${d}: ${n(v.count)}`).join('; ')]), ['URN', 'Passages', 'Depths of the references']));

    // 3. depth
    const nTexts = r.depth.reduce((a, d) => a + d.texts.length, 0);
    b = section(box, '3. Citation depth that differs from the catalog', `${plural(nTexts, 'text', 'texts')}`, nTexts > 0);
    if (!r.depth.length) b.appendChild(el('p', 'note', 'The references of every cataloged text have the depth of its citation scheme.'));
    for (const f of r.depth) {
      b.appendChild(el('p', '', `${f.entry.urn} — ${label(f.entry)}: scheme “${f.entry.citationScheme}” is ${plural(f.expected, 'level', 'levels')}.`));
      for (const t of f.texts) {
        b.appendChild(table(t.depths.map(d => [d.depth === f.expected ? `${d.depth} (as catalogued)` : String(d.depth), n(d.count), d.examples.join(', ')]), [`${t.urn} (${plural(t.passages, 'passage', 'passages')})`, 'Passages', 'Examples']));
      }
    }
  }

  function start(release) {
    const r = checkTextCatalog(release);
    $('drop').hidden = true;
    $('app').hidden = false;
    setStatus(`${release.library.name} · ${plural(r.entries, 'catalog entry', 'catalog entries')}, ${plural(r.texts, 'text', 'texts')} with ${plural(r.passages, 'passage', 'passages')}`);
    const bad = r.missing.filter(m => m.online).length + r.uncataloged.length + r.depth.reduce((a, d) => a + d.texts.length, 0);
    $('count').textContent = bad ? `${plural(bad, 'discrepancy', 'discrepancies')} found.` : 'No discrepancies found.';
    $('warnings').hidden = !r.warnings.length;
    $('warnings').textContent = r.warnings.join(' ');
    draw(r);
  }

  function showProblem(msg) { setStatus(''); $('problem').textContent = msg; $('drop').hidden = false; }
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
    catch (e) { showProblem(`Could not load the current HMT release (${e.message || e}). If you are offline, or the browser does not let this page read it, load a saved copy.`); }
  })();
})();
