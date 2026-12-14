// Browser UI for the images app: choose an image collection of the release,
// browse all its thumbnails at once (a light box with a Find box and a size slider), and open any image in a
// pannable, zoomable viewer.  Uses the shared sources inlined ahead of this
// file (see index.html).
//
// Address (no `#`): `?image=<collection URN>` is the light box of a collection,
// `?image=<image URN>` an image (`?image=<image URN>@x,y,w,h` also marks that region of it; Shift-drag marks others); `?page=<page URN>` or `?text=<passage URN>` are turned into an image through the
// DSE records and the catalog, and the address is rewritten as `?image=…`; so links, bookmarks and the Back button work.
// `?images=<image URN>,<image URN>,…` treats the list as a collection: the light box shows just those images, in that order
// (an entry may carry a region, `…@x,y,w,h`).  Choosing an image adds it as `&image=…`; Back returns to the list.
(function () {
  initMarksSwitch();
  const $ = id => document.getElementById(id);
  const proto = location.protocol;
  const THUMB_W = 240;

  /** @type {ImageCollection[]} */ let collections = [];
  /** @type {ImageCollection | null} */ let coll = null;
  /** @type {any} */ let locator = null;
  /** @type {ImageCollection | null} */ let gridOf = null;   // the collection whose thumbnails are in the grid
  let current = -1;           // index of the open image in `coll.items`, or -1
  let currentRoi = '';        // the region highlighted in the open image, as written in the address, or ""
  let tableScroll = 0;
  let listKey = '';           // the `images` of the list shown as a collection, or ""
  /** @type {ImageCollection | null} */ let listColl = null;
  /** @type {Set<number>} */ const picked = new Set();   // thumbnails selected with Shift (indexes in `coll.items`)
  let dragMode = /** @type {boolean | null} */ (null);   // during a Shift-drag: true selects what it passes over, false unselects
  let copyTimer = 0;
  let listNote = '';          // what to say about the list: images not found
  /** @type {Map<string, string>} */ let listRois = new Map();   // regions written with the images of the list
  /** @type {any} */ let viewer = null;
  /** @type {any} */ let textRegions = null;   // indexed text on the open image
  /** @type {any} */ let release = null;
  /** @type {any} */ let commentaryLinks = null;   // scholia and the Iliad passages they comment on, found when first needed
  /** @type {{byImage: Map<string, any>, textIndex: Map<string, any>, titles: Map<string, string>}} */
  let textData = { byImage: new Map(), textIndex: new Map(), titles: new Map() };
  /** @type {any} */ let roiUi = null;   // regions of interest drawn on the open image
  /** @type {Map<string, Promise<{width: number, height: number}>>} */ const sizes = new Map();
  let openToken = 0;
  let renderToken = 0;       // identifies the latest grid, so late thumbnail events can be ignored

  const plural = (n, one, many) => `${n.toLocaleString('en')} ${n === 1 ? one : many}`;
  const urlFor = (service, region, size) => matchProtocol(iiifImageUrl(service, region, size), proto);

  function setStatus(msg) { $('status').textContent = msg; }

  // --- loading ---------------------------------------------------------------

  function start(rel) {
    release = rel;
    commentaryLinks = null;
    collections = imageCollections(rel);
    textData = { byImage: indexDse(rel).byImage, textIndex: buildTextIndex(rel), titles: catalogTitles(rel) };
    if (textRegions) textRegions.setData(textData);
    locator = createLocator(rel);
    coll = null; current = -1; listKey = ''; listColl = null;
    const sel = $('collection');
    sel.textContent = '';
    const first = document.createElement('option');
    first.value = ''; first.textContent = 'Choose a collection…';
    sel.appendChild(first);
    for (const c of collections) {
      const o = document.createElement('option');
      o.value = c.urn;
      o.textContent = `${c.label} (${plural(c.items.length, 'image', 'images')})`;
      o.disabled = c.items.length === 0;
      sel.appendChild(o);
    }
    sel.disabled = collections.length === 0;
    const total = collections.reduce((n, c) => n + c.items.length, 0);
    setStatus(collections.length
      ? `${rel.library.name}: ${plural(collections.length, 'image collection', 'image collections')}, ${plural(total, 'image', 'images')}`
      : `${rel.library.name}: no image collections found`);
    $('drop').hidden = true;
    route();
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

  // --- navigation (address of the page) --------------------------------------------

  /** Go to a collection page or an image: update the address and show it at once. */
  function go(where, replace) {
    setQuery(listKey ? { images: listKey, ...imageParams(where) } : imageParams(where), replace);   // in a list the address keeps it
    route();
  }


  /** Passage (DSE key) the address asks for with `text`: its regions stay visible, and the layers start off. */
  let focusKey = '';
  function setFocus(text) {
    focusKey = text ? firstPassageKey(text) || '' : '';
    if (focusKey) for (const k of ['iliad', 'scholia', 'other']) $(`show-${k}`).checked = false;
  }

  /** The address has `images`: the list is the collection shown. */
  function routeList(params) {
    if (params.images !== listKey || !listColl) {
      const l = imageList(collections, params.images);
      listKey = params.images; listColl = l.collection; listRois = l.rois;
      listNote = !l.collection.items.length
        ? 'None of the listed images is in this release.'
        : l.missing.length ? `Not found in this release, so left out: ${l.missing.join(', ')}` : '';
    }
    selectCollection(listColl);
    const r = params.image ? resolveImage(locator, { image: params.image, page: null, text: null }) : null;
    if (r && !('error' in r)) {
      const idx = listColl.items.findIndex(i => i.urn === r.image);
      if (idx < 0) { showTable(`${r.image} is not one of the listed images.`); return; }
      const roiText = r.roi ? r.roiText : (listRois.get(r.image) ?? '');
      showViewer(idx, r.roi ?? parseRoi(roiText), roiText);
      return;
    }
    showTable(listNote);
  }

  function route() {
    const params = readParams(location.search, ['text', 'page', 'image', 'images']);
    setFocus(params.text);
    if (params.images) { routeList(params); return; }
    listKey = ''; listColl = null; listRois = new Map();
    const r = resolveImage(locator, params);
    if (r && 'error' in r) { selectCollection(null); showTable(r.error); return; }
    const roiText = r && 'roi' in r && r.roi ? r.roiText : '';   // an unusable region is dropped
    const canon = { image: r && !isCollectionUrn(r.image) ? r.image + (roiText ? '@' + roiText : '') : '', text: focusKey ? params.text : null };
    if (canon.image && decodeURIComponent(location.search) !== decodeURIComponent(formatQuery(canon))) setQuery(canon, true);   // the canonical address
    const h = r ? { urn: r.image } : null;
    if (!h) { selectCollection(null); showTable(); return; }
    const cu = collectionOfObject(h.urn);
    const c = collections.find(x => x.urn === cu);
    if (!c) { selectCollection(null); showTable(`${h.urn} is not an image collection or image in this release.`); return; }
    if (isCollectionUrn(h.urn)) { selectCollection(c); showTable(); return; }
    const idx = c.items.findIndex(i => i.urn === h.urn);
    if (idx < 0) { selectCollection(c); showTable(`${h.urn} is not in this release.`); return; }
    selectCollection(c);
    showViewer(idx, r && 'roi' in r ? r.roi : null, roiText);
  }

  function selectCollection(c) {
    if (c !== coll) { coll = c; gridOf = null; $('grid').textContent = ''; $('find').value = ''; }
    $('collection').value = c ? c.urn : '';
  }

  // --- light box ----------------------------------------------------------------

  /** @param {string} [message]  Shown instead of the grid when no collection is chosen, or as a note above it. */
  function showTable(message) {
    openToken++;
    if (viewer) viewer.close();
    if (roiUi) roiUi.close();
    if (textRegions) textRegions.clear();
    current = -1;
    $('viewer-view').hidden = true;
    $('table-view').hidden = false;
    renderGrid(message);
    $('table-view').scrollTop = tableScroll;
    document.title = coll ? `${coll.label} – Images` : 'Images';
  }

  /** Every thumbnail of the collection (the browser loads them as they scroll into view). */
  function renderGrid(message) {
    const grid = $('grid');
    $('note').hidden = !message || !coll;
    $('note').textContent = message || '';
    if (!coll) {
      grid.textContent = '';
      gridOf = null;
      $('intro').hidden = false;
      $('intro').textContent = message || (collections.length ? 'Choose a collection of images.' : '');
      $('shown').textContent = '';
      for (const id of ['find', 'cell-size']) $(id).disabled = true;
      updateCopy();
      return;
    }
    $('intro').hidden = true;
    for (const id of ['find', 'cell-size']) $(id).disabled = false;
    if (gridOf !== coll) {
      gridOf = coll;
      picked.clear();
      grid.textContent = '';
      const frag = document.createDocumentFragment();
      let loaded = 0, failed = 0;
      const mine = ++renderToken;
      const check = () => {
        if (mine !== renderToken || loaded > 0 || failed < 6) return;   // the first thumbnails all failed
        $('note').textContent = 'None of the thumbnails loaded. The image server may be unreachable, or this collection may not be served where this app expects it.';
        $('note').hidden = false;
      };
      coll.items.forEach((item, k) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'cell'; b.dataset.index = String(k);
        b.title = item.caption || item.id;
        const thumb = document.createElement('span');
        thumb.className = 'thumb';
        const img = document.createElement('img');
        img.loading = 'lazy'; img.decoding = 'async'; img.alt = ''; img.draggable = false;
        const service = imageService(item.urn);
        img.onload = () => {
          loaded++;
          if (img.naturalWidth && img.naturalHeight) thumb.style.aspectRatio = `${img.naturalWidth} / ${img.naturalHeight}`;
        };
        img.onerror = () => { failed++; thumb.classList.add('missing'); check(); };
        if (service) img.src = urlFor(service, 'full', `${THUMB_W},`); else { thumb.classList.add('missing'); failed++; check(); }
        thumb.appendChild(img);
        const lbl = document.createElement('span');
        lbl.className = 'lbl'; lbl.textContent = item.label;
        b.append(thumb, lbl);
        frag.appendChild(b);
      });
      grid.appendChild(frag);
    }
    applyFilter();
  }

  /** Show the thumbnails whose captions match the Find box. */
  function applyFilter() {
    if (!coll) return;
    const q = $('find').value;
    const cells = $('grid').children;
    let shown = 0;
    coll.items.forEach((item, k) => {
      const ok = imageMatches(item, q);
      cells[k].hidden = !ok;
      if (ok) shown++;
    });
    $('shown').textContent = shown === coll.items.length
      ? plural(coll.items.length, 'image', 'images')
      : `${shown.toLocaleString('en')} of ${plural(coll.items.length, 'image', 'images')} shown`;
    $('empty').hidden = shown > 0;
    updateCopy();
  }

  // --- selecting thumbnails, copying URNs ---------------------------------------------

  /** The URNs of the thumbnails in view (not hidden by Find), and those of them that are selected, in grid order. */
  function viewedUrns() {
    const cells = $('grid').children;
    /** @type {string[]} */ const all = [], chosen = [];
    if (coll) coll.items.forEach((item, k) => {
      if (!cells[k] || cells[k].hidden) return;
      all.push(item.urn);
      if (picked.has(k)) chosen.push(item.urn);
    });
    return { all, chosen };
  }

  function updateCopy() {
    const { all, chosen } = viewedUrns();
    $('copy-urns').textContent = chosen.length ? `Copy selected URNs (${chosen.length})` : `Copy all URNs (${all.length})`;
    $('copy-urns').disabled = all.length === 0;
    $('clear-sel').hidden = picked.size === 0;
  }

  /** Select (or unselect) a thumbnail. @param {Element} cell @param {boolean} on */
  function setPicked(cell, on) {
    const k = Number(/** @type {HTMLElement} */ (cell).dataset.index);
    if (on === picked.has(k)) return;
    if (on) picked.add(k); else picked.delete(k);
    cell.classList.toggle('sel', on);
    cell.setAttribute('aria-pressed', String(on));
    updateCopy();
  }

  function clearPicked() {
    picked.clear();
    for (const c of $('grid').querySelectorAll('.sel')) { c.classList.remove('sel'); c.setAttribute('aria-pressed', 'false'); }
    updateCopy();
  }

  async function copyUrns() {
    const { all, chosen } = viewedUrns();
    const urns = chosen.length ? chosen : all;
    if (!urns.length) return;
    const ok = await copyToClipboard(urns.join(','));
    $('copy-msg').textContent = ok ? `Copied ${plural(urns.length, 'URN', 'URNs')}` : 'Could not copy';
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => { $('copy-msg').textContent = ''; }, 2500);
  }

  // --- viewer --------------------------------------------------------------------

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

  /**
   * Open an image, highlighting a region of it if one is given.
   * @param {number} idx  Index in `coll.items`.
   * @param {{x: number, y: number, w: number, h: number} | null} [roi]  Fractions of the image size.
   * @param {string} [roiText]  The region as written in the address.
   */
  async function showViewer(idx, roi = null, roiText = '') {
    if (idx === current && roiText === currentRoi && !$('viewer-view').hidden) return;
    currentRoi = roiText;
    if (current < 0) tableScroll = $('table-view').scrollTop;
    current = idx;
    const item = coll.items[idx];
    const token = ++openToken;
    $('table-view').hidden = true;
    $('viewer-view').hidden = false;
    if (!viewer) {
      viewer = new IiifViewer($('viewer'));
      textRegions = new TextRegions(viewer, {
        tip: $('tip'), copied: $('copied'), wrap: $('viewer-wrap'),
        checks: { iliad: $('show-iliad'), scholia: $('show-scholia'), other: $('show-other') },
        onShown: n => { $('layers').hidden = n === 0; },
        getLinks: () => {
          if (!commentaryLinks && release) commentaryLinks = buildCommentaryLinks(commentaryPairs(release), iliadVersions(release, textData.textIndex), textData.textIndex);
          return commentaryLinks;
        },
      });
      textRegions.setData(textData);
      roiUi = new RoiUi(viewer, { button: $('roi-select'), panel: $('roi-panel') });
    }
    viewer.close();
    roiUi.close();
    textRegions.clear();
    const title = $('viewer-title');
    title.textContent = item.label;
    const u = document.createElement('span');
    u.className = 'urn'; u.textContent = item.urn;
    title.append(' ', u);
    $('viewer-count').textContent = `${idx + 1} of ${coll.items.length}`;
    $('viewer-note').textContent = (item.caption || item.id) + (roi ? ` · highlighted region @${roiText}` : '');
    $('rights').textContent = item.rights || 'No rights statement in the release.';
    $('viewer-error').hidden = true;
    $('prev').disabled = idx === 0;
    $('next').disabled = idx === coll.items.length - 1;
    document.title = `${item.label} – ${coll.label} – Images`;

    const service = imageService(item.urn);
    try {
      if (!service) throw new Error(`cannot work out where ${item.urn} is served`);
      const { width, height } = await imageSize(service);
      if (token !== openToken) return;
      viewer.open({
        width, height,
        urlFor: (region, size) => urlFor(service, region, size),
        placeholders: [urlFor(service, 'full', `${THUMB_W},`)],
      });
      const nText = textRegions.show(item.urn, width, height, focusKey);
      if (nText) $('viewer-note').textContent += ` · ${plural(nText, 'indexed passage', 'indexed passages')}`;
      roiUi.open(item.urn, roi ? [roi] : []);
      if (roi) zoomToRegion(roi, width, height);
      viewer.root.focus({ preventScroll: true });
    } catch (e) {
      if (token !== openToken) return;
      $('viewer-error').textContent = `Could not load this image (${e.message || e}).`;
      $('viewer-error').hidden = false;
    }
  }

  /** Bring a region of the open image into view: zoomed to it, but never past full resolution. */
  function zoomToRegion(roi, width, height) {
    const r = roiToRect(roi, width, height);
    const { w: vw, h: vh } = viewer.size;
    if (!vw || !vh) return;
    const sc = Math.max(viewer.minScale, Math.min(0.5 * vw / r.w, 0.5 * vh / r.h, 1));
    viewer.set({ sc, tx: vw / 2 - (r.x + r.w / 2) * sc, ty: vh / 2 - (r.y + r.h / 2) * sc });
  }

  function step(delta) {
    if (current < 0) return;
    const n = current + delta;
    if (n >= 0 && n < coll.items.length) go({ urn: coll.items[n].urn }, true);
  }

  function backToGrid() {
    go({ urn: coll.urn }, false);
  }

  // --- wiring ---------------------------------------------------------------------

  $('collection').addEventListener('change', e => {
    tableScroll = 0;
    const urn = e.target.value;
    listKey = '';   // a collection of the release replaces the list
    if (urn) go({ urn }, false); else { setQuery({}, false); route(); }
  });
  $('find').addEventListener('input', applyFilter);
  $('cell-size').addEventListener('input', e => { $('grid').style.setProperty('--cell-w', e.target.value + 'px'); });
  // Shift-click selects a thumbnail (again: unselects it); Shift-drag selects the ones it passes over
  $('grid').addEventListener('pointerdown', e => {
    if (!e.shiftKey || e.button !== 0) return;
    const cell = e.target.closest('.cell');
    if (!cell) return;
    e.preventDefault();
    dragMode = !picked.has(Number(cell.dataset.index));
    setPicked(cell, dragMode);
  });
  document.addEventListener('pointermove', e => {
    if (dragMode === null) return;
    const over = document.elementFromPoint(e.clientX, e.clientY);
    const cell = over && over.closest('.cell');
    if (cell && $('grid').contains(cell)) setPicked(cell, dragMode);
  });
  for (const ev of ['pointerup', 'pointercancel']) document.addEventListener(ev, () => { dragMode = null; });
  $('copy-urns').addEventListener('click', copyUrns);
  $('clear-sel').addEventListener('click', clearPicked);
  $('grid').addEventListener('click', e => {
    const cell = e.target.closest('.cell');
    if (!cell) return;
    if (e.shiftKey) {   // the pointer events did the selecting; Shift with the keyboard (Enter, Space) does it here
      if (e.detail === 0) setPicked(cell, !picked.has(Number(cell.dataset.index)));
      return;
    }
    const urn = coll.items[Number(cell.dataset.index)].urn;
    const roi = listKey ? listRois.get(urn) : '';
    go({ urn: roi ? `${urn}@${roi}` : urn }, false);
  });

  $('back').addEventListener('click', backToGrid);
  $('prev').addEventListener('click', () => step(-1));
  $('next').addEventListener('click', () => step(1));
  $('zoom-in').addEventListener('click', () => viewer && viewer.zoomBy(1.5));
  $('zoom-out').addEventListener('click', () => viewer && viewer.zoomBy(1 / 1.5));
  $('fit').addEventListener('click', () => viewer && viewer.fit());
  $('rights-toggle').addEventListener('click', () => {
    const open = $('rights').hidden;
    $('rights').hidden = !open;
    $('rights-toggle').setAttribute('aria-expanded', String(open));
  });

  window.addEventListener('popstate', () => { if (collections.length) route(); });   // Back, Forward
  document.addEventListener('keydown', e => {
    if ($('viewer-view').hidden || e.target.closest('input, select') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') backToGrid();
    else if (e.key === '[' || e.key === 'PageUp') { e.preventDefault(); step(-1); }
    else if (e.key === ']' || e.key === 'PageDown') { e.preventDefault(); step(1); }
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
