// @ts-check
/**
 * Markdown code spans in texts.  Releases mark special text with backticks (`` `like this` ``).  In a plain-text display
 * the backticks are left as they are (they are Markdown); in HTML displays they become `<code>` elements, with the
 * backticks themselves dropped.  `codePieces` is the pure part; `codeify` rewrites the text nodes of a DOM element.
 *
 * A backtick that has no partner (an odd one out, the last of the element) is kept as a literal character.  A span may run
 * across several text nodes (a match marked inside it, say): each node's part of it gets its own `<code>`.
 */

/**
 * Split texts (the text nodes of one element, in order) at paired backticks.
 * @param {string[]} strings
 * @returns {{text: string, code: boolean}[][]}  For each string, its pieces; the backticks themselves are not in them.
 */
export function codePieces(strings) {
  const total = strings.reduce((n, s) => n + (s.split('`').length - 1), 0);
  const usable = total - (total % 2);
  let seen = 0;
  let inCode = false;
  return strings.map(s => {
    /** @type {{text: string, code: boolean}[]} */
    const pieces = [];
    let buf = '';
    for (const ch of s) {
      if (ch === '`' && seen < usable) {
        seen++;
        if (buf) pieces.push({ text: buf, code: inCode });
        buf = '';
        inCode = !inCode;
      } else buf += ch;
    }
    if (buf) pieces.push({ text: buf, code: inCode });
    return pieces;
  });
}

let csStyled = false;

/** Add the (one) style rule for code spans in texts, so that they keep the font of the text around them. */
function csAddStyle() {
  if (csStyled) return;
  csStyled = true;
  const st = document.createElement('style');
  st.textContent = 'code.md { font-family: inherit; font-size: inherit; background: rgba(127, 127, 127, 0.18); border-radius: 3px; padding: 0 0.15em; }';
  document.head.appendChild(st);
}

/**
 * Turn the Markdown code spans in the text of an element into `<code class="md">` elements.  Call it after the text
 * (marks and all) has been written.  Text already inside a `<code>` is left alone.
 * @param {Element} root
 * @returns {Element} root
 */
export function codeify(root) {
  if (!root.textContent || !root.textContent.includes('`')) return root;
  /** @type {Text[]} */
  const nodes = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const t = /** @type {Text} */ (n);
    if (!t.parentElement || !t.parentElement.closest('code')) nodes.push(t);
  }
  const all = codePieces(nodes.map(t => t.data));
  csAddStyle();
  nodes.forEach((t, i) => {
    const pieces = all[i];
    if (pieces.length === 1 && !pieces[0].code && pieces[0].text === t.data) return;
    const frag = document.createDocumentFragment();
    for (const p of pieces) {
      if (p.code) {
        const c = document.createElement('code');
        c.className = 'md';
        c.textContent = p.text;
        frag.appendChild(c);
      } else frag.appendChild(document.createTextNode(p.text));
    }
    t.replaceWith(frag);
  });
  return root;
}
