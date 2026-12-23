// @ts-check
/**
 * Selecting an indexed region on an image (manuscripts.html, images.html).
 *
 * A click on a region (the apps copy its URN and text) also marks it as *selected*: its border is drawn strongly and its fill
 * almost disappears, so the image shows through.  The passages that go with it are marked too (`related`): for an *Iliad*
 * passage, the scholia indexed to it; for a scholion, the *Iliad* passage it comments on.  A double click on a region opens that
 * region of the image, at full resolution, in a new tab.
 *
 * The pure functions (`buildCommentaryLinks`, `regionPixels`, `fullResolutionRegion`) need no DOM; `RegionSelect` is the DOM glue.
 * The rectangles are the `.roi` elements of the viewer's overlay: `data-passage` is the passage URN, and x, y, width and height
 * are in image pixels.  Convention for inlining (see scripts/build.js): imports are single-line.
 */
import { dseKey, passageKind } from './dse.js';
import { ctsVersionOf } from './hmt-release.js';
import { resolveRange, splitReference } from './iliad-scholia.js';

/**
 * Reference of an *Iliad* passage in its version (`1.5` for `urn:cts:greekLit:tlg0012.tlg001.msA.normalized:1.5@word`), or null
 * if the URN is not a passage of the *Iliad*.
 * @param {string} urn
 * @returns {string | null}
 */
export function iliadReference(urn) {
  if (passageKind(urn) !== 'iliad') return null;
  const key = dseKey(urn);
  const m = key ? /^urn:cts:[^:]+:[^:]+:(.+)$/.exec(key) : null;
  return m ? m[1] : null;
}

/**
 * The scholia–*Iliad* relations of the commentary index, in both directions.  An index entry may name a range (`1.1-1.3`) in any
 * version of the *Iliad*; its passages are found in the text of the version it names, and are matched with the passages of an
 * image by reference, whichever version the image shows.  An entry that cannot be resolved counts for its reference as written,
 * if that is a single passage, and otherwise for nothing.
 * @param {{scholion: string, target: string}[]} pairs  The commentary index (see `commentaryPairs`).
 * @param {{urn: string, texts: {urn: string}[]}[]} versions  The *Iliad* versions (see `iliadVersions`).
 * @param {Map<string, {refs: string[], pos: Map<string, number>}>} textIndex
 */
export function buildCommentaryLinks(pairs, versions, textIndex) {
  /** @type {Map<string, Set<string>>} */ const scholiaOf = new Map();   // Iliad reference -> keys of the scholia indexed to it
  /** @type {Map<string, Set<string>>} */ const iliadOf = new Map();     // key of a scholion -> references of the Iliad passages
  /** @param {string} version */
  const textOf = version => {
    const v = versions.find(x => x.urn === version);
    return v && v.texts.length ? (textIndex.get(v.texts[0].urn) ?? null) : null;
  };
  for (const p of pairs) {
    const scholion = dseKey(p.scholion);
    const m = /^(urn:cts:[^:]+:[^:]+:)(.+)$/.exec(p.target.trim());
    if (!scholion || !m || passageKind(p.target) !== 'iliad') continue;
    const text = textOf(ctsVersionOf(m[1]));
    /** @type {string[]} */ let refs = [];
    const r = text ? resolveRange(text, m[2], { allowBook: false }) : null;
    if (text && r && !('error' in r)) refs = text.refs.slice(r.start, r.end + 1);
    else {
      const parts = splitReference(m[2]);
      if (parts.length === 1 && /^\d+\.\d+$/.test(parts[0])) refs = parts;
    }
    for (const ref of refs) {
      if (!scholiaOf.has(ref)) scholiaOf.set(ref, new Set());
      /** @type {Set<string>} */ (scholiaOf.get(ref)).add(scholion);
      if (!iliadOf.has(scholion)) iliadOf.set(scholion, new Set());
      /** @type {Set<string>} */ (iliadOf.get(scholion)).add(ref);
    }
  }
  return {
    /**
     * The *Iliad* passages a scholion is indexed to, as references (`1.5`) in the order of the index.
     * @param {string} passage  Passage URN of a scholion.
     * @returns {string[]}
     */
    iliadRefsOf(passage) { return [...(iliadOf.get(dseKey(passage) ?? '') ?? [])]; },
    /**
     * The scholia indexed to an *Iliad* passage, as keys (version URN and reference, see `dseKey`).
     * @param {string} passage  Passage URN of an *Iliad* line.
     * @returns {string[]}
     */
    scholiaOf(passage) { const ref = iliadReference(passage); return ref ? [...(scholiaOf.get(ref) ?? [])] : []; },
    /**
     * Which passages go with a passage: a test for the other passages of an image, and what they are.
     * @param {string} passage  Passage URN of a region.
     * @returns {{what: 'scholia' | 'iliad', test: (other: string) => boolean} | null}  Null for a passage that is neither.
     */
    relatedTo(passage) {
      const kind = passageKind(passage);
      if (kind === 'iliad') {
        const ref = iliadReference(passage);
        const keys = (ref && scholiaOf.get(ref)) || new Set();
        return { what: 'scholia', test: other => passageKind(other) === 'scholia' && keys.has(dseKey(other) ?? '') };
      }
      if (kind === 'scholia') {
        const refs = iliadOf.get(dseKey(passage) ?? '') ?? new Set();
        return { what: 'iliad', test: other => { const r = iliadReference(other); return r !== null && refs.has(r); } };
      }
      return null;
    },
  };
}

