// Browser UI for the meter survey app: for one manuscript, a bar chart of how many words of the scanned lines of the Iliad begin at each
// metrical slot (slot id on the X axis, frequency on the Y axis); click a bar to see a second bar chart of the lemmata of the words
// that begin at that slot (the lemmatization data is read in the background); click a lemma to list its words at that slot, as forms that
// fold open to lines as in meterforlemma.html, and choose a line to see its page, scanned.  Uses the shared sources inlined ahead of this file.
//
// Location hash: `#m=<version URN>[&s=<slot>[&l=<lemma>[&p=<passage>]]]`.
(function () {
  const $ = id => document.getElementById(id);
  const SVG = 'http://www.w3.org/2000/svg';
  const DEFAULT_TOP = 40;          // lemmata charted at first

  /** @type {any} */ let release = null;
  /** @type {Map<string, any>} */ let textIndex = new Map();
  /** @type {Map<string, string>} */ let versionLabels = new Map();
  /** The accepted scansion records by passage. @type {Map<string, Record<string, string>[]>} */ let scanIdx = new Map();
  /** @type {Set<string>} */ let scannedVersions = new Set();
  /** The scanned lines of a version, made when it is first surveyed. @type {Map<string, {pk: string, line: ScannedLine}[]>} */ const linesOf = new Map();
  /** @type {Map<string, SlotWord[]>} */ let bySlot = new Map();
  /** The text of each scanned line of the version on show. @type {Map<string, string>} */ let textOf = new Map();
  /** @type {LemmaData | null} */ let lemmata = null;
  /** Lemmatized tokens by line, for the version on show. @type {Map<string, {token: string, n: number, lemma: string}[]> | null} */ let lemTokens = null;
  /** Lemma at each word start, by line, made as needed. @type {Map<string, Map<number, string>>} */ let startsOf = new Map();
  /** @type {Map<string, string>} */ let pageLabels = new Map();
  /** @type {Map<string, string[]>} */ let surfacesOf = new Map();
  /** @type {any} */ let pageView = null;
  /** The words of each lemma at the chosen slot. @type {Map<string, SlotWord[]>} */ let lemWords = new Map();
  let lemma = '';                  // the chosen lemma
  let selPassage = '';
  /** @type {SlotWord | null} */ let selWord = null;
  const LIMIT = 60;
  let version = '';
  let slot = '';
  let ownHash = null;
  let serial = 0;
  let topN = DEFAULT_TOP;

  const plural = (n, one, many) => `${n.toLocaleString('en')} ${n === 1 ? one : many}`;
  const mb = n => `${(n / 1048576).toFixed(n < 10485760 ? 1 : 0)} MB`;
  const setStatus = msg => { $('status').textContent = msg; };
  const msName = v => (versionLabels.get(v) ?? v).replace(/^.*? — /, '');

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function svg(tag, attrs, text) {
    const e = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs || {})) e.setAttribute(k, String(v));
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
      for (const c of codices(rel)) for (const pg of c.pages) pageLabels.set(pg.urn, `${c.label}, ${pg.short}`);
      pageView = createPageView({ release: rel, textIndex, versionLabels, pageLabels, surfacesOf, passagesOn: ip.passagesOn });
      scanIdx = scansionRecords(rel);
      scannedVersions = new Set([...scanIdx.keys()].map(k => ctsVersionOf(/^(urn:cts:[^:]+:[^:]+:)/.exec(k)[1])));
      linesOf.clear();
      const menu = $('ms');
      menu.textContent = '';
      const vs = [...scannedVersions].sort((x, y) => (versionLabels.get(x) ?? x).localeCompare(versionLabels.get(y) ?? y));
      for (const v of vs) menu.appendChild(new Option(msName(v), v));
      const venetusA = vs.find(v => /Venetus A\b/.test(versionLabels.get(v) ?? '')) ?? vs[0];
      if (venetusA) menu.value = venetusA;
      menu.disabled = vs.length === 0;
      $('drop').hidden = true;
      if (!vs.length) { setStatus(`${rel.library.name}: this release has no scansions of the Iliad, so there is nothing to survey`); return; }
      route();
    }, 0);
  }

  function showProblem(msg) {
    setStatus('');
    $('problem').textContent = msg;
    $('drop').hidden = false;
  }

  const why = e => (e instanceof TypeError ? `${e.message || 'network error'}: the browser could not read the file (the server cannot be reached, or does not allow pages from other sites to read it)` : (e.message || String(e)));

  function lemmaStatus(msg, failed = false, bar) {
    const box = $('loadlem');
    box.hidden = !msg;
    box.classList.toggle('fail', failed);
    box.textContent = msg;
    if (bar) { const p = el('progress'); if (bar.total) { p.max = bar.total; p.value = bar.read; } box.append(' ', p); }
  }

  async function loadLemmataNet() {
    lemmaStatus('Lemmatization data: connecting… (needed for the chart of lemmata)');
    try {
      const resp = await fetch(LEMMATA_URL);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const total = Number(resp.headers.get('content-length')) || 0;
      const d = await readLemmata(/** @type {ReadableStream<Uint8Array>} */ (resp.body), {
        onProgress: p => lemmaStatus(`Lemmatization data (for the chart of lemmata): ${mb(p.read)}${total ? ` of ${mb(total)}` : ''} · ${p.rows.toLocaleString('en')} tokens read`, false, { read: p.read, total }),
      });
      setLemmata(d);
    } catch (e) {
      lemmaStatus(`The lemmatization data could not be loaded (${why(e)}). The chart of words works without it; for the chart of lemmata, download ${LEMMATA_URL} and load the saved file here.`, true);
      $('drop').hidden = false;
    }
  }

  function setLemmata(d) {
    lemmata = d;
    lemTokens = null; startsOf = new Map();
    lemmaStatus('');
    if (slot) { drawLemmata(); restoreWord(); }
  }

  async function loadFile(file) {
    try {
      const head = await file.slice(0, 4096).text();
      if (/^#!(cexversion|citelibrary)/m.test(head)) { setStatus(`Reading ${file.name}…`); start(await readDroppedRelease(file)); return; }
      lemmaStatus(`Reading ${file.name}…`);
      setLemmata(await readLemmata(file.stream(), {
        onProgress: p => lemmaStatus(`Lemmatization data (${file.name}): ${mb(p.read)} of ${mb(file.size)} · ${p.rows.toLocaleString('en')} tokens read`, false, { read: p.read, total: file.size }),
      }));
    } catch (e) { showProblem(`${file.name}: ${e.message || e}`); }
  }

  // --- the scanned lines of a manuscript -----------------------------------------------

  /** The scanned lines of a version with the positions of their tokens: made in pieces, so that the page stays alive. */
  function scannedLines(v) {
    const done = linesOf.get(v);
    if (done) return Promise.resolve(done);
    const texts = textsOfVersion(textIndex, v);
    const x = texts.find(t => t.kind === 'normalized') ?? texts[0];
    const t = x && textIndex.get(x.urn);
    /** @type {{pk: string, line: ScannedLine}[]} */ const out = [];
    if (!t) { linesOf.set(v, out); return Promise.resolve(out); }
    const refs = hexameterRefs(t.refs);
    return new Promise(resolve => {
      let at = 0;
      const step = () => {
        const end = Math.min(refs.length, at + 400);
        setStatus(`Reading the scansions of ${msName(v)}… ${Math.round(100 * at / refs.length)}%`);
        for (; at < end; at++) {
          const ref = refs[at];
          const records = scanIdx.get(v + ref);
          if (!records) continue;
          const raw = (t.raw || t.texts)[t.pos.get(ref)];
          for (const r of records) {
            if (!recordScansText(r, raw)) continue;
            const line = scannedLine(raw, recordReading(r));
            if (line) { out.push({ pk: v + ref, line }); break; }
          }
        }
        if (at < refs.length) setTimeout(step, 0);
        else { linesOf.set(v, out); resolve(out); }
      };
      step();
    });
  }

  // --- survey ---------------------------------------------------------------------------

  async function survey(how) {
    const mine = ++serial;
    version = $('ms').value;
    if (!version) return;
    $('wordsec').hidden = true; $('lemsec').hidden = true; $('main').hidden = true;
    const lines = await scannedLines(version);
    if (mine !== serial) return;
    bySlot = wordsBySlot(lines);
    textOf = new Map(lines.map(l => [l.pk, l.line.text]));
    lemTokens = null; startsOf = new Map();
    const counts = slotCounts(bySlot);
    const total = counts.reduce((n, c) => n + c.count, 0);
    setStatus(`${release.library.name} · ${msName(version)}: ${plural(lines.length, 'scanned line', 'scanned lines')}, ${plural(total, 'word', 'words')}`);
    if (slot && !bySlot.has(slot)) { slot = ''; lemma = ''; }
    $('wordnote').textContent = total
      ? `${plural(total, 'word', 'words')} in ${plural(lines.length, 'scanned line', 'scanned lines')} of ${msName(version)}; each is counted at the slot of its first syllable. Click a bar to see the lemmata of the words that begin there.`
      : 'This manuscript has no scanned lines that agree with its text.';
    $('wordsec').hidden = !total;
    drawBars($('wordchart'), counts.map(c => ({ id: c.slot, label: c.slot, value: c.count, title: `${c.slot}: ${plural(c.count, 'word', 'words')} begin here` })), { pick: true, selected: slot });
    if (slot) drawLemmata(); else $('lemsec').hidden = true;
    go(how);
  }

  /** @param {string} s */
  function selectSlot(s) {
    slot = s; lemma = ''; selPassage = ''; selWord = null;
    $('main').hidden = true;
    for (const g of $('wordchart').querySelectorAll('.barg')) {
      const on = g.dataset.id === s;
      g.classList.toggle('on', on);
      g.setAttribute('aria-pressed', String(on));
    }
    drawLemmata();
    go('push');
  }

  /** The lemma of each word that begins at the chosen slot, counted, and charted. */
  function drawLemmata() {
    if (!slot) { $('lemsec').hidden = true; return; }
    const words = bySlot.get(slot) ?? [];
    $('lemsec').hidden = false;
    $('lemhead').textContent = `Lemmata of the words that begin at slot ${slot}`;
    if (!lemmata) {
      $('lemnote').textContent = `${plural(words.length, 'word', 'words')} begin at ${slot}. The lemmatization data is still being read; the chart of lemmata will appear when it is in.`;
      $('lemchart').replaceChildren();
      return;
    }
    if (!lemTokens) lemTokens = lemmaTokensByLine(lemmata, iliadVersionIndexes(lemmata, version));
    const got = words.map(w => {
      let starts = startsOf.get(w.pk);
      if (!starts) { starts = lemmaAtStarts(textOf.get(w.pk) ?? '', lemTokens.get(w.pk) ?? []); startsOf.set(w.pk, starts); }
      return starts.get(w.start);
    });
    lemWords = wordsByLemma(words, got);
    const { rows, unlemmatized } = lemmaCounts(got);
    const shown = rows.slice(0, topN);
    $('lemnote').replaceChildren();
    const n = $('lemnote');
    n.append(`${plural(words.length - unlemmatized, 'word', 'words')} at ${slot} have a lemma, ${plural(rows.length, 'lemma', 'lemmata')} in all`
      + `${unlemmatized ? `; ${plural(unlemmatized, 'word', 'words')} could not be matched to the lemmatization` : ''}. `);
    const lab = el('label', '', 'Chart the top ');
    const inp = el('input');
    inp.type = 'number'; inp.id = 'topn'; inp.min = '1'; inp.step = '1'; inp.value = String(topN);
    inp.addEventListener('input', () => {
      const v = Math.max(1, Math.floor(Number(inp.value)) || DEFAULT_TOP);
      clearTimeout(topTimer);
      topTimer = setTimeout(() => { topN = v; drawLemmata(); const i = $('topn'); if (i) i.focus(); }, 300);
    });
    lab.append(inp, ' lemmata');
    n.append(lab);
    drawBars($('lemchart'), shown.map(r => ({ id: r.lemma, label: r.lemma, value: r.count, title: `${r.lemma}: ${plural(r.count, 'word', 'words')} at ${slot}; click to list them` })), { greek: true, barClass: 'lemma-bar', pick: true, selected: lemma });
    if (lemma && lemWords.has(lemma)) { if ($('main').hidden) { $('main').hidden = false; renderList(); } }
    else if (lemma) { lemma = ''; $('main').hidden = true; }
  }

  /** @param {string} l */
  function selectLemma(l) {
    lemma = l; selPassage = ''; selWord = null;
    for (const g of $('lemchart').querySelectorAll('.barg')) {
      const on = g.dataset.id === l;
      g.classList.toggle('on', on);
      g.setAttribute('aria-pressed', String(on));
    }
    $('main').hidden = false;
    renderList();
    $('page').replaceChildren(el('p', 'hint', 'Choose a passage to see its page.'));
    go('push');
    $('main').scrollIntoView({ block: 'nearest' });
  }

  // --- the words of a lemma -----------------------------------------------------------------

  /** The forms of the chosen lemma at the chosen slot, as folding blocks (a single form opens by itself). */
  function renderList() {
    const box = $('passages');
    box.textContent = '';
    const words = lemWords.get(lemma) ?? [];
    if (!words.length) { box.appendChild(el('p', 'hint', 'Click a lemma to list its words.')); return; }
    const forms = formsOfWords(words);
    const h = el('div', 'vh');
    h.lang = 'grc';
    h.appendChild(document.createTextNode(lemma));
    h.appendChild(el('span', 'n', ` — ${plural(words.length, 'word', 'words')} beginning at ${slot}, in ${plural(forms.length, 'form', 'forms')}`));
    box.appendChild(h);
    for (const f of forms) {
      const d = /** @type {HTMLDetailsElement} */ (el('details', 'tok'));
      d.dataset.form = f.form;
      const sum = el('summary');
      const lm = el('span', 'lm', f.form);
      lm.lang = 'grc';
      sum.append(lm, el('span', 'n', ` (${f.words.length.toLocaleString('en')})`));
      d.appendChild(sum);
      d.addEventListener('toggle', () => { if (d.open) fillForm(d, f.words); });
      box.appendChild(d);
      if (forms.length === 1 || (selWord && f.words.includes(selWord))) { fillForm(d, f.words); d.open = true; }
    }
  }

  /** @param {HTMLDetailsElement} d @param {SlotWord[]} words */
  function fillForm(d, words) {
    if (d.dataset.built) return;
    d.dataset.built = '1';
    const rows = el('div');
    d.appendChild(rows);
    let shown = 0;
    const more = el('button', 'btn more');
    more.type = 'button';
    const step = upTo => {
      const end = Math.min(words.length, upTo ?? shown + LIMIT);
      for (; shown < end; shown++) rows.appendChild(rowFor(words[shown]));
      more.hidden = shown >= words.length;
      more.textContent = `Show more (${words.length - shown} left)`;
    };
    more.addEventListener('click', () => step());
    d.appendChild(more);
    const at = selWord ? words.indexOf(selWord) : -1;
    step(at >= 0 ? Math.max(LIMIT, at + 1) : undefined);
  }

  /** The text of the Iliad line `pk`, and what is needed to find its scansion. */
  function lineOf(pk) {
    const raw = textOf.get(pk);
    if (raw === undefined) return null;
    return { raw, version: versionOf(pk), ref: refOf(pk) };
  }

  /** The meter of a word in its line: the display, or why there is none. @param {SlotWord} w */
  function meterOf(w) {
    const line = lineOf(w.pk);
    if (!line) return { meter: null, reason: 'no text' };
    const records = scanIdx.get(line.version + line.ref) || [];
    const ok = records.filter(r => recordScansText(r, line.raw));
    if (!ok.length) return { meter: null, reason: 'No accepted scansion agrees with the text of this line.' };
    for (const r of ok) {
      const meter = meterForMatches(line.raw, recordReading(r), [{ start: w.start, end: w.end }]);
      if (meter) return { meter, reason: '' };
    }
    return { meter: null, reason: 'The scansion does not agree with the text of this line.' };
  }

  /** @param {SlotWord} w */
  function rowFor(w) {
    const pk = w.pk;
    const b = pvRowEl();
    b.dataset.passage = pk;
    b._word = w;
    if (w === selWord) b.classList.add('on');
    const mt = meterOf(w);
    let ref;
    if (mt.meter && mt.meter.label) {
      ref = el('span', 'ref');
      ref.append(el('strong', 'slots', mt.meter.label), ' (', pvPassageLink(pk, refOf(pk)), ')');
    } else ref = pvRefEl('ref', pk, refOf(pk));
    b.appendChild(ref);
    const pages = surfacesOf.get(pk);
    b.appendChild(el('span', 'pg', `${versionLabels.get(versionOf(pk)) ?? versionOf(pk)} · ${pages ? (pageLabels.get(pages[0]) ?? pages[0]) : 'no page in the DSE records'}`));
    // the full text of the line, the word marked (not the word on the metrical template)
    const text = textOf.get(pk) ?? '';
    const s = el('span', 'snip fulltext');
    s.lang = 'grc';
    s.append(text.slice(0, w.start));
    s.appendChild(el('mark', 'hit', text.slice(w.start, w.end)));
    s.append(text.slice(w.end));
    b.appendChild(s);
    if (!mt.meter) b.appendChild(el('span', 'nometer', mt.reason));
    return b;
  }

  // --- the page of a line -------------------------------------------------------------------

  /** The scanned line as scansion.html shows it, with the syllables of the chosen word shaded. */
  function fillScanned(box, pk) {
    if (!selWord || pk !== selWord.pk) return false;
    const line = lineOf(pk);
    if (!line) return false;
    const ok = (scanIdx.get(line.version + line.ref) || []).filter(r => recordScansText(r, line.raw));
    let done = false;
    for (const r of ok) {
      const reading = recordReading(r);
      const hit = matchedSyllables(line.raw, reading, [{ start: selWord.start, end: selWord.end }]);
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

  function fillText(box, pk) {
    box.lang = 'grc';
    if (fillScanned(box, pk)) return;
    const parts = passageText(textIndex, pk, 'normalized').parts;
    if (!parts.length) { box.appendChild(el('span', 'hint', '(text not available in this release)')); return; }
    parts.forEach((p, i) => {
      if (parts.length === 1 && !p.part) { box.append(p.text); return; }
      if (i) box.appendChild(document.createTextNode(' '));
      box.appendChild(el('span', p.part === 'lemma' ? 'lemma' : '', p.text));
    });
  }

  /** @param {SlotWord} w */
  function showWord(w) {
    selWord = w; selPassage = w.pk;
    for (const r of $('passages').querySelectorAll('.row')) r.classList.toggle('on', r._word === w);
    pageView.show($('page'), w.pk, { textKind: () => 'normalized', fillText, isHit: pk => pk === selPassage, hitLabel: `“${w.text}”`, hitNoun: 'word' });
  }
  let topTimer = 0;

  // --- a bar chart -------------------------------------------------------------------------

  /**
   * @param {HTMLElement} box
   * @param {{id: string, label: string, value: number, title: string}[]} rows
   * @param {{pick?: boolean, selected?: string, greek?: boolean, barClass?: string}} [opt]
   */
  function drawBars(box, rows, opt = {}) {
    box.textContent = '';
    if (!rows.length) return;
    const step = opt.greek ? 30 : 42, left = 44, right = 12, top = 20, plot = 190;
    const labelRoom = opt.greek ? 110 : 34;
    const width = Math.max(box.clientWidth || 0, left + right + rows.length * step);
    const height = top + plot + labelRoom;
    const ticks = niceTicks(Math.max(...rows.map(r => r.value)));
    const max = ticks[ticks.length - 1];
    const y = v => top + plot - (v / max) * plot;
    const s = svg('svg', { width, height, viewBox: `0 0 ${width} ${height}` });
    const axis = svg('g', { class: 'axis' });
    for (const t of ticks) {
      axis.appendChild(svg('line', { class: 'grid', x1: left, x2: width - right, y1: y(t), y2: y(t) }));
      axis.appendChild(svg('text', { x: left - 6, y: y(t) + 4, 'text-anchor': 'end' }, t.toLocaleString('en')));
    }
    s.appendChild(axis);
    rows.forEach((r, i) => {
      const cx = left + step * i + step / 2;
      const attrs = { class: `barg${opt.pick ? ' pick' : ''}${r.id === opt.selected ? ' on' : ''}`, 'data-id': r.id, 'aria-label': r.title };
      if (opt.pick) Object.assign(attrs, { tabindex: 0, role: 'button', 'aria-pressed': String(r.id === opt.selected) });
      const g = svg('g', attrs);
      g.appendChild(svg('title', {}, r.title));
      const bh = Math.max(1, (r.value / max) * plot);
      g.appendChild(svg('rect', { x: cx - step / 2, y: top, width: step, height: plot + 4, fill: 'transparent' }));
      g.appendChild(svg('rect', { class: `bar ${opt.barClass ?? ''}`, x: cx - step * 0.35, y: top + plot - bh, width: step * 0.7, height: bh, rx: 2 }));
      g.appendChild(svg('text', { class: 'val', x: cx, y: top + plot - bh - 4, 'text-anchor': 'middle' }, String(r.value)));
      g.appendChild(opt.greek
        ? svg('text', { class: 'tick grc', x: cx + 4, y: top + plot + 12, 'text-anchor': 'end', lang: 'grc', transform: `rotate(-55 ${cx + 4} ${top + plot + 12})` }, r.label)
        : svg('text', { class: 'tick', x: cx, y: top + plot + 18, 'text-anchor': 'middle' }, r.label));
      s.appendChild(g);
    });
    s.appendChild(svg('line', { class: 'grid', x1: left, x2: width - right, y1: y(0), y2: y(0), stroke: 'var(--muted)' }));
    box.appendChild(s);
  }

  // --- navigation (location hash) --------------------------------------------------------

  function go(how) {
    if (how === 'none') return;
    const hash = version ? formatSurveyHash({ ms: version, slot, lemma, passage: selPassage }) : '';
    ownHash = hash || '#';
    if (how === 'replace') history.replaceState(null, '', hash || location.pathname + location.search);
    else if (hash) location.hash = hash;
  }

  /** Show the page of the passage named in the location hash, once its lemma's words are listed. */
  function restoreWord() {
    if (!lemma || $('main').hidden || selWord) return;
    const hit = (lemWords.get(lemma) ?? []).find(x => x.pk === selPassage);
    if (hit) { selWord = hit; renderList(); showWord(hit); }
  }

  function route() {
    const w = parseSurveyHash(location.hash);
    if (w.ms && [...$('ms').options].some(o => o.value === w.ms)) $('ms').value = w.ms;
    slot = w.slot; lemma = w.lemma; selPassage = w.passage; selWord = null;
    survey('none').then(restoreWord);
  }

  // --- wiring ------------------------------------------------------------------------------

  $('ms').addEventListener('change', () => { if (release) { slot = ''; lemma = ''; selPassage = ''; selWord = null; survey('push'); } });
  $('wordchart').addEventListener('click', e => {
    const g = e.target.closest('.barg');
    if (g) selectSlot(g.dataset.id);
  });
  $('wordchart').addEventListener('keydown', e => {
    const g = e.target.closest?.('.barg');
    if (!g) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectSlot(g.dataset.id); }
    else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      const bars = [...$('wordchart').querySelectorAll('.barg')];
      const n = bars[bars.indexOf(g) + (e.key === 'ArrowRight' ? 1 : -1)];
      if (n) { e.preventDefault(); n.focus(); }
    }
  });
  $('lemchart').addEventListener('click', e => {
    const g = e.target.closest('.barg');
    if (g) selectLemma(g.dataset.id);
  });
  $('lemchart').addEventListener('keydown', e => {
    const g = e.target.closest?.('.barg');
    if (!g) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectLemma(g.dataset.id); }
    else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      const bars = [...$('lemchart').querySelectorAll('.barg')];
      const n = bars[bars.indexOf(g) + (e.key === 'ArrowRight' ? 1 : -1)];
      if (n) { e.preventDefault(); n.focus(); }
    }
  });
  $('passages').addEventListener('click', e => {
    const row = e.target.closest('.row');
    if (!row || e.target.closest('a.plink') || !row._word) return;   // a passage link is the link's own click
    showWord(row._word);
    go('push');
  });
  $('show-caes').addEventListener('change', () => { if (selWord) showWord(selWord); });
  window.addEventListener('hashchange', () => {
    const h = location.hash || '#';
    if (ownHash === h) { ownHash = null; return; }
    ownHash = null;
    if (release) route();
  });
  window.addEventListener('resize', () => { if (!$('wordsec').hidden) { const c = slotCounts(bySlot); drawBars($('wordchart'), c.map(x => ({ id: x.slot, label: x.slot, value: x.count, title: `${x.slot}: ${plural(x.count, 'word', 'words')} begin here` })), { pick: true, selected: slot }); if (slot) drawLemmata(); } });
  $('file').addEventListener('change', e => { for (const f of e.target.files ?? []) loadFile(f); });
  window.addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('dragging'); });
  window.addEventListener('dragleave', () => document.body.classList.remove('dragging'));
  window.addEventListener('drop', e => {
    e.preventDefault(); document.body.classList.remove('dragging');
    for (const f of e.dataTransfer.files ?? []) loadFile(f);
  });

  (async function init() {
    loadLemmataNet();
    try { start(await loadRelease()); }
    catch (e) { showProblem(`Could not load the HMT release (${e.message || e}). If you are offline, load a copy of the release from your computer.`); }
  })();
})();
