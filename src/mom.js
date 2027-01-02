// @ts-check
/**
 * `hmt-mom`: build a CEX release from a repository where editors are working.  The repository has
 *
 *   header/            files of CEX (library metadata and data models), concatenated in file-name order
 *   dse/               DSE indexing in CEX: `dse-header.cex` declares the relation set, the other files are rows of data
 *   codices-catalog/   catalog of the collections of manuscript pages, in CEX
 *   codices-data/      the pages of the manuscripts, in CEX
 *   images/            image collections, in CEX
 *   textconfigs/catalog.cex     the CITE text catalog
 *   textconfigs/citation.cex    for each text: `urn|file|citation`, the TEI XML file and how it is cited
 *
 * and the TEI XML files named in `citation.cex`, from which a diplomatic and a normalized edition of each text are made
 * (`#!ctsdata` blocks).  No DOM access; the repository is reached through a `RepoSource`.  Convention for inlining (see
 * scripts/build.js): imports are single-line.
 */
import { parseXml, localName, childrenNamed, descendantsNamed } from './xml-lite.js';

/**
 * Where the repository is: list the file names in a directory, read a file.  Paths are relative to the repository root,
 * with `/` separators (`header`, `textconfigs/catalog.cex`).
 * @typedef {Object} RepoSource
 * @property {(dir: string) => Promise<string[]>} list  File names directly in a directory (empty if there is none).
 * @property {(path: string) => Promise<string>} read   Text of a file; rejects if there is none.
 * @property {() => Promise<string[]>} [paths]          Every file path in the repository, if the source can say (folders and memory can).
 */

/** Directories of CEX files, in the order they are concatenated. */
export const MOM_DIRS = ['header', 'dse', 'codices-catalog', 'codices-data', 'images'];
/** In `dse/`: the declaration of the DSE relation set; the other files there are data rows, concatenated after it. */
export const MOM_DSE_HEADER = 'dse-header.cex';
export const MOM_CATALOG = 'textconfigs/catalog.cex';
export const MOM_CITATION = 'textconfigs/citation.cex';
/** The two ways of citing a TEI file that are understood. */
export const MOM_SCHEMES = ['TEIDivLine', 'TEIDivDivLine', 'TEIThreeDivsGrouped', 'TEIDivAb', 'simpleAb'];

/**
 * One line of `citation.cex`.
 * @typedef {Object} CitationRow
 * @property {string} urn      Version-level CTS URN, with the passage part naming what the file holds (`urn:cts:greekLit:tlg0012.tlg001.msA:23`).
 * @property {string} file     Path of the XML file, relative to the repository root.
 * @property {string} scheme   How it is cited: one of `MOM_SCHEMES`.
 */

/**
 * Read `citation.cex`: a header line `urn|file|citation`, then one text per line.  Empty lines and `//` comments are ignored.
 * @param {string} text
 * @returns {{rows: CitationRow[], warnings: string[]}}
 */
export function parseCitation(text) {
  /** @type {CitationRow[]} */
  const rows = [];
  /** @type {string[]} */
  const warnings = [];
  let header = true;
  for (const [i, raw] of text.split(/\r?\n/).entries()) {
    const line = raw.trim();
    if (!line || line.startsWith('//')) continue;
    if (header) { header = false; continue; }
    const [urn, file, scheme] = line.split('|').map(x => x.trim());
    if (!urn || !file || !scheme) { warnings.push(`citation.cex line ${i + 1}: expected urn|file|citation`); continue; }
    if (!/^urn:cts:[^:]+:[^:]+:/.test(urn)) { warnings.push(`citation.cex line ${i + 1}: "${urn}" is not a CTS URN`); continue; }
    rows.push({ urn, file, scheme });
  }
  return { rows, warnings };
}

/**
 * Split a CTS URN into the version it names and its passage part.
 * @param {string} urn  `urn:cts:greekLit:tlg5026.msAint.hmt:23`
 * @returns {{version: string, work: string, passage: string}}  `version` is `urn:cts:greekLit:tlg5026.msAint.hmt:`, `work` the second part of the work component (`msAint`; for the *Iliad*, `tlg001`).
 */
export function splitCtsUrn(urn) {
  const m = /^(urn:cts:[^:]+:)([^:]+):(.*)$/.exec(urn);
  if (!m) return { version: urn, work: '', passage: '' };
  return { version: `${m[1]}${m[2]}:`, work: m[2].split('.')[1] ?? '', passage: m[3] };
}

/**
 * Whether the catalog has the text of a citation URN.  The catalog names versions (`…tlg0012.tlg001.msA:`); a catalog line with a
 * passage (`…tlg7000.tlg001.msA:9.387`, a poem of a text) is also taken to name its version.
 * @param {Set<string>} inCatalog  The URNs of the catalog lines.
 * @param {string} citationUrn
 */
export function catalogHasText(inCatalog, citationUrn) {
  const { version } = splitCtsUrn(citationUrn);
  return inCatalog.has(version) || inCatalog.has(citationUrn) || [...inCatalog].some(u => splitCtsUrn(u).version === version);
}

// --- text of the editions ---------------------------------------------------------

/** Marks that the diplomatic texts use for what Unicode cannot encode: `_` and `^` (vowel quantity) and `+` (floating diaeresis), and the omission bracket U+2E0C.  They are dropped from the normalized editions. */
const NORMALIZED_DROP = /[_^+\u2E0C]/g;

/** Children of a `choice` that belong to the diplomatic edition only, and to the normalized edition only. */
const DIPLOMATIC_ONLY = new Set(['abbr', 'sic', 'orig']);
const NORMALIZED_ONLY = new Set(['expan', 'corr', 'reg']);

