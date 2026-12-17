// reconcilescansion.html: merges an old file of hexameter scansions into a new one (rules in src/scan-merge.js) and shows the
// result in the editable grid of hexametergrid-archive.html (src/scan-grid.js).  Both files are read in the browser.
(function () {
  const $ = id => document.getElementById(id);
  const n = x => x.toLocaleString('en');
  const grid = createScanGrid({ unit: 'passages' });
  const files = { old: null, new: null };

  const LABELS = [
    ['added', 'Passages only in the new file (added)'],
    ['replacedText', 'Different text: the new rows replace the old'],
    ['replacedAnalysis', 'Same text, different syllables or meter: the new rows replace the old'],
    ['caesuraReplaced', 'Same text and syllables, caesura differs, old not accepted: the new rows replace the old'],
    ['caesuraKept', 'Same text and syllables, caesura differs, old accepted: old rows kept'],
    ['acceptedKept', 'Same text and analysis, and the old file had accepted: old rows kept'],
    ['acceptedDiffers', 'Same text and analysis, but accepted differs (old not true, new true): old rows kept'],
    ['unchanged', 'Identical in both files'],
    ['onlyOld', 'Passages only in the old file (kept, after those of the new file)'],
  ];

  function report(m, names) {
    const box = $('report');
    box.textContent = '';
    const p = document.createElement('p');
    p.textContent = `Merged ${names.old} into ${names.new}: ${n(m.rows.length)} rows for ${n(m.counts.passages)} passages.`;
    box.appendChild(p);
    const ul = document.createElement('ul');
    for (const [key, text] of LABELS) {
      const li = document.createElement('li');
      const list = m.changes[key];
      if (!list.length || key === 'unchanged') { li.textContent = `${n(list.length)} — ${text}`; ul.appendChild(li); continue; }
      const d = document.createElement('details');
      const s = document.createElement('summary'); s.textContent = `${n(list.length)} — ${text}`;
      const pre = document.createElement('div'); pre.className = 'urns'; pre.textContent = list.join('\n');
      d.append(s, pre); li.appendChild(d); ul.appendChild(li);
    }
    box.appendChild(ul);
    box.hidden = false;
  }

  function enable() { $('merge').disabled = !(files.old && files.new); }
  for (const which of ['old', 'new']) {
    $(`${which}-file`).addEventListener('change', e => { files[which] = e.target.files[0] || null; enable(); });
  }

  $('merge').addEventListener('click', async () => {
    if (grid.dirty && !confirm('Merging again discards the changes you made to the table. Download them first if you want to keep them. Continue?')) return;
    $('problem').textContent = '';
    grid.clear(); $('edit').hidden = true; $('report').hidden = true;
    let oldRows, newRows;
    for (const which of ['old', 'new']) {
      try {
        const rows = parseScanCex(await files[which].text());
        if (which === 'old') oldRows = rows; else newRows = rows;
      } catch (e) {
        $('problem').textContent = `${files[which].name} is not a scansion file: ${e.message || e}.`;
        return;
      }
    }
    const m = mergeScansions(oldRows, newRows);
    report(m, { old: files.old.name, new: files.new.name });
    $('edit').hidden = false;
    grid.load(m.rows, { label: 'Merged', lines: m.counts.passages, fileBase: files.new.name.replace(/\.[^.]*$/, '') + '-merged',
      collection: collectionOfRows(newRows) || collectionOfRows(oldRows) || defaultCollectionUrn(scanMsId(m.rows[0] ? m.rows[0].texturn : '')) });
  });
})();
