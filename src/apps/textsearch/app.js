// Browser UI for the text search app: search the texts of the release by string (as `stringsearch.html` did) or by lemma (as
// `lemmatizedsearch.html` did, the default).  A string search lists the passages of the *Iliad* and the scholia that contain a string of Greek
// letters, grouped under the word forms that contain it; a lemma search lists the lemmata that contain the string, each with its tokens.  Either way,
// choosing a passage (or token) shows its page with the match marked.  Uses the shared sources inlined ahead of this file.
//
// Location hash: by lemma `#q=<string>[&l=<lemma>][&o=<token URN without urn:cts:>]`; by string `#q=<string>&s=<all|iliad|scholia>&t=<diplomatic|normalized>[&p=<passage>]&by=string`.
(function () {
  initMarksSwitch();
  onMarksChange(() => {   // the text index has changed in place: search again
    indexes.delete('diplomatic');
    if (!release || mode() !== 'string' || !stringReady) return;
    const keep = selPassage;
    sSearch('replace');
    if (keep && results.includes(keep)) { selPassage = keep; sRenderList(); showPassage(keep); sGo('replace'); }
  });
  const $ = id => document.getElementById(id);
  const LIMIT = 60;                // passages (or tokens) listed at once
  const LEMMA_LIMIT = 200;         // lemmata listed at once
  const DEBOUNCE = 250;
  const EXPAND_LIMIT = 30;         // "Expand all" opens this many at most
  const MIN_HINT = 'Type at least two letters. Accents, breathings, capitals and punctuation do not matter.';

  /** @type {any} */ let release = null;
  /** @type {LemmaData | null} */ let lemmata = null;
  /** @type {LemmataRelease[] | null} */ let meta = null;
  /** @type {Map<string, any>} */ let textIndex = new Map();
  /** @type {Map<string, string>} */ let versionLabels = new Map();
  /** @type {Map<string, string>} */ let pageLabels = new Map();
  /** @type {Map<string, string[]>} */ let surfacesOf = new Map();
  /** @type {any} */ let pageView = null;
  /** @type {Map<string, SearchIndex>} */ const indexes = new Map();
  let prepared = false;            // the release is read and indexed
  let stringReady = false;         // a string search can run
  let lemmaReady = false;          // the release and the lemmatization are both in
  let routed = false;              // the address has been acted on
  let focused = false;
  let query = '', typed = '';      // the folded query of the results on show, and as the user typed it
  // string search
  let results = [];
  let selPassage = '';
  // lemma search
  /** @type {LemmaEntry[]} */ let found = [];
  let shownLemmata = 0;
  /** @type {{entry: LemmaEntry, occ: Occurrence, loc: any} | null} */ let sel = null;
  let ownHash = null;
  let timer = 0;

  const plural = (n, one, many) => `${n.toLocaleString('en')} ${n === 1 ? one : many}`;
  const mb = n => `${(n / 1048576).toFixed(n < 10485760 ? 1 : 0)} MB`;
  const radio = name => document.querySelector(`input[name=${name}]:checked`).value;
  const mode = () => radio('by');                 // 'lemma' (the default) or 'string'
  const textKind = () => mode() === 'lemma' ? 'normalized' : radio('text');
  const scope = () => radio('scope');
  const manuscript = () => /** @type {HTMLSelectElement} */ ($('ms')).value;      // a version URN, or '' for all
  const setStatus = msg => { $('status').textContent = msg; };
  const setAbout = msg => { $('about').textContent = msg; };
  const versionOrder = () => [...versionLabels.keys()];
  const searchIndex = () => {
    const k = radio('text');
    let ix = indexes.get(k);
    if (!ix) { ix = buildSearchIndex(textIndex, k); indexes.set(k, ix); }
    return ix;
  };
  /** `&ms=<version URN>` if a manuscript is chosen. */
  const msParam = () => manuscript() ? `&ms=${encodeURIComponent(manuscript())}` : '';
  /** Choose the manuscript the address names (All manuscripts if it names none, or one not in the menu). */
  const routeMs = () => {
    const m = new URLSearchParams(location.hash.replace(/^#/, '')).get('ms') ?? '';
    $('ms').value = [...$('ms').options].some(o => o.value === m) ? m : '';
  };
  const inMs = () => manuscript() ? ` in ${$('ms').selectedOptions[0].textContent}` : '';
  const isReady = () => mode() === 'lemma' ? lemmaReady : stringReady;

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  // --- progress ---------------------------------------------------------------------------------

  /** @param {string} id row of the loading panel */
  function progress(id, text, read, total) {
    const row = $(id);
    row.querySelector('.t').textContent = text;
    const bar = row.querySelector('progress');
    if (total && read <= total) { bar.max = total; bar.value = read; } else bar.removeAttribute('value');
  }
  function finished(id, text, failed = false) {
    const row = $(id);
    row.querySelector('.t').textContent = text;
    row.classList.add(failed ? 'fail' : 'done');
  }

  /** Fetch a URL, reporting the bytes read.  @returns {Promise<Response>} */
  async function get(url) {
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    return resp;
  }
  const lengthOf = resp => Number(resp.headers.get('content-length')) || 0;

  /** Read a response as text, reporting progress. */
  async function readText(resp, label, id) {
    const total = lengthOf(resp);
    const reader = /** @type {ReadableStream<Uint8Array>} */ (resp.body).getReader();
    const dec = new TextDecoder('utf-8');
    let text = '', read = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      read += value.length;
      text += dec.decode(value, { stream: true });
      progress(id, `${label}: ${mb(read)}${total ? ` of ${mb(total)}` : ''}`, read, total);
    }
    return text + dec.decode();
  }

  // --- loading -------------------------------------------------------------------------------------

  /** Words for a failed fetch: a TypeError ("Load failed", "Failed to fetch") means the browser stopped the request, most often because the server does not allow other sites to read the file (CORS), or is unreachable. */
  const why = e => (e instanceof TypeError
    ? `${e.message || 'network error'}: the browser could not read the file. Either the server cannot be reached, or it does not allow pages from other sites to read it (CORS)`
    : (e.message || String(e)));

  const problems = [];
  function problem(msg) {
    problems.push(msg);
    $('problem').textContent = problems.join(' ');
    $('drop').hidden = false;
  }

  async function loadReleaseNet() {
    progress('ld-release', 'HMT release: connecting…', 0, 0);
    const given = await requestSharedRelease();   // a release dropped on the app that opened this one
    if (given) {
      try {
        const rel = parseRelease(given.text);
        setSharedRelease(given.name, given.text);
        setRelease(rel);
        return;
      } catch (e) { /* not a release after all: use the default one */ }
    }
    try {
      const resp = await get(DEFAULT_RELEASE_URL);
      const text = await readText(resp, 'HMT release', 'ld-release');
      progress('ld-release', 'HMT release: reading…', 0, 0);
      await new Promise(r => setTimeout(r, 0));
      setRelease(parseRelease(text));
    } catch (e) {
      finished('ld-release', 'HMT release: not loaded', true);
      problem(`Could not load the HMT release (${why(e)}).`);
    }
  }

  async function loadLemmataNet() {
    progress('ld-lemmata', 'Lemmatization data: connecting…', 0, 0);
    try {
      const resp = await get(LEMMATA_URL);
      const total = lengthOf(resp);
      const d = await readLemmata(/** @type {ReadableStream<Uint8Array>} */ (resp.body), {
        onProgress: p => progress('ld-lemmata', `Lemmatization data: ${mb(p.read)}${total ? ` of ${mb(total)}` : ''} · ${p.rows.toLocaleString('en')} tokens read`, p.read, total),
      });
      setLemmata(d);
    } catch (e) {
      finished('ld-lemmata', 'Lemmatization data: not loaded', true);
      problem(`Could not load the lemmatization data (${why(e)}). Download ${LEMMATA_URL} and load the saved file here instead.`);
    }
  }

  async function loadMetaNet() {
    progress('ld-meta', 'Lemmatization metadata: connecting…', 0, 0);
    try {
      const resp = await get(LEMMATA_RELEASES_URL);
      setMeta(parseReleasesCex(await readText(resp, 'Lemmatization metadata', 'ld-meta')));
    } catch (e) {
      finished('ld-meta', 'Lemmatization metadata: not loaded', true);
      meta = [];
      showVersionInfo();
    }
  }

  /** What kind of file a dropped file is, from its first lines. @param {File} file */
  async function sniff(file) {
    const head = await file.slice(0, 4096).text();
    if (/^#!(cexversion|citelibrary)/m.test(head)) return 'release';
    if (/^release\|date\|archive\|llm/m.test(head) || /^lemmata-[^|\n]*\|/m.test(head)) return 'meta';
    return 'lemmata';
  }

  async function loadFile(file) {
    try {
      const kind = await sniff(file);
      if (kind === 'release') {
        $('ld-release').classList.remove('fail', 'done');
        $('loading').hidden = false;
        progress('ld-release', `HMT release: reading ${file.name}…`, 0, 0);
        await new Promise(r => setTimeout(r, 0));
        setRelease(await readDroppedRelease(file));
      } else if (kind === 'meta') {
        setMeta(parseReleasesCex(await file.text()));
      } else {
        $('ld-lemmata').classList.remove('fail', 'done');
        $('loading').hidden = false;
        const d = await readLemmata(file.stream(), {
          onProgress: p => progress('ld-lemmata', `Lemmatization data (${file.name}): ${mb(p.read)} of ${mb(file.size)} · ${p.rows.toLocaleString('en')} tokens read`, p.read, file.size),
        });
        setLemmata(d);
      }
    } catch (e) {
      problem(`${file.name}: ${e.message || e}`);
    }
  }

  function setRelease(rel) {
    release = rel;
    finished('ld-release', 'HMT release: loaded');
    showVersionInfo();
    prepared = stringReady = lemmaReady = routed = false;
    setStatus('Preparing…');
    setTimeout(() => {
      textIndex = buildTextIndex(rel);
      versionLabels = new Map(rel.ctsCatalog().map(c => [c.urn, `${c.workTitle} — ${c.versionLabel}`]));
      const ip = indexPages(rel);
      surfacesOf = ip.surfacesOf;
      pageLabels = new Map();
      for (const c of codices(rel)) for (const p of c.pages) pageLabels.set(p.urn, `${c.label}, ${p.short}`);
      pageView = createPageView({ release: rel, textIndex, versionLabels, pageLabels, surfacesOf, passagesOn: ip.passagesOn });
      indexes.clear();
      const ix = searchIndex();
      // the menu of manuscripts: the versions that have passages, in catalog order
      const have = new Set(ix.entries.map(e => versionOf(e.key)));
      const menu = $('ms');
      menu.textContent = '';
      menu.appendChild(new Option('All manuscripts', ''));
      for (const [v, label] of versionLabels) if (have.has(v)) menu.appendChild(new Option(label, v));
      prepared = stringReady = true;
      afterReady();
      maybeLemmaReady();
    }, 0);
  }

  function setLemmata(d) {
    lemmata = d;
    lemmaReady = false;
    finished('ld-lemmata', `Lemmatization data: ${d.lexical.toLocaleString('en')} lexical tokens of ${plural(d.list.length, 'lemma', 'lemmata')}`);
    showVersionInfo();
    maybeLemmaReady();
  }

  function setMeta(rows) {
    meta = rows;
    finished('ld-meta', 'Lemmatization metadata: loaded');
    showVersionInfo();
  }

  /** The line that compares the archive release behind the lemmatization with the release in use. */
  function showVersionInfo() {
    const box = $('versioninfo');
    if (meta === null && !lemmata && !release) return;
    const cur = meta ? currentLemmataRelease(meta) : null;
    box.hidden = false;
    box.classList.remove('warn');
    if (meta === null) { box.textContent = 'Reading the lemmatization metadata…'; return; }
    if (!cur) { box.textContent = 'No “lemmata-current” row in the lemmatization metadata, so its source release is unknown.'; box.classList.add('warn'); return; }
    const built = `Lemmatization “${cur.release}”: ${cur.date}, built from HMT archive release ${cur.archive}${cur.llm ? `, using ${cur.llm}` : ''}.`;
    if (!release) { box.textContent = `${built} (Release not loaded yet, so not compared.)`; return; }
    const c = compareArchives(cur.archive, release.library);
    if (c.status === 'same') box.textContent = `✓ ${built} This is the release loaded here (${c.release}).`;
    else if (c.status === 'different') { box.textContent = `⚠ ${built} The release loaded here is ${c.release}, so some passages may differ from the lemmatized tokens.`; box.classList.add('warn'); }
    else { box.textContent = `${built} The release loaded here is “${c.release}”; the two could not be compared.`; box.classList.add('warn'); }
  }

  /** Both the release and the lemmatization are in: check them against each other and enable the lemma search. */
  function maybeLemmaReady() {
    if (lemmaReady || !prepared || !lemmata) return;
    lemmaReady = true;
    const bases = new Set(lemmata.versions.map(v => ctsVersionOf(v.replace(/-tokens(?=:$)/, ''))));
    const missing = [...bases].filter(v => v && !versionLabels.has(v));
    const notes = [];
    if (missing.length) notes.push(`The lemmatization covers texts that are not in this release: ${missing.join(', ')}.`);
    if (lemmata.malformed) notes.push(`${plural(lemmata.malformed, 'line', 'lines')} of the lemmatization data could not be read.`);
    if (notes.length) { $('versioninfo').hidden = false; $('versioninfo').classList.add('warn'); $('versioninfo').textContent += ' ' + notes.join(' '); }
    afterReady();
  }

  /** Something became ready (or the mode changed): the status line, the form, the loading panel, and the address. */
  function afterReady() {
    const lm = $('ld-lemmata').classList;
    if (prepared && (lm.contains('done') || lm.contains('fail'))) $('loading').hidden = true;
    if (!problems.length && prepared && lemmaReady) $('drop').hidden = true;
    if (prepared && !problems.length) $('drop').hidden = true;
    showStatus();
    for (const e of [$('q'), $('go')]) e.disabled = !isReady();
    if (isReady() && !focused && !query) { focused = true; $('q').focus(); }
    tryRoute();
  }

  function showStatus() {
    if (!prepared) return;
    if (mode() === 'lemma') setStatus(lemmaReady && lemmata ? `${release.library.name} · ${plural(lemmata.list.length, 'lemma', 'lemmata')}, ${lemmata.lexical.toLocaleString('en')} tokens` : `${release.library.name}: waiting for the lemmatization data…`);
    else setStatus(`${release.library.name}: ${plural(searchIndex().entries.length, 'passage', 'passages')} to search`);
  }

  // --- the two ways to search --------------------------------------------------------------------

  const HINTS = {
    lemma: { q: 'A lemma, Greek letters, no accents: e.g. μηνις', aria: 'Greek string to search for in lemmata', about: 'Search the lemmata of the lemmatized tokens. Type at least two letters; accents, breathings and capitals do not matter.', passages: 'Enter a lemma, or part of one, to search for.', page: 'Choose a token to see its page.' },
    string: { q: 'Greek letters, no accents: e.g. αχιλλευς', aria: 'Greek string to search for', about: MIN_HINT, passages: 'Enter a string to search for.', page: 'Choose a passage to see its page.' },
  };

  /** The form and the panes for the chosen way to search (the results are not touched). */
  function applyMode() {
    const h = HINTS[mode()];
    $('string-opts').hidden = mode() !== 'string';
    const q = $('q');
    q.placeholder = h.q;
    q.setAttribute('aria-label', h.aria);
    $('passages').setAttribute('aria-label', mode() === 'lemma' ? 'Matching lemmata and their tokens' : 'Matching passages');
    for (const e of [$('q'), $('go')]) e.disabled = !isReady();
    showStatus();
  }

  /** Empty the results and the page. */
  function clearResults() {
    clearTimeout(timer);
    results = []; found = []; sel = null; selPassage = ''; query = ''; shownLemmata = 0;
    $('passages').replaceChildren(el('p', 'hint', HINTS[mode()].passages));
    $('page').replaceChildren(el('p', 'hint', HINTS[mode()].page));
  }

  function search(how) {
    if (!isReady()) {
      clearResults();
      setAbout(mode() === 'lemma' && prepared ? 'The lemmatization data is not loaded yet.' : 'Still loading.');
      return;
    }
    if (mode() === 'lemma') lSearch(how); else sSearch(how);
  }

  function go(how) { if (mode() === 'lemma') lGo(how); else sGo(how); }

  /** Which way the address asks for: by string if it says so (or has the scope or text of a string search), else by lemma. */
  function hashMode() {
    const p = new URLSearchParams(location.hash.replace(/^#/, ''));
    return p.get('by') === 'string' || p.has('s') || p.has('t') ? 'string' : 'lemma';
  }

  function route() {
    const hasQ = !!new URLSearchParams(location.hash.replace(/^#/, '')).get('q');
    if (hasQ) {
      const want = hashMode();
      if (mode() !== want) { document.querySelector(`input[name=by][value=${want}]`).checked = true; applyMode(); clearResults(); }
      if (!isReady()) return;       // routed when it is
    }
    if (mode() === 'lemma') lRoute(); else sRoute();
  }

  /** Act on the address once the way of search it asks for is ready (once). */
  function tryRoute() {
    if (routed) return;
    const hasQ = !!new URLSearchParams(location.hash.replace(/^#/, '')).get('q');
    if (!hasQ) return;
    const want = hashMode();
    const ok = want === 'lemma' ? lemmaReady : stringReady;
    if (!ok) return;
    routed = true;
    route();
    for (const e of [$('q'), $('go')]) e.disabled = !isReady();
    showStatus();
  }

  // ===== search by string =====================================================================

  // --- marking ---------------------------------------------------------------------

  /** Append a text to an element with the matches of the query marked. */
  function sAppendMarked(parent, text) {
    let at = 0;
    for (const m of findMatches(text, query)) {
      if (m.start > at) parent.appendChild(document.createTextNode(text.slice(at, m.start)));
      parent.appendChild(el('mark', 'hit', text.slice(m.start, m.end)));
      at = m.end;
    }
    if (at < text.length) parent.appendChild(document.createTextNode(text.slice(at)));
  }

  /** The text of a passage in a container, matches marked; a scholion's lemma and comment in their own parts. */
  function sFillText(box, pk) {
    box.lang = 'grc';
    const entry = searchIndex().byKey.get(pk);
    const parts = entry ? entry.parts : passageText(textIndex, pk, textKind()).parts;
    if (!parts.length) { box.appendChild(el('span', 'hint', '(text not available in this release)')); return; }
    parts.forEach((p, i) => {
      if (parts.length === 1 && !p.part) { sAppendMarked(box, p.text); return; }
      if (i) box.appendChild(document.createTextNode(' '));
      const holder = el('span', p.part === 'lemma' ? 'lemma' : '');
      sAppendMarked(holder, p.text);
      box.appendChild(holder);
    });
  }

  const isHit = pk => entryMatches(searchIndex().byKey.get(pk), query);

  // --- searching ---------------------------------------------------------------------

  /** Run the search in the form; `how`: 'push' to add a history entry, 'replace' to replace it, 'none' for none (the hash is already right). */
  function sSearch(how) {
    clearTimeout(timer);
    typed = $('q').value.trim();
    query = parseQuery(typed);
    selPassage = '';
    if (query.length < MIN_QUERY) {
      results = [];
      query = '';
      $('passages').replaceChildren(el('p', 'hint', 'Enter a string to search for.'));
      $('page').replaceChildren(el('p', 'hint', 'Choose a passage to see its page.'));
      setAbout(typed ? 'Type at least two letters.' : 'Type at least two letters. Accents, breathings, capitals and punctuation do not matter.');
      sGo(how);
      return;
    }
    results = searchPassages(searchIndex(), query, scope());
    if (manuscript()) results = results.filter(pk => versionOf(pk) === manuscript());
    const groups = tokenGroups();
    setAbout(results.length
      ? `${plural(results.length, 'passage', 'passages')} contain “${typed}”, in ${plural(groups.length, 'different word form', 'different word forms')}${inMs()}.`
      : `No passage contains “${typed}”${inMs()}.`);
    sRenderList();
    $('page').replaceChildren(el('p', 'hint', results.length ? 'Choose a passage to see its page.' : ''));
    sGo(how);
  }

  /** Matching passages (Iliad first, then scholia, in text order) grouped under their word tokens. */
  function tokenGroups() {
    const ordered = groupByVersion(textIndex, results, [...versionLabels.keys()]).flatMap(g => g.list);
    return groupByToken(searchIndex(), ordered, query);
  }

  /** Matching passages grouped under their word tokens, as folding blocks (closed, but for the one with the chosen passage, or the only one). */
  function sRenderList() {
    const box = $('passages');
    box.textContent = '';
    if (!results.length) { box.appendChild(el('p', 'hint', 'No matches. Try fewer letters, or search all texts.')); return; }
    const groups = tokenGroups();
    const tools = el('div', 'toktools');
    const open = el('button', 'btn', groups.length > EXPAND_LIMIT ? `Expand first ${EXPAND_LIMIT}` : 'Expand all');
    const shut = el('button', 'btn', 'Collapse all');
    open.type = shut.type = 'button';
    open.addEventListener('click', () => { for (const d of [...box.querySelectorAll('details.tok')].slice(0, EXPAND_LIMIT)) d.open = true; });
    shut.addEventListener('click', () => { for (const d of box.querySelectorAll('details.tok')) d.open = false; });
    tools.append(open, shut);
    box.appendChild(tools);
    for (const g of groups) {
      const d = tokenBlock(g);
      box.appendChild(d);
      if (groups.length === 1 || (selPassage && g.keys.includes(selPassage))) { fillToken(d, g); d.open = true; }
    }
  }

  /** A folding block for one word token; its passages are listed when it is first opened. */
  function tokenBlock(g) {
    const d = /** @type {HTMLDetailsElement} */ (el('details', 'tok'));
    d.dataset.token = g.token;
    const sum = el('summary');
    const lm = el('span', 'lm', g.form);
    lm.lang = 'grc';
    sum.append(lm, el('span', 'n', ` (${g.keys.length.toLocaleString('en')})`));
    d.appendChild(sum);
    d.addEventListener('toggle', () => { if (d.open) fillToken(d, g); });
    return d;
  }

  function fillToken(d, g) {
    if (d.dataset.built) return;
    d.dataset.built = '1';
    const ix = searchIndex();
    const rows = el('div');
    d.appendChild(rows);
    let shown = 0;
    const more = el('button', 'btn more');
    more.type = 'button';
    const step = upTo => {
      const end = Math.min(g.keys.length, upTo ?? shown + LIMIT);
      for (; shown < end; shown++) rows.appendChild(sRow(g.keys[shown], ix, g.token));
      more.hidden = shown >= g.keys.length;
      more.textContent = `Show more (${g.keys.length - shown} left)`;
    };
    more.addEventListener('click', () => step());
    d.appendChild(more);
    const at = selPassage ? g.keys.indexOf(selPassage) : -1;     // the chosen passage must be listed, however far down
    step(at >= 0 ? Math.max(LIMIT, at + 1) : undefined);
  }

  function sRow(pk, ix, token) {
    const b = pvRowEl();
    b.dataset.passage = pk;
    if (pk === selPassage) b.classList.add('on');
    b.appendChild(pvRefEl('ref', pk, refOf(pk)));
    const pages = surfacesOf.get(pk);
    b.appendChild(el('span', 'pg', `${versionLabels.get(versionOf(pk)) ?? versionOf(pk)} · ${pages ? (pageLabels.get(pages[0]) ?? pages[0]) : 'no page in the DSE records'}`));
    const sn = snippet(ix.byKey.get(pk), query, 36, token);
    if (sn) {
      const s = el('span', 'snip');
      s.lang = 'grc';
      s.appendChild(document.createTextNode(sn.before));
      s.appendChild(el('mark', 'hit', sn.hit));
      s.appendChild(document.createTextNode(sn.after));
      codeify(s);
      b.appendChild(s);
    }
    return b;
  }

  function showPassage(pk) {
    selPassage = pk;
    for (const r of $('passages').querySelectorAll('.row')) r.classList.toggle('on', r.dataset.passage === pk);
    pageView.show($('page'), pk, { textKind, fillText: sFillText, isHit, hitLabel: `“${typed}”`, hitNoun: 'match' });
  }

  // --- navigation (location hash) --------------------------------------------------------

  function sGo(how) {
    if (how === 'none') return;
    const hash = query ? formatSearchHash({ q: typed, scope: scope(), kind: textKind(), passage: selPassage }) + msParam() + '&by=string' : '';
    ownHash = hash || '#';
    if (how === 'replace') history.replaceState(null, '', hash || location.pathname + location.search);
    else if (hash) location.hash = hash;
    else history.pushState(null, '', location.pathname + location.search);
  }

  function sRoute() {
    const w = parseSearchHash(location.hash);
    if (!w) { if (query) { $('q').value = ''; sSearch('none'); } return; }
    $('q').value = w.q;
    routeMs();
    document.querySelector(`input[name=scope][value=${w.scope}]`).checked = true;
    document.querySelector(`input[name=text][value=${w.kind}]`).checked = true;
    sSearch('none');
    if (w.passage && results.includes(w.passage)) {
      selPassage = w.passage;
      sRenderList();
      showPassage(w.passage);
    }
  }

  // ===== search by lemma ======================================================================

  // --- the list of lemmata ---------------------------------------------------------------------------


  /** Run the search in the form; `how`: 'push', 'replace' or 'none' (the hash is already right). */
  function lSearch(how) {
    clearTimeout(timer);
    typed = $('q').value.trim();
    query = parseQuery(typed);
    sel = null;
    $('page').replaceChildren(el('p', 'hint', 'Choose a token to see its page.'));
    if (query.length < MIN_QUERY) {
      query = ''; found = [];
      $('passages').replaceChildren(el('p', 'hint', 'Enter a lemma, or part of one, to search for.'));
      setAbout(typed ? 'Type at least two letters.' : HINT);
      lGo(how);
      return;
    }
    found = restrictToVersion(/** @type {LemmaData} */ (lemmata), searchLemmata(/** @type {LemmaData} */ (lemmata), query), manuscript());
    const tokens = found.reduce((n, e) => n + e.t.length, 0);
    setAbout(found.length
      ? `${plural(found.length, 'lemma matches', 'lemmata match')} “${typed}”, with ${plural(tokens, 'token', 'tokens')}${inMs()}. Open a lemma to list its tokens.`
      : `No lemma contains “${typed}”${inMs()}.`);
    shownLemmata = 0;
    lRenderList();
    lGo(how);
  }

  function lRenderList() {
    const box = $('passages');
    box.textContent = '';
    if (!found.length) { box.appendChild(el('p', 'hint', 'No matches. Try fewer letters.')); return; }
    const tools = el('div', 'lemmatools');
    const open = el('button', 'btn', found.length > EXPAND_LIMIT ? `Expand first ${EXPAND_LIMIT}` : 'Expand all');
    const shut = el('button', 'btn', 'Collapse all');
    open.type = shut.type = 'button';
    open.addEventListener('click', () => { for (const d of [...box.querySelectorAll('details.lem')].slice(0, EXPAND_LIMIT)) d.open = true; });
    shut.addEventListener('click', () => { for (const d of box.querySelectorAll('details.lem')) d.open = false; });
    tools.append(open, shut);
    box.appendChild(tools);
    const list = el('div', 'lemlist');
    box.appendChild(list);
    const more = el('button', 'btn more');
    more.type = 'button';
    more.addEventListener('click', () => addLemmata(list, more));
    box.appendChild(more);
    addLemmata(list, more);
    if (found.length === 1) /** @type {HTMLDetailsElement} */ (list.querySelector('details.lem')).open = true;
  }

  /** @param {number} [upTo] list lemmata up to this many in all */
  function addLemmata(list, more, upTo) {
    const end = Math.min(found.length, upTo ?? shownLemmata + LEMMA_LIMIT);
    for (; shownLemmata < end; shownLemmata++) list.appendChild(lemmaBlock(found[shownLemmata]));
    more.hidden = shownLemmata >= found.length;
    more.textContent = `Show more lemmata (${found.length - shownLemmata} left)`;
  }

  /** A folding block for one lemma; its tokens are listed when it is first opened. */
  function lemmaBlock(entry) {
    const d = /** @type {HTMLDetailsElement} */ (el('details', 'lem'));
    d.dataset.lemma = entry.lemma;
    const sum = el('summary');
    const lm = el('span', 'lm', entry.lemma);
    lm.lang = 'grc';
    sum.append(lm, el('span', 'n', ` — ${plural(entry.t.length, 'token', 'tokens')}`));
    d.appendChild(sum);
    d.addEventListener('toggle', () => { if (d.open && !d.dataset.built) fillLemma(d, entry); });
    return d;
  }

  /** @param {HTMLDetailsElement} d @param {LemmaEntry} entry @param {string} [wantUrn] token URN that must be listed */
  function fillLemma(d, entry, wantUrn) {
    d.dataset.built = '1';
    const forms = lemmaForms(entry);
    const f = el('p', 'forms');
    f.lang = 'grc';
    f.textContent = `Forms: ${forms.slice(0, 8).map(x => `${x.form} ${x.count}`).join(' · ')}${forms.length > 8 ? ` · and ${forms.length - 8} more` : ''}`;
    d.appendChild(f);
    const order = orderOccurrences(/** @type {LemmaData} */ (lemmata), entry, versionOrder());
    const rows = el('div', 'rows');
    d.appendChild(rows);
    let shown = 0;
    const more = el('button', 'btn more');
    more.type = 'button';
    const step = upTo => {
      const end = Math.min(order.length, upTo ?? shown + LIMIT);
      for (; shown < end; shown++) rows.appendChild(lRow(entry, order[shown]));
      more.hidden = shown >= order.length;
      more.textContent = `Show more (${order.length - shown} left)`;
    };
    more.addEventListener('click', () => step());
    d.appendChild(more);
    let at = -1;
    if (wantUrn) at = order.findIndex(i => occurrenceOf(/** @type {LemmaData} */ (lemmata), entry, i).tokenUrn === wantUrn);
    step(at >= 0 ? Math.max(LIMIT, at + 1) : undefined);
  }

  /** Passage text parts of an occurrence (normalized: the text that was lemmatized). */
  const partsOf = occ => (occ.key ? passageText(textIndex, occ.key, 'normalized').parts : []);

  function lRow(entry, i) {
    const occ = occurrenceOf(/** @type {LemmaData} */ (lemmata), entry, i);
    const b = pvRowEl();
    b.dataset.lemma = entry.lemma;
    b.dataset.token = occ.tokenUrn;
    b.dataset.i = String(i);
    if (sel && sel.occ.tokenUrn === occ.tokenUrn) b.classList.add('on');
    const t = el('span', 'tok', occ.token);
    t.lang = 'grc';
    b.appendChild(t);
    if (occ.key) { const r = pvRefEl('ref', occ.key, refOf(occ.key)); if (occ.n) r.append(` · token ${occ.n}`); b.appendChild(r); }
    else b.appendChild(el('span', 'ref', occ.tokenUrn));
    const pages = occ.key ? surfacesOf.get(occ.key) : null;
    const where = occ.key
      ? `${versionLabels.get(occ.version) ?? occ.version} · ${pages ? (pageLabels.get(pages[0]) ?? pages[0]) : 'no page in the DSE records'}`
      : 'passage not recognised';
    b.appendChild(el('span', 'pg', `${where}${occ.pos ? ` · ${occ.pos}` : ''}`));
    const parts = partsOf(occ);
    if (!parts.length) {
      b.appendChild(el('span', 'pg', 'passage text not in this release'));
    } else {
      const loc = locateToken(parts, occ.token, occ.n, occ.part);
      const h = loc.hits[0];
      if (h) {
        const text = parts[h.part].text;
        const s = el('span', 'snip');
        s.lang = 'grc';
        s.appendChild(document.createTextNode(text.slice(Math.max(0, h.start - 36), h.start)));
        s.appendChild(el('mark', 'hit', text.slice(h.start, h.end)));
        s.appendChild(document.createTextNode(text.slice(h.end, h.end + 36)));
        b.appendChild(s);
      }
    }
    return b;
  }

  // --- the page of a token ---------------------------------------------------------------------------

  function lAppendMarked(parent, text, ranges, title) {
    let at = 0;
    for (const r of [...ranges].sort((a, b) => a.start - b.start)) {
      if (r.start > at) parent.appendChild(document.createTextNode(text.slice(at, r.start)));
      const m = el('mark', 'hit', text.slice(r.start, r.end));
      m.title = title;
      parent.appendChild(m);
      at = r.end;
    }
    if (at < text.length) parent.appendChild(document.createTextNode(text.slice(at)));
  }

  function lFillText(box, pk) {
    box.lang = 'grc';
    const parts = passageText(textIndex, pk, 'normalized').parts;
    if (!parts.length) { box.appendChild(el('span', 'hint', '(text not available in this release)')); return; }
    const here = sel && pk === sel.occ.key ? sel : null;
    parts.forEach((p, i) => {
      const ranges = here ? here.loc.hits.filter(h => h.part === i) : [];
      const title = here ? `${here.occ.lemma}${here.occ.pos ? ` · ${here.occ.pos}` : ''}` : '';
      if (parts.length === 1 && !p.part) { lAppendMarked(box, p.text, ranges, title); return; }
      if (i) box.appendChild(document.createTextNode(' '));
      const holder = el('span', p.part === 'lemma' ? 'lemma' : '');
      lAppendMarked(holder, p.text, ranges, title);
      box.appendChild(holder);
    });
  }

  function showToken(entry, i) {
    const occ = occurrenceOf(/** @type {LemmaData} */ (lemmata), entry, i);
    for (const r of $('passages').querySelectorAll('.row')) r.classList.toggle('on', r.dataset.token === occ.tokenUrn);
    const page = $('page');
    if (!occ.key) {
      page.replaceChildren(el('p', 'warnnote', `The token URN ${occ.tokenUrn} does not name a passage this app can read.`));
      sel = null;
      return;
    }
    const loc = locateToken(partsOf(occ), occ.token, occ.n, occ.part);
    sel = { entry, occ, loc };
    pageView.show(page, occ.key, { textKind: () => 'normalized', fillText: lFillText, isHit: pk => pk === occ.key, hitLabel: `“${occ.token}”`, hitNoun: 'token' });
    if (!partsOf(occ).length) page.prepend(el('p', 'warnnote', `The passage ${occ.passageUrn} is not in the loaded release. Is it the release the lemmatization was made from?`));
    else if (loc.how === 'none') page.prepend(el('p', 'warnnote', `The token “${occ.token}” was not found in the normalized text of this passage, so nothing is marked.`));
    else if (loc.how === 'nearest') page.prepend(el('p', 'warnnote', `“${occ.token}” occurs more than once in this passage and its token number (${occ.n}) does not fit the text exactly, so the nearest one is marked.`));
    else if (loc.how === 'string' && loc.hits.length > 1) page.prepend(el('p', 'warnnote', `Every “${occ.token}” in the passage is marked.`));
  }

  // --- navigation (location hash) -----------------------------------------------------------------------

  function lGo(how) {
    if (how === 'none') return;
    const hash = query ? formatLemmaHash({ q: typed, lemma: sel?.occ.lemma ?? openLemma(), token: sel?.occ.tokenUrn }) + msParam() : '';
    ownHash = hash || '#';
    if (how === 'replace') history.replaceState(null, '', hash || location.pathname + location.search);
    else if (hash) location.hash = hash;
    else history.pushState(null, '', location.pathname + location.search);
  }

  /** The first open lemma, if exactly one is open. */
  function openLemma() {
    const open = [...$('passages').querySelectorAll('details.lem[open]')];
    return open.length === 1 ? /** @type {HTMLElement} */ (open[0]).dataset.lemma ?? '' : '';
  }

  function lRoute() {
    const w = parseLemmaHash(location.hash);
    if (!w) { if (query) { $('q').value = ''; lSearch('none'); } return; }
    $('q').value = w.q;
    routeMs();
    lSearch('none');
    if (!w.lemma) return;
    const at = found.findIndex(e => e.lemma === w.lemma);
    if (at < 0) return;
    const list = /** @type {HTMLElement} */ ($('passages').querySelector('.lemlist'));
    if (at >= shownLemmata) addLemmata(list, /** @type {HTMLElement} */ ($('passages').querySelector('.more')), at + 1);
    const d = /** @type {HTMLDetailsElement} */ ([...list.children][at]);
    if (!d.dataset.built) fillLemma(d, found[at], w.token);   // (before opening: opening would list the first tokens only)
    d.open = true;
    if (w.token) {
      const row = [...d.querySelectorAll('.row')].find(r => /** @type {HTMLElement} */ (r).dataset.token === w.token);
      if (row) { showToken(found[at], Number(/** @type {HTMLElement} */ (row).dataset.i)); row.scrollIntoView({ block: 'nearest' }); }
    }
  }

  // --- wiring --------------------------------------------------------------------------------------------

  $('controls').addEventListener('submit', e => { e.preventDefault(); search('push'); });
  $('q').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => search('replace'), DEBOUNCE); });
  for (const r of document.querySelectorAll('input[name=by]')) {
    r.addEventListener('change', () => {
      applyMode();
      clearResults();
      setAbout(HINTS[mode()].about);
      if ($('q').value.trim()) search('push'); else go('push');
    });
  }
  $('ms').addEventListener('change', () => { if (isReady() && $('q').value.trim()) search('push'); });
  for (const r of document.querySelectorAll('input[name=scope]')) r.addEventListener('change', () => { if (stringReady) sSearch('push'); });
  for (const r of document.querySelectorAll('input[name=text]')) {
    r.addEventListener('change', () => {
      if (!stringReady || mode() !== 'string') return;
      const keep = selPassage;
      sSearch('replace');
      if (keep && results.includes(keep)) { selPassage = keep; sRenderList(); showPassage(keep); sGo('replace'); }
    });
  }
  $('passages').addEventListener('click', e => {
    const row = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (e.target).closest('.row'));
    if (!row || /** @type {HTMLElement} */ (e.target).closest('a.plink')) return;   // a passage link is the link's own click
    if (mode() === 'string') { showPassage(row.dataset.passage); sGo('push'); return; }
    const entry = found.find(x => x.lemma === row.dataset.lemma);
    if (!entry) return;
    showToken(entry, Number(row.dataset.i));
    lGo('push');
  });
  window.addEventListener('hashchange', () => {
    const h = location.hash || '#';
    if (ownHash === h) { ownHash = null; return; }
    ownHash = null;
    if (prepared) { routed = false; tryRoute(); if (!new URLSearchParams(location.hash.replace(/^#/, '')).get('q') && query) { $('q').value = ''; clearResults(); } }
  });
  $('file').addEventListener('change', e => { for (const f of /** @type {HTMLInputElement} */ (e.target).files ?? []) loadFile(f); });
  window.addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('dragging'); });
  window.addEventListener('dragleave', () => document.body.classList.remove('dragging'));
  window.addEventListener('drop', e => {
    e.preventDefault(); document.body.classList.remove('dragging');
    for (const f of e.dataTransfer?.files ?? []) loadFile(f);
  });

  applyMode();
  loadReleaseNet();
  loadLemmataNet();
  loadMetaNet();
})();
