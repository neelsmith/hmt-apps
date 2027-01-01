// Browser UI for the meter-for-lemma app: search the lemmata of the lemmatization data set as in the lemmatized search; each matching lemma
// folds open to the metrical positions of its tokens in the Iliad of one manuscript (`4.2–5.3`, whatever the form, as in meterforstring.html),
// and each position folds open to its lines, each shown as in meterforstring.html (the template of a hexameter with the word written in at
// its metrical position).  The right-hand column starts with a (foldable) bar chart of the positions of the lemma last opened, and below it
// is the page of a chosen line, as scansion.html shows it, with the syllables of the chosen token shaded.  Uses the shared sources inlined ahead of this file.
//
// Location hash: `#q=<string>[&l=<lemma>][&f=<metrical range>][&o=<token URN without urn:cts:>]&m=<manuscript version URN>`.
(function () {
  const $ = id => document.getElementById(id);
  const LIMIT = 60;                // tokens listed at once under a lemma
  const LEMMA_LIMIT = 200;         // lemmata listed at once
  const EXPAND_LIMIT = 30;         // "Expand all" opens this many at most
  const DEBOUNCE = 250;

  /** @type {any} */ let release = null;
  /** @type {LemmaData | null} */ let lemmata = null;
  /** @type {LemmataRelease[] | null} */ let meta = null;
  /** @type {Map<string, any>} */ let textIndex = new Map();
  /** @type {Map<string, string>} */ let versionLabels = new Map();
  /** @type {Map<string, string>} */ let pageLabels = new Map();
  /** @type {Map<string, string[]>} */ let surfacesOf = new Map();
  /** @type {any} */ let pageView = null;
  let ready = false;
  let query = '', typed = '';
  /** @type {LemmaEntry[]} */ let found = [];
  let shownLemmata = 0;
  /** @type {{entry: LemmaEntry, occ: Occurrence, loc: any} | null} */ let sel = null;
  /** The accepted scansion records by passage. @type {Map<string, Record<string, string>[]>} */ let scanIdx = new Map();
  /** Indexes in `lemmata.versions` of the Iliad of the chosen manuscript. @type {Set<number>} */ let msIx = new Set();
  /** The tokens of each lemma found that lie in the chosen manuscript. @type {Map<LemmaEntry, number[]>} */ let inMs = new Map();
  let ownHash = null;
  /** The lemma whose metrical positions are charted. @type {LemmaEntry | null} */ let chartEntry = null;
  /** The metrical groups of each lemma found, made when first needed. @type {Map<LemmaEntry, {label: string, indexes: number[]}[]>} */ let groupCache = new Map();
  const SVG = 'http://www.w3.org/2000/svg';
  let timer = 0;

  const plural = (n, one, many) => `${n.toLocaleString('en')} ${n === 1 ? one : many}`;
  const mb = n => `${(n / 1048576).toFixed(n < 10485760 ? 1 : 0)} MB`;
  const setStatus = msg => { $('status').textContent = msg; };
  const versionOrder = () => [...versionLabels.keys()];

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
    maybeReady();
  }

  function setLemmata(d) {
    lemmata = d;
    finished('ld-lemmata', `Lemmatization data: ${d.lexical.toLocaleString('en')} lexical tokens of ${plural(d.list.length, 'lemma', 'lemmata')}`);
    showVersionInfo();
    maybeReady();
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

  /** Both the release and the lemmatization are in: build what the page view needs and enable the search. */
  /** The version indexes of the chosen manuscript's Iliad. */
  function setMs() { msIx = iliadVersionIndexes(/** @type {LemmaData} */ (lemmata), $('ms').value); }

  function maybeReady() {
    if (ready || !release || !lemmata) return;
    ready = true;
    setStatus('Preparing…');
    setTimeout(() => {
      textIndex = buildTextIndex(release);
      versionLabels = new Map(release.ctsCatalog().map(c => [c.urn, `${c.workTitle} — ${c.versionLabel}`]));
      const ip = indexPages(release);
      surfacesOf = ip.surfacesOf;
      for (const c of codices(release)) for (const p of c.pages) pageLabels.set(p.urn, `${c.label}, ${p.short}`);
      pageView = createPageView({ release, textIndex, versionLabels, pageLabels, surfacesOf, passagesOn: ip.passagesOn });
      scanIdx = scansionRecords(release);
      // the menu of manuscripts: those with at least one scanned line of the Iliad, the Venetus A to start with
      const menu = $('ms');
      menu.textContent = '';
      const vs = [...new Set([...scanIdx.keys()].map(k => versionOf(k)))].sort((x, y) => (versionLabels.get(x) ?? x).localeCompare(versionLabels.get(y) ?? y));
      for (const v of vs) menu.appendChild(new Option((versionLabels.get(v) ?? v).replace(/^.*? — /, ''), v));
      const venetusA = vs.find(v => /Venetus A\b/.test(versionLabels.get(v) ?? '')) ?? vs[0];
      if (venetusA) menu.value = venetusA;
      setMs();
      const bases = new Set(lemmata.versions.map(v => ctsVersionOf(v.replace(/-tokens(?=:$)/, ''))));
      const missing = [...bases].filter(v => v && !versionLabels.has(v));
      const notes = [];
      if (missing.length) notes.push(`The lemmatization covers texts that are not in this release: ${missing.join(', ')}.`);
      if (lemmata.malformed) notes.push(`${plural(lemmata.malformed, 'line', 'lines')} of the lemmatization data could not be read.`);
      if (notes.length) { $('versioninfo').hidden = false; $('versioninfo').classList.add('warn'); $('versioninfo').textContent += ' ' + notes.join(' '); }
      if (vs.length) setStatus(`${release.library.name} · ${plural(lemmata.list.length, 'lemma', 'lemmata')}, ${lemmata.lexical.toLocaleString('en')} tokens`);
      $('loading').hidden = true;
      if (!problems.length) $('drop').hidden = true;
      for (const e of [$('q'), $('go'), menu]) e.disabled = vs.length === 0 && e === menu;
      if (!vs.length) setStatus(`${release.library.name}: this release has no scansions of the Iliad, so there is nothing to show`);
      route();
      if (!query) $('q').focus();
    }, 0);
  }

  // --- the list of lemmata ---------------------------------------------------------------------------

  function setAbout(msg) { $('about').textContent = msg; }
  const HINT = $('about').textContent;

  /** Run the search in the form; `how`: 'push', 'replace' or 'none' (the hash is already right). */
  function search(how) {
    clearTimeout(timer);
    typed = $('q').value.trim();
    query = parseQuery(typed);
    sel = null;
    setMs();
    groupCache = new Map(); chartEntry = null; drawChart();
    $('pagebody').replaceChildren(el('p', 'hint', 'Choose a token to see its page.'));
    if (query.length < MIN_QUERY) {
      query = ''; found = []; inMs = new Map();
      $('passages').replaceChildren(el('p', 'hint', 'Enter a lemma, or part of one, to search for.'));
      setAbout(typed ? 'Type at least two letters.' : HINT);
      go(how);
      return;
    }
    const all = searchLemmata(/** @type {LemmaData} */ (lemmata), query);
    inMs = new Map();
    for (const e of all) { const ix = tokensInVersions(e, msIx); if (ix.length) inMs.set(e, ix); }
    found = all.filter(e => inMs.has(e));
    const tokens = found.reduce((n, e) => n + /** @type {number[]} */ (inMs.get(e)).length, 0);
    setAbout(found.length
      ? `${plural(found.length, 'lemma matches', 'lemmata match')} “${typed}”, with ${plural(tokens, 'token', 'tokens')} in the Iliad of this manuscript. Open a lemma to see the metrical positions of its tokens, and a position to list its lines.`
      : all.length ? `${plural(all.length, 'lemma contains', 'lemmata contain')} “${typed}”, but none has a token in the Iliad of this manuscript.` : `No lemma contains “${typed}”.`);
    shownLemmata = 0;
    renderList();
    go(how);
  }

  function renderList() {
    const box = $('passages');
    box.textContent = '';
    if (!found.length) { box.appendChild(el('p', 'hint', 'No matches. Try fewer letters.')); return; }
    const tools = el('div', 'lemmatools');
    const open = el('button', 'btn', found.length > EXPAND_LIMIT ? `Expand first ${EXPAND_LIMIT}` : 'Expand all');
    const shut = el('button', 'btn', 'Collapse all');
    open.type = shut.type = 'button';
    open.addEventListener('click', () => { for (const d of [...box.querySelectorAll('details.lem')].slice(0, EXPAND_LIMIT)) d.open = true; });
    shut.addEventListener('click', () => { for (const d of box.querySelectorAll('details.lem, details.tok')) d.open = false; });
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

  /** A folding block for one lemma; its forms are listed when it is first opened. */
  function lemmaBlock(entry) {
    const d = /** @type {HTMLDetailsElement} */ (el('details', 'lem'));
    d.dataset.lemma = entry.lemma;
    const sum = el('summary');
    const lm = el('span', 'lm', entry.lemma);
    lm.lang = 'grc';
    const ix = /** @type {number[]} */ (inMs.get(entry));
    sum.append(lm, el('span', 'n', ` — ${plural(ix.length, 'token', 'tokens')}`));
    d.appendChild(sum);
    d.addEventListener('toggle', () => { if (d.open) { fillLemma(d, entry); chartEntry = entry; drawChart(); } });
    return d;
  }

  /** The numbers in a metrical range (`4.2–5.3`), for ordering. */
  const slotNumbers = label => (label.match(/\d+/g) ?? []).map(Number);
  const compareLabels = (a, b) => {
    const x = slotNumbers(a), y = slotNumbers(b);
    for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? -1) !== (y[i] ?? -1)) return (x[i] ?? -1) - (y[i] ?? -1);
    return a < b ? -1 : a > b ? 1 : 0;
  };

  /**
   * The tokens of a lemma in the chosen manuscript grouped by the metrical range of the token (`4.2–5.3`), whatever the form: in metrical
   * order, the tokens with no usable scansion (label '') last.
   * @param {LemmaEntry} entry
   */
  function lemmaGroups(entry) {
    let g = groupCache.get(entry);
    if (g) return g;
    /** @type {Map<string, number[]>} */ const by = new Map();
    for (const i of inMs.get(entry) ?? []) {
      const label = meterOf(occurrenceOf(/** @type {LemmaData} */ (lemmata), entry, i)).meter?.label ?? '';
      const list = by.get(label);
      if (list) list.push(i); else by.set(label, [i]);
    }
    g = [...by].map(([label, indexes]) => ({ label, indexes })).sort((a, b) => (a.label === '') - (b.label === '') || compareLabels(a.label, b.label));
    groupCache.set(entry, g);
    return g;
  }

  const NO_POSITION = 'No metrical position';

  /** The metrical positions of a lemma, each a folding block. @param {string} [wantLabel] a position to open */
  function fillLemma(d, entry, wantLabel) {
    if (d.dataset.built) return;
    d.dataset.built = '1';
    const forms = el('div', 'forms');
    d.appendChild(forms);
    const all = lemmaGroups(entry);
    for (const f of all) {
      const fd = /** @type {HTMLDetailsElement} */ (el('details', 'tok'));
      fd.dataset.label = f.label;
      const sum = el('summary');
      sum.append(el('span', 'lm', f.label || NO_POSITION), el('span', 'n', ` (${f.indexes.length.toLocaleString('en')})`));
      fd.appendChild(sum);
      fd.addEventListener('toggle', () => { if (fd.open) fillForm(fd, entry, f.indexes); });
      forms.appendChild(fd);
      if (all.length === 1 || (wantLabel !== undefined && f.label === wantLabel)) { fillForm(fd, entry, f.indexes); fd.open = true; }
    }
  }

  // --- the bar chart of metrical positions -------------------------------------------------------------

  function svg(tag, attrs, text) {
    const e = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs || {})) e.setAttribute(k, String(v));
    if (text !== undefined) e.textContent = text;
    return e;
  }

  /** The chart of the metrical positions of the lemma last opened: one bar for each, its height the number of tokens there. */
  function drawChart() {
    const box = $('mchart');
    const entry = chartEntry;
    if (!entry) { box.hidden = true; return; }
    box.hidden = false;
    const groups = lemmaGroups(entry);
    const total = groups.reduce((n, g) => n + g.indexes.length, 0);
    const head = $('mchart-head');
    head.textContent = '';
    const lm = el('span', 'lm', entry.lemma);
    lm.lang = 'grc';
    head.append('Metrical positions of ', lm, ` — ${plural(total, 'token', 'tokens')} in ${plural(groups.length, 'position', 'positions')}`);
    const chart = $('mchart-chart');
    chart.textContent = '';
    const step = 40, left = 44, right = 12, top = 20, plot = 150, labelRoom = 80;
    const width = Math.max(chart.clientWidth || 0, left + right + groups.length * step);
    const height = top + plot + labelRoom;
    const ticks = niceTicks(Math.max(...groups.map(g => g.indexes.length)));
    const max = ticks[ticks.length - 1];
    const y = v => top + plot - (v / max) * plot;
    const s = svg('svg', { width, height, viewBox: `0 0 ${width} ${height}` });
    const axis = svg('g', { class: 'axis' });
    for (const t of ticks) {
      axis.appendChild(svg('line', { class: 'grid', x1: left, x2: width - right, y1: y(t), y2: y(t) }));
      axis.appendChild(svg('text', { x: left - 6, y: y(t) + 4, 'text-anchor': 'end' }, t.toLocaleString('en')));
    }
    s.appendChild(axis);
    groups.forEach((gr, i) => {
      const cx = left + step * i + step / 2;
      const name = gr.label || NO_POSITION;
      const g = svg('g', { class: 'barg', tabindex: 0, role: 'button', 'data-label': gr.label, 'aria-label': `${name}: ${plural(gr.indexes.length, 'token', 'tokens')}` });
      g.appendChild(svg('title', {}, `${name}: ${plural(gr.indexes.length, 'token', 'tokens')}; click to list them`));
      const bh = Math.max(1, (gr.indexes.length / max) * plot);
      g.appendChild(svg('rect', { x: cx - step / 2, y: top, width: step, height: plot + 4, fill: 'transparent' }));
      g.appendChild(svg('rect', { class: 'bar', x: cx - step * 0.35, y: top + plot - bh, width: step * 0.7, height: bh, rx: 2 }));
      g.appendChild(svg('text', { class: 'val', x: cx, y: top + plot - bh - 4, 'text-anchor': 'middle' }, String(gr.indexes.length)));
      g.appendChild(svg('text', { class: 'tick', x: cx + 4, y: top + plot + 12, 'text-anchor': 'end', transform: `rotate(-45 ${cx + 4} ${top + plot + 12})` }, name));
      s.appendChild(g);
    });
    s.appendChild(svg('line', { class: 'grid', x1: left, x2: width - right, y1: y(0), y2: y(0), stroke: 'var(--muted)' }));
    chart.appendChild(s);
  }

  /** Open a metrical position of a lemma in the left-hand column and bring it into view. */
  function openGroup(entry, label) {
    const list = $('passages').querySelector('.lemlist');
    const at = found.indexOf(entry);
    if (!list || at < 0) return;
    if (at >= shownLemmata) addLemmata(/** @type {HTMLElement} */ (list), /** @type {HTMLElement} */ ($('passages').querySelector('.more')), at + 1);
    const d = /** @type {HTMLDetailsElement} */ ([...list.children][at]);
    fillLemma(d, entry, label);
    d.open = true;
    const fd = /** @type {HTMLDetailsElement | undefined} */ ([...d.querySelectorAll('details.tok')].find(x => /** @type {HTMLElement} */ (x).dataset.label === label));
    if (!fd) return;
    fd.open = true;
    fd.scrollIntoView({ block: 'nearest' });
  }

  /** @param {HTMLDetailsElement} d @param {LemmaEntry} entry @param {number[]} indexes @param {string} [wantUrn] token URN that must be listed */
  function fillForm(d, entry, indexes, wantUrn) {
    if (d.dataset.built) return;
    d.dataset.built = '1';
    const rows = el('div', 'rows');
    d.appendChild(rows);
    let shown = 0;
    const more = el('button', 'btn more');
    more.type = 'button';
    const step = upTo => {
      const end = Math.min(indexes.length, upTo ?? shown + LIMIT);
      for (; shown < end; shown++) rows.appendChild(rowFor(entry, indexes[shown]));
      more.hidden = shown >= indexes.length;
      more.textContent = `Show more (${indexes.length - shown} left)`;
    };
    more.addEventListener('click', () => step());
    d.appendChild(more);
    let at = -1;
    if (wantUrn) at = indexes.findIndex(i => occurrenceOf(/** @type {LemmaData} */ (lemmata), entry, i).tokenUrn === wantUrn);
    step(at >= 0 ? Math.max(LIMIT, at + 1) : undefined);
  }

  /** The text of the Iliad line of an occurrence in the release, and the version it is in: `{version, raw}`, or null. */
  function lineOf(pk) {
    const m = /^(urn:cts:[^:]+:[^:]+:)(.*)$/.exec(pk);
    const version = m && ctsVersionOf(m[1]);
    if (!m || !version || sectionOf(pk) !== 'iliad') return null;
    const texts = textsOfVersion(textIndex, version);
    const x = texts.find(t => t.kind === 'normalized') ?? texts[0];
    const t = x && textIndex.get(x.urn);
    const i = t ? t.pos.get(m[2]) : undefined;
    return t && i !== undefined ? { version, ref: m[2], raw: (t.raw || t.texts)[i] } : null;
  }

  /** Where the token of an occurrence is in its line: `{line, hits}`; hits are stretches of the line text. */
  function hitsOf(occ) {
    const line = occ.key ? lineOf(occ.key) : null;
    if (!line) return { line: null, hits: [] };
    const loc = locateToken([{ part: '', text: line.raw }], occ.token, occ.n, occ.part);
    return { line, hits: loc.hits.map(h => ({ start: h.start, end: h.end })), how: loc.how };
  }

  /** The meter of the token of an occurrence in its line: the display, or why there is none. */
  function meterOf(occ) {
    const { line, hits } = hitsOf(occ);
    if (!line) return { meter: null, reason: 'no text' };
    const records = scanIdx.get(line.version + line.ref) || [];
    if (!records.length) return { meter: null, reason: 'No accepted scansion for this line.' };
    const ok = records.filter(r => recordScansText(r, line.raw));
    if (!ok.length) return { meter: null, reason: 'The accepted scansion is of a different text.' };
    if (!hits.length) return { meter: null, reason: 'The token was not found in the text of this line.' };
    for (const r of ok) {
      const meter = meterForMatches(line.raw, recordReading(r), hits);
      if (meter) return { meter, reason: '' };
    }
    return { meter: null, reason: 'The scansion does not agree with the text of this line.' };
  }

  function rowFor(entry, i) {
    const occ = occurrenceOf(/** @type {LemmaData} */ (lemmata), entry, i);
    const pk = /** @type {string} */ (occ.key);
    const b = pvRowEl();
    b.dataset.lemma = entry.lemma;
    b.dataset.token = occ.tokenUrn;
    b.dataset.i = String(i);
    if (sel && sel.occ.tokenUrn === occ.tokenUrn) b.classList.add('on');
    const mt = meterOf(occ);
    let ref;
    if (mt.meter && mt.meter.label) {
      ref = el('span', 'ref');
      ref.append(el('strong', 'slots', mt.meter.label), ' (', pvPassageLink(pk, refOf(pk)), ')');
    } else ref = pvRefEl('ref', pk, refOf(pk));
    b.appendChild(ref);
    const pages = surfacesOf.get(pk);
    b.appendChild(el('span', 'pg', `${versionLabels.get(versionOf(pk)) ?? versionOf(pk)} · ${pages ? (pageLabels.get(pages[0]) ?? pages[0]) : 'no page in the DSE records'}${occ.pos ? ` · ${occ.pos}` : ''}`));
    if (mt.meter) {
      const s = el('span', 'snip meter');
      s.lang = 'grc';
      mt.meter.feet.forEach((pieces, f) => {
        if (f) s.append(feetJoint(mt.meter.feet[f - 1], pieces));
        pieces.forEach((p, k) => {
          if (k) s.append(' ');
          if (p.word) s.appendChild(el('mark', 'hit', p.text)); else s.append(p.text);
        });
      });
      s.title = `${mt.meter.words.join(' ')}: ${mt.meter.text}`;
      b.appendChild(s);
    } else {
      const { line, hits } = hitsOf(occ);
      if (line && hits.length) {
        const s = el('span', 'snip');
        s.lang = 'grc';
        const h = hits[0];
        s.appendChild(document.createTextNode(line.raw.slice(Math.max(0, h.start - 36), h.start)));
        s.appendChild(el('mark', 'hit', line.raw.slice(h.start, h.end)));
        s.appendChild(document.createTextNode(line.raw.slice(h.end, h.end + 36)));
        b.appendChild(s);
      }
      b.appendChild(el('span', 'nometer', mt.reason));
    }
    return b;
  }

  // --- the page of a token ---------------------------------------------------------------------------

  /** The scanned line, as scansion.html shows it, with the syllables of the chosen token shaded. False if the line has no usable scansion. */
  function fillScanned(box, pk) {
    if (!sel || pk !== sel.occ.key) return false;
    const { line, hits } = hitsOf(sel.occ);
    if (!line || !hits.length) return false;
    const ok = (scanIdx.get(line.version + line.ref) || []).filter(r => recordScansText(r, line.raw));
    let done = false;
    for (const r of ok) {
      const reading = recordReading(r);
      const hit = matchedSyllables(line.raw, reading, hits);
      if (!hit) continue;
      const view = renderScannedLine(reading, { showCaesura: $('show-caes').checked });
      [...view.querySelectorAll('.sc-syl')].forEach((s, k) => { if (hit.has(k)) s.classList.add('hit'); });
      const w = el('div');
      w.appendChild(view);
      box.appendChild(w);
      done = true;
    }
    if (done) box.classList.add('scanned');
    return done;
  }

  function appendMarked(parent, text, ranges, title) {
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

  function fillText(box, pk) {
    box.lang = 'grc';
    if (fillScanned(box, pk)) return;
    const parts = passageText(textIndex, pk, 'normalized').parts;
    if (!parts.length) { box.appendChild(el('span', 'hint', '(text not available in this release)')); return; }
    const here = sel && pk === sel.occ.key ? sel : null;
    parts.forEach((p, i) => {
      const ranges = here ? here.loc.hits.filter(h => h.part === i) : [];
      const title = here ? `${here.occ.lemma}${here.occ.pos ? ` · ${here.occ.pos}` : ''}` : '';
      if (parts.length === 1 && !p.part) { appendMarked(box, p.text, ranges, title); return; }
      if (i) box.appendChild(document.createTextNode(' '));
      const holder = el('span', p.part === 'lemma' ? 'lemma' : '');
      appendMarked(holder, p.text, ranges, title);
      box.appendChild(holder);
    });
  }

  /** Occurrences are shown on the page when a row is chosen; only the chosen token is marked. */
  const partsOf = occ => (occ.key ? passageText(textIndex, occ.key, 'normalized').parts : []);

  function showToken(entry, i) {
    const occ = occurrenceOf(/** @type {LemmaData} */ (lemmata), entry, i);
    for (const r of $('passages').querySelectorAll('.row')) r.classList.toggle('on', r.dataset.token === occ.tokenUrn);
    const page = $('pagebody');
    if (!occ.key) {
      page.replaceChildren(el('p', 'warnnote', `The token URN ${occ.tokenUrn} does not name a passage this app can read.`));
      sel = null;
      return;
    }
    const loc = locateToken(partsOf(occ), occ.token, occ.n, occ.part);
    sel = { entry, occ, loc };
    pageView.show(page, occ.key, { textKind: () => 'normalized', fillText, isHit: pk => pk === occ.key, hitLabel: `“${occ.token}”`, hitNoun: 'token' });
    if (!partsOf(occ).length) page.prepend(el('p', 'warnnote', `The passage ${occ.passageUrn} is not in the loaded release. Is it the release the lemmatization was made from?`));
    else if (loc.how === 'none') page.prepend(el('p', 'warnnote', `The token “${occ.token}” was not found in the normalized text of this passage, so nothing is marked.`));
    else if (loc.how === 'nearest') page.prepend(el('p', 'warnnote', `“${occ.token}” occurs more than once in this passage and its token number (${occ.n}) does not fit the text exactly, so the nearest one is marked.`));
  }

  // --- navigation (location hash) -----------------------------------------------------------------------

  function go(how) {
    if (how === 'none') return;
    const open = openForm();
    const hash = query ? formatMeterLemmaHash({ q: typed, lemma: sel?.occ.lemma ?? open.lemma, form: sel ? (lemmaGroups(sel.entry).find(g => g.indexes.includes(Number(/** @type {HTMLElement | null} */ ($('passages').querySelector('.row.on'))?.dataset.i)))?.label ?? '') : open.form, token: sel?.occ.tokenUrn, ms: $('ms').value }) : '';
    ownHash = hash || '#';
    if (how === 'replace') history.replaceState(null, '', hash || location.pathname + location.search);
    else if (hash) location.hash = hash;
    else history.pushState(null, '', location.pathname + location.search);
  }

  /** The open lemma and metrical position, if exactly one lemma is open (and one position in it). */
  function openForm() {
    const open = [...$('passages').querySelectorAll('details.lem[open]')];
    if (open.length !== 1) return { lemma: '', form: '' };
    const lem = /** @type {HTMLElement} */ (open[0]);
    const forms = lem.querySelectorAll('details.tok[open]');
    return { lemma: lem.dataset.lemma ?? '', form: forms.length === 1 ? /** @type {HTMLElement} */ (forms[0]).dataset.label ?? '' : '' };
  }

  function route() {
    const w = parseMeterLemmaHash(location.hash);
    if (!w) { if (query) { $('q').value = ''; search('none'); } return; }
    $('q').value = w.q;
    if (w.ms && [...$('ms').options].some(o => o.value === w.ms)) $('ms').value = w.ms;
    search('none');
    if (!w.lemma) return;
    const at = found.findIndex(e => e.lemma === w.lemma);
    if (at < 0) return;
    const list = /** @type {HTMLElement} */ ($('passages').querySelector('.lemlist'));
    if (at >= shownLemmata) addLemmata(list, /** @type {HTMLElement} */ ($('passages').querySelector('.more')), at + 1);
    const d = /** @type {HTMLDetailsElement} */ ([...list.children][at]);
    // the metrical position of the token, if there is one
    let wantLabel = w.form;
    if (w.token && !wantLabel) {
      const i = (inMs.get(found[at]) ?? []).find(k => occurrenceOf(/** @type {LemmaData} */ (lemmata), found[at], k).tokenUrn === w.token);
      wantLabel = lemmaGroups(found[at]).find(g => i !== undefined && g.indexes.includes(i))?.label ?? '';
    }
    fillLemma(d, found[at], wantLabel);
    d.open = true;
    chartEntry = found[at]; drawChart();
    const fd = [...d.querySelectorAll('details.tok')].find(x => /** @type {HTMLElement} */ (x).dataset.label === wantLabel);
    if (!fd) return;
    if (w.token) {
      delete /** @type {HTMLElement} */ (fd).dataset.built;
      fd.querySelector('.rows')?.remove(); fd.querySelector('.more')?.remove();
      fillForm(/** @type {HTMLDetailsElement} */ (fd), found[at], /** @type {number[]} */ (lemmaGroups(found[at]).find(g => g.label === wantLabel)?.indexes), w.token);
    }
    /** @type {HTMLDetailsElement} */ (fd).open = true;
    if (w.token) {
      const row = [...fd.querySelectorAll('.row')].find(r => /** @type {HTMLElement} */ (r).dataset.token === w.token);
      if (row) { showToken(found[at], Number(/** @type {HTMLElement} */ (row).dataset.i)); row.scrollIntoView({ block: 'nearest' }); }
    }
  }

  // --- wiring --------------------------------------------------------------------------------------------

  $('mchart-chart').addEventListener('click', e => {
    const g = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (e.target).closest('.barg'));
    if (g && chartEntry) openGroup(chartEntry, g.dataset.label ?? '');
  });
  $('mchart-chart').addEventListener('keydown', e => {
    const g = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (e.target).closest?.('.barg'));
    if (!g || !chartEntry) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openGroup(chartEntry, g.dataset.label ?? ''); }
    else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      const bars = [...$('mchart-chart').querySelectorAll('.barg')];
      const n = /** @type {HTMLElement | undefined} */ (bars[bars.indexOf(g) + (e.key === 'ArrowRight' ? 1 : -1)]);
      if (n) { e.preventDefault(); n.focus(); }
    }
  });
  $('mchart').addEventListener('toggle', () => { if (/** @type {HTMLDetailsElement} */ ($('mchart')).open) drawChart(); });
  window.addEventListener('resize', () => { if (chartEntry) drawChart(); });
  $('ms').addEventListener('change', () => { if (ready) search('push'); });
  $('show-caes').addEventListener('change', () => { if (sel) showToken(sel.entry, Number(/** @type {HTMLElement} */ ($('passages').querySelector('.row.on'))?.dataset.i ?? 0)); });
  $('controls').addEventListener('submit', e => { e.preventDefault(); if (ready) search('push'); });
  $('q').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => ready && search('replace'), DEBOUNCE); });
  $('passages').addEventListener('click', e => {
    const row = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (e.target).closest('.row'));
    if (!row || /** @type {HTMLElement} */ (e.target).closest('a.plink')) return;   // a passage link is the link's own click
    const entry = found.find(x => x.lemma === row.dataset.lemma);
    if (!entry) return;
    showToken(entry, Number(row.dataset.i));
    go('push');
  });
  window.addEventListener('hashchange', () => {
    const h = location.hash || '#';
    if (ownHash === h) { ownHash = null; return; }
    ownHash = null;
    if (ready) route();
  });
  $('file').addEventListener('change', e => { for (const f of /** @type {HTMLInputElement} */ (e.target).files ?? []) loadFile(f); });
  window.addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('dragging'); });
  window.addEventListener('dragleave', () => document.body.classList.remove('dragging'));
  window.addEventListener('drop', e => {
    e.preventDefault(); document.body.classList.remove('dragging');
    for (const f of e.dataTransfer?.files ?? []) loadFile(f);
  });

  loadReleaseNet();
  loadLemmataNet();
  loadMetaNet();
})();
