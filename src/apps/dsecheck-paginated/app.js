// Browser UI for "Scholia without DSE records, by page": one manuscript page at a time, with (1) the scholia of the
// editions that no DSE record names and that comment on Iliad lines the DSE puts on the page, and (2) the DSE records
// that put a scholion on the page though the editions do not have it.  Uses the shared sources inlined
// ahead of this file (see index.html).  Address: `?page=<surface URN or id such as 12r>`, or `?page=none` for scholia
// whose Iliad line has no DSE record.
(function () {
  initMarksSwitch();
  const $ = id => document.getElementById(id);
  const n = x => x.toLocaleString('en');
  const plural = (x, one, many) => `${n(x)} ${x === 1 ? one : many}`;

  /** @type {ScholiaPageCheck | null} */ let result = null;
  let current = 0;   // index into result.pages of the page shown

  /** @param {string} tag @param {string} [cls] @param {string} [text] */
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function setStatus(msg) { $('status').textContent = msg; }

  // --- text of a scholion on hover; click copies the diplomatic text -------------------

  /** What each chip shows in the popover. @type {WeakMap<Element, MissingScholion>} */
  const chipData = new WeakMap();
  /** What each chip of a DSE record without a scholion shows. @type {WeakMap<Element, UnknownScholion>} */
  const unknownData = new WeakMap();
  const pop = el('div', 'popover');
  pop.id = 'popover';
  pop.setAttribute('role', 'tooltip');
  pop.hidden = true;
  document.body.appendChild(pop);

  function showPop(chip) {
    const u = unknownData.get(chip);
    const m = chipData.get(chip);
    if (!m && !u) return;
    pop.textContent = '';
    if (u) {
      pop.appendChild(el('p', 'on', `${u.label} ${u.ref} is not in the text of the edition, but ${u.records.length === 1 ? 'a DSE record names it' : `${u.records.length} DSE records name it`}:`));
      for (const r of u.records) pop.appendChild(el('p', '', `record ${n(r.row)}: ${r.passage} → ${r.imageroi || '(no image)'}`));
      place(chip);
      return;
    }
    for (const t of m.texts) {
      if (!t.text.trim()) continue;
      const p = el('p');
      if (m.texts.length > 1) p.appendChild(el('span', 'ex', t.exemplar || 'text'));
      p.appendChild(document.createTextNode(forDisplay(t.text, t.exemplar).trim()));
      codeify(p);
      pop.appendChild(p);
    }
    if (m.comments.length) pop.appendChild(el('p', 'on', `Comments on Iliad ${m.comments.join(', ')}`));
    place(chip);
  }
  /** Show the popover next to a chip. */
  function place(chip) {
    pop.hidden = false;
    const r = chip.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
    const left = Math.max(8, Math.min(r.left, window.innerWidth - w - 8));
    const top = r.bottom + 6 + h > window.innerHeight && r.top - 6 - h > 0 ? r.top - 6 - h : r.bottom + 6;
    pop.style.left = `${left + window.scrollX}px`;
    pop.style.top = `${top + window.scrollY}px`;
    chip.setAttribute('aria-describedby', 'popover');
  }
  function hidePop() {
    pop.hidden = true;
    document.querySelectorAll('[aria-describedby=popover]').forEach(x => x.removeAttribute('aria-describedby'));
  }
  /** The diplomatic text of a scholion; if it has none, the first exemplar's. */
  function diplomaticText(m) {
    const t = m.texts.find(x => x.exemplar === 'diplomatic' && x.text.trim()) ?? m.texts.find(x => x.text.trim());
    return t ? forDisplay(t.text, t.exemplar).trim() : '';
  }
  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); return true; }
    } catch (e) { /* fall through to the old way */ }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    ta.remove();
    return ok;
  }
  async function copyChip(chip) {
    const u = unknownData.get(chip);
    if (u) {
      const ok = await copyText(u.records.map(r => r.passage).join('\n'));
      showPop(chip);
      pop.appendChild(el('p', 'copied', ok ? 'Passage URN copied to the clipboard' : 'Could not copy to the clipboard'));
      setStatus(ok ? `Copied the DSE passage of scholion ${u.ref}` : `Could not copy scholion ${u.ref} to the clipboard`);
      return;
    }
    const m = chipData.get(chip);
    if (!m) return;
    const ok = await copyText(diplomaticText(m));
    showPop(chip);
    pop.appendChild(el('p', 'copied', ok ? 'Diplomatic text copied to the clipboard' : 'Could not copy to the clipboard'));
    setStatus(ok ? `Copied the diplomatic text of scholion ${m.ref}` : `Could not copy scholion ${m.ref} to the clipboard`);
  }
  const chipOf = e => e.target instanceof Element ? e.target.closest('.chip') : null;
  document.addEventListener('mouseover', e => { const c = chipOf(e); if (c) showPop(c); });
  document.addEventListener('mouseout', e => { if (chipOf(e)) hidePop(); });
  document.addEventListener('focusin', e => { const c = chipOf(e); if (c) showPop(c); });
  document.addEventListener('focusout', e => { if (chipOf(e)) hidePop(); });
  document.addEventListener('click', e => { const c = chipOf(e); if (c) copyChip(c); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') hidePop();
    const c = chipOf(e);
    if (c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); copyChip(c); }
    else if (!c && result && !e.target.closest('input, select, textarea') && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (e.key === '[' || e.key === 'PageUp') step(-1);
      else if (e.key === ']' || e.key === 'PageDown') step(1);
    }
  });

  // --- pages ------------------------------------------------------------------------

  /** Label of a page; with the codex when the pages are in more than one. */
  const nameOf = p => !p.page ? 'No page' : manyCodices && p.codex ? `${shortVersionLabel(p.codex)}, ${p.label}` : p.label;
  let manyCodices = false;
  const addressOf = p => p.page ? p.page : 'none';
  const idOf = p => p.page ? p.page.slice(p.page.lastIndexOf(':') + 1) : 'none';

  /** Move to the previous or next page that has scholia ("no page" comes last, when there is one). */
  function step(d) {
    const i = current + d;
    if (i >= 0 && i < result.pages.length) show(i, true);
  }

  function renderNav() {
    const sel = $('pages');
    sel.textContent = '';
    result.pages.forEach((p, i) => {
      const o = el('option', '', `${nameOf(p)} (${n(p.scholia.length)}${p.unknown.length ? ` + ${n(p.unknown.length)}` : ''})`);
      o.value = String(i);
      sel.appendChild(o);
    });
  }

  /** Show one page: its scholia, grouped by the version they are in. @param {number} i @param {boolean} [push] */
  function show(i, push) {
    if (!result || !result.pages.length) return;
    if (!result.pages[i]) i = 0;
    current = i;
    const data = result.pages[i];
    hidePop();
    $('pages').value = String(i);
    const title = $('page-title');
    title.textContent = '';
    if (data.page) {
      title.appendChild(document.createTextNode('Scholia on '));
      const a = el('a', '', nameOf(data));
      appLink(a, 'manuscripts', { page: data.page });
      a.title = `Open ${data.page} in the manuscripts app`;
      title.appendChild(a);
    } else title.textContent = 'Scholia with no page';
    const bits = [];
    if (data.scholia.length) bits.push(`${plural(data.scholia.length, 'scholion', 'scholia')} without a DSE record`);
    if (data.unknown.length) bits.push(`${plural(data.unknown.length, 'DSE record', 'DSE records')} without a scholion`);
    $('page-badge').className = 'badge warn';
    $('page-badge').textContent = bits.join(' · ');
    $('prev').disabled = i <= 0;
    $('next').disabled = i >= result.pages.length - 1;
    $('page-note').textContent = data.page
      ? `For this page (${data.page}): scholia of the editions that no DSE record names and that comment on an Iliad line the DSE puts on it; and DSE records that put a scholion on it though the editions do not have that scholion.`
      : 'Scholia with no DSE record whose Iliad lines have no DSE record either (or that the index gives no line), so no page can be given; and DSE records for scholia not in the editions that name no page.';

    const groups = $('groups');
    groups.textContent = '';
    /** @param {string} title @param {string} sub @param {any[]} items @param {(x: any) => string} versionOf @param {(chip: HTMLElement, x: any) => void} decorate */
    const section = (title, sub, items, decorate) => {
      const sec = el('section', 'finding');
      const h = el('h3', 'sec', title + ' ');
      h.appendChild(el('span', 'n', `· ${sub}`));
      sec.appendChild(h);
      /** @type {Map<string, any[]>} */
      const byVersion = new Map();
      for (const x of items) {
        const list = byVersion.get(x.version) ?? [];
        list.push(x);
        byVersion.set(x.version, list);
      }
      for (const [, list] of byVersion) {
        const g = el('section', 'vgroup');
        const vh = el('h4', '', list[0].label + ' ');
        vh.appendChild(el('span', 'n', `· ${list.length}`));
        g.appendChild(vh);
        const chips = el('div', 'chips');
        for (const x of list) {
          const c = el('span', 'chip', x.ref);
          decorate(c, x);
          chips.appendChild(c);
        }
        g.appendChild(chips);
        sec.appendChild(g);
      }
      groups.appendChild(sec);
    };
    if (data.scholia.length) section('Scholia with no DSE record', 'comment on Iliad lines on this page', data.scholia, (c, s) => {
      if (s.texts.some(t => t.text.trim())) { c.tabIndex = 0; c.setAttribute('role', 'button'); chipData.set(c, s); }
    });
    if (data.unknown.length) section('DSE records for scholia not in the editions', `on this page`, data.unknown, (c, u) => {
      c.classList.add('unk'); c.tabIndex = 0; c.setAttribute('role', 'button'); unknownData.set(c, u);
    });
    const q = `?page=${encodeURIComponent(addressOf(data)).replace(/%3A/gi, ':')}`;
    if (push !== undefined && location.search !== q) (push ? history.pushState : history.replaceState).call(history, null, '', q);
    document.title = `Scholia and the DSE – ${nameOf(data).toLowerCase() === 'no page' ? 'no page' : nameOf(data)}`;
  }

  /** The address names a page with no findings: say so, and leave the address alone. @param {string} v */
  function showClean(v) {
    const id = v.split(':').pop() || v;
    hidePop();
    $('page-title').textContent = `Scholia on ${id}`;
    $('page-badge').className = 'badge';
    $('page-badge').textContent = 'no findings';
    $('page-note').textContent = `No scholion on this page (${v}) lacks a DSE record, and no DSE record puts a scholion on it that the editions do not have. Use the menu to see pages that do have findings.`;
    $('groups').textContent = '';
    document.title = `Scholia and the DSE – ${id}`;
  }

  /** Index of the page the address names (a surface URN, or its id such as `12r`, or `none`), else null. */
  function pageFromAddress() {
    const v = new URLSearchParams(location.search).get('page');
    if (!v || !result) return null;
    const i = result.pages.findIndex(p => p.page === v || idOf(p) === v);
    return i >= 0 ? i : null;
  }

  $('pages').addEventListener('change', () => show(Number($('pages').value), true));
  $('prev').addEventListener('click', () => step(-1));
  $('next').addEventListener('click', () => step(1));
  window.addEventListener('popstate', () => { if (result) show(pageFromAddress() ?? 0); });

  // --- the release -------------------------------------------------------------------

  function start(rel) {
    result = scholiaMissingByPage(rel);
    $('drop').hidden = true;
    $('report').hidden = false;
    manyCodices = new Set(result.pages.map(p => p.codex).filter(Boolean)).size > 1;
    renderNav();
    $('intro').textContent = result.versions
      ? `${plural(result.missing, 'scholion', 'scholia')} of the ${plural(result.passages, 'scholion', 'scholia')} in the editions (${plural(result.versions, 'version', 'versions')}) ${result.missing === 1 ? 'has' : 'have'} no DSE record. They are grouped by the manuscript page of the Iliad line they comment on. ${plural(result.unknown, 'DSE record puts', 'DSE records put')} a scholion on a page though the editions do not have it; those are listed on the page they name. Choose a page, or step through the pages; the numbers in the menu are the scholia without a DSE record, then (after +) the DSE records without a scholion.`
      : 'This release has no edition of scholia.';
    const warnings = [];
    if (!result.dse) warnings.push('The release has no DSE records, so every scholion is listed.');
    if (!result.commentary) warnings.push('The release has no index of scholia to Iliad passages, so no scholion can be placed on a page.');
    $('warning').hidden = warnings.length === 0;
    $('warning').textContent = warnings.join(' ');
    $('report').querySelector('#pager').hidden = !result.pages.length;
    const wanted = new URLSearchParams(location.search).get('page');
    const at = pageFromAddress();
    if (at === null && wanted && wanted !== 'none') showClean(wanted); else show(at ?? 0, false);
    setStatus(`${rel.library.name}: ${plural(result.missing, 'scholion', 'scholia')} without a DSE record, ${plural(result.unknown, 'DSE record', 'DSE records')} for a scholion not in the editions`);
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
