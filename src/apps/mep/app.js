// Browser UI for the analysis of page layout (mise en page), step 1: the Venetus A is chosen automatically; the reader chooses one
// of its pages that has one or more scholia of the main section of the scholia and no DSE errors; the page image is shown with
// regions of interest for the Iliad text and the main scholia only, and the zones of the page worked out from the Iliad block (the smallest rectangle round all its
// lines): the page and the target area for scholia.  Hovering over an
// Iliad line shows its reference and marks the line and the scholia on it; hovering over a scholion shows the Iliad passage it
// comments on and marks both.  Uses the shared sources inlined ahead of this file (see index.html; logic in src/mep.js).
//
// Address: `?page=<page URN>` opens a page (if it is one of those offered).
(function () {
  const $ = id => document.getElementById(id);
  const proto = location.protocol;
  const THUMB_W = 240;
  const NS = 'http://www.w3.org/2000/svg';

  /** @type {any} */ let release = null;
  /** @type {Map<string, any>} */ let textIndex = new Map();
  /** @type {Map<string, any[]>} */ let bySurface = new Map();
  /** @type {Set<string>} */ let catalogImages = new Set();
  /** @type {Map<string, {image: string, roi: {x: number, y: number, w: number, h: number}}>} */ let frames = new Map();   // the page frames in the release
  /** @type {any[]} */ let pages = [];          // the pages offered, in codex order
  /** @type {any} */ let links = null;          // the commentary index, both ways (found when first needed)
  /** @type {any} */ let viewer = null;
  /** @type {{placed: any[], unplaced: any[], total: number, overflowed: boolean} | null} */ let proximity = null;
  let zoneSource = '';   // where the zones of the open page come from
  /** @type {ReturnType<typeof zoneLayout> | null} */ let zoning = null;   // the zone theory's layout of the open page
  /** @type {{needed: number, available: number, short: boolean, unused: number, bottom: number} | null} */ let areas = null;   // scholia area against the target area, of the open page   // the proximity layout of the open page
  /** @type {Map<string, Promise<{width: number, height: number}>>} */ const sizes = new Map();
  let current = -1;
  let openToken = 0;
  let lastKey = '';

  const plural = (n, one, many) => `${n.toLocaleString('en')} ${n === 1 ? one : many}`;
  const urlFor = (service, region, size) => matchProtocol(iiifImageUrl(service, region, size), proto);
  const setStatus = msg => { $('status').textContent = msg; };

  // --- loading ---------------------------------------------------------------

  function start(rel) {
    release = rel;
    links = null;
    textIndex = buildTextIndex(rel);
    bySurface = indexRegionsBySurface(rel).bySurface;
    catalogImages = new Set(imageCollections(rel).flatMap(c => c.items.map(i => i.urn)));
    frames = pageFrames(rel);
    pages = [];
    current = -1;
    $('drop').hidden = true;
    const sel = $('page');
    sel.textContent = '';
    const codex = venetusA(codices(rel));
    if (!codex) { sel.disabled = true; setStatus(`${rel.library.name}: no Venetus A in this release`); return; }
    const problems = pageProblems(rel).find(c => c.urn === codex.urn);
    const errors = urn => problems?.byPage.get(urn)?.total ?? 0;
    pages = analyzablePages(codex.pages, bySurface, errors);
    sel.appendChild(new Option('Choose a page…', ''));
    pages.forEach((p, i) => sel.appendChild(new Option(p.label || p.id, String(i))));
    sel.disabled = pages.length === 0;
    $('codex').textContent = codex.label;
    $('count').textContent = `${plural(pages.length, 'page', 'pages')} of ${codex.pages.length} offered`;
    setStatus(rel.library.name);
    syncControls();
    const want = parsePageQuery(location.search);
    const i = want ? pages.findIndex(p => p.urn === want) : -1;
    if (i >= 0) showPage(i);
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

  function syncControls() {
    $('page').value = current >= 0 ? String(current) : '';
    $('prev').disabled = current <= 0;
    $('next').disabled = current < 0 || current + 1 >= pages.length;
  }

  // --- the page --------------------------------------------------------------

  /** Pixel size of an image, from its IIIF info.json (asked once per image). */
  function imageSize(service) {
    let p = sizes.get(service);
    if (!p) {
      p = fetch(matchProtocol(`${service}/info.json`, proto))
        .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
        .then(j => parseInfo(j) || Promise.reject(new Error('no width and height in the image information')));
      p.catch(() => sizes.delete(service));
      sizes.set(service, p);
    }
    return p;
  }

  async function showPage(i) {
    if (!pages[i]) return;
    current = i;
    syncControls();
    const page = pages[i];
    setQuery({ page: page.urn }, true);
    const token = ++openToken;
    $('intro').hidden = true;
    $('viewer-error').hidden = true;
    $('warn').hidden = true;
    hideTip();
    document.title = `${page.label || page.id} – Page layout`;
    if (!viewer) { viewer = new IiifViewer($('viewer')); viewer.overlay.id = 'rois'; bindHover(); applyImage(); }
    viewer.close();
    const note = $('viewer-note');
    note.hidden = false;
    note.textContent = page.label || page.id;
    const view = pageView(page, bySurface.get(page.urn) ?? [], catalogImages);
    const service = view.image ? imageService(view.image) : null;
    try {
      if (!service) throw new Error(view.image ? `cannot work out where ${view.image} is served` : 'the release names no image for this page');
      const { width, height } = await imageSize(service);
      if (token !== openToken) return;
      viewer.open({ width, height, urlFor: (region, size) => urlFor(service, region, size), placeholders: [urlFor(service, 'full', `${THUMB_W},`)] });
      const shown = layoutRegions(view.regions);
      drawRegions(shown, width, height, page.urn, view.image);
      const unmodelled = proximityNote();
      viewer.root.focus({ preventScroll: true });
      note.textContent = [page.label || page.id, `${plural(shown.iliad.length, 'Iliad line', 'Iliad lines')}, ${plural(shown.scholia.length, 'main scholion', 'main scholia')}`, zoneSource, unmodelled].filter(Boolean).join(' · ');
    } catch (e) {
      if (token !== openToken) return;
      $('viewer-error').textContent = `Could not load the image of ${page.label || page.id} (${e.message || e}).`;
      $('viewer-error').hidden = false;
    }
  }

  function drawRegions(shown, width, height, pageUrn, image) {
    const overlay = viewer.overlay;
    overlay.textContent = '';
    const rect = (roi, cls) => {
      const el = document.createElementNS(NS, 'rect');
      const p = roiToRect(roi, width, height);
      el.setAttribute('x', p.x); el.setAttribute('y', p.y); el.setAttribute('width', p.w); el.setAttribute('height', p.h);
      el.setAttribute('class', cls);
      return el;
    };
    const frag = document.createDocumentFragment();
    const box = boundingRoi(shown.iliad.map(r => r.roi));
    // the zones of the page, worked out from the Iliad block; the three scholia blocks together are the target area for scholia
    const side = exteriorSide(pageUrn);
    // from the page's frame in the release if it has one on this image; otherwise estimated from the Iliad block alone
    const frame = frames.get(pageUrn);
    const zones = box && side ? (frame && frame.image === image ? pageZonesFromFrame(frame.roi, box.y, box.y + box.h, side) : pageZones(box, side)) : null;
    const ilArea = zones ? zones.iliad : box;
    zoneSource = zones ? (zones.source === 'frame' ? 'zones from the page frame in the release' : 'zones estimated (no frame for this page in the release)') : '';
    if (zones) {
      frag.appendChild(rect(zones.page, 'page-zone'));
      for (const z of [zones.upper, zones.exterior, zones.lower]) frag.appendChild(rect(z, 'target'));
    }
    for (const r of shown.iliad) { const el = rect(r.roi, 'roi iliad'); el.dataset.passage = r.passage; frag.appendChild(el); }
    const trimmed = trimScholia(shown.scholia, ilArea);
    for (const r of trimmed) { const el = rect(r.roi, 'roi scholia'); el.dataset.passage = r.passage; frag.appendChild(el); }
    // the proximity theory: each scholion as close as possible to its Iliad line, outside the Iliad area
    proximity = null; areas = null; zoning = null;
    if (box && zones) {
      const c = commentary();
      const { items, unplaced } = proximityItems(shown.scholia, trimmed, shown.iliad, iliadReference, p => c.iliadRefsOf(p), width / height);
      const layout = proximityLayout(items, ilArea, width / height, zones);
      proximity = { placed: layout.placed, unplaced: [...unplaced, ...layout.unplaced], total: layout.total, overflowed: layout.overflowed };
      areas = { ...areaCheck(trimmed, zones, layout.placed.flatMap(p => p.pieces.map(q => ({ roi: q })))), bottom: zones.bounds.y + zones.bounds.h };
      zoning = zoneLayout(items, ilArea, width / height, zones);
      for (const p of zoning.placed) for (const q of p.pieces) {
        const el = rect(q, 'roi zonet'); el.dataset.passage = p.passage; el.dataset.zone = p.zone; el.dataset.dy = String(p.midY - p.targetY);
        frag.appendChild(el);
      }
      for (const p of layout.placed) for (const q of p.pieces) {
        const el = rect(q, 'roi prox'); el.dataset.passage = p.passage; if (p.reshaped) el.dataset.reshaped = p.wrapped ? 'wrapped' : '1';
        el.dataset.dy = String(p.midY - p.targetY);
        frag.appendChild(el);
      }
    }
    overlay.appendChild(frag);
    applyLayers();
  }

  /** The warning about the proximity placement: scholia that flow off the target area, and scholia that could not be placed. */
  function showWarning() {
    const box = $('warn');
    const showProx = $('show-prox').checked, showZone = $('show-zone').checked;
    const list = proximity && (showProx || showZone) ? proximity.unplaced : [];
    const over = showProx && proximity && proximity.overflowed ? proximity : null;
    const zoneOver = showZone && zoning ? /** @type {const} */ (['upper', 'exterior', 'lower']).filter(z => zoning && zoning.overflow[z] > 1e-9) : [];
    box.hidden = !(list.length || over || zoneOver.length);
    if (box.hidden) return;
    const pct = (/** @type {number} */ x) => `${(x * 100).toFixed(1)}%`;
    box.replaceChildren();
    if (over && areas) {
      const bottom = Math.max(...over.placed.map(p => p.roi.y + p.roi.h)) - areas.bottom;
      const warn = document.createElement('div');
      warn.innerHTML = areas.short
        ? `<b>Not enough room:</b> the scholia need ${pct(areas.needed)} of the page image and the target area offers ${pct(areas.available)} (${Math.round(areas.available / areas.needed * 100)}%), so they flow off the bottom of the target area${bottom > 0 ? `, by ${pct(bottom)} of the page height` : ''}.`
        : `<b>No placement fits in the target area</b> (the scholia need ${pct(areas.needed)} of the page image, it offers ${pct(areas.available)}) in document order, so they flow off the bottom${bottom > 0 ? `, by ${pct(bottom)} of the page height` : ''}.`;
      box.append(warn);
    }
    if (zoneOver.length && zoning) {
      const z = document.createElement('div');
      const next = { upper: 'the exterior zone', exterior: 'the lower zone' };
      z.innerHTML = `<b>Zone theory:</b> ${zoneOver.map(n => n === 'lower' ? `the lower zone has more scholia than room, and they flow off its bottom by ${pct(zoning ? zoning.overflow.lower : 0)} of the page height` : `the ${n} zone has more scholia than room: ${pct(zoning ? zoning.overflow[n] : 0)} of the page image of them flows into ${next[n]}`).join('; ')}.`;
      box.append(z);
    }
    if (!list.length) return;
    /** @type {Map<string, string[]>} */ const byReason = new Map();
    for (const u of list) byReason.set(u.reason, [...(byReason.get(u.reason) ?? []), refOfKey(dseKey(u.passage) ?? u.passage)]);
    const text = (/** @type {string} */ reason) => reason.includes('no Iliad line') ? 'comment on no Iliad line of this page' : reason.includes('no area') ? 'have no area' : 'no free place in document order';
    const head = document.createElement('div');
    head.innerHTML = `<b>${plural(list.length, 'scholion', 'scholia')} not placed</b> in the proximity model:`;
    const ul = document.createElement('ul');
    for (const [reason, refs] of byReason) {
      const li = document.createElement('li');
      li.append(`${text(reason)}: `);
      const span = document.createElement('span');
      span.className = 'refs';
      span.textContent = refs.sort(compareDocumentOrder).join(', ');
      li.append(span);
      ul.append(li);
    }
    box.append(head, ul);
  }

  /** The note on the proximity placement: scholia without a position, by reason, and the total distance from their Iliad lines. */
  function proximityNote() {
    if (!proximity) return '';
    const list = proximity.unplaced;
    const names = [['comments on no Iliad line', 'no Iliad line on this page'], ['no free place', 'no place in document order'], ['no area', 'no area']];
    const parts = names.map(([key, text]) => [list.filter(u => u.reason.includes(key)).length, text]).filter(([n]) => n);
    const fit = `proximity: total height difference ${(proximity.total * 100).toFixed(1)}% of the page height`;
    const zfit = zoning ? ` · zone: total height difference ${(zoning.total * 100).toFixed(1)}% (${(zoning.totalExterior * 100).toFixed(1)}% in the exterior zone, the only one placed by distance)` : '';
    return list.length ? `${fit}${zfit} · ${plural(list.length, 'scholion', 'scholia')} without a proximity position (${parts.map(([n, t]) => `${n} ${t}`).join(', ')})` : `${fit}${zfit}`;
  }

  /** Show or hide the page image (the regions stay); off by default. */
  function applyImage() {
    const on = $('show-image').checked;
    $('viewer-wrap').classList.toggle('no-image', !on);
    if (viewer) viewer.canvas.style.visibility = on ? 'visible' : 'hidden';
  }

  /** Show or hide the actual main scholia and the proximity regions (scholia on, proximity off by default). */
  function applyLayers() {
    if (!viewer) return;
    viewer.overlay.classList.toggle('hide-scholia', !$('show-scholia').checked);
    viewer.overlay.classList.toggle('hide-prox', !$('show-prox').checked);
    viewer.overlay.classList.toggle('hide-zonet', !$('show-zone').checked);
    showWarning();
    hideTip();
  }

  // --- hover ------------------------------------------------------------------

  function commentary() {
    if (!links) links = buildCommentaryLinks(commentaryPairs(release), iliadVersions(release, textIndex), textIndex);
    return links;
  }

  /** Short reference of a scholion key: `urn:cts:greekLit:tlg5026.msA.hmt:1.28` gives `1.28`. */
  const refOfKey = key => key.split(':').pop();

  function clearMarks() {
    if (viewer) {
      for (const el of viewer.overlay.querySelectorAll('.hot, .rel')) el.classList.remove('hot', 'rel');
      viewer.overlay.classList.remove('focus');
    }
  }

  function hideTip() {
    $('tip').hidden = true;
    lastKey = '';
    clearMarks();
  }

  function line(tip, cls, parts) {
    const div = document.createElement('div');
    div.className = `what ${cls}`;
    for (const p of parts) {
      if (typeof p === 'string') div.append(p);
      else { const b = document.createElement('b'); b.textContent = p.b; div.appendChild(b); }
    }
    tip.appendChild(div);
  }

  function showTipAt(clientX, clientY) {
    const el = document.elementsFromPoint(clientX, clientY).find(e => e.classList && e.classList.contains('roi'));
    const tip = $('tip');
    if (!el) { hideTip(); return; }
    const passage = el.dataset.passage;
    if (passage !== lastKey) {
      lastKey = passage;
      clearMarks();
      for (const piece of viewer.overlay.querySelectorAll('.roi')) if (piece.dataset.passage === passage) piece.classList.add('hot');   // a trimmed scholion has several
      viewer.overlay.classList.add('focus');
      const c = commentary();
      const related = c.relatedTo(passage);
      if (related) for (const other of viewer.overlay.querySelectorAll('.roi')) if (other.dataset.passage !== passage && related.test(other.dataset.passage)) other.classList.add('rel');
      tip.textContent = '';
      if (passageKind(passage) === 'iliad') {
        const ref = iliadReference(passage);
        const keys = c.scholiaOf(passage).filter(k => k.startsWith(MAIN_SCHOLIA));
        line(tip, 'iliad', [{ b: `Iliad ${ref}` }]);
        line(tip, 'scholia', [keys.length ? `commented on by main ${keys.length === 1 ? 'scholion' : 'scholia'} ` : 'no main scholion comments on this line', ...(keys.length ? [{ b: keys.map(refOfKey).join(', ') }] : [])]);
      } else {
        const refs = c.iliadRefsOf(passage);
        line(tip, 'scholia', [{ b: `Scholion ${refOfKey(dseKey(passage) ?? passage)}` }]);
        if (el.classList.contains('zonet')) line(tip, 'scholia', [`position in the zone theory: the ${el.dataset.zone} zone; its midpoint is ${Math.abs(Number(el.dataset.dy) * 100).toFixed(1)}% of the page height ${Number(el.dataset.dy) < 0 ? 'above' : 'below'} the first Iliad line it comments on`]);
        else if (el.classList.contains('prox')) line(tip, 'scholia', [`position in the proximity model${el.dataset.reshaped === 'wrapped' ? ' (wrapped)' : el.dataset.reshaped ? ' (reshaped)' : ''}; its midpoint is ${Math.abs(Number(el.dataset.dy) * 100).toFixed(1)}% of the page height ${Number(el.dataset.dy) < 0 ? 'above' : 'below'} the first Iliad line it comments on`]);
        line(tip, 'iliad', [refs.length ? 'comments on ' : 'not indexed to any Iliad passage', ...(refs.length ? [{ b: `Iliad ${formatRefs(refs)}` }] : [])]);
      }
    }
    tip.hidden = false;
    const wrap = $('viewer-wrap').getBoundingClientRect();
    const x0 = clientX - wrap.left, y0 = clientY - wrap.top;
    let x = x0 + 14, y = y0 + 18;
    if (x + tip.offsetWidth > wrap.width - 4) x = x0 - 14 - tip.offsetWidth;
    if (y + tip.offsetHeight > wrap.height - 4) y = y0 - 14 - tip.offsetHeight;
    tip.style.left = Math.max(4, x) + 'px';
    tip.style.top = Math.max(4, y) + 'px';
  }

  function bindHover() {
    const root = viewer.root;
    let pending = null;
    root.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse' || viewer.dragging) return;
      pending = e;
      requestAnimationFrame(() => { if (pending) { showTipAt(pending.clientX, pending.clientY); pending = null; } });
    });
    root.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { pending = null; hideTip(); } });
    root.addEventListener('pointerdown', () => { if (viewer.pointers.size === 0) $('tip').hidden = true; });
    root.addEventListener('click', e => { if (!viewer.dragging && e.pointerType !== 'mouse') showTipAt(e.clientX, e.clientY); });   // touch has no hover
    root.addEventListener('wheel', () => hideTip(), { passive: true });
  }

  // --- wiring -----------------------------------------------------------------

  $('page').addEventListener('change', e => { if (e.target.value !== '') showPage(Number(e.target.value)); });
  $('show-image').addEventListener('change', applyImage);
  $('show-scholia').addEventListener('change', applyLayers);
  $('show-prox').addEventListener('change', applyLayers);
  $('show-zone').addEventListener('change', applyLayers);
  $('prev').addEventListener('click', () => showPage(current - 1));
  $('next').addEventListener('click', () => showPage(current + 1));
  $('zoom-in').addEventListener('click', () => viewer && viewer.zoomBy(1.5));
  $('zoom-out').addEventListener('click', () => viewer && viewer.zoomBy(1 / 1.5));
  $('fit').addEventListener('click', () => viewer && viewer.fit());
  window.addEventListener('popstate', () => {
    const want = parsePageQuery(location.search), i = want ? pages.findIndex(p => p.urn === want) : -1;
    if (i >= 0 && i !== current) showPage(i);
  });
  document.addEventListener('keydown', e => {
    if (current < 0 || e.target.closest('input, select') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === '[' || e.key === 'PageUp') { e.preventDefault(); if (current > 0) showPage(current - 1); }
    else if (e.key === ']' || e.key === 'PageDown') { e.preventDefault(); if (current + 1 < pages.length) showPage(current + 1); }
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