/**
 * The text of an element in one of the editions: the text of every node, except that the text of `rs type="waw"` (word as
 * word) is put in backticks, that the content of every `ref` element (a citation such as `<ref type="urn">`) is left out, and that of each `choice` only has the member that belongs to the edition (`abbr`, `sic` and
 * `orig` are diplomatic; `expan`, `corr` and `reg` normalized; in any order).  Runs of white space become one space, and
 * the ends are trimmed.
 * @param {import('./xml-lite.js').XmlElement} el
 * @param {'diplomatic' | 'normalized'} kind
 * @returns {string}
 */
export function teiText(el, kind) {
  return textAndNames(el, kind, false).text;
}

/** The kinds of name an element can mark: `persName`, `placeName` and `rs type="ethnic"`; the kind's name in an index (`pers`, `place`, `ethnic`). */
export const NAME_KINDS = ['pers', 'place', 'ethnic'];

/**
 * The kind of name an element marks, or null if it marks none.
 * @param {import('./xml-lite.js').XmlElement} e
 * @returns {'pers' | 'place' | 'ethnic' | null}
 */
export function nameKindOf(e) {
  const name = localName(e);
  if (name === 'persName') return 'pers';
  if (name === 'placeName') return 'place';
  if (name === 'rs' && e.attrs.type === 'ethnic') return 'ethnic';
  return null;
}

const MARK_START = '\uE000', MARK_END = '\uE001';

/**
 * The text of an element as `teiText` gives it, with the names in it: each `persName`, `placeName` and `rs type="ethnic"` that has
 * an `n` attribute, with the string of the text it holds and where that starts in the text.
 * @param {import('./xml-lite.js').XmlElement} el
 * @param {'diplomatic' | 'normalized'} kind
 * @returns {{text: string, names: {kind: 'pers' | 'place' | 'ethnic', id: string, form: string, start: number}[]}}
 */
export function teiTextWithNames(el, kind) {
  return textAndNames(el, kind, true);
}

/**
 * @param {import('./xml-lite.js').XmlElement} el
 * @param {'diplomatic' | 'normalized'} kind
 * @param {boolean} withNames
 */
function textAndNames(el, kind, withNames) {
  /** @type {string[]} */
  const out = [];
  /** @type {{kind: 'pers' | 'place' | 'ethnic', id: string}[]} */
  const specs = [];
  /** @param {import('./xml-lite.js').XmlElement} e @param {string[]} into */
  const walk = (e, into) => {
    const name = localName(e);
    if (name === 'ref') return;
    const nk = withNames ? nameKindOf(e) : null;
    const marked = nk && e.attrs.n;
    if (marked) { specs.push({ kind: /** @type {any} */ (nk), id: e.attrs.n.trim() }); into.push(MARK_START); }
    if (name === 'rs' && e.attrs.type === 'waw') {
      /** @type {string[]} */
      const inner = [];
      for (const c of e.children) typeof c === 'string' ? inner.push(c) : walk(c, inner);
      into.push('`', inner.join('').replace(/\s+/g, ' ').trim(), '`');
      if (marked) into.push(MARK_END);
      return;
    }
    const choice = name === 'choice';
    const block = name === 'p';
    if (block) into.push(' ');
    for (const c of e.children) {
      if (typeof c === 'string') { if (!choice) into.push(c); continue; }
      if (choice) {
        const n = localName(c);
        if (kind === 'diplomatic' ? NORMALIZED_ONLY.has(n) : DIPLOMATIC_ONLY.has(n)) continue;
      }
      walk(c, into);
    }
    if (block) into.push(' ');
    if (marked) into.push(MARK_END);
  };
  walk(el, out);
  const joined = out.join('');
  if (!withNames) return { text: joined.replace(/\s+/g, ' ').trim(), names: [] };
  // collapse the white space and take the marks out, noting where each name starts and ends
  let text = '';
  /** @type {{kind: 'pers' | 'place' | 'ethnic', id: string, form: string, start: number}[]} */
  const names = [];
  /** @type {{at: number, spec: number}[]} */
  const open = [];
  let next = 0;
  for (const ch of joined) {
    if (ch === MARK_START) { open.push({ at: text.length, spec: next++ }); continue; }
    if (ch === MARK_END) {
      const o = open.pop();
      if (!o) continue;
      const raw = text.slice(o.at);
      const lead = raw.length - raw.trimStart().length;
      const form = raw.trim();
      if (form) names.push({ ...specs[o.spec], form, start: o.at + lead });
      continue;
    }
    if (/\s/.test(ch)) { if (!text.endsWith(' ')) text += ' '; } else text += ch;
  }
  const lead = text.length - text.trimStart().length;
  text = text.trim();
  for (const nm of names) nm.start -= lead;
  names.sort((x, y) => x.start - y.start);
  return { text, names };
}

/**
 * Does the XML of an element have a back tick (U+0060) in its text?  The grave accent is not valid in the XML editions: in a
 * release it marks the content of `rs type="waw"` (see `teiText`), which makes a back tick in the source ambiguous there.
 * @param {import('./xml-lite.js').XmlElement} el
 * @returns {boolean}
 */
export function hasSourceBackTick(el) {
  for (const c of el.children) if (typeof c === 'string' ? c.includes('`') : hasSourceBackTick(c)) return true;
  return false;
}

/**
 * A citable node of a TEI file with its reference.
 * @typedef {Object} TeiPassage
 * @property {string} ref
 * @property {import('./xml-lite.js').XmlElement} el
 */

