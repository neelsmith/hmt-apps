// hexameterpluslsj.html: as hexametergrid.html (scans the meter of lines of Homeric verse typed or pasted into a box and shows each
// syllable with its quantity above it), but where the rules leave a line with more than one reading the vowel lengths marked on the headwords
// of the LSJ lexicon are used to narrow them (src/hexameter-lsj.js, src/lsj-length.js).  No release is read.
(() => {
  const $ = id => document.getElementById(id);
  const EXAMPLE = [
    'Μῆνιν ἄειδε θεὰ Πηληϊάδεω Ἀχιλῆος',
    'οὐλομένην, ἣ μυρί᾽ Ἀχαιοῖς ἄλγε᾽ ἔθηκε,',
    'πολλὰς δ᾽ ἰφθίμους ψυχὰς Ἄϊδι προΐαψεν',
    'ἡρώων, αὐτοὺς δὲ ἑλώρια τεῦχε κύνεσσιν',
    'οἰωνοῖσί τε πᾶσι, Διὸς δ᾽ ἐτελείετο βουλή,',
  ].join('\n');

  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

  /** @type {import('../../lsj-length.js').LengthIndex | null} */ let lsj = null;      // the marked headwords, when they are loaded
  const setLsjStatus = msg => { $('lsj-status').textContent = msg; };
  let showCaesura = false;       // the main caesura is marked only if the user asks

  const drawReading = r => renderScannedLine(r, { showCaesura });

  function draw() {
    const out = $('out');
    out.textContent = '';
    const input = $('input').value.split(/\r?\n/);
    let lines = 0, ok = 0, multi = 0, none = 0, settled = 0;
    input.forEach((raw, k) => {
      if (!raw.trim()) return;
      lines++;
      const res = scanWithLsj(raw, lsj);
      const sec = el('section', 'line' + (res.status === 'ok' ? '' : res.readings.length ? ' multi' : ' none'));
      const h = el('h2'); h.append(el('b', '', `Line ${k + 1}`), res.readings.length > 1 ? ` · ${res.status}` : '');
      sec.appendChild(h);
      if (res.used.length) {
        const n = res.before, m = res.readings.length;
        const p = el('p', 'lsj');
        p.append(`LSJ narrowed ${n} readings to ${m}: `);
        res.used.forEach((u, i) => {
          if (i) p.append('; ');
          const k = el('i', '', u.key); k.lang = 'grc';
          p.append(`${u.vowel} of `, k, ` ${u.sign === '+' ? 'long' : 'short'}`);
        });
        sec.appendChild(p);
      }
      if (res.skipped.length) {
        const p = el('p', 'lsj skip');
        p.append('Not used, because no reading is left: ');
        res.skipped.forEach((u, i) => {
          if (i) p.append('; ');
          const k = el('i', '', u.key); k.lang = 'grc';
          p.append(`${u.vowel} of `, k, ` ${u.sign === '+' ? 'long' : 'short'}`);
        });
        sec.appendChild(p);
      }
      if (!res.readings.length) { none++; sec.appendChild(el('p', 'problem', res.status === 'no scansion' ? 'No scansion.' : `No scansion (${res.status}).`)); const o = el('div', 'orig', res.text); o.lang = 'grc'; sec.appendChild(o); }
      else {
        if (res.readings.length === 1) { ok++; if (res.used.length) settled++; } else multi++;
        res.readings.forEach((r, i) => {
          if (res.readings.length > 1) sec.appendChild(el('h2', '', `Reading ${i + 1} of ${res.readings.length}`));
          { const w = el('div'); w.appendChild(drawReading(r)); sec.appendChild(w); }
        });
      }
      out.appendChild(sec);
    });
    $('summary').textContent = lines ? `${lines} ${lines === 1 ? 'line' : 'lines'}: ${ok} with one reading${settled ? ` (${settled} settled by the LSJ)` : ''}, ${multi} with several, ${none} without a scansion.` : '';
  }

  $('show-caesura').addEventListener('change', e => { showCaesura = e.target.checked; draw(); });
  let timer = 0;
  $('input').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(draw, 250); });
  $('example').addEventListener('click', () => { $('input').value = EXAMPLE; draw(); });
  $('clear').addEventListener('click', () => { $('input').value = ''; draw(); $('input').focus(); });

  // --- the LSJ lexicon (about 40 MB, downloaded when the page opens) ---------------------------------------------------------------

  function useLexicon(text, from) {
    const keys = parseMarkedKeys(text);
    lsj = buildLengthIndex(keys);
    setLsjStatus(`LSJ: ${keys.length.toLocaleString('en')} headwords that mark a vowel length (from ${from})`);
    $('drop').hidden = true;
    draw();
  }

  function lexiconProblem(msg) {
    setLsjStatus('LSJ lexicon not loaded: the scansion is that of the rules alone.');
    $('problem').textContent = msg;
    $('drop').hidden = false;
  }

  async function loadFile(file) {
    setLsjStatus(`Reading ${file.name}…`);
    try { useLexicon(await file.text(), file.name); }
    catch (e) { lexiconProblem(`${file.name}: ${e.message || e}`); }
  }

  $('file').addEventListener('change', e => { if (e.target.files[0]) loadFile(e.target.files[0]); });
  window.addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('dragging'); });
  window.addEventListener('dragleave', () => document.body.classList.remove('dragging'));
  window.addEventListener('drop', e => {
    e.preventDefault(); document.body.classList.remove('dragging');
    if (e.dataTransfer.files[0]) loadFile(e.dataTransfer.files[0]);
  });

  (async function init() {
    try {
      const resp = await fetch(LEXICON_URL);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const total = Number(resp.headers.get('content-length')) || 0;
      const reader = /** @type {ReadableStream<Uint8Array>} */ (resp.body).getReader();
      const dec = new TextDecoder('utf-8');
      let text = '', read = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        read += value.length;
        text += dec.decode(value, { stream: true });
        setLsjStatus(`Loading the LSJ lexicon: ${(read / 1048576).toFixed(0)} MB${total ? ` of ${(total / 1048576).toFixed(0)} MB` : ''}`);
      }
      text += dec.decode();
      setLsjStatus('Reading the LSJ lexicon…');
      await new Promise(r => setTimeout(r, 0));
      useLexicon(text, 'shot.holycross.edu');
    } catch (e) {
      lexiconProblem(`Could not download ${LEXICON_URL} (${e instanceof TypeError ? 'the server cannot be reached, or does not let this page read the file' : (e.message || e)}).`);
    }
  })();
})();
