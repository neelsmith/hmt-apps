// Browser UI for the string-for-meter app: enter a metrical position (3.2) or a range (3.2-5.2) and see the words of the scanned lines of the
// Iliad, in one manuscript, that lie there, grouped under the word, as in the string search.  Choose a line to see its page, scanned, with the
// word marked.  Uses the shared sources inlined ahead of this file.
//
// Location hash: `#q=<position or range>[&mode=<begins|ends|follows|precedes>][&m=<version URN>][&sort=count][&p=<passage>]`.
(function () {
  const $ = id => document.getElementById(id);
  const LIMIT = 60;                // passages listed at once, per word
  const DEBOUNCE = 250;
  const EXPAND_LIMIT = 30;         // "Expand all" opens this many at most
  const MODES = ['begins', 'ends', 'follows', 'precedes'];

  /** @type {any} */ let release = null;
  /** @type {Map<string, any>} */ let textIndex = new Map();
  /** @type {Map<string, string>} */ let versionLabels = new Map();
  /** @type {Map<string, string>} */ let pageLabels = new Map();
  /** @type {Map<string, string[]>} */ let surfacesOf = new Map();
  /** @type {any} */ let pageView = null;
  /** The accepted scansion records by passage. @type {Map<string, Record<string, string>[]>} */ let scanIdx = new Map();
  /** The versions of the Iliad (manuscripts) that have at least one accepted scansion. @type {Set<string>} */ let scannedVersions = new Set();
  /** The scanned lines of a version, in text order, made when it is first searched. @type {Map<string, {pk: string, line: ScannedLine}[]>} */ const linesOf = new Map();
  /** @type {{query: SlotQuery, mode: string} | null} */ let current = null;   // the search on show
  /** The tokens that match, by word (folded) and passage; and by passage. @type {Map<string, Map<string, LineToken>>} */ let occ = new Map();
  /** @type {Map<string, LineToken[]>} */ let hitsByKey = new Map();
  let groups = [];                 // {token, form, keys}
  let typed = '';
  let selPassage = '';
  let selGroup = '';               // folded token of the group the chosen passage was chosen under: the word marked on its page
  let ownHash = null;
  let timer = 0;
  let serial = 0;                  // each search has one: a slower one that is overtaken is dropped

  const plural = (n, one, many) => `${n.toLocaleString('en')} ${n === 1 ? one : many}`;
  const textKind = () => 'normalized';      // the text that was scanned
  const mode = () => /** @type {HTMLInputElement} */ (document.querySelector('input[name=mode]:checked')).value;
  const sortOrder = () => /** @type {HTMLSelectElement} */ ($('sort')).value;     // 'alpha' or 'count'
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
    setStatus('Reading the texts…');
    setTimeout(() => {
      textIndex = buildTextIndex(rel);
      versionLabels = new Map(rel.ctsCatalog().map(c => [c.urn, `${c.workTitle} — ${c.versionLabel}`]));
      const ip = indexPages(rel);
      surfacesOf = ip.surfacesOf;
      pageLabels = new Map();
      for (const c of codices(rel)) for (const p of c.pages) pageLabels.set(p.urn, `${c.label}, ${p.short}`);
      pageView = createPageView({ release: rel, textIndex, versionLabels, pageLabels, surfacesOf, passagesOn: ip.passagesOn });
      scanIdx = scansionRecords(rel);
      scannedVersions = new Set([...scanIdx.keys()].map(k => versionOf(k)));
      linesOf.clear();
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
      menu.disabled = vs.length === 0;
      for (const e of [$('q'), $('go')]) e.disabled = vs.length === 0;
      $('drop').hidden = true;
      route();
      if (!current) $('q').focus();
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

  // --- the scanned lines of a manuscript -----------------------------------------------

  /** The scanned lines of a version with the positions of their tokens: made in pieces, so that the page stays alive. */
  function scannedLines(version) {
    const done = linesOf.get(version);
    if (done) return Promise.resolve(done);
    const texts = textsOfVersion(textIndex, version);
    const x = texts.find(t => t.kind === textKind()) ?? texts[0];
    const t = x && textIndex.get(x.urn);
    /** @type {{pk: string, line: ScannedLine}[]} */ const out = [];
    if (!t) { linesOf.set(version, out); return Promise.resolve(out); }
    const refs = hexameterRefs(t.refs);
    return new Promise(resolve => {
      let at = 0;
      const step = () => {
        const end = Math.min(refs.length, at + 400);
        setStatus(`Reading the scansions of ${(versionLabels.get(version) ?? version).replace(/^.*? — /, '')}… ${Math.round(100 * at / refs.length)}%`);
        for (; at < end; at++) {
          const ref = refs[at];
          const records = scanIdx.get(version + ref);
          if (!records) continue;
          const raw = (t.raw || t.texts)[t.pos.get(ref)];
          for (const r of records) {
            if (!recordScansText(r, raw)) continue;
            const line = scannedLine(raw, recordReading(r));
            if (line) { out.push({ pk: version + ref, line }); break; }
          }
        }
        if (at < refs.length) setTimeout(step, 0);
        else { linesOf.set(version, out); setStatus(`${release.library.name}: ${plural(vs(), 'manuscript', 'manuscripts')} with scanned lines of the Iliad`); resolve(out); }
      };
      step();
    });
  }
  const vs = () => scannedVersions.size;

  // --- the page ---------------------------------------------------------------------------

  /** An Iliad line that has an accepted scansion of its text, drawn as scansion.html draws it, with the matching words' syllables marked. */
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
    // only the word the chosen row is for is marked, not every word of the line (or of the page) at that position
    const tok = pk === selPassage ? occ.get(selGroup)?.get(pk) : null;
    const matches = tok ? [{ start: tok.start, end: tok.end }] : [];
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

  /** The text of a passage in a container; a scholion's lemma and comment in their own parts. */
  function fillText(box, pk) {
    box.lang = 'grc';
    if (fillScanned(box, pk)) return;
    const parts = passageText(textIndex, pk, textKind()).parts;
    if (!parts.length) { box.appendChild(el('span', 'hint', '(text not available in this release)')); return; }
    parts.forEach((p, i) => {
      if (parts.length === 1 && !p.part) { box.append(p.text); return; }
      if (i) box.appendChild(document.createTextNode(' '));
      box.appendChild(el('span', p.part === 'lemma' ? 'lemma' : '', p.text));
    });
  }

  const isHit = pk => pk === selPassage;

  // --- searching ---------------------------------------------------------------------

  const ABOUT = $('about').innerHTML;
  function setAbout(msg) { $('about').textContent = msg; }

  /** Run the search in the form; `how`: 'push' to add a history entry, 'replace' to replace it, 'none' for none (the hash is already right). */
  async function search(how) {
    clearTimeout(timer);
    const mine = ++serial;
    typed = $('q').value.trim();
    selPassage = '';
    current = null; groups = []; occ = new Map(); hitsByKey = new Map(); selGroup = '';
    const modeFixed = document.querySelectorAll('input[name=mode]');
    const parsed = parseSlotQuery(typed);
    if (!typed || 'error' in parsed) {
      $('passages').replaceChildren(el('p', 'hint', 'Enter a position to search for.'));
      $('page').replaceChildren(el('p', 'hint', 'Choose a passage to see its page.'));
      if (!typed) $('about').innerHTML = ABOUT; else setAbout(/** @type {any} */ (parsed).error);
      for (const r of modeFixed) r.disabled = false;
      go(how);
      return;
    }
    const q = parsed.query;
    for (const r of modeFixed) r.disabled = q.to !== null;      // a range has no mode
    const version = $('ms').value;
    if (!version) return;
    $('passages').replaceChildren(el('p', 'hint', 'Searching…'));
    const lines = await scannedLines(version);
    if (mine !== serial) return;
    current = { query: q, mode: mode() };
    /** @type {Map<string, {keys: string[], forms: Map<string, number>}>} */ const byToken = new Map();
    for (const { pk, line } of lines) {
      for (const tok of tokensAt(line, q, current.mode)) {
        const key = fold(tok.text);
        let g = byToken.get(key);
        if (!g) byToken.set(key, g = { keys: [], forms: new Map() });
        g.keys.push(pk);
        const f = tok.text.toLowerCase();
        g.forms.set(f, (g.forms.get(f) ?? 0) + 1);
        let o = occ.get(key);
        if (!o) occ.set(key, o = new Map());
        o.set(pk, tok);
        const h = hitsByKey.get(pk);
        if (h) h.push(tok); else hitsByKey.set(pk, [tok]);
      }
    }
    groups = [...byToken].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([token, g]) => ({
      token, keys: g.keys,
      form: [...g.forms].sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1))[0][0],
    }));
    const what = q.to !== null ? `at ${q.from}–${q.to}` : ({ begins: `beginning at ${q.from}`, ends: `ending at ${q.from}`, follows: `following ${q.from}`, precedes: `preceding ${q.from}` })[current.mode];
    setAbout(hitsByKey.size
      ? `${plural(hitsByKey.size, 'line', 'lines')} have a word ${what}, in ${plural(groups.length, 'different word form', 'different word forms')}.`
      : `No word ${what} in the scanned lines of this manuscript.`);
    renderList();
    $('page').replaceChildren(el('p', 'hint', hitsByKey.size ? 'Choose a passage to see its page.' : ''));
    go(how);
  }

  /** Matching passages grouped under their words, as folding blocks (closed, but for the one with the chosen passage, or the only one). */
  function renderList() {
    const box = $('passages');
    box.textContent = '';
    if (!groups.length) { box.appendChild(el('p', 'hint', 'No matches.')); return; }
    const order = sortOrder();
    if (order === 'count') groups = [...groups].sort((x, y) => y.keys.length - x.keys.length || (x.token < y.token ? -1 : x.token > y.token ? 1 : 0));
    else groups = [...groups].sort((x, y) => (x.token < y.token ? -1 : x.token > y.token ? 1 : 0));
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

  /** A folding block for one word; its passages are listed when it is first opened. */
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
    const rows = el('div');
    d.appendChild(rows);
    let shown = 0;
    const more = el('button', 'btn more');
    more.type = 'button';
    const step = upTo => {
      const end = Math.min(g.keys.length, upTo ?? shown + LIMIT);
      for (; shown < end; shown++) rows.appendChild(rowFor(g.keys[shown], g.token));
      more.hidden = shown >= g.keys.length;
      more.textContent = `Show more (${g.keys.length - shown} left)`;
    };
    more.addEventListener('click', () => step());
    d.appendChild(more);
    const at = selPassage ? g.keys.indexOf(selPassage) : -1;     // the chosen passage must be listed, however far down
    step(at >= 0 ? Math.max(LIMIT, at + 1) : undefined);
  }

  /** A row: the position of the word in bold and the passage in parentheses, the page, and the line around the word. */
  function rowFor(pk, token) {
    const tok = /** @type {LineToken} */ (occ.get(token)?.get(pk));
    const b = pvRowEl();
    b.dataset.passage = pk;
    b.dataset.token = token;
    if (pk === selPassage) b.classList.add('on');
    const ref = el('span', 'ref');
    ref.append(el('strong', 'slots', tok.label), ' (', pvPassageLink(pk, refOf(pk)), ')');
    b.appendChild(ref);
    const pages = surfacesOf.get(pk);
    b.appendChild(el('span', 'pg', `${versionLabels.get(versionOf(pk)) ?? versionOf(pk)} · ${pages ? (pageLabels.get(pages[0]) ?? pages[0]) : 'no page in the DSE records'}`));
    const text = lineText(pk);
    const from = Math.max(0, tok.start - 36), to = Math.min(text.length, tok.end + 36);
    const s = el('span', 'snip');
    s.lang = 'grc';
    s.append((from > 0 ? '…' : '') + text.slice(from, tok.start));
    s.appendChild(el('mark', 'hit', text.slice(tok.start, tok.end)));
    s.append(text.slice(tok.end, to) + (to < text.length ? '…' : ''));
    b.appendChild(s);
    return b;
  }

  /** The text of a scanned line. @param {string} pk */
  function lineText(pk) {
    const hit = linesOf.get(versionOf(pk))?.find(x => x.pk === pk);
    return hit ? hit.line.text : '';
  }

  /** @param {string} pk @param {string} [token] The word (folded) of the group the row is in; the first group with the passage if not given. */
  function showPassage(pk, token) {
    selPassage = pk;
    selGroup = token ?? groups.find(g => g.keys.includes(pk))?.token ?? '';
    for (const r of $('passages').querySelectorAll('.row')) r.classList.toggle('on', r.dataset.passage === pk);
    pageView.show($('page'), pk, { textKind, fillText, isHit, hitLabel: `“${typed}”`, hitNoun: 'match' });
  }

  // --- navigation (location hash) --------------------------------------------------------

  function go(how) {
    if (how === 'none') return;
    let hash = '';
    if (current) {
      const p = new URLSearchParams({ q: typed, mode: current.mode, m: $('ms').value });
      if (sortOrder() !== 'alpha') p.set('sort', sortOrder());
      if (selPassage) { p.set('p', selPassage); if (selGroup) p.set('tok', selGroup); }
      hash = `#${p.toString()}`;
    }
    ownHash = hash || '#';
    if (how === 'replace') history.replaceState(null, '', hash || location.pathname + location.search);
    else if (hash) location.hash = hash;
    else history.pushState(null, '', location.pathname + location.search);
  }

  async function route() {
    const p = new URLSearchParams(location.hash.replace(/^#/, ''));
    const q = p.get('q');
    if (!q) { if (current) { $('q').value = ''; await search('none'); } return; }
    $('q').value = q;
    const m = p.get('m');
    if (m && [...$('ms').options].some(o => o.value === m)) $('ms').value = m;
    if (p.get('sort') === 'count') /** @type {HTMLSelectElement} */ ($('sort')).value = 'count';
    const md = p.get('mode');
    if (md && MODES.includes(md)) /** @type {HTMLInputElement} */ (document.querySelector(`input[name=mode][value=${md}]`)).checked = true;
    await search('none');
    const sel = p.get('p');
    if (sel && hitsByKey.has(sel)) {
      selPassage = sel;
      renderList();
      showPassage(sel, p.get('tok') ?? undefined);
    }
  }

  // --- wiring ------------------------------------------------------------------------------

  $('sort').addEventListener('change', () => {   // the same results in the other order
    if (!current) return;
    renderList();
    go('replace');
  });
  $('ms').addEventListener('change', () => { if (release) search('push'); });
  for (const r of document.querySelectorAll('input[name=mode]')) r.addEventListener('change', () => { if (release) search('push'); });
  $('controls').addEventListener('submit', e => { e.preventDefault(); search('push'); });
  $('q').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => search('replace'), DEBOUNCE); });
  $('show-caes').addEventListener('change', () => { if (selPassage) showPassage(selPassage, selGroup); });
  $('passages').addEventListener('click', e => {
    const row = e.target.closest('.row');
    if (!row || e.target.closest('a.plink')) return;   // a passage link is the link's own click
    showPassage(row.dataset.passage, row.dataset.token);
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