/**
 * The lines of the *Iliad* (`TEIDivLine`): the `l` elements of `/TEI/text/body/div`, cited `book.line` by their `n` attributes.
 * @param {import('./xml-lite.js').XmlElement} root
 * @param {string} book  Only this book, or every book if empty.
 * @returns {TeiPassage[]}
 */
export function divLinePassages(root, book) {
  /** @type {TeiPassage[]} */
  const out = [];
  for (const text of childrenNamed(root, 'text')) {
    for (const body of childrenNamed(text, 'body')) {
      for (const div of childrenNamed(body, 'div')) {
        const b = div.attrs.n;
        if (!b || (book && b !== book)) continue;
        for (const l of citedLines(div)) out.push({ ref: `${b}.${l.attrs.n}`, el: l });
      }
    }
  }
  return out;
}

/**
 * The citable children of a `div` of lines, in document order: its `l` elements and its `head` elements (a title, `<head n="title">`),
 * those with an `n`.
 * @param {import('./xml-lite.js').XmlElement} div
 * @returns {import('./xml-lite.js').XmlElement[]}
 */
function citedLines(div) {
  return div.children.filter(c => typeof c !== 'string' && (localName(c) === 'l' || localName(c) === 'head') && c.attrs.n);
}

/**
 * A text with three tiers of citation (`TEIDivDivLine`, as the *Anthology* of the Venetus A): the lines (`l`, and a titling `head`)
 * of the `div`s in the `div`s of `/TEI/text/body`, cited `book.poem.line` by their `n` attributes.  The levels nest: the outer `div`
 * carries the first part of the reference, the inner `div` the second, the line the third (line 1 of `div` 387 in `div` 9 is `9.387.1`).
 * @param {import('./xml-lite.js').XmlElement} root
 * @param {string} section  Only this part of the text, as the passage of the citation URN: an outer `div` (`9`), or an inner `div` in it (`9.387`); every one if empty.
 * @returns {TeiPassage[]}
 */
export function divDivLinePassages(root, section) {
  /** @type {TeiPassage[]} */
  const out = [];
  const [wantOuter, wantInner] = section ? section.split('.') : [];
  for (const text of childrenNamed(root, 'text')) {
    for (const body of childrenNamed(text, 'body')) {
      for (const outer of childrenNamed(body, 'div')) {
        const a = outer.attrs.n;
        if (!a || (wantOuter && a !== wantOuter)) continue;
        for (const inner of childrenNamed(outer, 'div')) {
          const b = inner.attrs.n;
          if (!b || (wantInner && b !== wantInner)) continue;
          for (const l of citedLines(inner)) out.push({ ref: `${a}.${b}.${l.attrs.n}`, el: l });
        }
      }
    }
  }
  return out;
}

/**
 * The parts of scholia (`TEIThreeDivsGrouped`): in `/TEI/text/group[@n=book]/text[@n=work]`, each `div type="scholion"`
 * has child `div`s `lemma`, `ref` and `comment`; the lemma and the comment are citable, as `book.scholion.lemma` and
 * `book.scholion.comment`.  The `ref` is not part of the edition.
 * @param {import('./xml-lite.js').XmlElement} root
 * @param {string} work  The work id: the `n` of the `text` element (`msAint`).
 * @param {string} book  Only this book, or every book if empty.
 * @returns {TeiPassage[]}
 */
export function scholiaPassages(root, work, book) {
  /** @type {TeiPassage[]} */
  const out = [];
  for (const { book: b, n, el: sch } of scholionDivs(root, work, book)) {
    for (const part of childrenNamed(sch, 'div')) {
      if (part.attrs.n === 'lemma' || part.attrs.n === 'comment') out.push({ ref: `${b}.${n}.${part.attrs.n}`, el: part });
    }
  }
  return out;
}

/**
 * A text with two tiers of citation (`TEIDivAb`, as the *Chrestomathy* of Proclus): the `ab` elements of `/TEI/text/body/div`,
 * cited `div.ab` by their `n` attributes.  A `div` or `ab` with no `n` is skipped.
 * @param {import('./xml-lite.js').XmlElement} root
 * @param {string} section  Only this `div`, or every one if empty.
 * @returns {TeiPassage[]}
 */
export function divAbPassages(root, section) {
  /** @type {TeiPassage[]} */
  const out = [];
  for (const text of childrenNamed(root, 'text')) {
    for (const body of childrenNamed(text, 'body')) {
      for (const div of childrenNamed(body, 'div')) {
        const d = div.attrs.n;
        if (!d || (section && d !== section)) continue;
        for (const ab of childrenNamed(div, 'ab')) if (ab.attrs.n) out.push({ ref: `${d}.${ab.attrs.n}`, el: ab });
      }
    }
  }
  return out;
}

/**
 * A text with one tier of citation (`simpleAb`, as *On Signs* of Aristonicus): the `ab` elements of `/TEI/text/body`, cited by their `n` attributes.
 * @param {import('./xml-lite.js').XmlElement} root
 * @param {string} only  Only this `ab`, or every one if empty.
 * @returns {TeiPassage[]}
 */
export function simpleAbPassages(root, only) {
  /** @type {TeiPassage[]} */
  const out = [];
  for (const text of childrenNamed(root, 'text')) {
    for (const body of childrenNamed(text, 'body')) {
      for (const ab of childrenNamed(body, 'ab')) if (ab.attrs.n && (!only || ab.attrs.n === only)) out.push({ ref: ab.attrs.n, el: ab });
    }
  }
  return out;
}

