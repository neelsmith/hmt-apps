// Browser UI for "Data model check": the data models of a release against the collections that implement them, and the
// collections that have no model.  Uses the shared sources inlined ahead of this file (see index.html).  The app has no parameters.
(function () {
  const $ = id => document.getElementById(id);
  const n = x => x.toLocaleString('en');
  const plural = (x, one, many) => `${n(x)} ${x === 1 ? one : many}`;
  function setStatus(msg) { $('status').textContent = msg; }

  /** @type {DataModelCheck | null} */ let result = null;

  /** @param {string} tag @param {string} [cls] @param {string} [text] */
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  /** The models, each a folding box; with the checkbox, only those with findings. */
  function showModels() {
    const box = $('models');
    box.textContent = '';
    const only = $('only-bad').checked;
    const shown = result.models.filter(m => !only || m.findings.length);
    if (!shown.length) box.appendChild(el('p', 'note', only ? 'Every data model is consistent.' : 'The release has no #!datamodels block.'));
    for (const m of shown) {
      const d = el('details', 'model');
      d.open = m.findings.length > 0 && only;
      const s = el('summary', '', m.model);
      s.appendChild(el('span', 'n', plural(m.implementers.length, 'collection', 'collections')));
      s.appendChild(el('span', m.findings.length ? 'badge bad' : 'badge', m.findings.length ? plural(m.findings.length, 'finding', 'findings') : 'consistent'));
      d.appendChild(s);
      if (m.findings.length) {
        const ul = el('ul', 'findings');
        for (const f of m.findings) {
          const li = el('li');
          li.append(el('span', 'k', f.kind), f.message);
          ul.appendChild(li);
        }
        d.appendChild(ul);
      }
      const t = el('table');
      const hr = el('tr');
      for (const h of ['Collection', 'Kind', 'Description', 'Properties', 'Header line']) hr.appendChild(el('th', '', h));
      t.appendChild(hr);
      for (const i of m.implementers) {
        const tr = el('tr');
        tr.appendChild(el('td')).appendChild(el('code', '', i.urn));
        tr.appendChild(el('td', '', i.kind));
        tr.appendChild(el('td', '', i.description));
        tr.appendChild(el('td', '', i.kind === 'collection' ? String(i.properties.length) : ''));
        const hd = el('td');
        i.headers.forEach(h => hd.appendChild(el('div')).appendChild(el('code', '', h.join('|'))));
        tr.appendChild(hd);
        t.appendChild(tr);
      }
      d.appendChild(t);
      box.appendChild(d);
    }
  }

  function start(release) {
    $('drop').hidden = true;
    result = checkDataModels(release);
    $('app').hidden = false;
    const bad = result.models.filter(m => m.findings.length).length;
    $('intro').textContent = `${plural(result.models.length, 'data model', 'data models')} for ${plural(result.collections, 'collection', 'collections')}: ` +
      `${plural(result.findings, 'finding', 'findings')} in ${plural(bad, 'model', 'models')}; ${plural(result.noModel.length, 'collection has', 'collections have')} no data model.`;
    showModels();
    const ul = $('nomodel');
    ul.textContent = '';
    $('nomodel-head').textContent = `Collections without a data model (${n(result.noModel.length)})`;
    if (!result.noModel.length) ul.appendChild(el('li', '', 'Every collection has a data model.'));
    for (const c of result.noModel) {
      const li = el('li');
      li.appendChild(el('code', '', c.urn));
      li.append(c.description ? ` ${c.description}` : '');
      li.appendChild(el('span', 'n', `(in ${c.where.map(w => '#!' + w).join(', ')})`));
      ul.appendChild(li);
    }
    setStatus(`${release.library.name}: ${plural(result.findings, 'finding', 'findings')}, ${plural(result.noModel.length, 'collection', 'collections')} without a data model`);
  }

  $('only-bad').addEventListener('change', () => { if (result) showModels(); });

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