/**
 * The pixel rectangle of a region, whole numbers inside an image.
 * @param {{x: number, y: number, w: number, h: number}} rect  In pixels, as drawn.
 * @param {number} [width]   Image width, if known.
 * @param {number} [height]
 */
export function regionPixels(rect, width = Infinity, height = Infinity) {
  const x = Math.min(Math.max(0, Math.round(rect.x)), Math.max(0, width - 1));
  const y = Math.min(Math.max(0, Math.round(rect.y)), Math.max(0, height - 1));
  const w = Math.max(1, Math.min(Math.round(rect.w), width - x));
  const h = Math.max(1, Math.min(Math.round(rect.h), height - y));
  return { x, y, w, h };
}

/**
 * IIIF region of an image at its full resolution: `x,y,w,h` in pixels and size `full`, which an image server does not scale.
 * @param {(region: string, size: string) => string} urlFor  The viewer's image URL builder.
 * @param {{x: number, y: number, w: number, h: number}} rect
 * @param {number} [width]
 * @param {number} [height]
 * @returns {{url: string, w: number, h: number}}
 */
export function fullResolutionRegion(urlFor, rect, width, height) {
  const p = regionPixels(rect, width, height);
  return { url: urlFor(`${p.x},${p.y},${p.w},${p.h}`, 'full'), w: p.w, h: p.h };
}

/** Pixel rectangle of an overlay element. @param {Element} el */
function elementRect(el) {
  const n = (/** @type {string} */ a) => Number(el.getAttribute(a)) || 0;
  return { x: n('x'), y: n('y'), w: n('width'), h: n('height') };
}

export class RegionSelect {
  /**
   * @param {import('./image-viewer.js').IiifViewer} viewer
   * @param {{
   *   getLinks: () => ({relatedTo: (passage: string) => ({what: 'scholia' | 'iliad', test: (other: string) => boolean} | null)} | null),
   *   label: (passage: string) => string,
   *   toast: (msg: string, bad?: boolean) => void,
   * }} opts
   */
  constructor(viewer, opts) {
    this.viewer = viewer;
    this.opts = opts;
    this.bind();
  }

  /** @returns {Element[]} the regions of the overlay, as an array */
  regions() { return [...this.viewer.overlay.querySelectorAll('.roi')]; }

  /** Remove the selection and what goes with it. */
  clear() {
    for (const el of this.viewer.overlay.querySelectorAll('.selected, .related')) el.classList.remove('selected', 'related');
  }

  /**
   * Select a region, and mark the passages that go with it.
   * @param {Element} el
   * @returns {string}  What was marked, to add to the message of the click (empty if nothing goes with the passage).
   */
  select(el) {
    this.clear();
    el.classList.add('selected');
    const passage = /** @type {HTMLElement | SVGElement} */ (el).dataset.passage ?? '';
    const rel = this.opts.getLinks()?.relatedTo(passage);
    if (!rel) return '';
    let n = 0;
    for (const other of this.regions()) {
      if (other === el) continue;
      if (rel.test(/** @type {HTMLElement | SVGElement} */ (other).dataset.passage ?? '')) { other.classList.add('related'); n++; }
    }
    const kind = rel.what === 'scholia' ? (n === 1 ? 'scholion' : 'scholia') : 'Iliad passage';
    return n ? ` · ${n} ${kind} marked on this image` : ` · no ${rel.what === 'scholia' ? 'scholia' : 'Iliad passage'} indexed to it on this image`;
  }

  /** The topmost region under a point of the screen. @param {number} x @param {number} y */
  regionAt(x, y) {
    return document.elementsFromPoint(x, y).find(el => el.classList && el.classList.contains('roi')) ?? null;
  }

  /** Open a region of the open image, at full resolution, in a new tab. @param {Element} el */
  openFull(el) {
    const image = this.viewer.image;
    if (!image) return;
    const r = fullResolutionRegion(image.urlFor, elementRect(el), image.width, image.height);
    window.open(r.url, '_blank', 'noopener,noreferrer');
    const passage = /** @type {HTMLElement | SVGElement} */ (el).dataset.passage ?? '';
    this.opts.toast(`Opening ${this.opts.label(passage)} at full resolution (${r.w} × ${r.h} pixels) in a new tab`);
  }

  bind() {
    // A double click on a region opens it; elsewhere on the image it still zooms in (and with Shift out), as the viewer does.
    this.viewer.root.addEventListener('dblclick', e => {
      if (e.shiftKey || (e.target instanceof Element && e.target.closest('.roi-layer'))) return;
      const el = this.regionAt(e.clientX, e.clientY);
      if (!el) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      this.select(el);
      this.openFull(el);
    }, true);
  }
}
