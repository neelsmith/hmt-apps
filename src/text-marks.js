/**
 * Three characters that the diplomatic texts use for what Unicode cannot encode: `_` (an extra macron), `^` (an extra breve) and
 * `+` (an extra diaeresis).  Wherever a diplomatic text is displayed the reader can have them shown in one of three ways:
 * `unicode` (the default: `_` becomes the combining macron U+0304, `^` the combining breve U+0306, `+` the combining diaeresis
 * U+0308), `ascii` (as encoded) or `none` (left out).  Normalized texts do not have them.  The choice is made with the menu
 * "Diacritics" in the header of an app (`initMarksSwitch`), is remembered in the browser when it lets the page keep it, and is shared
 * by the apps and tabs that can read it.  The text index (`text-index.js`) applies it to the diplomatic texts it holds, and calls the
 * functions given to `onMarksChange` when it changes, so that an app can draw what it shows again.
 *
 * Convention for inlining (see scripts/build.js): imports are single-line.
 */

/** The characters. */
export const MARK_CHARS = '_^+';
const MARKS_RE = /[_^+]/g;

/** The ways to show them. */
export const MARK_MODES = /** @type {const} */ (['unicode', 'ascii', 'none']);
/** @typedef {'unicode' | 'ascii' | 'none'} MarksMode */

/** The combining character for each mark. */
const MARK_UNICODE = /** @type {Record<string, string>} */ ({ '_': '\u0304', '^': '\u0306', '+': '\u0308' });

/** A text without the marks.  @param {string} text */
export function stripMarks(text) { return text.replace(MARKS_RE, ''); }

/** A text with each mark as its combining character.  @param {string} text */
export function unicodeMarks(text) { return text.replace(MARKS_RE, c => MARK_UNICODE[c]); }

/**
 * A diplomatic text as it is shown in a mode.
 * @param {string} text
 * @param {MarksMode} mode
 */
export function withMarks(text, mode) { return mode === 'ascii' ? text : mode === 'none' ? stripMarks(text) : unicodeMarks(text); }

/**
 * A text as it is displayed: if it is a diplomatic text, as the reader chose to see the marks.  For texts that an app holds as
 * the release has them (the text index does this itself).
 * @param {string} text
 * @param {string} kind  `diplomatic`, `normalized`, or the name of an exemplar.
 */
export function forDisplay(text, kind) { return kind === 'diplomatic' ? withMarks(text, mkMode) : text; }

/** Is this the URN of a diplomatic text (an exemplar `….diplomatic:`)?  @param {string} workUrn */
export function isDiplomaticUrn(workUrn) { return /\.diplomatic:/.test(workUrn); }

const MK_KEY = 'hmt-apps.marks-mode';
/** @type {MarksMode} */
let mkMode = 'unicode';
/** @type {Set<(mode: MarksMode) => void>} */
const mkListeners = new Set();

/** @param {unknown} v @returns {v is MarksMode} */
const isMode = v => typeof v === 'string' && /** @type {readonly string[]} */ (MARK_MODES).includes(v);

/** The stored choice, or null if there is none or the browser will not say. @returns {MarksMode | null} */
function mkStored() {
  try { const v = localStorage.getItem(MK_KEY); return isMode(v) ? v : null; } catch { return null; }
}

if (typeof localStorage !== 'undefined') { const v = mkStored(); if (v !== null) mkMode = v; }

/** How the marks are shown in diplomatic texts. @returns {MarksMode} */
export function marksMode() { return mkMode; }

/** Call a function when the choice changes (with the new mode).  @param {(mode: MarksMode) => void} fn */
export function onMarksChange(fn) { mkListeners.add(fn); }

/**
 * Make the choice.
 * @param {MarksMode} mode
 * @param {boolean} [remember]  Keep it in the browser (default).
 */
export function setMarksMode(mode, remember = true) {
  if (!isMode(mode) || mode === mkMode) return;
  mkMode = mode;
  if (remember) { try { localStorage.setItem(MK_KEY, mode); } catch { /* not kept */ } }
  for (const fn of [...mkListeners]) fn(mode);
}

/**
 * Put the menu "Diacritics" in the header of the app (`.appmeta`), before the version; or, given `host`, as a field (a label above
 * the menu) at the end of that element, among the choices of the app.
 * @param {HTMLElement | null} [host]
 */
export function initMarksSwitch(host = null) {
  const meta = typeof document !== 'undefined' ? document.querySelector('.appmeta') : null;
  if (!host && !meta) return;
  if (document.querySelector('.marksswitch')) return;
  const st = document.createElement('style');
  st.textContent = host ? '.marksswitch select { width: auto; }' : '.marksswitch { display: inline-flex; gap: .3rem; align-items: center; } .marksswitch select { font: inherit; }';
  document.head.appendChild(st);
  const label = document.createElement(host ? 'div' : 'label');
  label.className = host ? 'marksswitch field' : 'marksswitch';
  label.title = 'In diplomatic texts, the extra diacritics encoded as _ (macron), ^ (breve) and + (diaeresis): Unicode shows them as combining characters, ASCII as encoded, None leaves them out.';
  const menu = document.createElement('select');
  for (const [value, text] of [['unicode', 'Unicode'], ['ascii', 'ASCII'], ['none', 'None']]) menu.appendChild(new Option(text, value));
  menu.value = mkMode;
  menu.addEventListener('change', () => setMarksMode(/** @type {MarksMode} */ (menu.value)));
  if (host) {
    const name = document.createElement('label');
    name.textContent = 'Diacritics';
    menu.id = 'marks-mode';
    name.htmlFor = menu.id;
    label.append(name, menu);
    host.appendChild(label);
  } else {
    label.append('Diacritics ', menu);
    meta?.insertBefore(label, meta.querySelector('.version'));
  }
  onMarksChange(mode => { menu.value = mode; });
  window.addEventListener('storage', e => {
    if (e.key === MK_KEY && isMode(e.newValue)) setMarksMode(e.newValue, false);
  });
}
