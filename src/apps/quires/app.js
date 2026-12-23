// Browser UI for "Quires of a manuscript": a menu of the manuscripts of the release that have a quire analysis, and the
// quires of the one chosen.  Uses the shared sources inlined ahead of this file (see index.html).
// Address: `?ms=<collection URN of the quire analysis>` chooses a manuscript.
(function () {
  const $ = id => document.getElementById(id);
  const n = x => x.toLocaleString('en');
  const plural = (x, one, many) => `${n(x)} ${x === 1 ? one : many}`;
  function setStatus(msg) { $('status').textContent = msg; }

  /** @type {QuireAnalysis[]} */ let list = [];
  let release = null;

  /** @param {string} tag @param {string} [cls] @param {string} [text] */
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  /** List the quires of the chosen manuscript. */
  function showQuires() {
    const a = list[Number($('ms').value)];
    const ul = $('quires');
    ul.textContent = '';
    $('summary').hidden = !a;
    $('warning').hidden = !a || a.problems.length === 0;
    if (!a) return;
    $('summary').textContent = `${a.manuscript}: ${plural(a.quires.length, 'quire', 'quires')}, ${plural(a.sheets, 'sheet', 'sheets')}`;
    if (a.problems.length) $('warning').textContent = `${plural(a.problems.length, 'sheet has', 'sheets have')} an ID that is not of the form QUIRE.SHEET and ${a.problems.length === 1 ? 'is' : 'are'} left out: ${a.problems.slice(0, 5).join(', ')}${a.problems.length > 5 ? ', …' : ''}.`;
    for (const q of a.quires) {
      const li = el('li', '', q.label);
      li.title = q.sheets.map(s => s.urn).join('\n');
      li.appendChild(el('span', 'n', `(${plural(q.sheets.length, 'sheet', 'sheets')})`));
      ul.appendChild(li);
    }
  }

  function start(rel) {
    release = rel;
    $('drop').hidden = true;
    list = quireAnalyses(rel);
    $('app').hidden = false;
    const menu = $('ms');
    menu.textContent = '';
    $('intro').textContent = list.length
      ? `${plural(list.length, 'manuscript', 'manuscripts')} of the release ${list.length === 1 ? 'has' : 'have'} a quire analysis.`
      : 'No manuscript of this release has a quire analysis: no collection follows the quire model.';
    $('ms-box').hidden = list.length === 0;
    if (list.length !== 1) menu.appendChild(new Option(list.length ? 'Choose a manuscript…' : 'No manuscript', ''));
    list.forEach((a, i) => menu.appendChild(new Option(`${a.manuscript} (${plural(a.quires.length, 'quire', 'quires')})`, String(i))));
    const want = (readParams(location.search, ['ms']).ms ?? '').trim();
    const wi = list.findIndex(a => a.urn === want);
    if (wi >= 0) menu.value = String(wi); else if (list.length === 1) menu.value = '0';
    showQuires();
    setStatus(`${rel.library.name}: ${plural(list.length, 'manuscript', 'manuscripts')} with a quire analysis`);
  }

  $('ms').addEventListener('change', () => {
    showQuires();
    const a = list[Number($('ms').value)];
    setQuery(a ? { ms: a.urn } : {}, true);
  });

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
