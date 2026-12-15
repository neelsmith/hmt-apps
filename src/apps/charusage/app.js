// Browser UI for the character usage table: every code point of the diplomatic and normalized texts, with its count,
// sortable by code point number or by count.  Uses the shared sources inlined ahead of this file (see index.html).
// Address: `?kind=<both|diplomatic|normalized>&sort=<code|count>&order=<asc|desc>&char=<U+hex>&page=<codex or page URN>&text=<CTS URN>`.
(function () {
  const $ = id => document.getElementById(id);
  const n = x => x.toLocaleString('en');
  const KINDS = ['both', 'diplomatic', 'normalized'];
  const PARAMS = ['kind', 'sort', 'order', 'char', 'page', 'text', 'invalid'];
  const PAGE = 60;

  /** @type {CharCounts | null} */ let counts = null;
  let kind = 'both';
  let sortBy = 'code';
  let order = 'asc';
  /** @type {number | null} */ let selected = null;
  /** @type {Map<string, string>} */ let titles = new Map();
  /** @type {{urn: string, text: string}[]} */ let passages = [];
  /** @type {import('./hmt-release.js').HmtRelease | null} */ let rel = null;
  let onlyInvalid = false;
  /** @type {string | null} */ let textParam = null;
  /** @type {string | null} */ let pageParam = null;
  /** @type {PageScope | null} */ let scope = null;
  /** @type {TextPages | null} */ let tscope = null;
  /** @type {CharPassage[]} */ let found = [];
  let shown = 0;

  function setStatus(msg) { $('status').textContent = msg; }

  /** Read the state from the address. */
  function readAddress() {
    const q = readParams(location.search, PARAMS);
    kind = KINDS.includes(q.kind) ? q.kind : 'both';
    sortBy = q.sort === 'count' ? 'count' : 'code';
    selected = parseCodePoint(q.char);
    pageParam = q.page;
    textParam = q.text;
    onlyInvalid = q.invalid === '1' || q.invalid === 'true';
    order = q.order === 'desc' ? 'desc' : q.order === 'asc' ? 'asc' : (sortBy === 'count' ? 'desc' : 'asc');
  }

  function writeAddress() {
    setQuery({
      kind: kind === 'both' ? null : kind,
      sort: sortBy === 'code' ? null : sortBy,
      order: order === (sortBy === 'count' ? 'desc' : 'asc') ? null : order,
      char: selected === null ? null : formatCodePoint(selected),
      page: pageParam,
      text: textParam,
      invalid: onlyInvalid ? '1' : null,
    }, true);
  }

  function draw() {
    if (!counts) return;
    for (const r of document.querySelectorAll('input[name=kind]')) r.checked = r.value === kind;
    const all = usageRows(counts, kind);
    const bad = invalidRows(all);
    const rows = sortUsage(onlyInvalid ? bad.rows : all, sortBy, order);
    $('only-invalid').checked = onlyInvalid;
    const banner = $('invalid');
    banner.hidden = false;
    banner.className = bad.rows.length ? '' : 'ok';
    banner.textContent = '';
    if (bad.rows.length) {
      banner.append(`⚠ ${n(bad.rows.length)} invalid code ${bad.rows.length === 1 ? 'point' : 'points'}: ${n(bad.occurrences)} ${bad.occurrences === 1 ? 'occurrence' : 'occurrences'} of characters outside the valid set. `);
      const d = document.createElement('span'); d.className = 'detail';
      d.textContent = bad.rows.slice().sort((a, b) => a.cp - b.cp).slice(0, 12).map(r => formatCodePoint(r.cp)).join(', ') + (bad.rows.length > 12 ? ', …' : '');
      banner.appendChild(d);
    } else banner.textContent = '✓ Every code point counted is in the valid set.';
    const used = kind === 'both' ? ['diplomatic', 'normalized'] : [kind];
    const passages = used.reduce((s, k) => s + counts.passages[k], 0);
    $('summary').textContent = `${n(rows.length)} distinct code points, ${n(totalCount(rows))} in all, in ${n(passages)} passages of ${used.map(k => `${n(counts.texts[k])} ${k}`).join(' and ')} texts.`;
    for (const [id, by] of [['sort-code', 'code'], ['sort-count', 'count']]) {
      const b = $(id);
      b.querySelector('.arrow').textContent = sortBy === by ? (order === 'asc' ? '▲' : '▼') : '';
      b.parentElement.setAttribute('aria-sort', sortBy === by ? (order === 'asc' ? 'ascending' : 'descending') : 'none');
    }
    if (selected !== null && !rows.some(r => r.cp === selected)) selected = null;
    const body = $('rows');
    body.textContent = '';
    const frag = document.createDocumentFragment();
    for (const { cp, count } of rows) {
      const tr = document.createElement('tr');
      tr.tabIndex = 0;
      tr.dataset.cp = String(cp);
      tr.setAttribute('aria-selected', cp === selected ? 'true' : 'false');
      const valid = isValidChar(cp);
      if (!valid) tr.className = 'invalid';
      const a = document.createElement('td'); a.className = 'cp'; a.textContent = formatCodePoint(cp);
      a.title = `${cp} decimal${unicodeBlock(cp) ? ` · ${unicodeBlock(cp)}` : ''}${valid ? '' : ' — NOT in the set of valid characters'}`;
      const nm = document.createElement('td');
      const name = unicodeName(cp);
      nm.className = 'name' + (name ? '' : ' none');
      nm.textContent = name || '(name not in table)';
      const d = displayOf(cp);
      const b = document.createElement('td'); b.className = 'chr' + (d.plain ? '' : ' stand'); b.textContent = d.text;
      const c = document.createElement('td'); c.className = 'num'; c.textContent = n(count);
      tr.append(b, c, a, nm);
      frag.appendChild(tr);
    }
    body.appendChild(frag);
    drawPanel();
  }

  /** Select a character (or, with null, none) and list its passages. @param {number | null} cp */
  function select(cp) {
    selected = cp === selected ? null : cp;
    hideTip();
    writeAddress();
    for (const tr of $('rows').rows) tr.setAttribute('aria-selected', Number(tr.dataset.cp) === selected ? 'true' : 'false');
    drawPanel();
  }

  /** "Iliad — Venetus A": the text a passage is in, from the catalog. @param {CharPassage} p */
  const textName = p => titles.get(p.version) ?? p.version;

  function drawPanel() {
    const panel = $('panel');
    if (selected === null) { panel.hidden = true; found = []; return; }
    found = passagesWith(passages, selected, kind);
    const d = displayOf(selected);
    $('p-char').textContent = d.text;
    $('p-code').textContent = formatCodePoint(selected);
    $('p-code').title = `${selected} decimal${unicodeBlock(selected) ? ` · ${unicodeBlock(selected)}` : ''}`;
    $('p-name').textContent = unicodeName(selected);
    const total = found.reduce((s, p) => s + p.count, 0);
    $('p-sub').textContent = `${n(total)} ${total === 1 ? 'occurrence' : 'occurrences'} in ${n(found.length)} ${found.length === 1 ? 'passage' : 'passages'}.`;
    $('plist').textContent = '';
    shown = 0;
    panel.hidden = false;
    more();
  }

  /** List the next passages. */
  function more() {
    const list = $('plist');
    const frag = document.createDocumentFragment();
    for (let i = shown; i < Math.min(found.length, shown + PAGE); i++) {
      const p = found[i];
      const li = document.createElement('li');
      const iliad = passageKind(p.urn) === 'iliad';
      const a = document.createElement('a');
      // an Iliad passage opens in the reader of the Iliad and scholia (in this exemplar); any other in the manuscripts app
      if (iliad) appLink(a, 'physical-text', { text: p.urn }); else appLink(a, 'manuscripts', { text: dseKey(p.urn) || p.urn });
      a.target = '_blank'; a.rel = 'noopener';
      a.textContent = `${textName(p)} ${p.ref}`;
      a.dataset.i = String(i);
      li.appendChild(a);
      const k = document.createElement('span'); k.className = 'kind'; k.textContent = p.kind;
      li.appendChild(k);
      if (iliad) {
        const c = document.createElement('a');
        c.className = 'cx'; c.textContent = 'in codex';
        appLink(c, 'manuscripts', { text: dseKey(p.urn) || p.urn });
        c.target = '_blank'; c.rel = 'noopener';
        c.title = 'Open this passage on its manuscript page, in the manuscripts app';
        li.appendChild(c);
      }
      if (p.count > 1) { const c = document.createElement('span'); c.className = 'n'; c.textContent = `×${n(p.count)}`; li.appendChild(c); }
      frag.appendChild(li);
    }
    list.appendChild(frag);
    shown = Math.min(found.length, shown + PAGE);
    const b = $('more');
    b.hidden = shown >= found.length;
    b.textContent = `Show more (${n(found.length - shown)} left)`;
  }

  /** The text of a passage, the selected character marked, in a tooltip beside its link. @param {HTMLAnchorElement} a */
  function showTip(a) {
    const p = found[Number(a.dataset.i)];
    if (!p || selected === null) return;
    const tip = $('tip');
    tip.textContent = '';
    const what = document.createElement('div'); what.className = 'what';
    const b = document.createElement('b'); b.textContent = `${textName(p)} ${p.ref}`;
    what.append(b, ` · ${p.kind}`);
    const body = document.createElement('div'); body.className = 'greek'; body.lang = 'grc';
    for (const part of highlightParts(p.text, selected)) {
      if (part.hit) { const m = document.createElement('mark'); m.textContent = part.text; body.appendChild(m); }
      else body.append(part.text);
    }
    tip.append(what, body);
    tip.hidden = false;
    const r = a.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
    const left = Math.max(8, Math.min(r.left, window.innerWidth - w - 8));
    const top = r.bottom + 6 + h > window.innerHeight && r.top - 6 - h > 0 ? r.top - 6 - h : r.bottom + 6;
    tip.style.left = `${left}px`; tip.style.top = `${top}px`;
  }

  function hideTip() { $('tip').hidden = true; }

  /** Sort by a column: a second click on the same column reverses the order. */
  function sort(by) {
    if (sortBy === by) order = order === 'asc' ? 'desc' : 'asc';
    else { sortBy = by; order = by === 'count' ? 'desc' : 'asc'; }
    writeAddress();
    draw();
  }

  /** Count what the address asks for: all texts, or the passages on the pages the address picks (`page`, `text`). */
  function applyScope() {
    const all = rel.ctsData();
    const rows = rel.relationSets().find(r => r.urn === DSE_URN)?.rows ?? [];
    scope = pageParam ? pageScope(codices(rel), pageParam) : null;
    tscope = textParam ? textPages(rows, textParam) : null;
    /** @type {Set<string> | null} pages to count: those of `page`, and of `text`, or both */
    let pages = null;
    if (scope) pages = scope.pages;
    if (tscope) pages = pages ? new Set([...pages].filter(x => /** @type {TextPages} */ (tscope).pages.has(x))) : tscope.pages;
    passages = pages ? passagesOnScope(all, rel, { kind: 'page', urn: '', label: '', pages }) : all;
    if (tscope?.exemplar) {
      const ex = tscope.exemplar;
      passages = passages.filter(p => (p.urn.split(':')[3] ?? '').endsWith(`.${ex}`));
    }
    counts = countCodePoints(passages);
    const note = $('scope');
    note.className = '';
    note.textContent = '';
    const asked = !!(pageParam || textParam);
    note.hidden = !asked;
    if (asked) {
      /** @param {string} msg */
      const warn = msg => { const w = document.createElement('div'); w.className = 'warn'; w.append(msg); note.appendChild(w); };
      if (pageParam && !scope) warn(`“${pageParam}” is not a codex or a page of this release; it is ignored.`);
      if (textParam && !tscope) warn(`No DSE record names a text matching “${textParam}” (it must be a CTS URN of a work, version or exemplar, with or without a passage); it is ignored.`);
      if (pages) {
        const d = document.createElement('div');
        const bits = [];
        if (scope) bits.push(`${scope.kind === 'codex' ? 'a page of' : 'the page'} ${scope.label}`);
        if (tscope) bits.push(`${scope ? 'of those, ' : ''}the ${tscope.pages.size === 1 ? 'page' : `${n(tscope.pages.size)} pages`} the DSE indexes ${tscope.urn} to`);
        d.append(`Only passages the DSE records put on ${bits.join(': ')}`);
        if (tscope?.exemplar) d.append(`; ${tscope.exemplar} texts only`);
        d.append(` (${n(passages.length)} passages).`);
        note.appendChild(d);
      }
      if (pages || note.firstChild) {
        const x = document.createElement('button');
        x.type = 'button'; x.textContent = 'Count all texts';
        x.addEventListener('click', () => { pageParam = null; textParam = null; selected = null; writeAddress(); applyScope(); draw(); });
        note.appendChild(x);
      }
    }
    const total = counts.passages.diplomatic + counts.passages.normalized;
    setStatus(total ? `${rel.library.name}: ${n(total)} passages counted` : pages ? 'No diplomatic or normalized passage is on those pages in the DSE records.' : 'This release has no diplomatic or normalized texts.');
  }

  function start(release) {
    $('drop').hidden = true;
    rel = release;
    titles = new Map(release.ctsCatalog().map(c => [c.urn, `${c.workTitle} — ${c.versionLabel}`]));
    readAddress();
    applyScope();
    $('report').hidden = false;
    draw();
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

  const rowOf = t => t.closest && t.closest('#rows tr');
  $('rows').addEventListener('click', e => { const tr = rowOf(e.target); if (tr) select(Number(tr.dataset.cp)); });
  $('rows').addEventListener('keydown', e => {
    const tr = rowOf(e.target);
    if (tr && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); select(Number(tr.dataset.cp)); }
  });
  $('plist').addEventListener('mouseover', e => { const a = e.target.closest && e.target.closest('a[data-i]'); if (a) showTip(a); });
  $('plist').addEventListener('mouseout', e => { if (e.target.closest && e.target.closest('a[data-i]')) hideTip(); });
  $('plist').addEventListener('focusin', e => { const a = e.target.closest && e.target.closest('a[data-i]'); if (a) showTip(a); });
  $('plist').addEventListener('focusout', hideTip);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') hideTip(); });
  $('more').addEventListener('click', more);
  $('only-invalid').addEventListener('change', () => { onlyInvalid = $('only-invalid').checked; writeAddress(); draw(); });
  $('sort-code').addEventListener('click', () => sort('code'));
  $('sort-count').addEventListener('click', () => sort('count'));
  for (const r of document.querySelectorAll('input[name=kind]')) {
    r.addEventListener('change', () => { if (r.checked) { kind = r.value; writeAddress(); draw(); } });
  }
  $('file').addEventListener('change', e => { if (e.target.files[0]) loadFile(e.target.files[0]); });
  window.addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('dragging'); });
  window.addEventListener('dragleave', () => document.body.classList.remove('dragging'));
  window.addEventListener('drop', e => {
    e.preventDefault(); document.body.classList.remove('dragging');
    if (e.dataTransfer.files[0]) loadFile(e.dataTransfer.files[0]);
  });
  window.addEventListener('popstate', () => { readAddress(); if (rel) applyScope(); draw(); });

  (async function init() {
    try { start(await loadRelease()); }
    catch (e) { showProblem(`Could not load the HMT release (${e.message || e}). If you are offline, load a copy of the release from your computer.`); }
  })();
})();
