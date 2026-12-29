// Browser UI for the orthography check of the normalized editions of a release.
// Uses the shared sources inlined ahead of this file (see index.html).  Parameter: `?sort=alpha|count`.
(function () {
  const $ = id => document.getElementById(id);
  const n = x => x.toLocaleString('en');
  const plural = (x, one, many) => `${n(x)} ${x === 1 ? one : many}`;
  const SHOWN = 300;           // words listed at first in each check; a button lists more
  function setStatus(msg) { $('status').textContent = msg; }
  /** @param {string} tag @param {string} [cls] @param {string} [text] */
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }

  /** @type {Map<string, any>} */ let textIndex = new Map();
  /** @type {ReturnType<typeof checkTexts> | null} */ let result = null;
  /** @type {Record<string, number>} */ const shown = {};
  /** @type {Map<string, string>} */ let labels = new Map();

  /** Version-level URN of the passage and the part (`lemma`, `comment`) of a stored reference. */
  function passageOf(textUrn, ref) {
    const m = /^(.*?)(?:\.(lemma|comment))?$/.exec(ref);
    return { key: (ctsVersionOf(textUrn) ?? textUrn) + m[1], part: m[2] ?? '' };
  }

  function drawOccurrence(ul, o) {
    const t = textIndex.get(o.text);
    const text = t.texts[o.i];
    const { key, part } = passageOf(o.text, t.refs[o.i]);
    const li = el('li');
    const head = el('span', 'urn');
    const a = /** @type {HTMLAnchorElement} */ (el('a', 'plink', key));
    appLink(a, 'manuscripts', { text: key });
    a.target = '_blank'; a.rel = 'noopener';
    a.title = 'Open this passage in the manuscripts app';
    head.appendChild(a);
    if (part) head.appendChild(document.createTextNode(` · ${part}`));
    li.appendChild(head);
    const line = el('div', 'part');
    line.lang = 'grc';
    line.appendChild(document.createTextNode(text.slice(0, o.start)));
    line.appendChild(el('mark', '', text.slice(o.start, o.end)));
    line.appendChild(document.createTextNode(text.slice(o.end)));
    li.appendChild(line);
    ul.appendChild(li);
  }

  function drawWord(box, g) {
    const d = el('details', 'entry');
    const s = el('summary');
    const w = el('span', 'key', g.word);
    w.lang = 'grc';
    s.appendChild(w);
    s.appendChild(el('span', 'n', `${plural(g.count, 'occurrence', 'occurrences')}${g.passages !== g.count ? `, ${plural(g.passages, 'passage', 'passages')}` : ''}`));
    d.appendChild(s);
    const body = el('div');
    d.appendChild(body);
    d.addEventListener('toggle', () => {
      if (!d.open || body.firstChild) return;
      const ul = el('ul', 'occ');
      for (const o of g.occurrences) drawOccurrence(ul, o);
      body.appendChild(ul);
    });
    box.appendChild(d);
  }

  /** The words of a list as folding items, `SHOWN` at first. @param {HTMLElement} box @param {WordGroup[]} list @param {string} id */
  function drawWords(box, list, id) {
    box.textContent = '';
    if (!list.length) { box.appendChild(el('p', 'note', 'None found.')); return; }
    const upto = Math.min(list.length, shown[id] ?? (shown[id] = SHOWN));
    const items = el('div');
    for (const g of list.slice(0, upto)) drawWord(items, g);
    box.appendChild(items);
    if (list.length > upto) {
      const b = el('button', 'btn', `Show more words (${n(Math.min(SHOWN, list.length - upto))} of the ${n(list.length - upto)} left)`);
      b.addEventListener('click', () => { shown[id] += SHOWN; drawWords(box, list, id); });
      box.appendChild(el('p')).appendChild(b);
    }
  }

  const counted = list => `${plural(list.length, 'word', 'words')}, ${plural(list.reduce((a, g) => a + g.count, 0), 'occurrence', 'occurrences')}`;
  /** Letters that words without a breathing can start with, in alphabetical order. */
  const VOWEL_ORDER = [...'αεηιουω'];
  const openLetters = new Set();

  /** The body of an open check: the words, or for the words without a breathing the letters they start with. @param {{id: string}} c @param {HTMLElement} body */
  function drawCheckBody(c, body) {
    const list = orderWords(result.checks[c.id], $('sort').value);
    body.textContent = '';
    if (c.id !== 'breathing') { drawWords(body, list, c.id); return; }
    const by = new Map();
    for (const g of list) {
      const letter = g.word.normalize('NFD')[0].toLowerCase();
      if (!by.has(letter)) by.set(letter, []);
      by.get(letter).push(g);
    }
    const letters = [...by.keys()].sort((x, y) => (VOWEL_ORDER.indexOf(x) + 1 || 99) - (VOWEL_ORDER.indexOf(y) + 1 || 99) || (x < y ? -1 : 1));
    for (const letter of letters) {
      const words = by.get(letter);
      const d = el('details', 'entry');
      const s = el('summary');
      const k = el('span', 'key', letter);
      k.lang = 'grc';
      s.appendChild(k);
      s.appendChild(el('span', 'n', counted(words)));
      d.appendChild(s);
      const inner = el('div');
      d.appendChild(inner);
      const id = `${c.id}-${letter}`;
      d.addEventListener('toggle', () => {
        if (d.open) { openLetters.add(id); if (!inner.firstChild) drawWords(inner, words, id); }
        else openLetters.delete(id);
      });
      body.appendChild(d);
      if (openLetters.has(id)) d.open = true;
    }
  }

  /** The folding item of a check; its content is made when it is first opened, and again when the order changes. @param {{id: string, label: string}} c @param {HTMLElement} box */
  function makeCheck(c, box) {
    const d = el('details', 'entry check');
    const s = el('summary');
    s.appendChild(el('h2', '', c.label));
    s.appendChild(el('span', 'n', counted(result.checks[c.id])));
    d.appendChild(s);
    const body = el('div', 'checkbody');
    d.appendChild(body);
    d.addEventListener('toggle', () => { if (d.open && !body.firstChild) drawCheckBody(c, body); });
    box.appendChild(d);
  }

  /** The order changed: draw again what is open. */
  function draw() {
    for (const k of Object.keys(shown)) delete shown[k];
    for (const c of CHECKS) {
      const body = document.querySelector(`#check-${c.id} .checkbody`);
      if (body && body.firstChild) drawCheckBody(c, /** @type {HTMLElement} */ (body));
    }
    setQuery({ sort: $('sort').value === 'alpha' ? null : $('sort').value }, true);
  }

  function start(release) {
    setStatus('Checking…');
    textIndex = buildTextIndex(release);
    result = checkTexts(textIndex);
    $('drop').hidden = true;
    $('app').hidden = false;
    const box = $('checks');
    box.textContent = '';
    for (const c of CHECKS) { const s = el('section'); s.id = 'check-' + c.id; makeCheck(c, s); box.appendChild(s); }
    setStatus(`${release.library.name} · ${plural(result.words, 'word', 'words')} in ${plural(result.passages, 'passage', 'passages')} of ${plural(result.texts, 'normalized text', 'normalized texts')}`);
    $('count').textContent = CHECKS.map(c => `${plural(result.checks[c.id].length, 'word', 'words')} ${c.id === 'breathing' ? 'without a breathing' : 'that do not start with a letter'}`).join('; ') + '.';
    if (readParams(location.search, ['sort']).sort === 'count') $('sort').value = 'count';
    setQuery({ sort: $('sort').value === 'alpha' ? null : $('sort').value }, true);
  }

  $('sort').addEventListener('change', draw);

  function showProblem(msg) { setStatus(''); $('problem').textContent = msg; $('drop').hidden = false; }

  async function loadFile(file) {
    setStatus(`Reading ${file.name}…`);
    try { start(await readDroppedRelease(file)); }
    catch (e) { showProblem(`${file.name}: ${e.message || e}`); }
  }
  $('file').addEventListener('change', e => { if (e.target.files[0]) loadFile(e.target.files[0]); });
  window.addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('dragging'); });
  window.addEventListener('dragleave', () => document.body.classList.remove('dragging'));
  window.addEventListener('drop', e => {
    e.preventDefault(); document.body.classList.remove('dragging');
    if (e.dataTransfer.files[0]) loadFile(e.dataTransfer.files[0]);
  });

  (async function init() {
    try { start(await loadRelease()); }
    catch (e) { showProblem(`Could not load the current HMT release (${e.message || e}). If you are offline, or the browser does not let this page read it, load a saved copy.`); }
  })();
})();
