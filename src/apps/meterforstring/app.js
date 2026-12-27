// Browser UI for the meter-for-string app: enter a Greek string (no diacritics needed) and see the lines of the Iliad that contain
// it, each as the template of a hexameter with the word that has the string written in at its metrical position.  Choose a line
// to see its page, as in the string search.  Uses the shared sources inlined ahead of this file.
//
// Location hash: `#q=<string>[&p=<passage>]` (the same as the string search's, which also has `s` and `t`).
(function () {
  const $ = id => document.getElementById(id);
  const LIMIT = 60;                // passages listed at once, per text
  const DEBOUNCE = 250;
  const EXPAND_LIMIT = 30;         // "Expand all" opens this many at most

  /** @type {any} */ let release = null;
  /** @type {Map<string, any>} */ let textIndex = new Map();
  /** @type {Map<string, string>} */ let versionLabels = new Map();
  /** @type {Map<string, string>} */ let pageLabels = new Map();
  /** @type {Map<string, string[]>} */ let surfacesOf = new Map();
  /** @type {any} */ let pageView = null;
  /** @type {SearchIndex | null} */ let searchIx = null;
  /** The accepted scansion records by passage. @type {Map<string, Record<string, string>[]>} */ let scanIdx = new Map();
  /** The versions of the Iliad (manuscripts) that have at least one accepted scansion: the only ones searched. @type {Set<string>} */ let scannedVersions = new Set();
  let query = '';                  // the folded query of the results on show
  let typed = '';                  // as the user typed it
  let results = [];
  let selPassage = '';
  let ownHash = null;
  let timer = 0;

  const plural = (n, one, many) => `${n.toLocaleString('en')} ${n === 1 ? one : many}`;
  const textKind = () => 'normalized';      // the text that was scanned
  const scope = () => 'iliad';
  const setStatus = msg => { $('status').textContent = msg; };
  const searchIndex = () => searchIx ?? (searchIx = buildSearchIndex(textIndex, textKind()));

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  // --- loading -------------------------------------------------------------------

  function start(rel) {
    release = rel;
    setStatus('Reading the texts…');
    setTimeout(() => {
      textIndex = buildTextIndex(rel);
      versionLabels = new Map(rel.ctsCatalog().map(c => [c.urn, `${c.workTitle} — ${c.versionLabel}`]));
      const ip = indexPages(rel);
      surfacesOf = ip.surfacesOf;
      pageLabels = new Map();
      for (const c of codices(rel)) for (const p of c.pages) pageLabels.set(p.urn, `${c.label}, ${p.short}`);
      pageView = createPageView({ release: rel, textIndex, versionLabels, pageLabels, surfacesOf, passagesOn: ip.passagesOn });
      searchIx = null;
      scanIdx = scansionRecords(rel);
      scannedVersions = new Set([...scanIdx.keys()].map(k => versionOf(k)));
      searchIndex();
      // the menu of manuscripts: those with at least one scanned line of the Iliad, the Venetus A to start with
      const menu = $('ms');
      menu.textContent = '';
      const vs = [...scannedVersions].sort((x, y) => (versionLabels.get(x) ?? x).localeCompare(versionLabels.get(y) ?? y));
      for (const v of vs) menu.appendChild(new Option((versionLabels.get(v) ?? v).replace(/^.*? — /, ''), v));
      const venetusA = vs.find(v => /Venetus A\b/.test(versionLabels.get(v) ?? '')) ?? vs[0];
      if (venetusA) menu.value = venetusA;
      setStatus(vs.length
        ? `${rel.library.name}: ${plural(vs.length, 'manuscript', 'manuscripts')} with scanned lines of the Iliad`
        : `${rel.library.name}: this release has no scansions of the Iliad, so there is nothing to search`);
      for (const e of [$('q'), $('go'), menu]) e.disabled = vs.length === 0 && e === menu ? true : false;
      $('drop').hidden = true;
      route();
      if (!query) $('q').focus();
    }, 0);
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

  // --- marking ---------------------------------------------------------------------

  /** Append a text to an element with the matches of the query marked. */
  function appendMarked(parent, text) {
    let at = 0;
    for (const m of findMatches(text, query)) {
      if (m.start > at) parent.appendChild(document.createTextNode(text.slice(at, m.start)));
      parent.appendChild(el('mark', 'hit', text.slice(m.start, m.end)));
      at = m.end;
    }
    if (at < text.length) parent.appendChild(document.createTextNode(text.slice(at)));
  }

  /**
   * An Iliad line that has an accepted scansion of its text, as scansion.html shows it (the metrical value of each syllable above its text), the
   * syllables of the words that match marked.  False if the line has none.
   */
  function fillScanned(box, pk) {
    const m = /^(urn:cts:[^:]+:[^:]+:)(.*)$/.exec(pk);
    const version = m && ctsVersionOf(m[1]);
    if (!m || !version || sectionOf(pk) !== 'iliad') return false;
    const texts = textsOfVersion(textIndex, version);
    const x = texts.find(t => t.kind === textKind()) ?? texts[0];
    const t = x && textIndex.get(x.urn);
    const i = t ? t.pos.get(m[2]) : undefined;
    if (!t || i === undefined) return false;
    const raw = (t.raw || t.texts)[i];
    const ok = (scanIdx.get(version + m[2]) || []).filter(r => recordScansText(r, raw));
    const matches = findMatches(raw, query);
    let done = false;
    for (const r of ok) {
      const reading = recordReading(r);
      const line = renderScannedLine(reading, { showCaesura: $('show-caes').checked });
      const hit = matchedSyllables(raw, reading, matches);
      if (!hit) continue;
      [...line.querySelectorAll('.sc-syl')].forEach((s, k) => { if (hit.has(k)) s.classList.add('hit'); });
      const w = el('div');
      w.appendChild(line);
      box.appendChild(w);
      done = true;
    }
    if (done) box.classList.add('scanned');
    return done;
  }

  /** The text of a passage in a container, matches marked; a scholion's lemma and comment in their own parts. */
  function fillText(box, pk) {
    box.lang = 'grc';
    if (fillScanned(box, pk)) return;
    const entry = searchIndex().byKey.get(pk);
    const parts = entry ? entry.parts : passageText(textIndex, pk, textKind()).parts;
    if (!parts.length) { box.appendChild(el('span', 'hint', '(text not available in this release)')); return; }
    parts.forEach((p, i) => {
      if (parts.length === 1 && !p.part) { appendMarked(box, p.text); return; }
      if (i) box.appendChild(document.createTextNode(' '));
      const holder = el('span', p.part === 'lemma' ? 'lemma' : '');
      appendMarked(holder, p.text);
      box.appendChild(holder);
    });
  }

  const isHit = pk => entryMatches(searchIndex().byKey.get(pk), query);

  // --- searching ---------------------------------------------------------------------

  const ABOUT = $('about').textContent;
  function setAbout(msg) { $('about').textContent = msg; }

  /** Run the search in the form; `how`: 'push' to add a history entry, 'replace' to replace it, 'none' for none (the hash is already right). */
  function search(how) {
    clearTimeout(timer);
    typed = $('q').value.trim();
    query = parseQuery(typed);
    selPassage = '';
    if (query.length < MIN_QUERY) {
      results = [];
      query = '';
      $('passages').replaceChildren(el('p', 'hint', 'Enter a string to search for.'));
      $('page').replaceChildren(el('p', 'hint', 'Choose a passage to see its page.'));
      setAbout(typed ? 'Type at least two letters.' : ABOUT);
      go(how);
      return;
    }
    results = searchPassages(searchIndex(), query, scope()).filter(pk => versionOf(pk) === $('ms').value);
    meterCache = new Map();
    groups = slotGroups();
    const placed = groups.filter(g => g.label);
    setAbout(results.length
      ? `${plural(results.length, 'line', 'lines')} of the Iliad contain “${typed}”, at ${plural(placed.length, 'different metrical position', 'different metrical positions')}${groups.length > placed.length ? ', and some with no usable scansion' : ''}.`
      : `No line of the Iliad contains “${typed}”.`);
    renderList();
    $('page').replaceChildren(el('p', 'hint', results.length ? 'Choose a passage to see its page.' : ''));
    go(how);
  }

  /** @type {{label: string, items: {pk: string, token: string}[]}[]} */ let groups = [];
  /** The meter of a line for a token, by passage and token (made once per search). @type {Map<string, ReturnType<typeof meterOf>>} */ let meterCache = new Map();

  /** The numbers in a metrical range (`4.2–5.3`), for ordering: foot and syllable of each slot named. */
  const slotNumbers = label => (label.match(/\d+/g) ?? []).map(Number);
  const compareLabels = (a, b) => {
    const x = slotNumbers(a), y = slotNumbers(b);
    for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? -1) !== (y[i] ?? -1)) return (x[i] ?? -1) - (y[i] ?? -1);
    return a < b ? -1 : a > b ? 1 : 0;
  };

  /**
   * Matching lines grouped by the metrical range of the matching word (`4.2–5.3`), whatever the form: in metrical order, the lines with no usable scansion
   * (label '') last.  A line with matching words at different positions is listed under each.
   */
  function slotGroups() {
    const ordered = groupByVersion(textIndex, results, [...versionLabels.keys()]).flatMap(g => g.list);
    const ix = searchIndex();
    /** @type {Map<string, {pk: string, token: string}[]>} */ const by = new Map();
    for (const pk of ordered) {
      const entry = ix.byKey.get(pk);
      if (!entry) continue;
      const seen = new Set();
      for (const p of entry.parts) for (const t of tokenMatches(p.text, query)) {
        if (seen.has(t.token)) continue;
        seen.add(t.token);
        const label = meterOf(pk, t.token).meter?.label ?? '';
        const list = by.get(label);
        if (list) list.push({ pk, token: t.token }); else by.set(label, [{ pk, token: t.token }]);
      }
    }
    return [...by].map(([label, items]) => ({ label, items })).sort((a, b) => (a.label === '') - (b.label === '') || compareLabels(a.label, b.label));
  }

  /** Matching passages grouped by metrical range, as folding blocks (closed, but for the one with the chosen passage, or the only one). */
  function renderList() {
    const box = $('passages');
    box.textContent = '';
    if (!results.length) { box.appendChild(el('p', 'hint', 'No matches. Try fewer letters.')); return; }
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
      if (groups.length === 1 || (selPassage && g.items.some(i => i.pk === selPassage))) { fillToken(d, g); d.open = true; }
    }
  }

  /** A folding block for one metrical range; its passages are listed when it is first opened. */
  function tokenBlock(g) {
    const d = /** @type {HTMLDetailsElement} */ (el('details', 'tok'));
    d.dataset.label = g.label;
    const sum = el('summary');
    sum.append(el('span', 'lm', g.label || 'No metrical position'), el('span', 'n', ` (${g.items.length.toLocaleString('en')})`));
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
      const end = Math.min(g.items.length, upTo ?? shown + LIMIT);
      for (; shown < end; shown++) rows.appendChild(rowFor(g.items[shown].pk, ix, g.items[shown].token));
      more.hidden = shown >= g.items.length;
      more.textContent = `Show more (${g.items.length - shown} left)`;
    };
    more.addEventListener('click', () => step());
    d.appendChild(more);
    const at = selPassage ? g.items.findIndex(i => i.pk === selPassage) : -1;     // the chosen passage must be listed, however far down
    step(at >= 0 ? Math.max(LIMIT, at + 1) : undefined);
  }

  /**
   * The meter of a line for the words of `token` that match the query (all the matches if no token): the display, or why there is none.
   * @returns {{meter: ReturnType<typeof meterForMatches>, reason: string}}
   */
  function meterOf(pk, token) {
    const ck = `${pk}|${token ?? ''}`;
    let m = meterCache.get(ck);
    if (!m) meterCache.set(ck, m = computeMeter(pk, token));
    return m;
  }

  function computeMeter(pk, token) {
    const m = /^(urn:cts:[^:]+:[^:]+:)(.*)$/.exec(pk);
    const version = m && ctsVersionOf(m[1]);
    if (!m || !version) return { meter: null, reason: '' };
    const texts = textsOfVersion(textIndex, version);
    const x = texts.find(t => t.kind === textKind()) ?? texts[0];
    const t = x && textIndex.get(x.urn);
    const i = t ? t.pos.get(m[2]) : undefined;
    if (!t || i === undefined) return { meter: null, reason: 'no text' };
    const raw = (t.raw || t.texts)[i];
    const records = scanIdx.get(version + m[2]) || [];
    if (!scanIdx.size) return { meter: null, reason: 'This release has no metrical data.' };
    if (!records.length) return { meter: null, reason: 'No accepted scansion for this line.' };
    const ok = records.filter(r => recordScansText(r, raw));
    if (!ok.length) return { meter: null, reason: 'The accepted scansion is of a different text.' };
    const matches = tokenMatches(raw, query).filter(y => !token || y.token === token);
    for (const r of ok) {
      const meter = meterForMatches(raw, recordReading(r), matches);
      if (meter) return { meter, reason: '' };
    }
    return { meter: null, reason: 'The scansion does not agree with the text of this line.' };
  }

  function rowFor(pk, ix, token) {
    const b = pvRowEl();
    b.dataset.passage = pk;
    if (pk === selPassage) b.classList.add('on');
    const mt = meterOf(pk, token);
    let ref;
    if (mt.meter && mt.meter.label) {
      // the metrical range of the match, in bold, then the passage in parentheses
      ref = el('span', 'ref');
      ref.append(el('strong', 'slots', mt.meter.label), ' (', pvPassageLink(pk, refOf(pk)), ')');
    } else ref = pvRefEl('ref', pk, refOf(pk));
    b.appendChild(ref);
    const pages = surfacesOf.get(pk);
    b.appendChild(el('span', 'pg', `${versionLabels.get(versionOf(pk)) ?? versionOf(pk)} · ${pages ? (pageLabels.get(pages[0]) ?? pages[0]) : 'no page in the DSE records'}`));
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
      // no usable scansion: the words of the line around the match, as in the string search, and why there is no meter
      const sn = snippet(ix.byKey.get(pk), query, 36, token);
      if (sn) {
        const s = el('span', 'snip');
        s.lang = 'grc';
        s.appendChild(document.createTextNode(sn.before));
        s.appendChild(el('mark', 'hit', sn.hit));
        s.appendChild(document.createTextNode(sn.after));
        b.appendChild(s);
      }
      b.appendChild(el('span', 'nometer', mt.reason));
    }
    return b;
  }

  function showPassage(pk) {
    selPassage = pk;
    for (const r of $('passages').querySelectorAll('.row')) r.classList.toggle('on', r.dataset.passage === pk);
    pageView.show($('page'), pk, { textKind, fillText, isHit, hitLabel: `“${typed}”`, hitNoun: 'match' });
  }

  // --- navigation (location hash) --------------------------------------------------------

  function go(how) {
    if (how === 'none') return;
    const hash = query ? `${formatSearchHash({ q: typed, scope: scope(), kind: textKind(), passage: selPassage })}&m=${encodeURIComponent($('ms').value)}` : '';
    ownHash = hash || '#';
    if (how === 'replace') history.replaceState(null, '', hash || location.pathname + location.search);
    else if (hash) location.hash = hash;
    else history.pushState(null, '', location.pathname + location.search);
  }

  function route() {
    const w = parseSearchHash(location.hash);
    if (!w) { if (query) { $('q').value = ''; search('none'); } return; }
    $('q').value = w.q;
    const m = new URLSearchParams(location.hash.replace(/^#/, '')).get('m');
    if (m && [...$('ms').options].some(o => o.value === m)) $('ms').value = m;
    search('none');
    if (w.passage && results.includes(w.passage)) {
      selPassage = w.passage;
      renderList();
      showPassage(w.passage);
    }
  }

  // --- wiring ------------------------------------------------------------------------------

  $('ms').addEventListener('change', () => { if (release) search('push'); });
  $('controls').addEventListener('submit', e => { e.preventDefault(); search('push'); });
  $('q').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => search('replace'), DEBOUNCE); });
  $('show-caes').addEventListener('change', () => { if (selPassage) showPassage(selPassage); });
  $('passages').addEventListener('click', e => {
    const row = e.target.closest('.row');
    if (!row || e.target.closest('a.plink')) return;   // a passage link is the link's own click
    showPassage(row.dataset.passage);
    go('push');
  });
  window.addEventListener('hashchange', () => {
    const h = location.hash || '#';
    if (ownHash === h) { ownHash = null; return; }
    ownHash = null;
    if (release) route();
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
