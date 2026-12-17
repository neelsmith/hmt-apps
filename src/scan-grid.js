// The editable, sortable, paged table of scansion rows, with a filter by passage and a download as delimited text (.cex), in which each row has a CITE2 URN in the collection that the user names,
// shared by hexametergrid-archive.html and reconcilescansion.html.  The page supplies the markup (ids: filter, filter-msg,
// size, collection, collection-msg, unsort, download, download-filtered, summary-text, pager-top, pager-bottom, gridwrap, grid, grid-head, grid-body)
// and the styles in src/scan-grid.css.  The page decides when there are rows (`load`) and when there are none (`clear`).

/**
 * @param {{unit?: string}} [options]  `unit`: what a row's passages are called in the summary line (default `lines`).
 * @returns {{load: (rows: HexameterRow[], info: {label: string, lines: number, fileBase: string, collection: string}) => void, clear: () => void, readonly dirty: boolean}}
 */
export function createScanGrid(options = {}) {
  const unit = options.unit || 'lines';
  const $ = id => document.getElementById(id);
  const n = x => x.toLocaleString('en');
  const GREEK = new Set(['text', 'syll1', 'syll2', 'syll3', 'syll4', 'syll5', 'syll6']);
  const HEADS = { accepted: 'accepted' };
  /** @type {HexameterRow[]} */ let rows = [];        // every row, in the order of the text
  /** @type {HexameterRow[]} */ let view = [];        // the rows the filter lets through
  /** @type {WeakMap<object, Record<string, string | boolean>>} */ let orig = new WeakMap();   // each row as it was loaded
  let order = new Map();   // each row's position when loaded, to restore the order after sorting
  let sortCol = '', sortDir = 0;   // sorted column and direction: 1, -1, or 0 for the order of the text
  let lines = 0, label = '', fileBase = 'scansion';
  let page = 0, size = 50, dirty = false, summaryTimer = 0;
  /** Can a cell hold plain text only (so that pasting cannot bring in markup or line breaks)? */
  const PLAIN = (() => { const d = document.createElement('div'); try { d.contentEditable = 'plaintext-only'; } catch (e) { /* not supported */ } return d.contentEditable === 'plaintext-only'; })();

  // --- the filter and the pages ---------------------------------------------

  function applyFilter() {
    const input = $('filter').value;
    const f = filterScanRows(rows, input);
    const msg = $('filter-msg');
    if ('error' in f) { msg.textContent = f.error; view = []; }
    else { msg.textContent = ''; view = sortScanRows(f.rows, sortCol, sortDir, order); }
    const filtered = !('error' in f) && input.trim() !== '' && view.length < rows.length;
    $('download-filtered').hidden = !filtered;
    $('unsort').hidden = sortDir === 0;
    page = 0;
    draw();
  }

  // click a column heading: ascending, then descending, then the order of the scan again
  $('grid-head').addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('button.sort');
    if (!b || !rows.length) return;
    const c = b.dataset.col;
    if (c !== sortCol) { sortCol = c; sortDir = 1; }
    else if (sortDir === 1) sortDir = -1;
    else { sortCol = ''; sortDir = 0; }
    applyFilter();
    $('gridwrap').scrollTop = 0;
  });
  // back to the order of the text (passage order, then reading), whatever the URNs would sort to
  $('unsort').addEventListener('click', () => { sortCol = ''; sortDir = 0; applyFilter(); $('gridwrap').scrollTop = 0; });

  function counts() {
    let one = 0, multi = 0, none = 0, accepted = 0, cells = 0;
    for (const r of rows) {
      if (String(r.status).startsWith('multiple')) multi++;
      else if (r.status === 'ok') one++;
      else none++;
      if (r.accepted) accepted++;
      const o = orig.get(r);
      for (const c of HEXAMETER_COLUMNS) if (o && r[c] !== o[c]) cells++;
    }
    return { one, multi, none, accepted, cells };
  }

  function drawSummary() {
    if (!rows.length) return;
    const c = counts();
    const shown = view.length === rows.length ? '' : `${n(view.length)} shown. `;
    $('summary-text').textContent = `${label}: ${n(rows.length)} rows for ${n(lines)} ${unit}. ${shown}${n(c.one)} with one reading, ${n(c.multi)} with several, ${n(c.none)} without a scansion. ${n(c.accepted)} accepted.` +
      (c.cells ? ` ${n(c.cells)} ${c.cells === 1 ? 'cell' : 'cells'} changed.` : '');
    dirty = c.cells > 0;
  }
  function summarySoon() { clearTimeout(summaryTimer); summaryTimer = setTimeout(drawSummary, 250); }

  function pager(box, pages) {
    box.hidden = false;
    box.textContent = '';
    const btn = (text, act, disabled) => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.dataset.act = act; b.disabled = disabled; box.appendChild(b);
    };
    btn('« First', 'first', page === 0); btn('‹ Previous', 'prev', page === 0);
    const l = document.createElement('label'); l.append('Page ');
    const i = document.createElement('input'); i.type = 'number'; i.min = 1; i.max = pages; i.value = page + 1; i.dataset.act = 'goto'; i.setAttribute('aria-label', 'Page number');
    l.appendChild(i); l.append(` of ${n(pages)}`); box.appendChild(l);
    btn('Next ›', 'next', page >= pages - 1); btn('Last »', 'last', page >= pages - 1);
    const from = view.length ? page * size + 1 : 0;
    const s = document.createElement('span'); s.textContent = `Rows ${n(from)}–${n(Math.min((page + 1) * size, view.length))} of ${n(view.length)}`; box.appendChild(s);
  }

  function statusClass(r) {
    if (String(r.status).startsWith('multiple')) return 'multi';
    return r.status === 'ok' ? '' : 'none';
  }

  function draw() {
    const wrap = $('grid').parentElement;
    const head = $('grid-head'), body = $('grid-body');
    if (!head.firstChild) {
      const tr = document.createElement('tr');
      for (const c of HEXAMETER_COLUMNS) {
        const th = document.createElement('th'); th.scope = 'col';
        const b = document.createElement('button'); b.type = 'button'; b.className = 'sort'; b.dataset.col = c;
        b.append(HEADS[c] || c); const ar = document.createElement('span'); ar.className = 'arrow'; b.appendChild(ar);
        th.appendChild(b); tr.appendChild(th);
      }
      head.appendChild(tr);
    }
    for (const th of head.querySelectorAll('th')) {
      const c = th.firstChild.dataset.col, on = c === sortCol && sortDir !== 0;
      th.setAttribute('aria-sort', on ? (sortDir === 1 ? 'ascending' : 'descending') : 'none');
      th.firstChild.lastChild.textContent = on ? (sortDir === 1 ? ' ▲' : ' ▼') : '';
      th.firstChild.title = 'Sort by this column';
    }
    const pages = Math.max(1, Math.ceil(view.length / size));
    page = Math.min(Math.max(0, page), pages - 1);
    wrap.hidden = false;
    body.textContent = '';
    if (!view.length) {
      const tr = document.createElement('tr'), td = document.createElement('td');
      td.colSpan = HEXAMETER_COLUMNS.length; td.className = 'empty';
      td.textContent = rows.length ? 'No line matches that passage.' : 'No lines.';
      tr.appendChild(td); body.appendChild(tr);
    }
    const frag = document.createDocumentFragment();
    for (const r of view.slice(page * size, (page + 1) * size)) {
      const tr = document.createElement('tr');
      /** @type {any} */ (tr)._row = r;
      tr.className = statusClass(r);
      const o = orig.get(r) || {};
      for (const c of HEXAMETER_COLUMNS) {
        const td = document.createElement('td');
        td.dataset.col = c;
        if (c === 'accepted') {
          td.className = 'acc';
          const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = !!r.accepted;
          cb.setAttribute('aria-label', `Accepted: ${r.ref} ${r.result}`);
          td.appendChild(cb);
        } else {
          td.contentEditable = PLAIN ? 'plaintext-only' : 'true';
          td.spellcheck = false;
          td.className = c === 'texturn' ? 'urn' : c === 'text' ? 'text' : /^syll/.test(c) ? 'syll' : 'mono';
          if (GREEK.has(c)) td.lang = 'grc';
          td.textContent = String(r[c] ?? '');
        }
        if (r[c] !== o[c]) td.classList.add('edited');
        tr.appendChild(td);
      }
      frag.appendChild(tr);
    }
    body.appendChild(frag);
    pager($('pager-top'), pages); pager($('pager-bottom'), pages);
    drawSummary();
  }

  // --- editing ---------------------------------------------------------------

  const rowOf = el => { const tr = el.closest && el.closest('tr'); return tr && tr._row; };

  $('grid-body').addEventListener('input', e => {
    const td = e.target.closest && e.target.closest('td[data-col]');
    const r = td && rowOf(td);
    if (!td || !r || td.dataset.col === 'accepted') return;
    const col = td.dataset.col;
    r[col] = td.textContent.replace(/[|\t\r\n]+/g, ' ');
    td.classList.toggle('edited', r[col] !== (orig.get(r) || {})[col]);
    if (col === 'status') td.parentElement.className = statusClass(r);
    dirty = true;
    summarySoon();
  });
  $('grid-body').addEventListener('change', e => {
    const cb = e.target;
    if (!cb.matches || !cb.matches('input[type=checkbox]')) return;
    const td = cb.closest('td'), r = rowOf(td);
    if (!r) return;
    r.accepted = cb.checked;
    td.classList.toggle('edited', r.accepted !== (orig.get(r) || {}).accepted);
    dirty = true;
    drawSummary();
  });
  $('grid-body').addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.matches && e.target.matches('td[contenteditable]')) { e.preventDefault(); e.target.blur(); }
  });
  $('grid-body').addEventListener('paste', e => {
    if (PLAIN || !(e.target.matches && e.target.matches('td[contenteditable]'))) return;
    e.preventDefault();
    const t = (e.clipboardData || window.clipboardData).getData('text').replace(/[|\t\r\n]+/g, ' ');
    document.execCommand('insertText', false, t);
  });
  window.addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

  let filterTimer = 0;
  $('filter').addEventListener('input', () => { clearTimeout(filterTimer); filterTimer = setTimeout(applyFilter, 250); });
  $('size').addEventListener('change', () => { size = Number($('size').value) || 50; page = 0; if (rows.length) draw(); });
  for (const id of ['pager-top', 'pager-bottom']) {
    $(id).addEventListener('click', e => {
      const act = e.target.dataset && e.target.dataset.act;
      if (!act || act === 'goto') return;
      const pages = Math.max(1, Math.ceil(view.length / size));
      page = act === 'first' ? 0 : act === 'prev' ? page - 1 : act === 'next' ? page + 1 : pages - 1;
      draw();
      $('gridwrap').scrollTop = 0;
    });
    $(id).addEventListener('change', e => {
      if (e.target.dataset && e.target.dataset.act === 'goto') { page = (Number(e.target.value) || 1) - 1; draw(); $('gridwrap').scrollTop = 0; }
    });
  }

  function collectionProblem() {
    const c = $('collection').value.trim();
    const msg = isScanCollectionUrn(c) ? '' : 'Enter a collection-level CITE2 URN, like urn:cite2:hmt:msA-scansion.v1:';
    $('collection-msg').textContent = msg;
    return msg ? '' : c;
  }
  $('collection').addEventListener('input', collectionProblem);

  function download(list, name) {
    const collection = collectionProblem();
    if (!collection) { $('collection').focus(); return; }
    const blob = new Blob([hexameterCex(list, collection, rows)], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  $('download').addEventListener('click', () => download(rows, `${fileBase}.cex`));
  $('download-filtered').addEventListener('click', () => download(view, `${fileBase}-${$('filter').value.trim().replace(/[^0-9.\-]+/g, '_') || 'filtered'}.cex`));

  /** Show these rows (in the order of the text) as the starting point for editing. */
  function load(newRows, info) {
    rows = newRows; label = info.label; lines = info.lines; fileBase = info.fileBase;
    sortCol = ''; sortDir = 0; dirty = false;
    orig = new WeakMap(); order = new Map();
    rows.forEach((r, i) => { orig.set(r, Object.assign({}, r)); order.set(r, i); });
    $('filter').disabled = false; $('download').disabled = false;
    $('collection').disabled = false; $('collection').value = info.collection; $('collection-msg').textContent = '';
    $('filter').value = '';
    applyFilter();
  }

  /** Show no table. */
  function clear() {
    rows = []; view = []; sortCol = ''; sortDir = 0; dirty = false; lines = 0;
    clearTimeout(summaryTimer);
    $('unsort').hidden = true;
    $('filter').disabled = true; $('filter').value = ''; $('filter-msg').textContent = '';
    $('download').disabled = true; $('download-filtered').hidden = true;
    $('collection').disabled = true; $('collection').value = ''; $('collection-msg').textContent = '';
    $('gridwrap').hidden = true;
    for (const id of ['pager-top', 'pager-bottom']) $(id).hidden = true;
  }

  return { load, clear, get dirty() { return dirty; } };
}
