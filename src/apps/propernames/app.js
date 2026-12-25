// Browser UI for the forms of proper names: every personal, geographic and ethnic name of the release with the forms it is
// written in (accents and case ignored) and how often, and the passages of each form.  Uses the shared sources inlined
// ahead of this file (see index.html).
// Address: `?kind=<all|pers|place|ethnic>&sort=<name|count>&name=<kind:id>&form=<folded form, or ~ for none>&page=<codex or page URN>&text=<CTS URN>`.
(function () {
  initMarksSwitch();   // the menu of the extra diacritics (`_ ^ +`) in diplomatic texts; the tooltip reads it when it is shown
  const $ = id => document.getElementById(id);
  const n = x => x.toLocaleString('en');
  const KINDS = ['all', 'pers', 'place', 'ethnic'];
  const KIND_LABEL = { pers: 'personal name', place: 'geographic name', ethnic: 'ethnic name' };
  const PARAMS = ['kind', 'sort', 'name', 'form', 'page', 'text'];
  const NOFORM = '~';      // in the address: the index rows that give no form
  const PAGE = 60;

  /** @type {import('./hmt-release.js').HmtRelease | null} */ let rel = null;
  /** @type {import('./propernames.js').NameData | null} */ let names = null;
  /** @type {FormOccurrence[]} */ let all = [];
  let duplicates = 0;
  /** @type {NameForms[]} */ let groups = [];
  /** @type {TextIndex | null} */ let textIndex = null;
  /** @type {Map<string, string>} */ let titles = new Map();
  let kind = 'all';
  let sortBy = 'name';
  let query = '';
  /** @type {string | null} */ let selName = null;
  /** @type {string | null} */ let selForm = null;      // null: all the forms of the name
  /** @type {string | null} */ let pageParam = null;
  /** @type {string | null} */ let textParam = null;
  /** @type {{occ: FormOccurrence, form: string}[]} */ let found = [];
  let shown = 0;

  function setStatus(msg) { $('status').textContent = msg; }

  function readAddress() {
    const q = readParams(location.search, PARAMS);
    kind = KINDS.includes(q.kind) ? q.kind : 'all';
    sortBy = q.sort === 'count' ? 'count' : 'name';
    selName = q.name || null;
    selForm = selName && q.form !== null && q.form !== undefined && q.form !== '' ? q.form : null;
    pageParam = q.page;
    textParam = q.text;
  }

  function writeAddress() {
    setQuery({
      kind: kind === 'all' ? null : kind,
      sort: sortBy === 'name' ? null : sortBy,
      name: selName,
      form: selName && selForm !== null ? selForm : null,
      page: pageParam,
      text: textParam,
    }, true);
  }

  /** Occurrences within the `page` and `text` of the address; the groups of names made from them. */
  function applyScope() {
    let keep = all;
    const note = $('scope');
    note.className = '';
    note.textContent = '';
    note.hidden = !pageParam && !textParam;
    /** @type {string[]} */ const bits = [];
    /** @type {string[]} */ const warns = [];
    if (pageParam) {
      const scope = pageScope(codices(rel), pageParam);
      if (!scope) warns.push(`“${pageParam}” is not a codex or a page of this release`);
      else {
        const rows = rel.relationSets().find(r => r.urn === DSE_URN)?.rows ?? [];
        const keys = dseKeysOnPages(rows, scope.pages);
        keep = keep.filter(o => keys.has(o.key));
        bits.push(`on ${scope.kind === 'codex' ? 'a page of' : 'the page'} ${scope.label}`);
      }
    }
    if (textParam) {
      const scope = textScope(textParam);
      if (!scope) warns.push(`“${textParam}” is not a CTS URN`);
      else { keep = keep.filter(o => scope.has(o.key)); bits.push(`in ${textParam}`); }
    }
    if (bits.length || warns.length) {
      if (warns.length) note.className = 'warn';
      const said = [];
      if (bits.length) said.push(`Only names ${bits.join(' and ')} (${n(keep.length)} occurrences).`);
      if (warns.length) said.push(`${warns.join('; ')}: ignored.`);
      note.append(said.join(' '));
      const x = document.createElement('button');
      x.type = 'button'; x.textContent = 'Count all names';
      x.addEventListener('click', () => { pageParam = null; textParam = null; selName = null; selForm = null; writeAddress(); applyScope(); draw(); });
      note.appendChild(x);
    }
    groups = groupForms(names, keep);
    const total = keep.length;
    const passages = new Set(keep.map(o => o.key)).size;
    setStatus(`${rel.library.name}: ${n(total)} occurrences of ${n(groups.length)} names in ${n(passages)} passages`);
  }

  /** The names to show: kind, find box, order. */
  function visible() {
    return sortNames(groups.filter(g => (kind === 'all' || g.entry.kind === kind) && nameMatches(g, query)), sortBy);
  }

  function draw() {
    if (!names) return;
    for (const r of document.querySelectorAll('input[name=kind]')) r.checked = r.value === kind;
    for (const r of document.querySelectorAll('input[name=sort]')) r.checked = r.value === sortBy;
    const list = visible();
    const forms = list.reduce((s, g) => s + g.forms.length, 0);
    const occ = list.reduce((s, g) => s + g.total, 0);
    const noForm = list.reduce((s, g) => s + g.forms.filter(f => f.fold === '').reduce((m, f) => m + f.count, 0), 0);
    let text = `${n(list.length)} names, ${n(forms)} forms, ${n(occ)} occurrences.`;
    if (noForm) text += ` ${n(noForm)} index ${noForm === 1 ? 'row has' : 'rows have'} no form (counted as “form not indicated”).`;
    if (duplicates) text += ` ${n(duplicates)} repeated index ${duplicates === 1 ? 'row was' : 'rows were'} counted once.`;
    if (names.unresolved) text += ` ${n(names.unresolved)} index ${names.unresolved === 1 ? 'row names' : 'rows name'} an entity not in the release and ${names.unresolved === 1 ? 'is' : 'are'} skipped.`;
    $('summary').textContent = text;
    const table = $('usage');
    for (const tb of table.querySelectorAll('tbody')) tb.remove();     // a table body for each name
    const frag = document.createDocumentFragment();
    for (const g of list) {
      const tb = document.createElement('tbody');
      tb.className = 'group';
      const head = document.createElement('tr');
      head.dataset.name = g.entry.key;
      const th = document.createElement('th'); th.scope = 'rowgroup'; th.className = 'nm';
      th.append(g.entry.label);
      const meta = document.createElement('span'); meta.className = 'meta';
      meta.textContent = `${KIND_LABEL[g.entry.kind]} · ${g.entry.id}${g.entry.description ? ' · ' + g.entry.description : ''}`;
      th.appendChild(meta);
      head.append(th, countCell(g.entry.key, null, g.total, `All the forms of ${g.entry.label}`));
      tb.appendChild(head);
      for (const f of g.forms) {
        const tr = document.createElement('tr');
        tr.dataset.name = g.entry.key; tr.dataset.form = f.fold === '' ? NOFORM : f.fold;
        const td = document.createElement('td');
        td.className = 'form' + (f.fold === '' ? ' none' : '');
        td.lang = 'grc';
        if (f.fold === '') { td.textContent = 'form not indicated'; td.lang = 'en'; }
        else {
          td.append(f.display);
          if (f.spellings.length > 1) {
            const also = document.createElement('span'); also.className = 'also';
            also.textContent = 'also ' + f.spellings.slice(1).map(([s, c]) => c > 1 ? `${s} ×${n(c)}` : s).join(', ');
            td.appendChild(also);
          }
          td.title = f.fold;
        }
        tr.append(td, countCell(g.entry.key, tr.dataset.form, f.count, `Passages with ${f.fold || 'no form'}`));
        tb.appendChild(tr);
      }
      frag.appendChild(tb);
    }
    table.appendChild(frag);
    markSelected();
    drawPanel();
  }

  function countCell(name, form, count, title) {
    const td = document.createElement('td'); td.className = 'num';
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = n(count); b.title = title;
    b.dataset.name = name;
    if (form !== null) b.dataset.form = form;
    td.appendChild(b);
    return td;
  }

  function markSelected() {
    for (const tr of $('usage').querySelectorAll('tbody tr')) {
      const isHead = tr.firstElementChild.tagName === 'TH';
      const on = selName !== null && tr.dataset.name === selName && (selForm === null ? isHead : !isHead && tr.dataset.form === selForm);
      tr.setAttribute('aria-selected', on ? 'true' : 'false');
    }
  }

  /** Select a count: a name (form null) or one of its forms; selecting it again clears it. */
  function select(name, form) {
    if (name === selName && form === selForm) { selName = null; selForm = null; }
    else { selName = name; selForm = form; }
    hideTip();
    writeAddress();
    markSelected();
    drawPanel();
  }

  /** "Iliad — Venetus A": the text a passage is in, from the catalog. @param {FormOccurrence} o */
  function textName(o) { const v = ctsVersionOf(o.urn) ?? ''; return titles.get(v) ?? v; }
  function refOf(o) { const v = ctsVersionOf(o.urn) ?? ''; return o.urn.slice(v.length); }

  function drawPanel() {
    const panel = $('panel');
    const g = selName === null ? null : groups.find(x => x.entry.key === selName);
    if (!g) { panel.hidden = true; found = []; return; }
    const rows = selForm === null ? g.forms : g.forms.filter(f => (f.fold === '' ? NOFORM : f.fold) === selForm);
    if (!rows.length) { panel.hidden = true; found = []; return; }
    const forms = rows.map(f => f.display || 'form not indicated');
    found = rows.flatMap(f => f.occurrences.map(occ => ({ occ, form: f.display })));
    // in the order of the release
    const order = new Map(all.map((o, i) => [o, i]));
    found.sort((a, b) => (order.get(a.occ) ?? 0) - (order.get(b.occ) ?? 0));
    $('p-name').textContent = selForm === null ? g.entry.label : `${g.entry.label} — ${forms[0]}`;
    $('p-name').lang = 'en';
    $('p-kind').textContent = ` ${KIND_LABEL[g.entry.kind]} ${g.entry.id}`;
    const passages = new Set(found.map(f => f.occ.key)).size;
    $('p-sub').textContent = `${n(found.length)} ${found.length === 1 ? 'occurrence' : 'occurrences'} in ${n(passages)} ${passages === 1 ? 'passage' : 'passages'}.`;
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
      const { occ: o } = found[i];
      const li = document.createElement('li');
      const iliad = passageKind(o.urn) === 'iliad';
      const t = textOf(textIndex, o);
      const a = document.createElement('a');
      // an Iliad passage opens in the reader of the Iliad and scholia (in the diplomatic exemplar); any other in the manuscripts app
      if (iliad) appLink(a, 'physical-text', { text: t ? t.urn : o.urn }); else appLink(a, 'manuscripts', { text: o.key });
      a.target = '_blank'; a.rel = 'noopener';
      a.textContent = `${textName(o)} ${refOf(o)}`;
      a.dataset.i = String(i);
      li.appendChild(a);
      if (o.form !== null) {
        const f = document.createElement('span'); f.className = 'form'; f.lang = 'grc';
        f.textContent = o.form + (o.n > 1 ? ` [${o.n}]` : '');
        li.appendChild(f);
      }
      if (iliad) {
        const c = document.createElement('a');
        c.className = 'cx'; c.textContent = 'in codex';
        appLink(c, 'manuscripts', { text: o.key });
        c.target = '_blank'; c.rel = 'noopener';
        c.title = 'Open this passage on its manuscript page, in the manuscripts app';
        li.appendChild(c);
      }
      frag.appendChild(li);
    }
    list.appendChild(frag);
    shown = Math.min(found.length, shown + PAGE);
    const b = $('more');
    b.hidden = shown >= found.length;
    b.textContent = `Show more (${n(found.length - shown)} left)`;
  }

  /** The text of a passage, the form marked, in a tooltip beside its link. @param {HTMLAnchorElement} a */
  function showTip(a) {
    const item = found[Number(a.dataset.i)];
    if (!item) return;
    const o = item.occ;
    const t = textOf(textIndex, o);
    const tip = $('tip');
    tip.textContent = '';
    const what = document.createElement('div'); what.className = 'what';
    const b = document.createElement('b'); b.textContent = `${textName(o)} ${refOf(o)}`;
    what.append(b, t ? ` · ${t.kind}` : '');
    tip.appendChild(what);
    if (t) {
      const body = document.createElement('div'); body.className = 'greek'; body.lang = 'grc';
      for (const part of partsAround(t.text, t.at)) {
        const shown = forDisplay(part.text, t.kind);    // the form was found in the text as the release has it; only what is shown changes
        if (part.hit) { const m = document.createElement('mark'); m.textContent = shown; body.appendChild(m); }
        else body.append(shown);
      }
      tip.appendChild(body);
      if (!t.at && o.form !== null) {
        const miss = document.createElement('div'); miss.className = 'miss';
        miss.textContent = `“${o.form}”${o.n > 1 ? ` (${o.n})` : ''} was not found in this text.`;
        tip.appendChild(miss);
      }
    } else {
      const miss = document.createElement('div'); miss.className = 'miss';
      miss.textContent = 'This release has no diplomatic or normalized text of the passage.';
      tip.appendChild(miss);
    }
    tip.hidden = false;
    const r = a.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
    const left = Math.max(8, Math.min(r.left, window.innerWidth - w - 8));
    const top = r.bottom + 6 + h > window.innerHeight && r.top - 6 - h > 0 ? r.top - 6 - h : r.bottom + 6;
    tip.style.left = `${left}px`; tip.style.top = `${top}px`;
  }

  function hideTip() { $('tip').hidden = true; }

  /** The table as CSV: a line for each form of each name shown. */
  function csv() {
    const q = s => /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    const lines = [['kind', 'id', 'label', 'form', 'spellings', 'count'].join(',')];
    for (const g of visible()) {
      for (const f of g.forms) {
        lines.push([g.entry.kind, g.entry.id, g.entry.label, f.fold, f.spellings.map(([s, c]) => `${s} (${c})`).join('; '), f.count].map(x => q(String(x))).join(','));
      }
    }
    const blob = new Blob(['﻿' + lines.join('\n') + '\n'], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'propernames.csv';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function start(release) {
    $('drop').hidden = true;
    rel = release;
    titles = new Map(release.ctsCatalog().map(c => [c.urn, `${c.workTitle} — ${c.versionLabel}`]));
    names = readNames(release);
    const fo = formOccurrences(names);
    all = fo.occurrences; duplicates = fo.duplicates;
    textIndex = buildTextIndex(release.ctsData());
    readAddress();
    applyScope();
    $('report').hidden = false;
    if (!all.length) setStatus('This release has no name indexes.');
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

  $('usage').addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('button[data-name]');
    if (b) select(b.dataset.name, b.dataset.form === undefined ? null : b.dataset.form);
  });
  $('plist').addEventListener('mouseover', e => { const a = e.target.closest && e.target.closest('a[data-i]'); if (a) showTip(a); });
  $('plist').addEventListener('mouseout', e => { if (e.target.closest && e.target.closest('a[data-i]')) hideTip(); });
  $('plist').addEventListener('focusin', e => { const a = e.target.closest && e.target.closest('a[data-i]'); if (a) showTip(a); });
  $('plist').addEventListener('focusout', hideTip);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') hideTip(); });
  $('more').addEventListener('click', more);
  $('csv').addEventListener('click', csv);
  for (const r of document.querySelectorAll('input[name=kind]')) {
    r.addEventListener('change', () => { if (r.checked) { kind = r.value; writeAddress(); draw(); } });
  }
  for (const r of document.querySelectorAll('input[name=sort]')) {
    r.addEventListener('change', () => { if (r.checked) { sortBy = r.value; writeAddress(); draw(); } });
  }
  let timer = 0;
  $('find').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { query = $('find').value; draw(); }, 150); });
  $('file').addEventListener('change', e => { if (e.target.files[0]) loadFile(e.target.files[0]); });
  window.addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('dragging'); });
  window.addEventListener('dragleave', () => document.body.classList.remove('dragging'));
  window.addEventListener('drop', e => {
    e.preventDefault(); document.body.classList.remove('dragging');
    if (e.dataTransfer.files[0]) loadFile(e.dataTransfer.files[0]);
  });
  window.addEventListener('popstate', () => { readAddress(); if (rel) { applyScope(); draw(); } });

  (async function init() {
    try { start(await loadRelease()); }
    catch (e) { showProblem(`Could not load the HMT release (${e.message || e}). If you are offline, load a copy of the release from your computer.`); }
  })();
})();
