// Browser UI for the lemmatization check: lemmata of the HMT lemmatization that have no article in the LSJ lexicon.
// Uses the shared sources inlined ahead of this file (see index.html).  Parameters: `?scope=all|iliad&sort=alpha|count`.
(function () {
  const $ = id => document.getElementById(id);
  const n = x => x.toLocaleString('en');
  const plural = (x, one, many) => `${n(x)} ${x === 1 ? one : many}`;
  const SHOWN = 300;                 // lemmata listed at first; a button lists more
  function setStatus(msg) { $('status').textContent = msg; }
  /** @param {string} tag @param {string} [cls] @param {string} [text] */
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }

  /** @type {LemmaData|null} */ let data = null;
  /** @type {Set<string>|null} */ let lexicon = null;
  let sources = { lex: '', lem: '', rel: '' };
  /** @type {Map<string, any>} */ let textIndex = new Map();
  let haveRelease = false;
  /** @type {MissingLemma[]} */ let missing = [];
  let shown = SHOWN;

  const counts = (passages, tokens) => `${plural(passages, 'passage', 'passages')}, ${plural(tokens, 'token', 'tokens')}`;

  /** The text of the passage of an occurrence, the token highlighted; as elements of `li`. */
  function drawPassage(li, o) {
    const head = el('span', 'urn');
    const a = /** @type {HTMLAnchorElement} */ (el('a', 'plink', o.key || o.passageUrn));
    appLink(a, 'manuscripts', { text: o.key || o.passageUrn });
    a.target = '_blank'; a.rel = 'noopener';
    a.title = 'Open this passage in the manuscripts app';
    head.appendChild(a);
    head.appendChild(document.createTextNode(`${o.n ? ` · token ${o.n}` : ''} · ${o.pos}`));
    li.appendChild(head);
    const parts = haveRelease && o.key ? passageText(textIndex, o.key, 'normalized').parts : [];
    if (!parts.length) {
      li.appendChild(el('div', 'part', haveRelease ? `The text of this passage is not in the HMT release. The token is “${o.token}”.` : `The token is “${o.token}”. (Load the HMT release to see the text of the passage.)`));
      return;
    }
    const loc = locateToken(parts, o.token, o.n, o.part);
    const h = loc.hits[0];
    parts.forEach((p, i) => {
      const line = el('div', 'part');
      line.lang = 'grc';
      if (parts.length > 1) line.appendChild(el('span', 'pn', p.part));
      if (h && h.part === i) {
        line.appendChild(document.createTextNode(p.text.slice(0, h.start)));
        line.appendChild(el('mark', '', p.text.slice(h.start, h.end)));
        line.appendChild(document.createTextNode(p.text.slice(h.end)));
      } else line.appendChild(document.createTextNode(p.text));
      li.appendChild(line);
    });
    if (!h) li.appendChild(el('div', 'warnnote', `The token “${o.token}” was not found in the text of the passage.`));
  }

  function drawOccurrences(box, m, f) {
    const ul = el('ul', 'occ');
    for (const o of formOccurrences(data, m, f)) { const li = el('li'); drawPassage(li, o); ul.appendChild(li); }
    box.appendChild(ul);
  }

  function drawForms(box, m) {
    for (const f of orderBy(m.forms, $('sort').value)) {
      const d = el('details', 'entry');
      const s = el('summary');
      s.appendChild(el('span', 'key', f.form));
      s.appendChild(el('span', 'n', counts(f.passages, f.tokens.length)));
      d.appendChild(s);
      const body = el('div');
      d.appendChild(body);
      d.addEventListener('toggle', () => { if (d.open && !body.firstChild) drawOccurrences(body, m, f); });
      box.appendChild(d);
    }
  }

  function draw() {
    const box = $('results');
    box.textContent = '';
    const list = orderBy(missing, $('sort').value);
    for (const m of list.slice(0, shown)) {
      const d = el('details', 'entry');
      const s = el('summary');
      s.appendChild(el('span', 'key', m.lemma));
      s.appendChild(el('span', 'n', `${plural(m.forms.length, 'form', 'forms')}; ${counts(m.passages, m.tokens)}`));
      d.appendChild(s);
      const body = el('div');
      d.appendChild(body);
      d.addEventListener('toggle', () => { if (d.open && !body.firstChild) drawForms(body, m); });
      box.appendChild(d);
    }
    $('more').hidden = list.length <= shown;
    if (list.length > shown) $('more').textContent = `Show more lemmata (${n(Math.min(SHOWN, list.length - shown))} of the ${n(list.length - shown)} left)`;
  }

  function check() {
    const scope = $('scope').value;
    missing = missingLemmata(data, lexicon, scope);
    shown = SHOWN;
    const all = data.list.length;
    $('count').textContent = `${plural(missing.length, 'lemma has', 'lemmata have')} no article in the lexicon, of ${n(all)} lemmata in the lemmatization` +
      (scope === 'iliad' ? ' (counting the Iliad only).' : '.');
    draw();
    setQuery({ scope: scope === 'all' ? null : scope, sort: $('sort').value === 'alpha' ? null : $('sort').value }, true);
  }

  function setStatusLine() {
    setStatus(`${plural(data.lexical, 'lexical token', 'lexical tokens')} of ${plural(data.list.length, 'lemma', 'lemmata')} checked against ${n(lexicon.size)} lexicon lemmata (${sources.lem}; ${sources.lex}${sources.rel ? `; text from ${sources.rel}` : ''})`);
  }

  function start() {
    if (!data || !lexicon) return;
    $('drop').hidden = true;
    $('app').hidden = false;
    setStatusLine();
    const p = readParams(location.search, ['scope', 'sort']);
    if (p.scope === 'iliad') $('scope').value = 'iliad';
    if (p.sort === 'count') $('sort').value = 'count';
    check();
  }

  $('scope').addEventListener('change', check);
  $('sort').addEventListener('change', () => { shown = SHOWN; draw(); setQuery({ scope: $('scope').value === 'all' ? null : $('scope').value, sort: $('sort').value === 'alpha' ? null : $('sort').value }, true); });
  $('more').addEventListener('click', () => { shown += SHOWN; draw(); });

  const progress = what => p => setStatus(`${what} ${(p.read / 1e6).toFixed(0)} MB…`);
  /** @param {string} text @param {string} from */
  function takeLexicon(text, from) { lexicon = lexiconLemmata(parseLexicon(text)); sources.lex = from; }
  /** @param {ReadableStream<Uint8Array>} stream @param {string} from */
  async function takeLemmata(stream, from) { data = await readLemmata(stream, { onProgress: progress('Reading the lemmatization:') }); sources.lem = from; }

  /** @param {import('../../hmt-release.js').HmtRelease} rel @param {string} from */
  function takeRelease(rel, from) {
    textIndex = buildTextIndex(rel);
    haveRelease = true;
    sources.rel = from;
    $('relnote').hidden = true;
    if (data && lexicon) { setStatusLine(); draw(); }
  }

  function showProblem(msg) { setStatus(''); $('problem').textContent = msg; $('drop').hidden = false; }

  function absent() {
    if (data && lexicon) { start(); return; }
    setStatus('');
    $('drop').hidden = false;
    $('have').textContent = lexicon ? 'Still needed: the lemmatization (lemmata-current.cex).' : data ? 'Still needed: the lexicon (lsj-articles.cex).' : '';
  }

  /** Load the files given, each recognized by its header line. @param {File[]} files */
  async function loadFiles(files) {
    for (const file of files) {
      setStatus(`Reading ${file.name}…`);
      try {
        const first = (await file.slice(0, 300).text()).split(/\r?\n/, 1)[0].trim();
        if (first === LEXICON_HEADER) takeLexicon(await file.text(), file.name);
        else if (/^#!(cexversion|citelibrary)/m.test(await file.slice(0, 4096).text())) {
          const rel = await readDroppedRelease(file);
          takeRelease(rel, file.name);
          continue;
        } else if (first === LEMMATA_HEADER) await takeLemmata(file.stream(), file.name);
        else { showProblem(`${file.name}: not the lexicon (${LEXICON_HEADER}), the lemmatization (${LEMMATA_HEADER}) or an HMT release.`); return; }
      } catch (e) { showProblem(`${file.name}: ${e.message || e}`); return; }
    }
    absent();
  }

  $('file').addEventListener('change', e => { if (e.target.files.length) loadFiles([...e.target.files]); });
  window.addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('dragging'); });
  window.addEventListener('dragleave', () => document.body.classList.remove('dragging'));
  window.addEventListener('drop', e => {
    e.preventDefault(); document.body.classList.remove('dragging');
    if (e.dataTransfer.files.length) loadFiles([...e.dataTransfer.files]);
  });

  (async function init() {
    setStatus('Downloading the lexicon and the lemmatization…');
    const get = async url => { const r = await fetch(url); if (!r.ok) throw new Error(`HTTP ${r.status}`); return r; };
    const [lex, lem, rel] = await Promise.allSettled([
      get(LEXICON_URL).then(async r => takeLexicon(await r.text(), 'shot.holycross.edu')),
      get(LEMMATA_URL).then(r => takeLemmata(/** @type {ReadableStream<Uint8Array>} */ (r.body), 'shot.holycross.edu')),
      loadRelease().then(r => takeRelease(r, 'the HMT release')),
    ]);
    if (rel.status === 'rejected') {
      $('relnote').hidden = false;
      $('relnote').textContent = `The HMT release could not be loaded (${rel.reason && rel.reason.message || rel.reason}), so passages are shown without their text. Drop a saved copy of hmt-current.cex on the page to see it.`;
    }
    if (lex.status === 'fulfilled' && lem.status === 'fulfilled') { start(); return; }
    const bad = [lex, lem].map((x, i) => x.status === 'rejected' ? `${i ? LEMMATA_URL : LEXICON_URL} (${x.reason && x.reason.message || x.reason})` : '').filter(Boolean);
    absent();
    $('problem').textContent = `Could not download ${bad.join(' or ')}. If you are offline, or the browser does not let this page read it, load saved copies.`;
  })();
})();
