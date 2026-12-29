// collectiondocumenter.html: from a table that could be the content of a `#!citedata` block, composes the `#!citeproperties`,
// `#!citecollections` and `#!datamodels` blocks that document it, in editable tables, and writes them as a CEX file.
// The logic that does not need the page is in src/cite-docs.js.
(function () {
  const $ = id => document.getElementById(id);
  const n = x => x.toLocaleString('en');
  const NO_LICENSE = 'CC-attribution-share-alike';

  /** @type {{header: string[], rows: string[][], lines: string[]} | null} */ let data = null;
  let fileName = '';
  let guess = { collection: '', column: '', mixed: false, outside: 0 };
  let collection = '';
  /** @type {{name: string, label: string, type: string, authority: string}[]} */ let props = [];
  let coll = { description: '', labelling: '', ordering: '', license: NO_LICENSE };   // labelling and ordering are property names
  let model = { model: '', label: '', description: '' };

  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const fixed = text => el('td', 'fixed', text);
  const valid = () => isCiteCollectionUrn(collection);

  function textCell(value, label, onChange) {
    const td = el('td'), i = el('input'); i.type = 'text'; i.value = value; i.setAttribute('aria-label', label);
    i.addEventListener('input', () => { onChange(i.value); preview(); });
    td.appendChild(i); return td;
  }
  function selectCell(options, value, label, onChange) {
    const td = el('td'), s = el('select'); s.setAttribute('aria-label', label);
    for (const [v, t] of options) { const o = el('option', '', t); o.value = v; s.appendChild(o); }
    s.value = value;
    s.addEventListener('change', () => { onChange(s.value); preview(); });
    td.appendChild(s); return td;
  }

  // The cells that show a URN made from the collection URN are drawn again when it changes; the cells you type in are kept.
  function drawProps() {
    const body = $('props'); body.textContent = '';
    for (const p of props) {
      const tr = el('tr');
      tr.appendChild(fixed(valid() ? propertyUrn(collection, p.name) : `(collection URN).${p.name}:`));
      tr.appendChild(textCell(p.label, `Label of ${p.name}`, v => { p.label = v; }));
      tr.appendChild(selectCell(PROPERTY_TYPES.map(t => [t, t]), p.type, `Type of ${p.name}`, v => { p.type = v; }));
      tr.appendChild(textCell(p.authority, `Authority list of ${p.name}`, v => { p.authority = v; }));
      body.appendChild(tr);
    }
  }
  function drawColl() {
    const body = $('coll'); body.textContent = '';
    const tr = el('tr');
    const opts = [['', '(none)'], ...props.map(p => [p.name, valid() ? propertyUrn(collection, p.name) : p.name])];
    tr.appendChild(fixed(collection));
    tr.appendChild(textCell(coll.description, 'Description', v => { coll.description = v; }));
    tr.appendChild(selectCell(opts, coll.labelling, 'Labelling property', v => { coll.labelling = v; notes(); }));
    tr.appendChild(selectCell(opts, coll.ordering, 'Ordering property', v => { coll.ordering = v; }));
    tr.appendChild(textCell(coll.license, 'License', v => { coll.license = v; }));
    body.appendChild(tr);
  }
  function drawModel() {
    const body = $('model'); body.textContent = '';
    const tr = el('tr');
    tr.appendChild(fixed(collection));
    tr.appendChild(textCell(model.model, 'Model', v => { model.model = v; }));
    tr.appendChild(textCell(model.label, 'Label', v => { model.label = v; }));
    tr.appendChild(textCell(model.description, 'Description', v => { model.description = v; }));
    body.appendChild(tr);
  }

  function notes() {
    const list = [];
    if (data) {
      if (!guess.collection) list.push('No column of the data has an object-level CITE2 URN in every row, so the collection URN could not be guessed. Enter it above.');
      if (guess.mixed) list.push(`The URNs in the "${guess.column}" column belong to more than one collection; the commonest was used, and ${n(guess.outside)} ${guess.outside === 1 ? 'row is' : 'rows are'} in another.`);
      if (valid() && guess.column) {
        const i = data.header.indexOf(guess.column);
        const out = data.rows.filter(r => !r[i].trim().startsWith(collection)).length;
        if (out && !guess.mixed) list.push(`${n(out)} of the ${n(data.rows.length)} rows have a "${guess.column}" value outside this collection URN.`);
      }
      for (const p of props) if (/[^A-Za-z0-9_-]/.test(p.name)) list.push(`The column name "${p.name}" has characters that a property URN should not have.`);
      if (!coll.labelling) list.push('No labelling property is chosen; a collection normally has one, documented in the properties.');
    }
    const ul = $('notes'); ul.textContent = '';
    for (const t of list) ul.appendChild(el('li', '', t));
  }

  function cex() {
    return documentationCex({
      collection, model, properties: props,
      collectionRow: coll,
      idProperty: data && guess.column ? guess.column : '',
      data: $('include-data').checked && data ? { lines: data.lines } : null,
    });
  }
  function preview() {
    $('download').disabled = !valid();
    $('preview').textContent = valid() ? cex() : '(enter a collection-level CITE2 URN to see the file)';
  }

  function drawAll() { drawProps(); drawColl(); drawModel(); notes(); preview(); }

  $('collection').addEventListener('input', () => {
    collection = $('collection').value.trim();
    $('collection-msg').textContent = valid() ? '' : 'Enter a collection-level CITE2 URN, like urn:cite2:citebl:burney86pages.v1:';
    drawAll();
  });
  $('include-data').addEventListener('change', preview);

  $('download').addEventListener('click', () => {
    if (!valid()) return;
    const name = (collection.split(':')[3] || 'collection').replace(/[^\p{L}\p{N}._-]+/gu, '_') + '.cex';
    const blob = new Blob([cex()], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  });

  $('file').addEventListener('change', async e => {
    const f = e.target.files[0];
    if (!f) return;
    if (data && !confirm('Loading another table discards what you have entered. Continue?')) { e.target.value = ''; return; }
    $('problem').textContent = ''; $('data-summary').textContent = '';
    let t;
    try { t = parseCitedata(await f.text()); }
    catch (err) { $('problem').textContent = `${f.name}: ${err.message || err}.`; $('work').hidden = true; data = null; return; }
    data = t; fileName = f.name;
    guess = guessCollection(t.header, t.rows);
    collection = guess.collection;
    props = t.header.map((name, i) => ({ name, label: '', type: guessType(t.rows.map(r => r[i])), authority: '' }));
    coll = { description: '', labelling: '', ordering: '', license: NO_LICENSE };
    model = { model: '', label: '', description: '' };
    $('include-data').checked = false;
    $('collection').value = collection;
    $('collection-msg').textContent = '';
    $('collection-guess').textContent = guess.collection
      ? `Guessed from the "${guess.column}" column of the data; change it if it is not right. The tables below follow it.`
      : '';
    $('data-summary').textContent = `${f.name}: ${n(t.rows.length)} ${t.rows.length === 1 ? 'row' : 'rows'}, ${t.header.length} columns (${t.header.join(', ')}).`;
    $('work').hidden = false;
    drawAll();
  });
})();
