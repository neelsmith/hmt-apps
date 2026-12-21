// Browser UI for the analysis of page layout (mise en page), step 1: the Venetus A is chosen automatically; the reader chooses one
// of its pages that has one or more scholia of the main section of the scholia and no DSE errors; the page image is shown with
// regions of interest for the Iliad text and the main scholia only, and a rectangle round all the Iliad lines.  Hovering over an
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
  /** @type {any[]} */ let pages = [];          // the pages offered, in codex order
  /** @type {Map<string, any[]>} */ let zones = new Map();   // page zones by page
  /** @type {any} */ let links = null;          // the commentary index, both ways (found when first needed)
  /** @type {any} */ let viewer = null;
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
    zones = pageZones(rel);
    $('zone-key').hidden = zones.size === 0;
    catalogImages = new Set(imageCollections(rel).flatMap(c => c.items.map(i => i.urn)));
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
      // zones on the image shown (the same image as the regions; collections may name it in different versions of the image collection)
      const pageZonesHere = (zones.get(page.urn) ?? []).filter(z => imageId(z.image) === imageId(view.image));
      drawRegions(shown, width, height, pageZonesHere);
      viewer.root.focus({ preventScroll: true });
      note.textContent = [page.label || page.id, `${plural(shown.iliad.length, 'Iliad line', 'Iliad lines')}, ${plural(shown.scholia.length, 'main scholion', 'main scholia')}`].join(' · ');
    } catch (e) {
      if (token !== openToken) return;
      $('viewer-error').textContent = `Could not load the image of ${page.label || page.id} (${e.message || e}).`;
      $('viewer-error').hidden = false;
    }
  }

  function drawRegions(shown, width, height, zonesHere) {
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
    for (const z of zonesHere) frag.appendChild(rect(z.roi, 'zone'));
    const box = boundingRoi(shown.iliad.map(r => r.roi));
    if (box) frag.appendChild(rect(box, 'bbox'));
    for (const r of shown.iliad) { const el = rect(r.roi, 'roi iliad'); el.dataset.passage = r.passage; frag.appendChild(el); }
    for (const r of trimScholia(shown.scholia, box)) { const el = rect(r.roi, 'roi scholia'); el.dataset.passage = r.passage; frag.appendChild(el); }
    overlay.appendChild(frag);
  }

  /** Show or hide the page image (the regions stay); off by default. */
  function applyImage() {
    const on = $('show-image').checked;
    $('viewer-wrap').classList.toggle('no-image', !on);
    if (viewer) viewer.canvas.style.visibility = on ? 'visible' : 'hidden';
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
