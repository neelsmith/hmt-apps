// @ts-check
/**
 * Links from one app to another.  The apps are single files that can sit together in a folder (opened from the file
 * system or a web server) or be used on GitHub Pages.  By default a link is relative (`manuscripts.html?text=…`), which
 * finds the other app next to this one; the switch "Relative links" in the header of an app turns that off, and the
 * links then go to the apps on GitHub Pages.  The choice is remembered in the browser when it lets the page keep it, and
 * is shared by the apps (and tabs) that can read it.
 *
 * A link is made with `appLink(anchor, 'manuscripts', {text: urn})`, which sets its address now and again whenever the
 * switch changes; `appUrl` gives just an address (for `window.open`, say).  Including this file in an app also adds the
 * switch to its header (`.appmeta`).
 *
 * Convention for inlining (see scripts/build.js): imports are single-line.
 */
import { formatQuery } from './location.js';
import { sharedRelease, openApp } from './release-share.js';

/** The apps on GitHub Pages. */
export const APP_SITE = 'https://neelsmith.github.io/hmt-apps/';

const AL_KEY = 'hmt-apps.relative-links';
let alRelative = true;

/**
 * Address of an app.
 * @param {string} name  App name without `.html`, e.g. `codices`.
 * @param {Record<string, string | number | null | undefined>} [params]  Query-string parameters.
 * @param {boolean} [relative]  Relative to the page (default) or the one on GitHub Pages.
 */
export function appHref(name, params = {}, relative = true) {
  return (relative ? '' : APP_SITE) + `${name}.html` + formatQuery(params);
}

/** Do links now use relative addresses? */
export function relativeLinks() { return alRelative; }

/** Address of an app under the current setting. @param {string} name @param {Record<string, string | number | null | undefined>} [params] */
export function appUrl(name, params = {}) { return appHref(name, params, alRelative); }

/**
 * Point a link at an app, and keep it right when the switch is changed.
 * @param {HTMLAnchorElement} a
 * @param {string} name
 * @param {Record<string, string | number | null | undefined>} [params]
 * @returns {HTMLAnchorElement}
 */
export function appLink(a, name, params = {}) {
  a.dataset.hmtApp = name;
  a.dataset.hmtParams = JSON.stringify(params);
  a.setAttribute('href', appUrl(name, params));   // an attribute, so that it works for an SVG link too
  return a;
}

/** Set the address of every app link of the page again. */
function alRefresh() {
  for (const a of /** @type {NodeListOf<HTMLAnchorElement>} */ (document.querySelectorAll('a[data-hmt-app]'))) {
    a.setAttribute('href', appUrl(/** @type {string} */ (a.dataset.hmtApp), JSON.parse(a.dataset.hmtParams || '{}')));
  }
}

/**
 * Change the setting, redo the links of the page, and (unless `remember` is false) keep it in the browser.
 * @param {boolean} on
 * @param {boolean} [remember]
 */
export function setRelativeLinks(on, remember = true) {
  alRelative = on;
  if (typeof document !== 'undefined') alRefresh();
  if (remember) { try { localStorage.setItem(AL_KEY, on ? '1' : '0'); } catch (e) { /* the browser does not keep it */ } }
}

/** Read the remembered setting, if the browser has one. */
function alStored() {
  try { const v = localStorage.getItem(AL_KEY); return v === '0' ? false : v === '1' ? true : null; } catch (e) { return null; }
}

/** Put the switch "Relative links" in the header of the app and read the remembered setting. */
export function initLinkSwitch() {
  const stored = alStored();
  if (stored !== null) alRelative = stored;
  const meta = document.querySelector('.appmeta');
  if (!meta) return;
  const st = document.createElement('style');
  st.textContent = '.linkswitch { display: inline-flex; gap: .3rem; align-items: center; cursor: pointer; } .linkswitch input { margin: 0; }';
  document.head.appendChild(st);
  const label = document.createElement('label');
  label.className = 'linkswitch';
  label.title = 'On: links to other apps find them in the same folder (or on the same site). Off: links go to the apps on GitHub Pages.';
  const box = document.createElement('input');
  box.type = 'checkbox';
  box.checked = alRelative;
  box.addEventListener('change', () => setRelativeLinks(box.checked));
  label.append(box, 'Relative links');
  const version = meta.querySelector('.version');
  meta.insertBefore(label, version);
  window.addEventListener('storage', e => {
    if (e.key === AL_KEY && e.newValue !== null) { box.checked = e.newValue === '1'; setRelativeLinks(box.checked, false); }
  });
  alRefresh();
}

/**
 * With a dropped release, a plain click on an app link opens the app so that it can be given the release (see
 * release-share.js).  Other clicks (new tab by middle or modifier click, "open in a new tab" from the menu) open the
 * plain link, without the release; with no dropped release nothing is taken over.
 */
function alClick(/** @type {MouseEvent} */ e) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.target instanceof Element ? /** @type {HTMLAnchorElement | null} */ (e.target.closest('a[data-hmt-app]')) : null;
  if (!a || !sharedRelease()) return;
  e.preventDefault();
  openApp(new URL(a.getAttribute('href') ?? '', location.href).href);
}

if (typeof document !== 'undefined') {
  initLinkSwitch();
  document.addEventListener('click', alClick);
}
