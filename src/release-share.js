// @ts-check
/**
 * Carrying a release that was dropped on an app (or chosen with its file picker) to the apps its links open.  A file
 * has no address that another page could fetch, so the data itself goes from tab to tab with `postMessage`:
 *
 * - An app that holds a dropped release opens its links with `openApp` (the link click is taken over by app-links.js),
 *   keeping the new window's link back to the opener, and remembers the window.
 * - An app that starts with an opener (`window.opener`) asks it for a release (`loadRelease`).  The opener answers a
 *   window it opened itself, with the text and the file name, or with nothing if it has none; the new app then reads
 *   that release instead of fetching the default one.  It becomes a holder too, so its own links carry the release on.
 * - An app that holds no dropped release changes nothing: its links open without an opener (as plain `noopener`
 *   links), the new app has no opener, asks nothing and loads the default release as before.
 *
 * Messages are only taken from the window that opened this one (when asking) or from windows this one opened (when
 * answering); the text goes through the usual release parser.  Works between `file://` pages, web servers and GitHub
 * Pages alike (`postMessage` does not need the pages to share an origin).  Nothing is stored.
 *
 * Convention for inlining (see scripts/build.js): imports are single-line.
 */
import { parseRelease, fetchRelease } from './hmt-release.js';

const RS_REQUEST = 'hmt-release-request';
const RS_DATA = 'hmt-release';
/** How long a window that has an opener waits for its answer (ms). */
const RS_WAIT = 2500;

/** @type {{name: string, text: string} | null} */
let rsShared = null;
/** @type {Set<Window>} */
const rsChildren = new Set();
let rsListening = false;

/** The release that was dropped here, or passed on by the app that opened this one (null if none). */
export function sharedRelease() { return rsShared; }

/**
 * Remember a dropped release, so that links carry it, and show its name in the header.
 * @param {string} name  File name.
 * @param {string} text  The release.
 */
export function setSharedRelease(name, text) {
  rsShared = { name, text };
  if (typeof document !== 'undefined') rsBadge(name);
}

/** Show (or update) the name of the shared release in the header (`.appmeta`). @param {string} name */
function rsBadge(name) {
  const meta = document.querySelector('.appmeta');
  if (!meta) return;
  let b = /** @type {HTMLElement | null} */ (document.getElementById('shared-release'));
  if (!b) {
    b = document.createElement('span');
    b.id = 'shared-release';
    b.style.fontWeight = '600';
    b.title = 'This app uses a release that was dropped on it (or on the app that opened it), not the default one. Links to other apps carry it along.';
    meta.insertBefore(b, meta.querySelector('.linkswitch') || meta.querySelector('.version'));
  }
  b.textContent = `Release: ${name}`;
}

/**
 * Parse a release from a dropped or chosen file and keep it for the links.  Use instead of `readReleaseFile`.
 * @param {File | Blob} file
 */
export async function readDroppedRelease(file) {
  const text = await file.text();
  const release = parseRelease(text);
  setSharedRelease(/** @type {File} */ (file).name || 'release', text);
  return release;
}

/** Answer the windows this one opened when they ask for the release. */
function rsListen() {
  if (rsListening) return;
  rsListening = true;
  window.addEventListener('message', e => {
    const d = e.data;
    if (!d || d.type !== RS_REQUEST) return;
    const from = /** @type {Window} */ (e.source);
    if (!from || !rsChildren.has(from)) return;
    try {
      from.postMessage(rsShared ? { type: RS_DATA, name: rsShared.name, text: rsShared.text } : { type: RS_DATA }, '*');
    } catch (err) { /* the window is gone */ }
  });
}

/**
 * Open an app in a new tab.  With a shared release the new tab keeps its opener and will be given the release; without
 * one it opens as a plain `noopener` tab.
 * @param {string} href
 * @returns {Window | null}
 */
export function openApp(href) {
  if (rsShared) {
    const w = window.open(href, '_blank');
    if (w) { rsChildren.add(w); rsListen(); return w; }
  }
  return window.open(href, '_blank', 'noopener');
}

/**
 * Ask the window that opened this one for its release.
 * @param {number} [wait]  Milliseconds to wait for the answer.
 * @returns {Promise<{name: string, text: string} | null>}  Null if there is no opener, it has none, or it does not answer.
 */
export function requestSharedRelease(wait = RS_WAIT) {
  if (typeof window === 'undefined' || !window.opener || window.opener === window || window.opener.closed) return Promise.resolve(null);
  const opener = window.opener;
  return new Promise(resolve => {
    /** @type {any} */ let timer = 0;
    /** @param {MessageEvent} e */
    const onMessage = e => {
      if (e.source !== opener) return;
      const d = e.data;
      if (!d || d.type !== RS_DATA) return;
      finish(typeof d.name === 'string' && typeof d.text === 'string' && d.text ? { name: d.name, text: d.text } : null);
    };
    /** @param {{name: string, text: string} | null} v */
    const finish = v => { clearTimeout(timer); window.removeEventListener('message', onMessage); resolve(v); };
    window.addEventListener('message', onMessage);
    timer = setTimeout(() => finish(null), wait);
    try { opener.postMessage({ type: RS_REQUEST }, '*'); } catch (e) { finish(null); }
  });
}

/**
 * Load the release at startup: the one the opening app holds, if there is one, else the default release.  Use instead
 * of `fetchRelease()`.
 */
export async function loadRelease() {
  const given = await requestSharedRelease();
  if (given) {
    try {
      const release = parseRelease(given.text);
      setSharedRelease(given.name, given.text);
      return release;
    } catch (e) { /* not a release after all: use the default one */ }
  }
  return fetchRelease();
}