/**
 * The scholia of a text of `TEIThreeDivsGrouped`: the `div type="scholion"` elements with an `n`, in
 * `/TEI/text/group[@n=book]/text[@n=work]`.
 * @param {import('./xml-lite.js').XmlElement} root
 * @param {string} work  The work id: the `n` of the `text` element (`msAint`).
 * @param {string} book  Only this book, or every book if empty.
 * @returns {{book: string, n: string, el: import('./xml-lite.js').XmlElement}[]}
 */
export function scholionDivs(root, work, book) {
  /** @type {{book: string, n: string, el: import('./xml-lite.js').XmlElement}[]} */
  const out = [];
  for (const top of childrenNamed(root, 'text')) {
    for (const group of childrenNamed(top, 'group')) {
      const b = group.attrs.n;
      if (!b || (book && b !== book)) continue;
      for (const text of childrenNamed(group, 'text')) {
        if (text.attrs.n !== work) continue;
        for (const sch of descendantsNamed(text, 'div')) {
          if (sch.attrs.type === 'scholion' && sch.attrs.n) out.push({ book: b, n: sch.attrs.n, el: sch });
        }
      }
    }
  }
  return out;
}

/**
 * What a file of scholia holds, for a message about a text that was not found: `group n="4" with text n="msA"`.
 * @param {import('./xml-lite.js').XmlElement} root
 * @returns {string}
 */
export function scholiaInventory(root) {
  /** @type {string[]} */ const out = [];
  for (const top of childrenNamed(root, 'text')) {
    for (const group of childrenNamed(top, 'group')) {
      const works = childrenNamed(group, 'text').map(t => t.attrs.n).filter(Boolean);
      out.push(`group n="${group.attrs.n ?? ''}" with ${works.length ? works.map(w => `text n="${w}"`).join(', ') : 'no text n'}`);
    }
  }
  return out.length ? out.join('; ') : 'no group elements';
}

/** The relation set that indexes scholia to *Iliad* passages, and the data model it follows. */
export const MOM_COMMENTARY_URN = 'urn:cite2:hmt:commentary.v1:all';
export const MOM_COMMENTARY_MODEL = 'urn:cite2:cite:datamodels.v1:commentarymodel';

/**
 * Index the scholia of a text to the *Iliad* passages they comment on.  A scholion is named by its version URN and its
 * reference without a part (`urn:cts:greekLit:tlg5026.msAint.hmt:23.102`, not `….23.102.comment`), and indexed to
 * each CTS URN in its `ref` div (usually one; a passage URN, or something like `…msA:13.UNKNOWN`, kept as it is).
 * A scholion with no `ref`, or one with no CTS URN in it, is left out, with a warning.
 * @param {CitationRow} row  A row of `TEIThreeDivsGrouped`.
 * @param {import('./xml-lite.js').XmlElement} root
 * @returns {{pairs: {scholion: string, iliad: string}[], warnings: string[], details: Record<string, string[]>}}  `details` lists the scholia of each warning, by the warning's text.
 */
export function scholiaCommentary(row, root) {
  /** @type {{scholion: string, iliad: string}[]} */
  const pairs = [];
  /** @type {string[]} */
  const warnings = [];
  /** @type {Record<string, string[]>} */
  const details = {};
  const { version, work, passage } = splitCtsUrn(row.urn);
  const seen = new Set();
  /** @type {string[]} */ const noRefs = [], noUrns = [];
  for (const { book, n, el } of scholionDivs(root, work, passage)) {
    const scholion = `${version}${book}.${n}`;
    const ref = childrenNamed(el, 'div').find(d => d.attrs.n === 'ref');
    const text = ref ? teiText(ref, 'normalized') : '';
    if (!text) { noRefs.push(scholion); continue; }
    const urns = [...text.matchAll(/urn:cts:[^\s|,;]+/g)].map(m => m[0].replace(/[.)\]]+$/, ''));
    if (!urns.length) { noUrns.push(scholion); continue; }
    for (const iliad of urns) {
      const key = `${scholion}|${iliad}`;
      if (seen.has(key)) continue;
      seen.add(key);
      pairs.push({ scholion, iliad });
    }
  }
  const noRef = noRefs.length, noUrn = noUrns.length;
  if (noRef) { const w = `${row.urn}: ${noRef} scholi${noRef === 1 ? 'on' : 'a'} with no ref (not indexed to an Iliad passage)`; warnings.push(w); details[w] = noRefs; }
  if (noUrn) { const w = `${row.urn}: ${noUrn} scholi${noUrn === 1 ? 'on' : 'a'} whose ref has no CTS URN (not indexed to an Iliad passage)`; warnings.push(w); details[w] = noUrns; }
  return { pairs, warnings, details };
}

/**
 * The relation set of scholia to *Iliad* passages as CEX: a `#!citerelationset` block, preceded by the `#!datamodels` block that says
 * it follows the commentary model unless `withModel` is false.
 * @param {{scholion: string, iliad: string}[]} pairs
 * @param {boolean} [withModel]
 */
export function commentaryBlocks(pairs, withModel = true) {
  const model = withModel
    ? `#!datamodels\nCollection|Model|Label|Description\n${MOM_COMMENTARY_URN}|${MOM_COMMENTARY_MODEL}|Commentary|Scholia indexed to Iliad passages\n\n`
    : '';
  return `${model}#!citerelationset\nurn|${MOM_COMMENTARY_URN}\nlabel|Commentary: scholia indexed to Iliad passages (built from the TEI XML)\nscholion|iliad\n${pairs.map(p => `${p.scholion}|${p.iliad}`).join('\n')}\n\n`;
}

