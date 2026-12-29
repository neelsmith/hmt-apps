// Browser UI for the HMT lexicon: the Liddell-Scott-Jones lexicon downloaded as a file of articles, searched by lemma.
// Uses the shared sources inlined ahead of this file (see index.html).  Address: `?q=<search string>`.
(function () {
  const $ = id => document.getElementById(id);
  const n = x => x.toLocaleString('en');
  const plural = (x, one, many) => `${n(x)} ${x === 1 ? one : many}`;
  const SHOWN = 300;           // most matches listed; a longer list is cut, since each is a folding item of the page
  function setStatus(msg) { $('status').textContent = msg; }

  /** @type {LexEntry[]} */ let lexicon = [];
  let timer = 0;

  /** @param {string} tag @param {string} [cls] @param {string} [text] */
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  /** Put the article in its item, once. @param {HTMLElement} body @param {LexEntry} e */
  function fillArticle(body, e) {
    if (body.dataset.filled) return;
    body.dataset.filled = '1';
    body.innerHTML = articleHtml(e.entry);
    body.appendChild(el('span', 'urn', e.urn));
  }

  function search() {
    const input = $('q').value;
    const box = $('results');
    box.textContent = '';
    const hits = searchLexicon(lexicon, input);
    if (!input.trim()) { $('count').textContent = ''; }
    else if (!hits.length) { $('count').textContent = fold(input) ? 'No lemma matches.' : 'Type some letters to search.'; }
    else $('count').textContent = hits.length > SHOWN
      ? `${plural(hits.length, 'lemma matches', 'lemmata match')}; the first ${n(SHOWN)} are listed (type more letters to narrow the search).`
      : plural(hits.length, 'lemma matches', 'lemmata match') + '.';
    const shown = hits.slice(0, SHOWN);
    for (const e of shown) {
      const d = el('details', 'entry');
      const s = el('summary');
      s.appendChild(el('span', 'key', e.key));
      if (e.lemma !== e.key) s.appendChild(el('span', 'lemma', e.lemma));
      d.appendChild(s);
      const body = el('div', 'article');
      d.appendChild(body);
      d.addEventListener('toggle', () => { if (d.open) fillArticle(body, e); });
      if (hits.length === 1) { d.open = true; fillArticle(body, e); }       // a single match is opened
      box.appendChild(d);
    }
    setQuery(input.trim() ? { q: input.trim() } : {}, true);
  }

  /** @type {LexEntry[]|null} */ let allArticles = null;
  /** @type {{folded: Set<string>, lexical: number}|null} */ let attested = null;
  let sources = { lex: '', lem: '' };

  function start() {
    if (!allArticles || !attested) return;
    lexicon = attestedEntries(allArticles, attested.folded);
    $('drop').hidden = true;
    $('app').hidden = false;
    setStatus(`${plural(lexicon.length, 'article', 'articles')} of ${n(allArticles.length)} (lemma attested in the HMT editions; from ${sources.lex} and ${sources.lem})`);
    const want = readParams(location.search, ['q']).q;
    if (want) $('q').value = want;
    search();
    $('q').focus();
  }

  const progress = what => p => setStatus(`${what} ${(p.read / 1e6).toFixed(0)} MB…`);

  /** @param {string} text @param {string} from */
  function takeLexicon(text, from) { allArticles = parseLexicon(text); sources.lex = from; }
  /** @param {ReadableStream<Uint8Array>} stream @param {string} from */
  async function takeLemmata(stream, from) { attested = await readLemmaSet(stream, { onProgress: progress('Reading the lemmatization:') }); sources.lem = from; }

  $('q').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(search, 150); });

  function showProblem(msg) {
    setStatus('');
    $('problem').textContent = msg;
    $('drop').hidden = false;
  }

  /** Load the files given, each recognized by its header line; the page starts once both kinds are there. @param {File[]} files */
  async function loadFiles(files) {
    for (const file of files) {
      setStatus(`Reading ${file.name}…`);
      try {
        const first = (await file.slice(0, 300).text()).split(/\r?\n/, 1)[0].trim();
        if (first === LEXICON_HEADER) takeLexicon(await file.text(), file.name);
        else if (first === LEMMATA_HEADER) await takeLemmata(file.stream(), file.name);
        else { showProblem(`${file.name}: not the lexicon (${LEXICON_HEADER}) or the lemmatization (${LEMMATA_HEADER}).`); return; }
      } catch (e) { showProblem(`${file.name}: ${e.message || e}`); return; }
    }
    missing();
  }

  /** Start if everything is there, else say what is missing. */
  function missing() {
    if (allArticles && attested) { start(); return; }
    setStatus('');
    $('drop').hidden = false;
    $('have').textContent = allArticles ? 'Still needed: the lemmatization (lemmata-current.cex).' : attested ? 'Still needed: the lexicon (lsj-articles.cex).' : '';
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
    const [lex, lem] = await Promise.allSettled([
      get(LEXICON_URL).then(async r => takeLexicon(await r.text(), 'shot.holycross.edu')),
      get(LEMMATA_URL).then(r => takeLemmata(/** @type {ReadableStream<Uint8Array>} */ (r.body), 'shot.holycross.edu')),
    ]);
    if (lex.status === 'fulfilled' && lem.status === 'fulfilled') { start(); return; }
    const bad = [lex, lem].map((x, i) => x.status === 'rejected' ? `${i ? LEMMATA_URL : LEXICON_URL} (${x.reason && x.reason.message || x.reason})` : '').filter(Boolean);
    showProblem(`Could not download ${bad.join(' or ')}. If you are offline, or the browser does not let this page read it, load saved copies.`);
    missing();
    $('problem').textContent = `Could not download ${bad.join(' or ')}. If you are offline, or the browser does not let this page read it, load saved copies.`;
  })();
})();
