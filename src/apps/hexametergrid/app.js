// hexametergrid.html: scans the meter of lines of Homeric verse typed or pasted into a box and shows each syllable with its
// quantity above it. No release is read; the analyzer is src/hexameter.js.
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

  let showCaesura = false;       // the main caesura is marked only if the user asks

  function drawReading(r) {
    const box = el('div', 'scan');
    r.syllables.forEach((s, i) => {
      const c = el('span', 'syl' + (s.foot ? ' foot' : '') + (s.wordEnd && i < r.syllables.length - 1 ? ' gap' : ''));
      c.appendChild(el('span', 'q', QUANTITY_MARKS[s.q] || '?'));
      const t = el('span', 't', s.text); t.lang = 'grc';
      c.appendChild(t);
      box.appendChild(c);
      if (showCaesura && i === r.caesuraAfter) { const m = el('span', 'caes', '‖'); m.title = 'main caesura'; box.appendChild(m); }
    });
    return box;
  }

  function draw() {
    const out = $('out');
    out.textContent = '';
    const input = $('input').value.split(/\r?\n/);
    let lines = 0, ok = 0, multi = 0, none = 0;
    input.forEach((raw, k) => {
      if (!raw.trim()) return;
      lines++;
      const res = scanLineDisplay(raw);
      const sec = el('section', 'line' + (res.status === 'ok' ? '' : res.readings.length ? ' multi' : ' none'));
      const h = el('h2'); h.append(el('b', '', `Line ${k + 1}`), res.readings.length > 1 ? ` · ${res.status}` : '');
      sec.appendChild(h);
      if (!res.readings.length) { none++; sec.appendChild(el('p', 'problem', res.status === 'no scansion' ? 'No scansion.' : `No scansion (${res.status}).`)); const o = el('div', 'orig', res.text); o.lang = 'grc'; sec.appendChild(o); }
      else {
        if (res.readings.length === 1) ok++; else multi++;
        res.readings.forEach((r, i) => {
          if (res.readings.length > 1) sec.appendChild(el('h2', '', `Reading ${i + 1} of ${res.readings.length}`));
          sec.appendChild(drawReading(r));
        });
      }
      out.appendChild(sec);
    });
    $('summary').textContent = lines ? `${lines} ${lines === 1 ? 'line' : 'lines'}: ${ok} with one reading, ${multi} with several, ${none} without a scansion.` : '';
  }

  $('show-caesura').addEventListener('change', e => { showCaesura = e.target.checked; draw(); });
  let timer = 0;
  $('input').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(draw, 250); });
  $('example').addEventListener('click', () => { $('input').value = EXAMPLE; draw(); });
  $('clear').addEventListener('click', () => { $('input').value = ''; draw(); $('input').focus(); });
})();