/** The name indexes: for each kind of name, its relation set, the value of its `type` column and its label.  All three have the columns `passage|name|type`. */
export const MOM_NAME_INDEXES = /** @type {const} */ ({
  pers: { urn: 'urn:cite2:hmt:persnameindex.v1:all', type: 'person', label: 'Index of text passages to occurrences of personal names' },
  place: { urn: 'urn:cite2:hmt:placenameindex.v1:all', type: 'geographic', label: 'Index of text passages to occurrences of place names' },
  ethnic: { urn: 'urn:cite2:hmt:ethnicgroupindex.v1:all', type: 'ethnic', label: 'Index of text passages to occurrences of names of ethnic groups' },
});
export const MOM_NAME_INDEX_MODEL = 'urn:cite2:cite:datamodels.v1:namedentityindexmodel';

/**
 * The index of names to passages, made from the XML of a text: a row `passage|name id` for each `persName`, `placeName` and
 * `rs type="ethnic"` with an `n` (the id, as it is written).  The passage is the URN of the version (a scholion without its
 * `lemma` or `comment` part, which are read as one text, the lemma first), extended with `@` and the string of the diplomatic
 * text that is the name, and, when that string occurs more than once in the passage, with `[n]`, the number of the occurrence
 * that is this name: `urn:cts:greekLit:tlg0012.tlg001.msA:1.5@Διὸς[2]`.  Rows are in the order of the text.
 * @param {CitationRow} row
 * @param {import('./xml-lite.js').XmlElement} root
 * @returns {{rows: Record<'pers' | 'place' | 'ethnic', string[]>, warnings: string[], details: Record<string, string[]>}}  `details` lists the rows (passage and name, then the n as written) behind a warning, by the warning's text.
 */
export function nameIndexRows(row, root) {
  /** @type {Record<'pers' | 'place' | 'ethnic', string[]>} */
  const rows = { pers: [], place: [], ethnic: [] };
  /** @type {string[]} */
  const warnings = [];
  const { version, work, passage } = splitCtsUrn(row.urn);
  const found = row.scheme === 'TEIDivLine' ? divLinePassages(root, passage)
    : row.scheme === 'TEIDivDivLine' ? divDivLinePassages(root, passage)
    : row.scheme === 'TEIDivAb' ? divAbPassages(root, passage)
    : row.scheme === 'simpleAb' ? simpleAbPassages(root, passage)
    : scholiaPassages(root, work, passage);
  // the passages of the index: a scholion's lemma and comment are one
  /** @type {Map<string, import('./xml-lite.js').XmlElement[]>} */
  const groups = new Map();
  for (const p of found) {
    const key = row.scheme === 'TEIThreeDivsGrouped' ? p.ref.replace(/\.(lemma|comment)$/, '') : p.ref;
    if (!groups.has(key)) groups.set(key, []);
    /** @type {import('./xml-lite.js').XmlElement[]} */ (groups.get(key)).push(p.el);
  }
  /** @type {string[]} */
  const notUrn = [];
  for (const [key, els] of groups) {
    let text = '';
    /** @type {{kind: 'pers' | 'place' | 'ethnic', id: string, form: string, start: number}[]} */
    const names = [];
    for (const el of els) {
      const t = teiTextWithNames(el, 'diplomatic');
      if (!t.text) continue;
      if (text) text += ' ';
      for (const nm of t.names) names.push({ ...nm, start: nm.start + text.length });
      text += t.text;
    }
    for (const nm of names) {
      const form = nm.form.replace(/\|/g, ' ');
      /** @type {number[]} */
      const at = [];
      for (let i = text.indexOf(nm.form); i >= 0; i = text.indexOf(nm.form, i + 1)) at.push(i);
      const k = Math.max(0, at.indexOf(nm.start));
      const number = at.length > 1 ? `[${k + 1}]` : '';
      const line = `${version}${key}@${form}${number}|${nm.id}`;
      if (!/^urn:cite2:/.test(nm.id)) notUrn.push(line);
      rows[nm.kind].push(line);
    }
  }
  /** @type {Record<string, string[]>} */
  const details = {};
  if (notUrn.length) {
    const w = `${row.urn}: ${notUrn.length} name${notUrn.length === 1 ? '' : 's'} with an n that is not a CITE2 URN (indexed as written)`;
    warnings.push(w);
    details[w] = notUrn;
  }
  return { rows, warnings, details };
}

/**
 * The relation set of one name index.
 * @param {'pers' | 'place' | 'ethnic'} kind
 * @param {string[]} rows  `passage|name`; the `type` column is added here.
 * @param {boolean} [withModel]  Declare the index in `#!datamodels` too.
 */
export function nameIndexBlock(kind, rows, withModel = true) {
  const x = MOM_NAME_INDEXES[kind];
  const model = withModel ? `#!datamodels\nCollection|Model|Label|Description\n${x.urn}|${MOM_NAME_INDEX_MODEL}|${x.label}|${x.label}\n\n` : '';
  return `${model}#!citerelationset\nurn|${x.urn}\nlabel|${x.label}\npassage|name|type\n${rows.map(r => `${r}|${x.type}`).join('\n')}\n\n`;
}

/**
 * One generated edition.
 * @typedef {Object} Edition
 * @property {string} urn          Exemplar-level URN, e.g. `urn:cts:greekLit:tlg0012.tlg001.msA.diplomatic:`.
 * @property {'diplomatic' | 'normalized'} kind
 * @property {{ref: string, text: string}[]} passages
 * @property {string} file         The XML file it comes from.
 */

/**
 * Make the diplomatic and normalized editions of a text from its XML.
 * @param {CitationRow} row
 * @param {import('./xml-lite.js').XmlElement} root
 * @returns {{editions: Edition[], warnings: string[], details: Record<string, string[]>}}  `details` lists the passages of each warning that is about passages, by the warning's text.
 */
