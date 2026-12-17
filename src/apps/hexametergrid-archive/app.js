// Browser UI for the hexameter grid: scans the meter of the diplomatic text of the Iliad in a manuscript of the release,
// and shows the results in a paged table whose cells can be edited, with a filter by passage and a download as delimited text (.cex).
// Uses the shared sources inlined ahead of this file (see index.html).  The app has no parameters in its address.
(function () {
  const $ = id => document.getElementById(id);
  const n = x => x.toLocaleString('en');
  const CHUNK = 200;            // lines scanned between two moments when the page can draw
  const grid = createScanGrid();

  /** @type {any} */ let rel = null;
  /** @type {Map<string, any>} */ let textIndex = new Map();
  /** @type {any[]} */ let versions = [];
  /** @type {HexameterRow[]} */ let rows = [];        // the rows being made by the scan
  let label = '';
  let msId = '';
  let scanToken = 0;
  let scanning = false;
  let chosen = '';              // the manuscript in the menu that was last accepted

  function setStatus(msg) { $('status').textContent = msg; }

  // --- the manuscripts -------------------------------------------------------

  function start(release) {
    $('drop').hidden = true;
    rel = release;
    textIndex = buildTextIndex(rel);
    versions = iliadVersions(rel, textIndex).filter(v => v.texts.some(t => t.kind === 'diplomatic'));
    const menu = $('ms');
    menu.textContent = '';
    const first = document.createElement('option');
    first.value = ''; first.textContent = versions.length ? 'Choose a manuscript…' : 'No manuscript has a diplomatic text of the Iliad';
    menu.appendChild(first);
    for (const v of versions) {
      const t = textIndex.get(v.texts.find(x => x.kind === 'diplomatic').urn);
      const o = document.createElement('option');
      o.value = v.urn;
      o.textContent = `${shortVersionLabel(v.label)} — ${n(hexameterRefs(t.refs).length)} lines`;
      menu.appendChild(o);
    }
    chosen = '';
    rows = []; scanToken++; scanning = false; grid.clear();
    $('app').hidden = false;
    $('summary-text').textContent = versions.length
      ? 'Choose a manuscript to scan the meter of its diplomatic text of the Iliad.'
      : 'This release has no edited text of the Iliad with a diplomatic exemplar.';
    setStatus(`${rel.library.name}: ${versions.length} ${versions.length === 1 ? 'manuscript' : 'manuscripts'} with a diplomatic text of the Iliad`);
  }

  async function scan(versionUrn) {
    const token = ++scanToken;
    const v = versions.find(x => x.urn === versionUrn);
    if (!v) return;
    const text = textIndex.get(v.texts.find(x => x.kind === 'diplomatic').urn);
    const textUrn = text.urn;
    const refs = hexameterRefs(text.refs);
    const raw = text.raw || text.texts;      // the diplomatic text as the release has it, whatever the quantity marks switch says
    label = shortVersionLabel(v.label);
    msId = versionUrn.split(':')[3].split('.').pop();
    scanning = true; rows = []; grid.clear();
    const bar = $('progress');
    bar.hidden = false; bar.max = refs.length; bar.value = 0;
    for (let i = 0; i < refs.length; i += CHUNK) {
      for (const ref of refs.slice(i, i + CHUNK)) rows.push(...scanPassage(textUrn, ref, raw[text.pos.get(ref)]));
      bar.value = Math.min(i + CHUNK, refs.length);
      $('summary-text').textContent = `Scanning ${label}: ${n(bar.value)} of ${n(refs.length)} lines…`;
      await new Promise(r => setTimeout(r, 0));
      if (token !== scanToken) return;         // another manuscript was chosen, or a release loaded
    }
    bar.hidden = true;
    scanning = false;
    grid.load(rows, { label, lines: refs.length, fileBase: `hexameter-${msId}`, collection: defaultCollectionUrn(msId) });
    setStatus(`${rel.library.name}: ${label} scanned`);
  }

  // --- controls ---------------------------------------------------------------

  $('ms').addEventListener('change', () => {
    const value = $('ms').value;
    if (!value) { $('ms').value = chosen; return; }
    if (grid.dirty && !confirm('Scanning another manuscript will discard the changes you made to this table. Download them first if you want to keep them. Continue?')) { $('ms').value = chosen; return; }
    chosen = value;
    scan(value);
  });

  // --- loading ----------------------------------------------------------------

  function showProblem(msg) {
    setStatus('');
    $('problem').textContent = msg;
    $('drop').hidden = false;
  }
  async function loadFile(file) {
    if (grid.dirty && !confirm('Loading another release discards the changes you made to this table. Continue?')) return;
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
