// Helpers for collectiondocumenter.html: reading a table that could be the content of a `#!citedata` block, guessing the
// collection it belongs to, and writing the `#!datamodels`, `#!citecollections` and `#!citeproperties` blocks (and
// optionally the `#!citedata` block) that document it.

/** Is this a collection-level CITE2 URN (`urn:cite2:<namespace>:<collection>:`, nothing after the last colon)? @param {string} s */
export function isCiteCollectionUrn(s) { return /^urn:cite2:[^:\s]+:[^:\s]+:$/.test(s); }

/** Is this an object-level CITE2 URN (`urn:cite2:<namespace>:<collection>:<object>`)? @param {string} s */
export function isCiteObjectUrn(s) { return /^urn:cite2:[^:\s]+:[^:\s]+:[^:\s]+$/.test(s); }

/**
 * The URN of a property of a collection: the collection URN without its last colon, a period, the property name and a colon.
 * @param {string} collection  `urn:cite2:citebl:burney86pages.v1:`
 * @param {string} name        `sequence`
 * @returns {string}           `urn:cite2:citebl:burney86pages.v1.sequence:`
 */
export function propertyUrn(collection, name) { return collection.replace(/:$/, '') + '.' + name + ':'; }

/**
 * A table of delimited text with a header line.  Blank lines and lines beginning `//` are ignored, and so is a first
 * line that is the heading `#!citedata`.
 * @param {string} text
 * @param {string} [delimiter]
 * @returns {{header: string[], rows: string[][], lines: string[]}}  `lines` are the header line and the rows as written.
 * @throws {Error} naming the line, if the table is empty, has a repeated or empty column name, or a row of the wrong length
 */
export function parseCitedata(text, delimiter = '|') {
  /** @type {string[]} */ const lines = [];
  /** @type {number[]} */ const numbers = [];
  text.replace(/^\uFEFF/, '').split(/\r?\n/).forEach((l, i) => {
    if (!l.trim() || l.startsWith('//')) return;
    if (!lines.length && l.trim() === '#!citedata') return;
    lines.push(l); numbers.push(i + 1);
  });
  if (!lines.length) throw new Error('the file has no header line');
  const header = lines[0].split(delimiter).map(h => h.trim());
  if (header.some(h => !h)) throw new Error('the header line has an empty column name');
  const dup = header.find((h, i) => header.indexOf(h) !== i);
  if (dup) throw new Error(`the header line names the column "${dup}" twice`);
  const rows = lines.slice(1).map((l, i) => {
    const f = l.split(delimiter);
    if (f.length !== header.length) throw new Error(`line ${numbers[i + 1]} has ${f.length} values, but the header has ${header.length}`);
    return f;
  });
  return { header, rows, lines };
}

/**
 * Guess the collection of the data: the column that holds object-level CITE2 URNs in every row (the one called `urn` if
 * there are several), and the collection part of its values.
 * @param {string[]} header
 * @param {string[][]} rows
 * @returns {{collection: string, column: string, mixed: boolean, outside: number}}
 *   `collection` is '' if no column holds object-level URNs in every row; `mixed` is true when the rows name more than one
 *   collection (the commonest is returned) and `outside` how many rows are not in it.
 */
export function guessCollection(header, rows) {
  const none = { collection: '', column: '', mixed: false, outside: 0 };
  if (!rows.length) return none;
  const candidates = header.map((h, i) => ({ h, i })).filter(({ i }) => rows.every(r => isCiteObjectUrn(r[i].trim())));
  const pick = candidates.find(c => c.h.toLowerCase() === 'urn') || candidates[0];
  if (!pick) return none;
  /** @type {Map<string, number>} */ const counts = new Map();
  for (const r of rows) { const c = r[pick.i].trim().replace(/[^:]*$/, ''); counts.set(c, (counts.get(c) || 0) + 1); }
  const [collection, n] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  return { collection, column: pick.h, mixed: counts.size > 1, outside: rows.length - n };
}

/**
 * A type for a column, from its values: `number` if every value is a number, `boolean` if every value is true or false,
 * otherwise `string`.
 * @param {string[]} values
 */
export function guessType(values) {
  const v = values.map(x => x.trim());
  if (v.length && v.every(x => /^-?\d+(\.\d+)?$/.test(x))) return 'number';
  if (v.length && v.every(x => /^(true|false)$/i.test(x))) return 'boolean';
  return 'string';
}

export const PROPERTY_TYPES = ['string', 'number', 'boolean'];

/** A cell of a delimited block: the delimiter, tabs and line breaks become spaces. @param {string} s */
const cell = s => String(s ?? '').replace(/\s*[|\t\r\n]+\s*/g, ' ').trim();

/**
 * The text of a CEX file documenting a collection: a `#!datamodels` block, a `#!citecollections` block and a
 * `#!citeproperties` block, in that order, each (after the first) preceded by a blank line, and the `#!citedata` block last, if asked for.
 * @param {{
 *   collection: string,
 *   model: {model: string, label: string, description: string},
 *   collectionRow: {description: string, labelling: string, ordering: string, license: string},
 *   properties: {name: string, label: string, type: string, authority: string}[],
 *   idProperty?: string,
 *   data?: {lines: string[]} | null
 * }} doc  `idProperty` is the name of the column with the objects' URNs: the `URN` of the `#!citecollections` row is then that property's URN
 *   (`urn:cite2:hmt:vaquires.v1.sheet:`), else the collection URN.  `labelling` and `ordering` are property names (or ''); they are written as property URNs.
 * @returns {string}
 */
export function documentationCex(doc) {
  const c = doc.collection;
  const urnOf = (/** @type {string} */ name) => (name ? propertyUrn(c, name) : '');
  const line = (/** @type {string[]} */ f) => f.map(cell).join('|');
  const blocks = [
    ['#!datamodels', 'Collection|Model|Label|Description', line([c, doc.model.model, doc.model.label, doc.model.description])],
    ['#!citecollections', 'URN|Description|Labelling property|Ordering property|License',
      line([doc.idProperty ? urnOf(doc.idProperty) : c, doc.collectionRow.description, urnOf(doc.collectionRow.labelling), urnOf(doc.collectionRow.ordering), doc.collectionRow.license])],
    ['#!citeproperties', 'Property|Label|Type|Authority list',
      doc.properties.map(p => line([urnOf(p.name), p.label, p.type, p.authority])).join('\n')],
  ];
  if (doc.data) blocks.push(['#!citedata', doc.data.lines[0], doc.data.lines.slice(1).join('\n')]);
  return blocks.map(([h, head, body]) => [h, head, body].filter(x => x !== '').join('\n')).join('\n\n') + '\n';
}