export function makeEditions(row, root) {
  /** @type {string[]} */
  const warnings = [];
  /** @type {Record<string, string[]>} */
  const details = {};
  const { version, work, passage } = splitCtsUrn(row.urn);
  const found = row.scheme === 'TEIDivLine' ? divLinePassages(root, passage)
    : row.scheme === 'TEIDivDivLine' ? divDivLinePassages(root, passage)
    : row.scheme === 'TEIDivAb' ? divAbPassages(root, passage)
    : row.scheme === 'simpleAb' ? simpleAbPassages(root, passage)
    : scholiaPassages(root, work, passage);
  if (!found.length) {
    const why = row.scheme === 'TEIThreeDivsGrouped'
      ? ` (looked for text n="${work}" in ${passage ? `group n="${passage}"` : 'any group'}; the file has ${scholiaInventory(root)})`
      : '';
    warnings.push(`${row.urn}: no passages found in ${row.file}${why}`);
  }
  /** @type {Edition[]} */
  const editions = [];
  for (const kind of /** @type {const} */ (['diplomatic', 'normalized'])) {
    const seen = new Set();
    /** @type {{ref: string, text: string}[]} */
    const passages = [];
    /** @type {string[]} */ const empties = [], bars = [];
    /** @type {string[]} */ const ticks = [];
    for (const p of found) {
      if (seen.has(p.ref)) { if (kind === 'diplomatic') warnings.push(`${row.urn}: ${p.ref} occurs more than once in ${row.file} (the first is kept)`); continue; }
      seen.add(p.ref);
      const text = kind === 'normalized' ? teiText(p.el, kind).replace(NORMALIZED_DROP, '') : teiText(p.el, kind);
      if (kind === 'diplomatic' && hasSourceBackTick(p.el)) ticks.push(p.ref);
      if (!text) { if (!(row.scheme === 'TEIThreeDivsGrouped' && p.ref.endsWith('.lemma'))) empties.push(`${version}${p.ref}`); continue; }   // an empty scholion lemma is left out without a warning
      if (text.includes('|')) bars.push(`${version}${p.ref}`);
      passages.push({ ref: p.ref, text: text.replace(/\|/g, ' ') });
    }
    const empty = empties.length, bar = bars.length;
    if (kind === 'diplomatic' && empty) { const w = `${row.urn}: ${empty} passage${empty === 1 ? '' : 's'} with no text left out`; warnings.push(w); details[w] = empties; }
    if (kind === 'diplomatic' && bar) { const w = `${row.urn}: ${bar} passage${bar === 1 ? '' : 's'} with a "|" in the text (replaced by a space)`; warnings.push(w); details[w] = bars; }
    if (ticks.length) warnings.push(`${row.urn}: ${ticks.length} passage${ticks.length === 1 ? '' : 's'} with a back tick (\`) in the XML source, which is not valid there (${ticks.slice(0, 8).join(', ')}${ticks.length > 8 ? ', …' : ''}); it cannot be told apart from the marks of rs type="waw" in the release`);
    editions.push({ urn: `${version.slice(0, -1)}.${kind}:`, kind, passages, file: row.file });
  }
  return { editions, warnings, details };
}

/**
 * An edition as a `#!ctsdata` block.
 * @param {Edition} e
 */
export function ctsDataBlock(e) {
  return ['#!ctsdata', ...e.passages.map(p => `${e.urn}${p.ref}|${p.text}`)].join('\n') + '\n';
}

// --- assembling the release -------------------------------------------------------

/**
 * Merge `#!citerelationset` blocks that are the same relation set (same `urn`, same header line) into the first of them:
 * the rows of the others are appended to it.  Readers of a release take one block for a relation set, so records kept in
 * several files (say the DSE of the *Iliad* and of the scholia) have to be one block.  Blocks with the same `urn` but a
 * different header are left alone, with a warning.
 * @param {string} cex
 * @returns {{text: string, merged: {urn: string, blocks: number}[], warnings: string[]}}
 */
export function mergeRelationSets(cex) {
  const lines = cex.split('\n');
  /** @type {{type: string, start: number, end: number}[]} */
  const blocks = [];
  lines.forEach((l, i) => {
    if (l.startsWith('#!')) blocks.push({ type: l.slice(2).trim(), start: i, end: lines.length });
  });
  blocks.forEach((b, i) => { if (i + 1 < blocks.length) b.end = blocks[i + 1].start; });
  const content = (/** @type {{start: number, end: number}} */ b) => lines.slice(b.start + 1, b.end).filter(l => l.trim() && !l.startsWith('//'));
  /** @type {Map<string, {at: number, header: string, rows: string[], blocks: number}>} */
  const first = new Map();
  /** @type {Set<number>} */
  const drop = new Set();
  /** @type {string[]} */
  const warnings = [];
  blocks.forEach((b, i) => {
    if (b.type !== 'citerelationset') return;
    const c = content(b);
    const urn = c[0]?.startsWith('urn|') ? c[0].slice(4).trim() : '';
    if (!urn || c.length < 3) return;
    const seen = first.get(urn);
    if (!seen) { first.set(urn, { at: i, header: c[2].trim(), rows: [], blocks: 1 }); return; }
    if (seen.header !== c[2].trim()) { warnings.push(`relation set ${urn}: blocks with different headers are not merged ("${seen.header}" and "${c[2].trim()}")`); return; }
    seen.rows.push(...c.slice(3));
    seen.blocks++;
    drop.add(i);
  });
  if (!drop.size) return { text: cex, merged: [], warnings };
  const out = lines.slice(0, blocks[0]?.start ?? lines.length);
  blocks.forEach((b, i) => {
    if (drop.has(i)) return;
    let body = lines.slice(b.start, b.end);
    const m = [...first.values()].find(f => f.at === i && f.rows.length);
    if (m) {
      while (body.length && !body[body.length - 1].trim()) body.pop();
      body = [...body, ...m.rows, ''];
    }
    out.push(...body);
  });
  return { text: out.join('\n'), merged: [...first].filter(([, f]) => f.blocks > 1).map(([urn, f]) => ({ urn, blocks: f.blocks })), warnings };
}

