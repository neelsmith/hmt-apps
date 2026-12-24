// Browser UI for "Release summary": the cataloged texts, CITE collections and CITE relation sets of a release.
// Uses the shared sources inlined ahead of this file (see index.html).  The app has no parameters.
(function () {
  const $ = id => document.getElementById(id);
  const n = x => x.toLocaleString('en');
  const plural = (x, one, many) => `${n(x)} ${x === 1 ? one : many}`;
  function setStatus(msg) { $('status').textContent = msg; }

  /** @type {ReleaseSummary | null} */ let summary = null;

  /** @param {string} tag @param {string} [cls] @param {string} [text] */
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  /** A table from a header and rows (arrays of strings or [text, 'num'|'code'] pairs).  */
  function table(header, rows) {
    const t = el('table');
    const hr = el('tr');
    for (const h of header) hr.appendChild(el('th', '', h));
    t.appendChild(hr);
    for (const r of rows) {
      const tr = el('tr');
      for (const c of r) {
        const [text, kind] = Array.isArray(c) ? c : [c, ''];
        const td = el('td', kind === 'num' ? 'num' : '');
        if (kind === 'code') td.appendChild(el('code', '', text)); else td.textContent = text;
        tr.appendChild(td);
      }
      t.appendChild(tr);
    }
    return t;
  }
  const matches = (q, ...fields) => !q || fields.some(f => (f ?? '').toLowerCase().includes(q));

  function showTexts(q) {
    const t = summary.texts;
    const box = $('texts');
    box.textContent = '';
    let shown = 0;
    for (const w of t.works) {
      const vs = w.versions.filter(v => matches(q, v.urn, v.versionLabel, v.exemplarLabel, w.title, w.group, v.language, v.scheme));
      if (!vs.length) continue;
      shown += vs.length;
      const h = el('h3', 'work', `${w.group}: ${w.title}`);
      h.appendChild(el('span', 'n', ` ${plural(vs.length, 'version', 'versions')}`));
      box.appendChild(h);
      box.appendChild(table(['Version', 'URN', 'Scheme', 'Language', 'Online', 'Passages', 'Exemplars in the data'],
        vs.map(v => [v.exemplarLabel ? `${v.versionLabel} (${v.exemplarLabel})` : v.versionLabel, [v.urn, 'code'], v.scheme, v.language, v.online ? 'yes' : 'no', [n(v.passages), 'num'],
          v.exemplars.map(x => `${x.urn.replace(v.urn.slice(0, -1) + '.', '').replace(/:$/, '')}: ${n(x.passages)}`).join('; ')])));
    }
    if (!shown) box.appendChild(el('p', 'note', 'No cataloged text matches.'));
    if (!q) {
      if (t.noData.length) {
        const d = el('details', 'item');
        d.appendChild(el('summary', '', `Cataloged, but with no passages in the release (${n(t.noData.length)})`));
        const ul = el('ul'); for (const u of t.noData) ul.appendChild(el('li')).appendChild(el('code', '', u));
        d.appendChild(ul); box.appendChild(d);
      }
      if (t.noCatalog.length) {
        const d = el('details', 'item');
        d.appendChild(el('summary', '', `Passages with no catalog entry (${n(t.noCatalog.length)} texts)`));
        d.appendChild(table(['URN', 'Passages'], t.noCatalog.map(x => [[x.urn, 'code'], [n(x.passages), 'num']])));
        box.appendChild(d);
      }
    }
  }

  function showCollections(q) {
    const box = $('colls');
    box.textContent = '';
    const list = summary.collections.filter(c => matches(q, c.urn, c.description, ...c.models, ...c.properties.map(p => p.name)));
    $('colls-head').textContent = `CITE collections (${n(list.length)}${q ? ` of ${n(summary.collections.length)}` : ''})`;
    if (!list.length) box.appendChild(el('p', 'note', 'No collection matches.'));
    for (const c of list) {
      const d = el('details', 'item');
      const s = el('summary');
      s.appendChild(el('code', '', c.urn));
      s.append(c.description ? ` ${c.description}` : '');
      s.appendChild(el('span', 'tag', plural(c.objects, 'object', 'objects')));
      s.appendChild(el('span', 'tag', plural(c.properties.length, 'property', 'properties')));
      if (!c.documented) s.appendChild(el('span', 'tag warn', 'not in #!citecollections'));
      d.appendChild(s);
      const info = el('p', 'note');
      info.textContent = `License: ${c.license || '(none)'}. Labelling property: ${c.labellingProperty || '(none)'}. Data model: ${c.models.length ? c.models.join(', ') : '(none)'}.`;
      d.appendChild(info);
      if (c.properties.length) d.appendChild(table(['Property', 'Label', 'Type', 'Authority list'], c.properties.map(p => [[p.name, 'code'], p.label, p.type, p.authorityList])));
      box.appendChild(d);
    }
  }

  function showRelationSets(q) {
    const box = $('rels');
    box.textContent = '';
    const list = summary.relationSets.filter(r => matches(q, r.urn, r.label, ...r.models, ...r.header));
    $('rels-head').textContent = `CITE relation sets (${n(list.length)}${q ? ` of ${n(summary.relationSets.length)}` : ''})`;
    if (!list.length) box.appendChild(el('p', 'note', 'No relation set matches.'));
    for (const r of list) {
      const d = el('details', 'item');
      const s = el('summary');
      s.appendChild(el('code', '', r.urn));
      s.append(r.label ? ` ${r.label}` : '');
      s.appendChild(el('span', 'tag', plural(r.rows, 'row', 'rows')));
      d.appendChild(s);
      const info = el('p', 'note');
      info.textContent = `Columns: ${r.header.join(' | ')}. Data model: ${r.models.length ? r.models.join(', ') : '(none)'}.`;
      d.appendChild(info);
      if (r.sample.length) d.appendChild(table(r.header, r.sample.map(row => row.map(v => [v, 'code']))));
      box.appendChild(d);
    }
  }

  function showAll() {
    const q = $('filter').value.trim().toLowerCase();
    showTexts(q); showCollections(q); showRelationSets(q);
  }

  function start(release) {
    $('drop').hidden = true;
    summary = summarizeRelease(release);
    const t = summary.texts;
    $('app').hidden = false;
    $('intro').textContent = `${summary.library.name || 'Release'}: ${plural(t.versions, 'cataloged text', 'cataloged texts')} (${n(t.online)} online, ${plural(t.passages, 'passage', 'passages')}), ` +
      `${plural(summary.collections.length, 'CITE collection', 'CITE collections')}, ${plural(summary.relationSets.length, 'relation set', 'relation sets')}.`;
    const counts = $('texts-counts'); counts.textContent = '';
    for (const [label, v] of [['Works', t.works.length], ['Versions', t.versions], ['Online', t.online], ['Passages', t.passages]]) {
      const s = el('span'); s.append(`${label}: `, el('b', '', n(v))); counts.appendChild(s);
    }
    showAll();
    setStatus(`${summary.library.name}: ${plural(t.versions, 'text', 'texts')}, ${plural(summary.collections.length, 'collection', 'collections')}, ${plural(summary.relationSets.length, 'relation set', 'relation sets')}`);
  }

  $('filter').addEventListener('input', () => { if (summary) showAll(); });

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
