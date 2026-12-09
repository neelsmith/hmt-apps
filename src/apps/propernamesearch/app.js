// Browser UI for the proper names app: choose a kind of name (personal,
// geographic, ethnic), a name, then one of the passages it occurs in; the Iliad
// and scholia text of that passage's page is shown with every name marked.
// Uses the shared sources inlined ahead of this file (see index.html).
//
// Location hash: `#k=<kind>&i=<name id>[&p=<passage>]`.
(function () {
  initMarksSwitch();
  onMarksChange(() => { if (sel && selPassage) showPassage(selPassage); });   // the text index has changed in place
  const $ = id => document.getElementById(id);
  const LIMIT = 60;                // passages listed at once, per text
  const SNIPPET = 70;

  /** @type {any} */ let release = null;
  /** @type {NameData | null} */ let names = null;
  /** @type {Map<string, any>} */ let textIndex = new Map();
  /** @type {Map<string, string>} */ let versionLabels = new Map();   // version URN -> "Iliad — Venetus A"
  /** @type {Map<string, string>} */ let pageLabels = new Map();      // surface URN -> "Venetus A manuscript, folio 12 recto"
  /** @type {Map<string, string[]>} */ let surfacesOf = new Map();
  /** @type {Map<string, string[]>} */ let passagesOn = new Map();
  /** @type {Lexicon} */ let lexicon = new Map();
  /** @type {NameKind | ''} */ let kind = '';
  /** @type {NameEntry[]} */ let items = [];      // names of the kind, in menu order
  /** @type {NameEntry | null} */ let sel = null;
  let selPassage = '';
  let ownHash = null;
  /** @type {any} */ let pageView = null;

  const plural = (n, one, many) => `${n.toLocaleString('en')} ${n === 1 ? one : many}`;
  const textKind = () => document.querySelector('input[name=text]:checked').value;
  const kindLabel = k => NAME_KINDS.find(x => x.id === k).label;
  const setStatus = msg => { $('status').textContent = msg; };

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  // --- loading -------------------------------------------------------------------

  function start(rel) {
    release = rel;
    setStatus('Reading the name indexes…');
    // let the status paint before the heavy part
    setTimeout(() => {
      names = readNames(rel);
      textIndex = buildTextIndex(rel);
      versionLabels = new Map(rel.ctsCatalog().map(c => [c.urn, `${c.workTitle} — ${c.versionLabel}`]));
      const ip = indexPages(rel);
      surfacesOf = ip.surfacesOf; passagesOn = ip.passagesOn;
      pageLabels = new Map();
      for (const c of codices(rel)) for (const p of c.pages) pageLabels.set(p.urn, `${c.label}, ${p.short}`);
      lexicon = learnLexicon(lexiconSamples());
      pageView = createPageView({ release: rel, textIndex, versionLabels, pageLabels, surfacesOf, passagesOn });
      for (const r of document.querySelectorAll('input[name=kind]')) r.disabled = false;
      const counts = NAME_KINDS.map(k => `${names.byKind[k.id].length.toLocaleString('en')} ${kindLabel(k.id).toLowerCase()}`);
      setStatus(`${rel.library.name}: ${counts.join(', ')}` + (names.unresolved ? ` · ${plural(names.unresolved, 'index entry', 'index entries')} naming an unknown name not shown` : ''));
      $('drop').hidden = true;
      route();
    }, 0);
  }

  /** Texts of the indexed passages with the names indexed to them, both kinds of text, for learning which word is which name. */
  function lexiconSamples() {
    const out = [];
    for (const [pk, ns] of names.byPassage) {
      const keys = ns.map(n => `${n.kind}:${n.id}`);
      for (const k of ['diplomatic', 'normalized']) {
        const t = joinedText(pk, k);
        if (t) out.push({ text: t, names: keys });
      }
    }
    return out;
  }

  function joinedText(pk, k) {
    return passageText(textIndex, pk, k).parts.map(p => p.text).join(' ');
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

  // --- menus -------------------------------------------------------------------------

  function chooseKind(k) {
    kind = k;
    sel = null; selPassage = '';
    for (const r of document.querySelectorAll('input[name=kind]')) r.checked = r.value === k;
    items = k ? names.byKind[k] : [];
    $('find').value = '';
    fillItems();
    $('find').disabled = !k; $('item').disabled = !k;
    $('about').hidden = true;
    $('passages').replaceChildren(el('p', 'hint', k ? 'Choose a name.' : 'Choose a kind of name, then a name.'));
    $('page').replaceChildren(el('p', 'hint', 'Choose a passage to see its page.'));
  }

  function fillItems() {
    const q = $('find').value.trim().toLowerCase();
    const labels = menuLabels(items);
    const select = $('item');
    select.textContent = '';
    select.appendChild(new Option(items.length ? `Choose a name… (${items.length.toLocaleString('en')})` : 'No names', ''));
    let shown = 0;
    items.forEach((e, i) => {
      if (q && !(e.label.toLowerCase().includes(q) || e.id.toLowerCase() === q)) return;
      const o = new Option(labels[i], e.id);
      if (e.description) o.title = e.description;
      select.appendChild(o);
      shown++;
    });
    if (q) select.options[0].textContent = shown ? `${shown.toLocaleString('en')} match` : 'No match';
    if (sel) select.value = sel.id;
  }

  // --- navigation (location hash) -----------------------------------------------------

  function go(replace) {
    const hash = sel ? formatNameHash({ kind, id: sel.id, passage: selPassage }) : '';
    ownHash = hash || '#';
    if (replace) history.replaceState(null, '', hash || location.pathname + location.search);
    else if (hash) location.hash = hash;
    else history.pushState(null, '', location.pathname + location.search);
  }

  function route() {
    const w = parseNameHash(location.hash);
    if (!w) { chooseKind(''); return; }
    chooseKind(w.kind);
    const e = names.entries.get(`${w.kind}:${w.id}`);
    if (!e) { setStatus(`No such name: ${w.id}`); return; }
    selectName(e, w.passage, true);
  }

  // --- the passages of a name -----------------------------------------------------------

  /** Passages of the name, grouped by version of the text: Iliad first, then scholia, then others; in text order. */
  const groupPassages = e => groupByVersion(textIndex, e.passages, [...versionLabels.keys()]);

  function selectName(e, passage, fromRoute) {
    sel = e;
    selPassage = passage || '';
    fillItems();
    $('item').value = e.id;
    const about = $('about');
    about.hidden = false;
    about.textContent = `${e.label}${e.description ? ' — ' + e.description : ''} · ${e.urn} · ${plural(e.passages.length, 'passage', 'passages')}`;
    renderPassageList(e);
    if (selPassage && e.passages.includes(selPassage)) showPassage(selPassage);
    else { selPassage = ''; $('page').replaceChildren(el('p', 'hint', 'Choose a passage to see its page.')); }
    if (!fromRoute) go(false);
  }

  function renderPassageList(e) {
    const box = $('passages');
    box.textContent = '';
    for (const g of groupPassages(e)) {
      box.appendChild(el('div', 'vh', `${versionLabels.get(g.version) ?? g.version} (${g.list.length.toLocaleString('en')})`));
      const rows = el('div');
      box.appendChild(rows);
      let shown = 0;
      const more = el('button', 'btn more');
      const step = (upTo) => {
        const end = Math.min(g.list.length, upTo ?? shown + LIMIT);
        for (; shown < end; shown++) rows.appendChild(rowFor(g.list[shown]));
        more.hidden = shown >= g.list.length;
        more.textContent = `Show more (${g.list.length - shown} left)`;
      };
      more.addEventListener('click', () => step());
      box.appendChild(more);
      // the chosen passage must be in the list, however far down
      const at = selPassage ? g.list.indexOf(selPassage) : -1;
      step(at >= 0 ? Math.max(LIMIT, at + 1) : undefined);
    }
  }

  function rowFor(pk) {
    const b = pvRowEl();
    b.dataset.passage = pk;
    if (pk === selPassage) b.classList.add('on');
    b.appendChild(pvRefEl('ref', pk, refOf(pk)));
    const pages = surfacesOf.get(pk);
    b.appendChild(el('span', 'pg', pages ? (pageLabels.get(pages[0]) ?? pages[0]) : 'no page in the DSE records'));
    const t = joinedText(pk, textKind());
    if (t) { const s = el('span', 'snip', t.length > SNIPPET ? t.slice(0, SNIPPET) + '…' : t); s.lang = 'grc'; b.appendChild(s); }
    return b;
  }

  // --- the page --------------------------------------------------------------------------

  /** Append the words of a text to an element, names marked. */
  function appendMarked(parent, tokens, spans, from, to, pk) {
    const selKey = sel ? sel.key : '';
    const names_ = names.byPassage.get(pk) ?? [];
    const hasSel = names_.some(n => `${n.kind}:${n.id}` === selKey);
    for (let i = from; i < to; i++) {
      const t = tokens[i], sp = spans.get(i);
      if (sp) {
        const s = el('span', `nm ${sp.kind}${sp.key ? '' : ' unk'}`, t.text);
        if (sp.key && sp.key === selKey) s.classList.add('sel');
        else if (!sp.key && hasSel && sp.kind === sel.kind) s.classList.add('maybe');
        const e = sp.key ? names.entries.get(sp.key) : null;
        if (e) { s.classList.add('live'); s.dataset.key = sp.key; s.dataset.passage = pk; }
        s.title = e ? `${e.label} (${kindLabel(e.kind).toLowerCase().replace(/ names$/, ' name')}); click to search for it` : `${kindLabel(sp.kind).toLowerCase().replace(/ names$/, ' name')}; which one is not determined`;
        parent.appendChild(s);
      } else parent.appendChild(document.createTextNode(t.text));
      if (t.space) parent.appendChild(document.createTextNode(' '));
    }
  }

  /** Text of a passage in a container: one part, or a scholion's lemma and comment. */
  function fillText(box, pk) {
    box.lang = 'grc';
    const parts = passageText(textIndex, pk, textKind()).parts;
    if (!parts.length) { box.appendChild(el('span', 'hint', '(text not available in this release)')); return; }
    const joined = parts.map(p => p.text).join(' ');
    const { tokens, spans } = locateNames(joined, names.byPassage.get(pk) ?? [], lexicon);
    let at = 0;
    parts.forEach((p, i) => {
      const n = tokenize(p.text).length;
      const holder = parts.length > 1 || p.part ? el('span', p.part === 'lemma' ? 'lemma' : '') : box;
      appendMarked(holder, tokens, spans, at, at + n, pk);
      if (holder !== box) { if (i) box.appendChild(document.createTextNode(' ')); box.appendChild(holder); }
      at += n;
    });
  }

  function hasSelected(pk) {
    return !!sel && (names.byPassage.get(pk) ?? []).some(n => `${n.kind}:${n.id}` === sel.key);
  }

  function showPassage(pk) {
    selPassage = pk;
    for (const r of $('passages').querySelectorAll('.row')) r.classList.toggle('on', r.dataset.passage === pk);
    pageView.show($('page'), pk, {
      textKind, fillText, isHit: hasSelected,
      hitLabel: `“${sel.label}”`, hitNoun: 'name',
    });
  }

  // --- wiring ---------------------------------------------------------------------------------

  for (const r of document.querySelectorAll('input[name=kind]')) {
    r.addEventListener('change', () => { chooseKind(r.value); go(false); });
  }
  $('find').addEventListener('input', fillItems);
  $('item').addEventListener('change', e => {
    const id = e.target.value;
    if (!id) return;
    selectName(names.entries.get(`${kind}:${id}`), '', false);
  });
  // a name in the text is live: click it to make it the name searched for (the passage it is in is shown)
  $('page').addEventListener('click', ev => {
    const n = ev.target instanceof Element ? ev.target.closest('.nm.live') : null;
    if (!n || String(window.getSelection()).trim()) return;
    const entry = names.entries.get(n.dataset.key);
    if (!entry || (sel && entry.key === sel.key)) return;
    const pk = n.dataset.passage || selPassage;   // the passage the name was clicked in
    if (entry.kind !== kind) chooseKind(entry.kind);
    selectName(entry, entry.passages.includes(pk) ? pk : '', false);
  });
  $('passages').addEventListener('click', e => {
    const row = e.target.closest('.row');
    if (!row || e.target.closest('a.plink')) return;   // a passage link is the link's own click
    showPassage(row.dataset.passage);
    go(false);
  });
  for (const r of document.querySelectorAll('input[name=text]')) {
    r.addEventListener('change', () => { if (sel) { renderPassageList(sel); if (selPassage) showPassage(selPassage); } });
  }
  window.addEventListener('hashchange', () => {
    const h = location.hash || '#';
    if (ownHash === h) { ownHash = null; return; }
    ownHash = null;
    if (names) route();
  });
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
