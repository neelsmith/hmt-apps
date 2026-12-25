// Browser UI for the Iliad-scholia apps.  Uses the shared parser and the
// Iliad-scholia logic, which the build inlines ahead of this file.
//
// Two pages use this file.  By default the reader chooses one text (diplomatic
// or normalized).  With <body data-text="interwoven"> (the editorial view) the
// diplomatic text is shown, and wherever the normalized text differs it follows
// in parentheses (styled by the page); there is no choice of text.
//
// With <body data-scansion="true"> (scansion.html) an Iliad line that has an accepted scansion in the release is shown scanned,
// syllable by syllable, and one that has none is marked.  Everything else is as in physical-text.html.
//
// With <body data-slots="true"> (metricalslot.html) the lexical tokens of an Iliad line are shown as such: hovering over one shows its
// metrical position, the foot.syllable id of the syllable or syllables of the accepted scansion that it is in.  Everything else is as
// in physical-text.html.
//
// With <body data-scholia="all"> (the all-scholia page) a line counts the scholia
// on the same passage in any version of the Iliad, not only in the version shown.
(function () {
  initMarksSwitch(document.getElementById('choices'));
  onMarksChange(() => { if (!release) return; spanCache.clear(); if (!$('results').hidden) show(); });   // the text index has changed in place
  const MAX_ROWS = 2000;
  const MAX_PAGES = 40;
  const WOVEN = document.body.dataset.text === 'interwoven';
  const ALL = document.body.dataset.scholia === 'all';
  const ANY = document.body.dataset.texts === 'any';   // physical-text: any text of a manuscript, not only the Iliad
  const SCAN = document.body.dataset.scansion === 'true';   // scansion.html: Iliad lines are shown scanned
  const SLOTS = document.body.dataset.slots === 'true';   // metricalslot.html: hover over a token of an Iliad line for its metrical position
  const ROI_PICS = document.body.dataset.roi === 'image';   // text-image: the picture of each region under its text
  const $ = id => document.getElementById(id);

  /** @type {any} */ let release = null;
  /** @type {Map<string, any>} */ let textIndex = new Map();
  /** @type {any[]} */ let pairs = [];
  /** The accepted scansion records by Iliad passage (SCAN only). @type {Map<string, Record<string, string>[]>} */ let scanIdx = new Map();
  /** @type {any[]} */ let versions = [];
  /** ANY: the manuscripts with the texts they hold (`codexTexts`), and a version entry for each of those texts. */
  /** @type {any[]} */ let listing = [];
  /** @type {any[]} */ let allVersions = [];
  /** @type {Map<string, any>} */ const unitCache = new Map();
  /** @type {Map<string, {prev: string | null, next: string | null}> | null} */ let neighbours = null;
  /** Resolved commentary spans, per text URN. */
  const spanCache = new Map();
  /** The manuscript pages of the passages (from the DSE records), and the view that shows one. */
  /** @type {any} */ let pageView = null;
  /** @type {any} */ let locator = null;
  /** @type {((pk: string) => HTMLElement | null) | null} */ let roiPics = null;
  /** @type {{surfacesOf: Map<string, string[]>, passagesOn: Map<string, string[]>}} */ let pageIndex = { surfacesOf: new Map(), passagesOn: new Map() };

  function setStatus(msg) { $('status').textContent = msg; }

  function start(rel) {
    release = rel;
    textIndex = buildTextIndex(rel);
    pairs = commentaryPairs(rel);
    versions = iliadVersions(rel, textIndex);
    scanIdx = SCAN || SLOTS ? scansionRecords(rel) : new Map();
    spanCache.clear();
    unitCache.clear();
    neighbours = null;
    pageIndex = indexPages(rel);
    locator = createLocator(rel);
    if (ROI_PICS) roiPics = createRoiImages(rel, location.protocol);
    const pageLabels = new Map();
    for (const c of codices(rel)) for (const p of c.pages) pageLabels.set(p.urn, `${c.label}, ${p.short}`);
    pageView = createPageView({
      release: rel, textIndex, pageLabels,
      versionLabels: new Map(rel.ctsCatalog().map(c => [c.urn, `${c.workTitle} — ${c.versionLabel}`])),
      surfacesOf: pageIndex.surfacesOf, passagesOn: pageIndex.passagesOn,
    });

    if (ANY) {
      const catalog = rel.ctsCatalog();
      listing = codexTexts(codices(rel), pageIndex.surfacesOf, textIndex, catalog);
      /** @type {Map<string, any>} */ const seen = new Map();
      for (const e of listing) for (const t of e.texts) {
        if (seen.has(t.version)) continue;
        const c = catalog.find(x => x.urn === t.version);
        seen.set(t.version, {
          urn: t.version, online: true, texts: textsOfVersion(textIndex, t.version),
          label: isIliadVersion(t.version) ? (c ? c.versionLabel : t.version) : `${c && c.workTitle ? c.workTitle : t.label} — ${c ? c.versionLabel : t.version}`,
        });
      }
      allVersions = [...seen.values()];
      fillCodexes();
    } else {
      const sel = $('version');
      sel.textContent = '';
      for (const v of versions) {
        const o = document.createElement('option');
        o.value = v.urn;
        o.textContent = v.online ? v.label : `${v.label} (no online text)`;
        o.disabled = !v.online;
        sel.appendChild(o);
      }
      const firstOnline = versions.find(v => v.online);
      if (firstOnline) sel.value = firstOnline.urn;
      for (const id of ['version', 'ref', 'go']) $(id).disabled = !firstOnline;
      renderKinds();
      updateCoverage();
    }
    $('load-error').hidden = true;
    $('drop').hidden = true;
    setStatus(ANY
      ? (listing.length
        ? `${rel.library.name}: ${listing.length} manuscript${listing.length === 1 ? '' : 's'} with online texts.`
        : `${rel.library.name}: the DSE records place no online text on a manuscript page.`)
      : `${rel.library.name}: ${versions.filter(v => v.online).length} of ${versions.length} Iliad versions have an online text.`);
    $('results').hidden = true;
    applyUrnParam();
  }

  // --- the menus of a manuscript's texts (ANY) -----------------------------------

  function fillCodexes() {
    const sel = $('codex');
    sel.textContent = '';
    for (const x of listing) sel.appendChild(new Option(x.codex.label, x.codex.urn));
    const ok = listing.length > 0;
    for (const id of ['codex', 'version', 'ref', 'go']) $(id).disabled = !ok;
    if (ok) { sel.value = listing[0].codex.urn; fillTexts(); } else $('version').textContent = '';
  }

  /** The texts of the chosen manuscript; `preferred` (a version URN) is chosen if it is among them. @param {string} [preferred] */
  function fillTexts(preferred) {
    const entry = listing.find(x => x.codex.urn === $('codex').value);
    const sel = $('version');
    sel.textContent = '';
    for (const t of entry ? entry.texts : []) sel.appendChild(new Option(t.label, t.version));
    if (preferred) sel.value = preferred;
    renderKinds();
    updateCoverage();
    updateExamples();
  }

  /** ANY: the passage box starts with the first passages of the text, and the example buttons suit its references. */
  function updateExamples() {
    if (!ANY) return;
    const cur = currentText();
    if (!cur) return;
    const ex = exampleRefs(unitsFor(cur.text));
    $('ref').value = ex.range;
    const hint = $('ref-hint');
    hint.textContent = '';
    const btn = ref => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = ref;
      b.addEventListener('click', () => { $('ref').value = ref; $('ref').focus(); });
      const span = document.createElement('span');
      span.className = 'examples'; span.appendChild(b);
      return span;
    };
    hint.append('A passage (', btn(ex.one), '), a range (', btn(ex.range), ')');
    if (ex.book) hint.append(', or a whole book (', btn(ex.book), ')');
    hint.append('. Passages follow the order of the text.');
  }

  /** The passages of a text as the reader cites them (a scholion is one passage). @param {any} text */
  function unitsFor(text) {
    let u = unitCache.get(text.urn);
    if (!u) { u = textUnits(text); unitCache.set(text.urn, u); }
    return u;
  }

  /** The passages of a range of units, in the shape the page view takes (no scholia counts: those are for the Iliad). */
  function generalLines(text, units, range) {
    const lines = [];
    for (let u = range.start; u <= range.end; u++) {
      lines.push({ ref: units.refs[u], text: unitText(text, units, u).map(p => p.text).join(' '), scholia: [], byVersion: {} });
    }
    return { lines, scholiaTotal: 0 };
  }

  /**
   * Open at the version and passage given in the address of the page (`text`, no `#`), or at the passages on the
   * page (`page`) or image (`image`) of a manuscript, as in
   * `physical-text.html?text=urn:cts:greekLit:tlg0012.tlg001.msA:1.1-1.10`.
   * The URN names the version, optionally a text of it (`…msA.normalized`),
   * and optionally the passage or range, which is then shown at once.
   */
  function applyUrnParam() {
    const q = readParams(location.search);
    let param = q.text;
    if (param === null) {
      // No `text`: `page`, then `image`, give the Iliad lines indexed on it (or what its scholia comment on).
      const keys = q.page ? locator.passagesOnPage(q.page) : q.image ? locator.passagesOnImage(q.image) : null;
      if (keys === null) return;
      const found = iliadRangeOf(keys, versions, textIndex, pairs);
      if ('error' in found) { $('error').textContent = `${q.page || q.image}: ${found.error}`; return; }
      param = found.text;
    }
    openText(param);
  }

  /** Show the Previous or Next page the page view chose: the Iliad lines on it (or what its scholia comment on). */
  function openPage(surface, dir) {
    const cur = ANY ? currentText() : null;
    if (cur && !isIliadVersion(cur.version.urn)) { openPageOfText(cur, surface, dir || 1); return; }
    const found = iliadRangeOf(locator.passagesOnPage(surface), versions, textIndex, pairs);
    if ('error' in found) { $('error').textContent = `${surface}: ${found.error}`; return; }
    openText(found.text);
  }

  /**
   * Previous/Next page while reading a text other than the Iliad: the passages of that text on the page, or on the nearest
   * page in that direction that has some.
   * @param {any} cur @param {string} surface @param {number} dir
   */
  function openPageOfText(cur, surface, dir) {
    if (!neighbours) neighbours = pageNeighbours(codices(release));
    const units = unitsFor(cur.text);
    const vurn = cur.version.urn;
    /** @type {string | null} */ let s = surface;
    while (s) {
      const at = locator.passagesOnPage(s).filter(k => versionOf(k) === vurn).map(k => units.pos.get(refOf(k))).filter(i => i !== undefined);
      if (at.length) { openText(vurn + rangeRef(units, { start: Math.min(...at), end: Math.max(...at) })); return; }
      const nb = neighbours.get(s);
      s = nb ? nb[dir < 0 ? 'prev' : 'next'] : null;
    }
    $('error').textContent = `${cur.version.label}: no ${dir < 0 ? 'earlier' : 'later'} page of this manuscript has a passage of this text.`;
  }

  /** Open at a version, text and passage given as one CTS URN (see `parseUrnParam`). @param {string} param */
  function openText(param) {
    const r = parseUrnParam(ANY ? allVersions : versions, param);
    if ('error' in r) { $('error').textContent = ANY ? r.error.replace(' of the Iliad', ' of a text on a manuscript page') : r.error; return; }
    if (ANY) {
      const has = e => e.texts.some(t => t.version === r.version.urn);
      const entry = listing.find(e => e.codex.urn === $('codex').value && has(e)) || listing.find(has);
      if (entry) { $('codex').value = entry.codex.urn; fillTexts(r.version.urn); }
    } else {
      $('version').value = r.version.urn;
      renderKinds();
    }
    if (r.kind && !WOVEN) {
      const radio = [...document.querySelectorAll('input[name=kind]')].find(i => i.value.endsWith('.' + r.kind + ':'));
      if (radio) radio.checked = true;
    }
    updateCoverage();
    if (r.ref) { $('ref').value = r.ref; show(); }
    if (r.note) $('error').textContent = r.note;
  }

  function currentVersion() { return (ANY ? allVersions : versions).find(v => v.urn === $('version').value); }

  function renderKinds() {
    if (WOVEN) return;
    const v = currentVersion();
    const box = $('kinds');
    box.textContent = '';
    const texts = v ? v.texts : [];
    $('kind-field').hidden = texts.length < 2;
    texts.forEach((t, i) => {
      const label = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'radio'; input.name = 'kind'; input.value = t.urn; input.checked = i === 0;
      label.append(input, ' ', t.kind);
      box.appendChild(label);
    });
  }

  /** "books 1–24" / "books 8, 9, 10" for the books present in a text. */
  function coverage(text) {
    const books = [...new Set(text.refs.map(r => parseInt(r, 10)).filter(n => !isNaN(n)))].sort((a, b) => a - b);
    if (!books.length) return '';
    const runs = [];
    for (const b of books) {
      const last = runs[runs.length - 1];
      if (last && b === last[1] + 1) last[1] = b; else runs.push([b, b]);
    }
    const label = runs.map(([a, b]) => a === b ? String(a) : b === a + 1 ? `${a}, ${b}` : `${a}–${b}`).join(', ');
    return `This text has ${books.length === 1 ? 'book' : 'books'} ${label}.`;
  }

  function updateCoverage() {
    const cur = currentText();
    $('coverage').textContent = cur ? coverage(cur.text) : '';
  }

  function currentText() {
    const v = currentVersion();
    if (!v) return null;
    if (WOVEN) {
      // Base: the diplomatic text (or whatever the version has); other: the normalized text.
      const base = v.texts.find(t => t.kind === 'diplomatic') || v.texts[0];
      if (!base) return null;
      const other = v.texts.find(t => t.kind === 'normalized' && t !== base);
      return {
        version: v, kind: base.kind, text: textIndex.get(base.urn),
        other: other ? textIndex.get(other.urn) : null, otherKind: other ? other.kind : null,
      };
    }
    const checked = document.querySelector('input[name=kind]:checked');
    const urn = checked ? checked.value : (v.texts[0] && v.texts[0].urn);
    return urn ? { version: v, kind: v.texts.find(t => t.urn === urn).kind, text: textIndex.get(urn) } : null;
  }

  function spansFor(version, text) {
    if (!spanCache.has(text.urn)) {
      spanCache.set(text.urn, ALL
        ? commentarySpansAllVersions(pairs, versions, textIndex, text)
        : commentarySpans(pairs, version.urn, text));
    }
    return spanCache.get(text.urn);
  }

  function show() {
    const cur = currentText();
    $('error').textContent = '';
    if (!cur) return;
    const input = $('ref').value;
    const general = ANY && !isIliadVersion(cur.version.urn);
    const units = general ? unitsFor(cur.text) : null;
    const range = general ? resolveUnits(units, input) : resolveRange(cur.text, input);
    if ('error' in range) {
      $('error').textContent = `${cur.version.label}: ${range.error}`;
      $('results').hidden = true;
      return;
    }
    const { spans, unresolved, relations } = general ? { spans: [], unresolved: 0, relations: 0 } : spansFor(cur.version, cur.text);
    const out = general ? generalLines(cur.text, units, range) : annotateRange(cur.text, range, spans);
    const shown = out.lines.slice(0, MAX_ROWS);

    const first = out.lines[0].ref, last = out.lines[out.lines.length - 1].ref;
    const n = out.lines.length;
    $('summary').textContent =
      `${cur.version.label}, ${first === last ? first : first + '–' + last}: ` +
      `${n} passage${n === 1 ? '' : 's'}` + (general ? '' : `, ${out.scholiaTotal} scholi${out.scholiaTotal === 1 ? 'on' : 'a'}`) +
      (ALL && !general ? ' in any version of the Iliad' : '');
    const notes = [];
    if (n > shown.length) notes.push(`Showing the first ${shown.length} passages.`);
    if (unresolved) {
      notes.push(`${unresolved} of ${relations ?? spans.length + unresolved} commentary relations ${ALL ? 'in all versions' : 'for this version'} could not be matched to a passage in the text (for example “13.UNKNOWN”) and are not counted.`);
    }
    $('notes').textContent = notes.join(' ');
    $('notes').hidden = notes.length === 0;

    const box = $('passages');
    box.textContent = '';
    const pagesNote = renderPages(box, shown, cur);
    if (pagesNote) { notes.push(pagesNote); $('notes').textContent = notes.join(' '); $('notes').hidden = false; }
    if (slotTip) slotTip.hidden = true;
    $('results').hidden = false;
    setQuery({ text: (WOVEN ? cur.version.urn : cur.text.urn) + input.trim() }, true);   // the address is now a bookmark of this passage
    const firstCur = box.querySelector('#page .cur');
    if (firstCur) {
      const r = firstCur.getBoundingClientRect();
      if (r.top < 0 || r.bottom > window.innerHeight) firstCur.scrollIntoView({ block: 'center' });
    }
  }

  /**
   * SCAN: fill `el` with the scansion of an Iliad line (normalized text only: that is the text that was scanned).  Returns true if it
   * did.  If the release has scansions but none that is accepted for this line, or the accepted one is of a different text, `el` is
   * marked (and the caller shows the plain text).
   * @param {HTMLElement} el @param {string} pk  The passage URN, version-level.  @param {string} kind
   */
  function fillScan(el, pk, kind) {
    if (!SCAN || kind !== 'normalized') return false;
    const m = /^(urn:cts:[^:]+:[^:]+:)(.*)$/.exec(pk);
    const version = m && ctsVersionOf(m[1]);
    if (!m || !version || !isIliadVersion(version) || !hexameterRefs([m[2]]).length) return false;     // not a book title
    const norm = textsOfVersion(textIndex, version).find(t => t.kind === 'normalized');
    const t = norm && textIndex.get(norm.urn);
    const i = t ? t.pos.get(m[2]) : undefined;
    if (!t || i === undefined) return false;
    const raw = (t.raw || t.texts)[i];
    const records = scanIdx.get(version + m[2]) || [];
    const ok = records.filter(r => recordScansText(r, raw));
    if (ok.length) {
      el.classList.add('scanned');
      for (const r of ok) { const w = document.createElement('div'); w.appendChild(renderScannedLine(recordReading(r), { showCaesura: SCAN && $('show-caes').checked })); el.appendChild(w); }
      return true;
    }
    if (!scanIdx.size) return false;       // a release with no scansions: nothing to mark
    el.classList.add(records.length ? 'scan-stale' : 'scan-missing');
    el.title = records.length ? 'The accepted scansion of this line is of a different text' : 'No accepted scansion for this line';
    return false;
  }

  /**
   * SLOTS: fill `el` with an Iliad line whose lexical tokens (spans `.tok`) know their metrical positions.  The scansion is of the
   * normalized text; the tokens are those of the edition shown, which must agree with it letter for letter (apart from the quantity
   * marks).  A token that has no position says why (`data-reason`).  Returns true if the line was filled.
   * @param {HTMLElement} el @param {string} pk  The passage URN, version-level.  @param {string} kind
   */
  function fillSlots(el, pk, kind) {
    if (!SLOTS) return false;
    const m = /^(urn:cts:[^:]+:[^:]+:)(.*)$/.exec(pk);
    const version = m && ctsVersionOf(m[1]);
    if (!m || !version || !isIliadVersion(version) || !hexameterRefs([m[2]]).length) return false;     // not a book title
    const ref = m[2];
    const textOf = k => { const x = textsOfVersion(textIndex, version).find(t => t.kind === k); return x ? textIndex.get(x.urn) : null; };
    const shown = textOf(kind), norm = textOf('normalized');
    const i = shown ? shown.pos.get(ref) : undefined;
    if (!shown || i === undefined) return false;
    const raw = (shown.raw || shown.texts)[i];
    const ni = norm ? norm.pos.get(ref) : undefined;
    const normRaw = norm && ni !== undefined ? (norm.raw || norm.texts)[ni] : raw;
    const records = scanIdx.get(version + ref) || [];
    const ok = records.filter(r => recordScansText(r, normRaw));
    /** One entry per reading of the line: token id to its position and the quantities of its syllables. @type {Map<string, {label: string, q: string}>[]} */ const by = [];
    /** Where the feet begin, by token id: from the first reading. @type {Map<string, number[]>} */ let breaks = new Map();
    let reason = '';
    if (!scanIdx.size) reason = 'this release has no metrical data';
    else if (!records.length) reason = 'no accepted scansion for this line';
    else if (!ok.length) reason = 'the accepted scansion is of a different text';
    else {
      for (const r of ok) {
        const l = lineSlots(raw, recordReading(r));
        if (!l) continue;
        if (!by.length) breaks = l.breaks;
        by.push(new Map([...l.positions].map(([id, p]) => [id, { label: p.label, q: p.indexes.map(x => QUANTITY_MARKS[l.slots[x].q] ?? '?').join(' ') }])));
      }
      if (!by.length) reason = kind === 'diplomatic' ? 'the diplomatic text of this line is not the text that was scanned' : 'the text of this line does not agree with its scansion';
    }
    el.classList.add('slotted');
    let at = 0;
    for (const t of tokenizePassage(raw)) {
      if (t.start > at) el.append(raw.slice(at, t.start));
      at = t.end;
      // a bar for each foot that begins in this token: before it, or inside it
      const cuts = breaks.get(t.id) || [];
      const bar = mid => { const b = document.createElement('span'); b.className = mid ? 'foot-bar mid' : 'foot-bar'; b.setAttribute('aria-hidden', 'true'); return b; };
      if (cuts[0] === 0) el.appendChild(bar(false));
      const inside = cuts.filter(c => c > 0);
      if (t.type !== 'lexical') { el.append(forDisplay(t.text, kind)); continue; }
      const span = document.createElement('span');
      span.className = 'tok'; span.dataset.token = t.id; span.dataset.text = forDisplay(t.text, kind);
      let from = 0;
      for (const c of inside) { span.append(forDisplay(t.text.slice(from, c), kind), bar(true)); from = c; }
      span.append(forDisplay(t.text.slice(from), kind));
      if (by.length) {
        span.classList.add('has-slot');
        span.dataset.slot = by.map(x => /** @type {any} */ (x.get(t.id)).label).join(' | ');
        span.dataset.q = by.map(x => /** @type {any} */ (x.get(t.id)).q).join(' | ');
      } else span.dataset.reason = reason;
      el.appendChild(span);
    }
    if (at < raw.length) el.append(raw.slice(at));
    return true;
  }

  /** SLOTS: the tip that tells the metrical position of the token under the pointer. */
  function initSlotTip() {
    const tip = document.createElement('div');
    tip.id = 'slot-tip'; tip.hidden = true; tip.setAttribute('role', 'tooltip');
    document.body.appendChild(tip);
    const tokOf = e => (e.target instanceof Element ? e.target.closest('.tok') : null);
    const place = el => {
      const r = el.getBoundingClientRect();
      tip.textContent = '';
      const head = document.createElement('div');
      head.className = 'head';
      const g = document.createElement('span'); g.className = 'greek'; g.lang = 'grc'; g.textContent = el.dataset.text || '';
      head.append(g, ` \u00b7 token ${el.dataset.token}`);
      tip.appendChild(head);
      const body = document.createElement('div');
      if (el.dataset.slot) {
        const slots = el.dataset.slot.split(' | '), qs = (el.dataset.q || '').split(' | ');
        slots.forEach((x, k) => {
          const d = document.createElement('div');
          d.textContent = `${slots.length > 1 ? `reading ${k + 1}: ` : ''}metrical position ${x}${qs[k] ? ` (${qs[k]})` : ''}`;
          body.appendChild(d);
        });
      } else body.textContent = `no metrical position: ${el.dataset.reason}`;
      tip.appendChild(body);
      tip.hidden = false;
      tip.style.left = Math.max(4, Math.min(r.left, window.innerWidth - tip.offsetWidth - 4)) + 'px';
      const below = r.bottom + 6;
      tip.style.top = (below + tip.offsetHeight > window.innerHeight ? Math.max(4, r.top - tip.offsetHeight - 6) : below) + 'px';
    };
    const results = $('results');
    results.addEventListener('mouseover', e => { const el = tokOf(e); if (el) place(el); });
    results.addEventListener('mouseout', e => { if (tokOf(e)) tip.hidden = true; });
    results.addEventListener('click', e => { const el = tokOf(e); if (el) place(el); else tip.hidden = true; });   // a tap, where there is no hover
    window.addEventListener('scroll', () => { tip.hidden = true; }, true);
    return tip;
  }
  const slotTip = SLOTS ? initSlotTip() : null;

  /**
   * Show the lines of the range in the context of their manuscript pages: each page
   * the range touches, whole, with the requested lines marked.  Lines the DSE records
   * do not place on a page are listed apart, as plain passages.
   * @returns {string} a note about what was left out, or ''.
   */
  function renderPages(box, lines, cur) {
    const version = cur.version.urn;
    /** @type {string[]} */ const surfaces = [];
    /** @type {any[]} */ const loose = [];
    const wanted = new Set();
    for (const line of lines) {
      const pk = version + line.ref;
      const on = pageIndex.surfacesOf.get(pk);
      if (!on) { loose.push(line); continue; }
      wanted.add(pk);
      if (!surfaces.includes(on[0])) surfaces.push(on[0]);
    }
    const o = {
      textKind: () => cur.kind, isHit: () => false, hitLabel: '', hitNoun: '', scroll: false,
      skipEmpty: true, onNavigate: openPage, extra: roiPics || undefined,
      fillText(el, pk) {
        el.lang = 'grc';
        if (fillScan(el, pk, cur.kind) || fillSlots(el, pk, cur.kind)) return;
        const base = passageText(textIndex, pk, cur.kind).parts;
        if (!base.length) { el.append('(text not available in this release)'); return; }
        const alt = WOVEN ? passageText(textIndex, pk, 'normalized').parts : [];
        base.forEach((p, i) => {
          if (i) el.append(' ');
          let holder = el;
          if (p.part === 'lemma') { holder = document.createElement('span'); holder.className = 'lemma'; el.append(holder); }
          appendText(holder, p.text, (alt.find(a => a.part === p.part) || {}).text);
        });
      },
    };
    const holder = document.createElement('div');
    holder.id = 'page';
    for (const surface of surfaces.slice(0, MAX_PAGES)) {
      const pb = document.createElement('div');
      pb.className = 'pagebox';
      pageView.showPage(pb, surface, wanted, o);
      holder.appendChild(pb);
    }
    if (ALL && !lines.every(l => !l.scholia.length)) {   // the scholia indexed to a requested line in any version
      const byRef = new Map(lines.map(l => [l.ref, l]));
      for (const row of holder.querySelectorAll('.line.cur')) {
        const line = byRef.get((row.dataset.passage || '').slice(version.length));
        if (line && line.scholia.length) row.after(renderBreakdown(versionGroups(line)));
      }
    }
    if (surfaces.length) box.appendChild(holder);
    if (loose.length) {
      const note = document.createElement('p');
      note.className = 'loose-note';
      note.textContent = `${loose.length} ${loose.length === 1 ? 'passage is' : 'passages are'} not placed on a manuscript page in the DSE records:`;
      box.appendChild(note);
      const list = document.createElement('div');
      list.className = 'passages';
      for (const line of loose) list.appendChild(renderPassage(line, cur));
      box.appendChild(list);
    }
    return surfaces.length > MAX_PAGES ? `The range covers ${surfaces.length} manuscript pages; showing the first ${MAX_PAGES}.` : '';
  }

  /**
   * Add text to an element.  In the interwoven view, where `alt` (the
   * normalized text) differs from `base` it follows the differing words in
   * parentheses: `χοώμενος (χωόμενος)`.  A word the normalized text
   * adds is shown as `(word)`; one it omits is followed by `(∅)`.
   */
  function appendText(el, base, alt) {
    if (!WOVEN || alt === undefined || alt === base) { el.append(base); return; }
    weave(base, alt).forEach((seg, i) => {
      if (i) el.append(' ');
      if ('text' in seg) { el.append(seg.text); return; }
      if (seg.base) {
        const d = document.createElement('span');
        d.className = 'dip'; d.textContent = seg.base;
        el.append(d, ' ');
      }
      const a = document.createElement('span');
      a.className = 'alt';
      a.textContent = `(${seg.alt || '∅'})`;
      a.title = !seg.base ? 'added in the normalized text' : !seg.alt ? 'omitted in the normalized text' : 'normalized text';
      el.append(a);
    });
  }

  function renderPassage(line, cur) {
    const div = document.createElement('div');
    div.className = 'passage';
    const head = document.createElement('div');
    head.className = 'head';
    const ref = document.createElement('span');
    ref.className = 'ref'; ref.appendChild(pvPassageLink(cur.version.urn + line.ref, line.ref));
    const txt = document.createElement('span');
    txt.className = 'greek'; txt.lang = 'grc';
    const alt = cur.other ? cur.other.texts[cur.other.pos.get(line.ref)] : undefined;
    if (!fillScan(txt, cur.version.urn + line.ref, cur.kind)) { appendText(txt, line.text, alt); codeify(txt); }
    head.append(ref, txt);
    div.appendChild(head);

    const count = line.scholia.length;
    const groups = ALL ? versionGroups(line) : [];
    if (ALL && count > 0) div.appendChild(renderBreakdown(groups));
    if (count > 0) {
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'badge';
      btn.textContent = `${count} scholi${count === 1 ? 'on' : 'a'}`;
      btn.setAttribute('aria-expanded', 'false');
      btn.title = 'Show the scholia';
      head.appendChild(btn);
      let panel = null;
      btn.addEventListener('click', () => {
        const open = btn.getAttribute('aria-expanded') === 'true';
        if (!panel) {
          panel = document.createElement('div');
          panel.className = 'scholia';
          if (groups.length > 1) {
            for (const g of groups) {
              const h = document.createElement('div');
              h.className = 'vhead'; h.textContent = `${g.label}, ${g.scholia.length}`; h.title = g.full;
              panel.appendChild(h);
              for (const urn of g.scholia) panel.appendChild(renderScholion(urn, cur));
            }
          } else {
            for (const urn of line.scholia) panel.appendChild(renderScholion(urn, cur));
          }
          div.appendChild(panel);
        }
        panel.hidden = open;
        btn.setAttribute('aria-expanded', String(!open));
      });
    }
    return div;
  }

  /** A line's scholia grouped by the version they are indexed to, in the order of the version menu. */
  function versionGroups(line) {
    const order = new Map(versions.map((v, i) => [v.urn, i]));
    return Object.entries(line.byVersion)
      .map(([urn, scholia]) => {
        const v = versions.find(x => x.urn === urn);
        return { urn, scholia, full: v ? v.label : urn, label: v ? shortVersionLabel(v.label) : urn };
      })
      .sort((a, b) => (order.get(a.urn) ?? 99) - (order.get(b.urn) ?? 99));
  }

  /** "Venetus A 2 · Venetus B 2 · Escorial, Upsilon 1.1 2": how many scholia come from each version. */
  function renderBreakdown(groups) {
    const el = document.createElement('div');
    el.className = 'byms';
    el.setAttribute('aria-label', 'Scholia by version of the Iliad');
    for (const g of groups) {
      const s = document.createElement('span');
      s.className = 'ms'; s.title = `${g.scholia.length} indexed to ${g.full}`;
      const name = document.createElement('span');
      name.className = 'name'; name.textContent = g.label;
      s.append(name, ' ', String(g.scholia.length));
      el.appendChild(s);
    }
    return el;
  }

  function renderScholion(urn, cur) {
    const s = scholionPassage(textIndex, urn, cur.kind);
    const s2 = cur.other ? scholionPassage(textIndex, urn, cur.otherKind) : null;
    const d = document.createElement('div');
    d.className = 'scholion';
    const id = document.createElement('div');
    id.className = 'id'; id.appendChild(pvPassageLink(dseKey(urn) || urn, s.label));
    d.appendChild(id);
    const body = document.createElement('div');
    body.className = 'greek'; body.lang = 'grc';
    if (s.lemma) {
      const l = document.createElement('span');
      l.className = 'lemma';
      appendText(l, s.lemma, s2 ? s2.lemma : undefined);
      body.append(l, ' ');
    }
    if (s.comment) appendText(body, s.comment, s2 ? s2.comment : undefined);
    else body.append(s.lemma ? '' : '(text not available in this release)');
    d.appendChild(body);
    return d;
  }

  // --- loading -------------------------------------------------------------

  function showLoadError(err, hint) {
    setStatus('');
    const box = $('load-error');
    box.hidden = false;
    box.textContent = `Could not load the release automatically (${err && err.message ? err.message : err}). ${hint || ''}`;
    $('drop').hidden = false;
  }

  async function loadFile(file) {
    setStatus(`Reading ${file.name}…`);
    try { start(await readDroppedRelease(file)); }
    catch (e) { showLoadError(e, 'That file could not be read.'); }
  }

  $('file').addEventListener('change', e => { if (e.target.files[0]) loadFile(e.target.files[0]); });
  window.addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('dragging'); });
  window.addEventListener('dragleave', () => document.body.classList.remove('dragging'));
  window.addEventListener('drop', e => {
    e.preventDefault(); document.body.classList.remove('dragging');
    if (e.dataTransfer.files[0]) loadFile(e.dataTransfer.files[0]);
  });

  $('form').addEventListener('submit', e => { e.preventDefault(); show(); });
  if (ANY) $('codex').addEventListener('change', () => { $('results').hidden = true; $('error').textContent = ''; fillTexts(); });
  $('version').addEventListener('change', () => {
    renderKinds(); updateCoverage();
    if (ANY) { updateExamples(); $('results').hidden = true; $('error').textContent = ''; return; }
    if (!$('results').hidden) show();
  });
  if (SCAN) $('show-caes').addEventListener('change', () => { if (!$('results').hidden) show(); });
  if (!WOVEN) $('kinds').addEventListener('change', () => { if (!$('results').hidden) show(); });
  for (const b of document.querySelectorAll('.examples button')) {
    b.addEventListener('click', () => { $('ref').value = b.textContent; $('ref').focus(); });
  }

  (async function init() {
    try {
      start(await loadRelease());
    } catch (e) {
      showLoadError(e, 'If you are offline, load a copy of the release from your computer.');
    }
  })();
})();
