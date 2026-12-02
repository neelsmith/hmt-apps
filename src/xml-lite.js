// @ts-check
/**
 * A small XML reader for well-formed documents such as TEI editions, with no DOM: elements with attributes and
 * children (elements and text), entities decoded.  Comments, processing instructions, the XML declaration and a
 * DOCTYPE are skipped.  Pure functions, so it works in the browser and in Node alike.  Convention for inlining (see
 * scripts/build.js): imports are single-line.
 */

/**
 * @typedef {Object} XmlElement
 * @property {string} name                    As written, with any prefix (`tei:p`).
 * @property {Record<string, string>} attrs
 * @property {(XmlElement | string)[]} children  Elements and text (CDATA included, entities decoded).
 */

const ENTITIES = /** @type {Record<string, string>} */ ({ lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" });

/** Decode the character and the five predefined entity references of a text.  @param {string} s */
export function decodeEntities(s) {
  return s.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (all, ref) => {
    if (ref[0] === '#') {
      const cp = ref[1] === 'x' || ref[1] === 'X' ? parseInt(ref.slice(2), 16) : parseInt(ref.slice(1), 10);
      return Number.isFinite(cp) && cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : all;
    }
    return ENTITIES[ref] ?? all;
  });
}

/** Name of an element without its prefix.  @param {XmlElement} el */
export function localName(el) {
  const i = el.name.indexOf(':');
  return i < 0 ? el.name : el.name.slice(i + 1);
}

/**
 * Read a document.
 * @param {string} xml
 * @returns {XmlElement}  The root element.
 * @throws {Error}  With the line number, if the document is not well formed.
 */
export function parseXml(xml) {
  const s = xml.replace(/^﻿/, '');
  let i = 0;
  const lineAt = (/** @type {number} */ pos) => s.slice(0, pos).split('\n').length;
  const fail = (/** @type {string} */ msg, pos = i) => { throw new Error(`XML error at line ${lineAt(pos)}: ${msg}`); };
  /** @type {XmlElement[]} */
  const stack = [];
  /** @type {XmlElement | null} */
  let root = null;
  const text = (/** @type {string} */ t) => {
    if (!t) return;
    const top = stack[stack.length - 1];
    if (top) top.children.push(t);
    else if (t.trim()) fail('text outside the root element');
  };
  while (i < s.length) {
    const lt = s.indexOf('<', i);
    if (lt < 0) { text(decodeEntities(s.slice(i))); break; }
    if (lt > i) text(decodeEntities(s.slice(i, lt)));
    i = lt;
    if (s.startsWith('<!--', i)) {
      const end = s.indexOf('-->', i + 4);
      if (end < 0) fail('comment never closed');
      i = end + 3;
    } else if (s.startsWith('<![CDATA[', i)) {
      const end = s.indexOf(']]>', i + 9);
      if (end < 0) fail('CDATA section never closed');
      const top = stack[stack.length - 1];
      if (top) top.children.push(s.slice(i + 9, end));
      i = end + 3;
    } else if (s.startsWith('<?', i)) {
      const end = s.indexOf('?>', i + 2);
      if (end < 0) fail('processing instruction never closed');
      i = end + 2;
    } else if (s.startsWith('<!', i)) {      // DOCTYPE, possibly with an internal subset in [ ]
      let depth = 0, j = i + 2;
      for (; j < s.length; j++) {
        if (s[j] === '[') depth++;
        else if (s[j] === ']') depth--;
        else if (s[j] === '>' && depth <= 0) break;
      }
      if (j >= s.length) fail('declaration never closed');
      i = j + 1;
    } else if (s.startsWith('</', i)) {
      const end = s.indexOf('>', i);
      if (end < 0) fail('end tag never closed');
      const name = s.slice(i + 2, end).trim();
      const open = stack.pop();
      if (!open) fail(`end tag </${name}> with nothing open`);
      else if (open.name !== name) fail(`end tag </${name}> does not match <${open.name}>`);
      i = end + 1;
    } else {
      const m = /^<([^\s/>=]+)/.exec(s.slice(i, i + 200));
      if (!m) fail('a "<" that does not start a tag');
      const start = i;
      i += m[0].length;
      /** @type {Record<string, string>} */
      const attrs = {};
      for (;;) {
        while (i < s.length && /\s/.test(s[i])) i++;
        if (i >= s.length) fail(`tag <${m[1]}> never closed`, start);
        if (s[i] === '>' || s.startsWith('/>', i)) break;
        const a = /^([^\s=/>]+)\s*=\s*("([^"]*)"|'([^']*)')/.exec(s.slice(i, i + 4000));
        if (!a) fail(`bad attribute in <${m[1]}>`);
        attrs[a[1]] = decodeEntities(a[3] ?? a[4] ?? '');
        i += a[0].length;
      }
      const el = { name: m[1], attrs, children: /** @type {(XmlElement | string)[]} */ ([]) };
      const top = stack[stack.length - 1];
      if (top) top.children.push(el);
      else if (root) fail('more than one root element', start);
      else root = el;
      if (s.startsWith('/>', i)) i += 2;
      else { i++; stack.push(el); }
    }
  }
  if (stack.length) fail(`<${stack[stack.length - 1].name}> never closed`, s.length);
  if (!root) fail('no root element', 0);
  return /** @type {XmlElement} */ (root);
}

/** The element children of an element.  @param {XmlElement} el @returns {XmlElement[]} */
export function childElements(el) {
  return /** @type {XmlElement[]} */ (el.children.filter(c => typeof c !== 'string'));
}

/** Element children with a local name (any, if none given).  @param {XmlElement} el @param {string} [name] */
export function childrenNamed(el, name) {
  return childElements(el).filter(c => name === undefined || localName(c) === name);
}

/** All descendant elements with a local name, in document order.  @param {XmlElement} el @param {string} name @returns {XmlElement[]} */
export function descendantsNamed(el, name) {
  /** @type {XmlElement[]} */
  const out = [];
  for (const c of childElements(el)) {
    if (localName(c) === name) out.push(c);
    out.push(...descendantsNamed(c, name));
  }
  return out;
}