/**
 * @typedef {Object} MomReport
 * @property {{path: string, lines: number}[]} files   The CEX files concatenated, in order.
 * @property {{urn: string, blocks: number}[]} merged  Relation sets that were kept in several files and are one block in the release.
 * @property {{urn: string, kind: string, file: string, passages: number}[]} editions
 * @property {{scholia: number, records: number, files: number} | null} commentary  The index of scholia to *Iliad* passages made from the XML (null if none was made).
 * @property {{pers: number, place: number, ethnic: number}} names  The rows of each name index made from the XML (0 if it was not made).
 * @property {string[]} warnings
 * @property {Record<string, string[]>} details  The passages (or scholia) behind a warning, by the warning's text; only some warnings have any.
 */

/** A file's text ending in a newline, followed by an empty line.  @param {string} t */
const chunk = t => t.replace(/\s+$/, '') + '\n\n';

/** The `.cex` file names of a list, in file-name order (numbers in order).  @param {string[]} names */
export function cexNames(names) {
  return names.filter(n => /\.cex$/i.test(n) && !n.startsWith('.')).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
}

/**
 * Put the release together: the CEX files of the repository, then the `#!ctsdata` blocks made from the TEI files.
 * @param {RepoSource} source
 * @returns {Promise<{cex: string, report: MomReport}>}
 * @throws {Error}  If `textconfigs/catalog.cex` or `textconfigs/citation.cex` cannot be read.
 */
export async function assembleRelease(source) {
  /** @type {MomReport} */
  const report = { files: [], merged: [], editions: [], commentary: null, names: { pers: 0, place: 0, ethnic: 0 }, warnings: [], details: {} };
  const parts = [];
  /** @param {string} path @param {string} text @param {boolean} [glue]  Continue the block of the part before (no empty line between). */
  const add = (path, text, glue = false) => {
    if (glue && parts.length) parts.push(chunk(parts.pop().replace(/\s+$/, '') + '\n' + text.replace(/\s+$/, '')));
    else parts.push(chunk(text));
    report.files.push({ path, lines: text.replace(/\s+$/, '').split('\n').length });
  };
  for (const dir of MOM_DIRS) {
    let names = cexNames(await source.list(dir));
    if (!names.length) report.warnings.push(`${dir}/: no CEX files found`);
    if (dir === 'dse' && names.includes(MOM_DSE_HEADER)) names = [MOM_DSE_HEADER, ...names.filter(n => n !== MOM_DSE_HEADER)];
    for (const name of names) {
      const text = await source.read(`${dir}/${name}`);
      // In `dse/`, `dse-header.cex` declares the relation set and every other file after it is pure data (no `#!` line): the rows follow the header directly.
      const data = dir === 'dse' && names[0] === MOM_DSE_HEADER && name !== MOM_DSE_HEADER && !/^\s*(#!|\/\/)/.test(text);
      add(`${dir}/${name}`, text, data);
    }
  }
  const catalog = await source.read(MOM_CATALOG).catch(() => { throw new Error(`Could not read ${MOM_CATALOG}`); });
  add(MOM_CATALOG, catalog);
  const merged = mergeRelationSets(parts.join(''));
  parts.length = 0;
  parts.push(merged.text);
  report.merged = merged.merged;
  report.warnings.push(...merged.warnings);
  const citationText = await source.read(MOM_CITATION).catch(() => { throw new Error(`Could not read ${MOM_CITATION}`); });
  const { rows, warnings } = parseCitation(citationText);
  report.warnings.push(...warnings);

  /** @type {{scholion: string, iliad: string}[]} */
  const index = [];
  const indexed = new Set();
  /** @type {Record<'pers' | 'place' | 'ethnic', string[]>} */
  const nameRows = { pers: [], place: [], ethnic: [] };
  const inCatalog = new Set([...catalog.matchAll(/^(urn:cts:[^|\s]+)\|/gm)].map(m => m[1]));
  /** @type {Map<string, import('./xml-lite.js').XmlElement | Error>} */
  const xml = new Map();
  for (const row of rows) {
    if (!MOM_SCHEMES.includes(row.scheme)) { report.warnings.push(`${row.urn}: unknown citation scheme "${row.scheme}" (text skipped)`); continue; }
    if (!catalogHasText(inCatalog, row.urn)) report.warnings.push(`${row.urn}: its version is not in ${MOM_CATALOG}`);
    if (!xml.has(row.file)) {
      try { xml.set(row.file, parseXml(await source.read(row.file))); }
      catch (e) { xml.set(row.file, e instanceof Error ? e : new Error(String(e))); }
    }
    const root = xml.get(row.file);
    if (root instanceof Error) { report.warnings.push(`${row.urn}: ${row.file}: ${root.message}`); continue; }
    const made = makeEditions(row, /** @type {import('./xml-lite.js').XmlElement} */ (root));
    report.warnings.push(...made.warnings);
    Object.assign(report.details, made.details);
    if (row.scheme === 'TEIThreeDivsGrouped') {
      const c = scholiaCommentary(row, /** @type {import('./xml-lite.js').XmlElement} */ (root));
      report.warnings.push(...c.warnings);
      Object.assign(report.details, c.details);
      for (const p of c.pairs) { const k = `${p.scholion}|${p.iliad}`; if (!indexed.has(k)) { indexed.add(k); index.push(p); } }
    }
    const nm = nameIndexRows(row, /** @type {import('./xml-lite.js').XmlElement} */ (root));
    Object.assign(report.details, nm.details);
    report.warnings.push(...nm.warnings);
    for (const kd of NAME_KINDS) nameRows[kd].push(...nm.rows[kd]);
    for (const e of made.editions) {
      parts.push(chunk(ctsDataBlock(e)));
      report.editions.push({ urn: e.urn, kind: e.kind, file: e.file, passages: e.passages.length });
    }
  }
  if (index.length) {
    const all = parts.join('');
    if (new RegExp(`^urn\\|${MOM_COMMENTARY_URN.replace(/[.]/g, '\\.')}\\s*$`, 'm').test(all)) {
      report.warnings.push(`${MOM_COMMENTARY_URN}: the repository's CEX files already have this relation set, so the one made from the XML is not added`);
    } else {
      const hasModel = new RegExp(`^${MOM_COMMENTARY_URN.replace(/[.]/g, '\\.')}\\|${MOM_COMMENTARY_MODEL.replace(/[.]/g, '\\.')}\\|`, 'm').test(all);
      parts.push(commentaryBlocks(index, !hasModel));
      report.commentary = { scholia: new Set(index.map(p => p.scholion)).size, records: index.length, files: new Set(rows.filter(r => r.scheme === 'TEIThreeDivsGrouped').map(r => r.file)).size };
    }
  }
  for (const kd of NAME_KINDS) {
    if (!nameRows[kd].length) continue;
    const x = MOM_NAME_INDEXES[kd];
    const all = parts.join('');
    if (new RegExp(`^urn\\|${x.urn.replace(/[.]/g, '\\.')}\\s*$`, 'm').test(all)) {
      report.warnings.push(`${x.urn}: the repository's CEX files already have this relation set, so the one made from the XML is not added`);
      continue;
    }
    const hasModel = new RegExp(`^${x.urn.replace(/[.]/g, '\\.')}\\|`, 'm').test(all);
    parts.push(nameIndexBlock(kd, nameRows[kd], !hasModel));
    report.names[kd] = nameRows[kd].length;
  }
  return { cex: parts.join(''), report };
}

// --- ways to reach the repository -------------------------------------------------

/** Names of the files in a directory listing page (the links that are plain file names).  @param {string} html */
export function namesInListing(html) {
  /** @type {string[]} */
  const names = [];
  for (const m of html.matchAll(/href\s*=\s*"([^"]*)"/gi)) {
    const href = m[1].split('#')[0].split('?')[0];
    if (!href || href.startsWith('/') || href.startsWith('.') || href.includes('/') || /^[a-z][a-z0-9+.-]*:/i.test(href)) continue;
    try { names.push(decodeURIComponent(href)); } catch { names.push(href); }
  }
  return [...new Set(names)];
}

