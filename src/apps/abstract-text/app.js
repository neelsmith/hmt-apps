// Browser UI for the abstract-text app: the texts of a manuscript read by passage, not by page.  Uses the shared parser, the
// text index, the Iliad-scholia logic and `abstract-text.js`, which the build inlines ahead of this file.
(function () {
  initMarksSwitch(document.getElementById('choices'));
  const MAX_UNITS = 1000;          // passages shown at once
  const MAX_TARGET_LINES = 40;     // Iliad lines shown under one scholion for one commentary relation
  const $ = id => document.getElementById(id);

  /** @type {any} */ let release = null;
  /** @type {Map<string, any>} */ let textIndex = new Map();
  /** @type {any[]} */ let pairs = [];
  /** @type {Map<string, string[]>} */ let targets = new Map();
  /** @type {Map<string, {workTitle: string, versionLabel: string}>} */ let catalog = new Map();
  /** @type {any[]} */ let listing = [];
  /** The units of each text, by text URN; the scholia on the lines of each Iliad text, by text URN. */
  const unitsCache = new Map();
  const spanCache = new Map();
  /** @type {{start: number, end: number} | null} */ let range = null;
  let step = 10;                   // passages moved by Previous and Next: how many the reader asked for

  onMarksChange(() => { if (release && !$('results').hidden) render(); });   // the text index has changed in place

  function setStatus(msg) { $('status').textContent = msg; }

  function start(rel) {
    release = rel;
    textIndex = buildTextIndex(rel);
    pairs = commentaryPairs(rel);
    targets = commentaryTargets(pairs);
    catalog = new Map(rel.ctsCatalog().map(c => [c.urn, { workTitle: c.workTitle, versionLabel: c.versionLabel }]));
    unitsCache.clear(); spanCache.clear();
    listing = codexTexts(codices(rel), indexPages(rel).surfacesOf, textIndex, rel.ctsCatalog());
    fillCodexes();
    for (const r of document.querySelectorAll('input[name=kind]')) r.disabled = false;
    $('load-error').hidden = true;
    $('drop').hidden = true;
    $('results').hidden = true;
    $('passage-field').hidden = true;
    setStatus(listing.length
      ? `${rel.library.name}: ${listing.length} manuscript${listing.length === 1 ? '' : 's'} with online texts.`
      : `${rel.library.name}: the DSE records place no online text on a manuscript page.`);
    applyUrnParam();
  }

  // --- the menus -----------------------------------------------------------

  function fillCodexes() {
    const sel = $('codex');
    sel.textContent = '';
    sel.appendChild(new Option('Choose a manuscript…', ''));
    for (const x of listing) sel.appendChild(new Option(x.codex.label, x.codex.urn));
    sel.disabled = listing.length === 0;
    fillTexts();
  }

  function fillTexts() {
    const sel = $('text');
    sel.textContent = '';
    const entry = listing.find(x => x.codex.urn === $('codex').value);
    sel.appendChild(new Option(entry ? 'Choose a text…' : '', ''));
    for (const t of entry ? entry.texts : []) sel.appendChild(new Option(t.label, t.version));
    sel.disabled = !entry;
    chooseText();
  }

  /** The passage box appears once there is a text; it starts with the first passages of the text. */
  function chooseText() {
    $('results').hidden = true;
    $('error').textContent = '';
    range = null;
    const cur = currentText();
    $('passage-field').hidden = !cur;
    if (!cur) return;
    const ex = exampleRefs(cur.units);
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
    hint.append('. Passages follow the order of the text; Previous and Next move by as many passages as you ask for.');
    $('coverage').textContent = coverage(cur.units);
  }

  /** "This text has books 1–24." for a text whose references begin with a number. @param {any} units */
  function coverage(units) {
    const tops = [...new Set(units.refs.map(r => r.split('.')[0]))];
    const nums = tops.filter(t => /^\d+$/.test(t)).map(Number).sort((a, b) => a - b);
    if (!nums.length || nums.length !== tops.length) return '';
    const runs = [];
    for (const n of nums) {
      const last = runs[runs.length - 1];
      if (last && n === last[1] + 1) last[1] = n; else runs.push([n, n]);
    }
    const label = runs.map(([a, b]) => a === b ? String(a) : b === a + 1 ? `${a}, ${b}` : `${a}–${b}`).join(', ');
    return `This text has ${nums.length === 1 ? 'book' : 'books'} ${label}.`;
  }

  function currentKind() {
    const r = document.querySelector('input[name=kind]:checked');
    return r ? r.value : 'normalized';
  }

  /**
   * The text chosen in the menus, in the edition asked for (the first it has if it has not that one).
   * @returns {{version: string, label: string, kind: string, asked: string, text: any, units: any} | null}
   */
  function currentText() {
    const version = $('text').value;
    if (!version) return null;
    const asked = currentKind();
    const texts = textsOfVersion(textIndex, version);
    const pick = texts.find(t => t.kind === asked) || texts[0];
    const text = pick && textIndex.get(pick.urn);
    if (!text) return null;
    let units = unitsCache.get(text.urn);
    if (!units) { units = textUnits(text); unitsCache.set(text.urn, units); }
    const entry = listing.find(x => x.codex.urn === $('codex').value);
    const label = (entry && entry.texts.find(t => t.version === version) || { label: version }).label;
    return { version, label, kind: pick.kind, asked, text, units };
  }

  // --- showing a passage ---------------------------------------------------

  /** Show the passage in the box.  @param {boolean} [keepStep] Keep the number to move by (the edition was changed). */
  function show(keepStep) {
    const cur = currentText();
    $('error').textContent = '';
    if (!cur) return;
    const r = resolveUnits(cur.units, $('ref').value);
    if ('error' in r) {
      $('error').textContent = `${cur.label}: ${r.error}`;
      $('results').hidden = true;
      return;
    }
    range = r.end - r.start + 1 > MAX_UNITS ? { start: r.start, end: r.start + MAX_UNITS - 1 } : r;
    capped = range.end < r.end;
    if (!keepStep || range.end - range.start + 1 > step) step = range.end - range.start + 1;
    render();
  }
  let capped = false;

  function render() {
    const cur = currentText();
    if (!cur || !range) return;
    const { units, text } = cur;
    const n = range.end - range.start + 1;
    const iliad = isIliadVersion(cur.version);
    /** @type {Map<number, string[]>} */ let scholia = new Map();
    if (iliad) {
      let spans = spanCache.get(text.urn);
      if (!spans) { spans = commentarySpans(pairs, cur.version, text).spans; spanCache.set(text.urn, spans); }
      const p0 = text.pos.get(units.refs[range.start]), p1 = text.pos.get(units.refs[range.end]);
      if (p0 !== undefined && p1 !== undefined) scholia = scholiaOnRange(spans, { start: p0, end: p1 });
    }
    const all = new Set([...scholia.values()].flat());
    const ref = rangeRef(units, range);
    $('summary').textContent = `${cur.label}, ${ref}: ${n} passage${n === 1 ? '' : 's'}` +
      (iliad ? `, ${all.size} scholi${all.size === 1 ? 'on' : 'a'}` : '') +
      ` (${cur.kind} edition)`;
    const notes = [];
    if (cur.kind !== cur.asked) notes.push(`This text has no ${cur.asked} edition; showing the ${cur.kind} edition.`);
    if (capped) notes.push(`Showing the first ${MAX_UNITS} passages of the range.`);
    $('notes').textContent = notes.join(' ');
    $('notes').hidden = notes.length === 0;

    const box = $('passages');
    box.textContent = '';
    const grouped = sectionOf(cur.version + units.refs[range.start]) === 'scholia';
    for (let u = range.start; u <= range.end; u++) {
      const pos = text.pos.get(units.refs[u]);
      box.appendChild(renderUnit(cur, u, grouped, iliad && pos !== undefined ? scholia.get(pos) || [] : null));
    }
    renderPagers(cur, all.size > 0);
    $('results').hidden = false;
    setQuery({ text: text.urn + ref }, true);   // the address is now a bookmark of this passage
  }

  /** A link to a passage in the manuscripts app.  @param {string} urn @param {string} label */
  function plink(urn, label) {
    const a = document.createElement('a');
    a.className = 'plink';
    a.textContent = label;
    appLink(a, 'manuscripts', { text: urn });
    a.target = '_blank';
    a.rel = 'noopener';
    a.title = 'Open this passage in the manuscripts app';
    return a;
  }

  /** The text of a unit, with the lemma of a scholion set off.  @param {any} cur @param {number} u */
  function fillGreek(el, cur, u) {
    el.lang = 'grc';
    const parts = unitText(cur.text, cur.units, u).filter(p => p.text.trim());
    if (!parts.length) { el.append('(no text)'); return; }
    parts.forEach((p, i) => {
      if (i) el.append(' ');
      if (p.part === 'lemma') {
        const l = document.createElement('span');
        l.className = 'lemma'; l.textContent = p.text;
        el.append(l);
      } else el.append(p.text);
    });
    codeify(el);
  }

  /**
   * One passage: its reference (a link), its text, and either the number of scholia on it (an *Iliad* line; they unfold) or,
   * for a scholion, the *Iliad* lines it comments on.
   * @param {any} cur @param {number} u @param {boolean} scholion @param {string[] | null} onLine  The scholia on the line, or null for a text that has none.
   */
  function renderUnit(cur, u, scholion, onLine) {
    const ref = cur.units.refs[u];
    const div = document.createElement('div');
    div.className = 'passage';
    const head = document.createElement('div');
    head.className = 'head';
    const r = document.createElement('span');
    r.className = 'ref'; r.appendChild(plink(cur.version + ref, ref));
    const g = document.createElement('span');
    g.className = 'greek';
    fillGreek(g, cur, u);
    head.append(r, g);
    div.appendChild(head);
    if (onLine && onLine.length) {
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'badge';
      btn.textContent = `${onLine.length} scholi${onLine.length === 1 ? 'on' : 'a'}`;
      btn.setAttribute('aria-expanded', 'false');
      btn.title = 'Show the scholia';
      head.appendChild(btn);
      /** @type {HTMLElement | null} */ let panel = null;
      btn.addEventListener('click', () => {
        const open = btn.getAttribute('aria-expanded') === 'true';
        if (!panel) {
          panel = document.createElement('div');
          panel.className = 'scholia';
          for (const urn of onLine) panel.appendChild(renderScholion(urn, cur.kind));
          div.appendChild(panel);
        }
        panel.hidden = open;
        btn.setAttribute('aria-expanded', String(!open));
      });
    }
    if (scholion) div.appendChild(renderCommented(cur, ref));
    return div;
  }

  /** A scholion indexed to a line, as it unfolds under the line.  @param {string} urn @param {string} kind */
  function renderScholion(urn, kind) {
    const s = scholionPassage(textIndex, urn, kind);
    const d = document.createElement('div');
    d.className = 'scholion';
    const id = document.createElement('div');
    id.className = 'id'; id.appendChild(plink(dseKey(urn) || urn, s.label));
    d.appendChild(id);
    const body = document.createElement('div');
    body.className = 'greek'; body.lang = 'grc';
    if (s.lemma) {
      const l = document.createElement('span');
      l.className = 'lemma'; l.textContent = s.lemma;
      body.append(l, ' ');
    }
    body.append(s.comment || (s.lemma ? '' : '(text not available in this release)'));
    codeify(body);
    d.appendChild(body);
    return d;
  }

  /** The *Iliad* lines a scholion comments on, from the commentary index.  @param {any} cur @param {string} ref */
  function renderCommented(cur, ref) {
    const box = document.createElement('div');
    box.className = 'commented';
    const list = targets.get(cur.version + ref) || [];
    if (!list.length) {
      const none = document.createElement('div');
      none.className = 'thead bad';
      none.textContent = 'Not indexed to a passage of the Iliad.';
      box.appendChild(none);
      return box;
    }
    for (const target of list) {
      const t = resolveTarget(target, textIndex, cur.kind);
      const meta = catalog.get(t.version);
      const where = `${meta ? shortVersionLabel(meta.versionLabel) : t.version} ${t.ref}`;
      const head = document.createElement('div');
      head.className = 'thead';
      head.append('Comments on ', plink(t.version + t.ref, where));
      if (!('error' in t) && t.sub) head.append(` (“${t.sub}”)`);
      if ('error' in t) {
        head.classList.add('bad');
        head.append(` — ${t.error === 'no online text' ? 'this version has no online text' : 'not a line in the text'}`);
        box.appendChild(head);
        continue;
      }
      box.appendChild(head);
      const last = Math.min(t.end, t.start + MAX_TARGET_LINES - 1);
      for (let i = t.start; i <= last; i++) {
        const row = document.createElement('div');
        row.className = 'cline';
        const r = document.createElement('span');
        r.className = 'ref'; r.appendChild(plink(t.version + t.text.refs[i], t.text.refs[i]));
        const g = document.createElement('span');
        g.className = 'greek'; g.lang = 'grc'; g.textContent = t.text.texts[i];
        codeify(g);
        row.append(r, g);
        box.appendChild(row);
      }
      if (t.end > last) {
        const more = document.createElement('p');
        more.className = 'more';
        more.textContent = `… and ${t.end - last} more line${t.end - last === 1 ? '' : 's'} (${t.text.refs[last + 1]}–${t.text.refs[t.end]}).`;
        box.appendChild(more);
      }
    }
    return box;
  }

  // --- moving by passages --------------------------------------------------

  /** Previous and Next, above and below the passages, and (for lines with scholia) one button to unfold them all. */
  function renderPagers(cur, hasScholia) {
    for (const id of ['pager-top', 'pager-bottom']) {
      const el = $(id);
      el.textContent = '';
      const prev = shiftRange(cur.units, range, -1, step);
      const next = shiftRange(cur.units, range, 1, step);
      const count = r => r.end - r.start + 1;
      const b1 = document.createElement('button');
      b1.type = 'button'; b1.className = 'btn';
      b1.textContent = `‹ Previous ${prev ? count(prev) : step}`;
      b1.disabled = !prev;
      b1.addEventListener('click', () => move(-1, id === 'pager-bottom'));
      const where = document.createElement('span');
      where.className = 'where';
      where.textContent = `passages ${range.start + 1}–${range.end + 1} of ${cur.units.refs.length}`;
      const b2 = document.createElement('button');
      b2.type = 'button'; b2.className = 'btn';
      b2.textContent = `Next ${next ? count(next) : step} ›`;
      b2.disabled = !next;
      b2.addEventListener('click', () => move(1, id === 'pager-bottom'));
      el.append(b1, where, b2);
      if (hasScholia && id === 'pager-top') {
        const all = document.createElement('button');
        all.type = 'button'; all.className = 'btn tools';
        all.textContent = 'Unfold all scholia';
        all.addEventListener('click', () => {
          const open = all.dataset.open !== '1';
          for (const b of document.querySelectorAll('#passages .badge')) {
            if ((b.getAttribute('aria-expanded') === 'true') !== open) b.click();
          }
          all.dataset.open = open ? '1' : '0';
          all.textContent = open ? 'Fold all scholia' : 'Unfold all scholia';
        });
        el.append(all);
      }
    }
  }

  /** Show the next or previous passages.  @param {1 | -1} dir @param {boolean} fromBottom */
  function move(dir, fromBottom) {
    const cur = currentText();
    if (!cur || !range) return;
    const to = shiftRange(cur.units, range, dir, step);
    if (!to) return;
    range = to;
    capped = false;
    $('ref').value = rangeRef(cur.units, range);
    render();
    if (fromBottom) $('results').scrollIntoView({ block: 'start' });
  }

  // --- opening at an address -----------------------------------------------

  /**
   * Open at the text and passage given in the address of the page (`text`, no `#`), as in
   * `abstract-text.html?text=urn:cts:greekLit:tlg5026.msA.hmt.diplomatic:1.1-1.10`: a version of a text, optionally its edition,
   * optionally a passage or range, which is then shown at once.
   */
  function applyUrnParam() {
    const param = readParams(location.search).text;
    if (!param) return;
    const m = /^urn:cts:[^:]+:([^:]+):(.*)$/.exec(param);
    const version = m && ctsVersionOf(param);
    if (!m || !version) { $('error').textContent = `"${param}" is not a CTS URN (expected something like urn:cts:greekLit:tlg0012.tlg001.msA:1.1-1.10).`; return; }
    const entry = listing.find(x => x.texts.some(t => t.version === version));
    if (!entry) { $('error').textContent = `${version} is not an online text placed on a manuscript page in this release.`; return; }
    $('codex').value = entry.codex.urn;
    fillTexts();
    $('text').value = version;
    const kind = m[1].split('.')[3];
    const radio = [...document.querySelectorAll('input[name=kind]')].find(r => r.value === kind);
    if (radio) radio.checked = true;
    chooseText();
    if (m[2].trim()) { $('ref').value = m[2].trim(); show(); }
  }

  // --- loading ---------------------------------------------------------------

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
  $('codex').addEventListener('change', fillTexts);
  $('text').addEventListener('change', chooseText);
  $('kinds').addEventListener('change', () => { if ($('text').value && !$('results').hidden) show(true); });

  (async function init() {
    $('codex').appendChild(new Option('Loading…', ''));
    try {
      start(await loadRelease());
    } catch (e) {
      showLoadError(e, 'If you are offline, load a copy of the release from your computer.');
    }
  })();
})();