/**
 * The repository on a web server: the directory above the page.  Directories are read from the server's listing pages.
 * @param {string} base  Address of the repository root, ending in `/`.
 * @param {(url: string) => Promise<{ok: boolean, status: number, text(): Promise<string>}>} [fetcher]
 * @returns {RepoSource}
 */
export function webSource(base, fetcher = url => fetch(url)) {
  const url = (/** @type {string} */ p) => base + p.split('/').map(encodeURIComponent).join('/');
  return {
    async list(dir) {
      const r = await fetcher(url(dir) + '/');
      return r.ok ? namesInListing(await r.text()) : [];
    },
    async read(path) {
      const r = await fetcher(url(path));
      if (!r.ok) throw new Error(`Could not read ${path}: HTTP ${r.status}`);
      return r.text();
    },
  };
}

/**
 * The repository as chosen with a folder picker (`<input type="file" webkitdirectory>`): the files with their
 * `webkitRelativePath` (`va23-rev/header/0.library.cex`); the folder's own name is dropped.
 * @param {{webkitRelativePath?: string, name: string, text(): Promise<string>}[]} files
 * @returns {RepoSource}
 */
export function folderSource(files) {
  /** @type {Map<string, {text(): Promise<string>}>} */
  const byPath = new Map();
  for (const f of files) {
    const parts = (f.webkitRelativePath || f.name).split('/');
    byPath.set(parts.slice(1).join('/'), f);
  }
  return {
    async list(dir) {
      const prefix = dir ? dir + '/' : '';
      return [...byPath.keys()].filter(p => p.startsWith(prefix) && !p.slice(prefix.length).includes('/')).map(p => p.slice(prefix.length));
    },
    async read(path) {
      const f = byPath.get(path);
      if (!f) throw new Error(`Could not read ${path}: not in the folder`);
      return f.text();
    },
    async paths() { return [...byPath.keys()]; },
  };
}

/**
 * A repository held in memory (for tests).
 * @param {Record<string, string>} files  Path to text.
 * @returns {RepoSource}
 */
export function memorySource(files) {
  return {
    async list(dir) {
      const prefix = dir ? dir + '/' : '';
      return Object.keys(files).filter(p => p.startsWith(prefix) && !p.slice(prefix.length).includes('/')).map(p => p.slice(prefix.length));
    },
    async read(path) {
      if (!Object.hasOwn(files, path)) throw new Error(`Could not read ${path}`);
      return files[path];
    },
    async paths() { return Object.keys(files); },
  };
}
