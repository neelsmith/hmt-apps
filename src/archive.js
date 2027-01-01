// @ts-check
/**
 * `archive.html`: build a CEX release from the `archive` directory of the `hmt-archive` repository and from the
 * `hmt-authlists` repository.  The release has 15 parts, in this order, a 16th if there are scansions, a 17th if there are Venetus A collections and an 18th if there are quires (see `notes/app-docs/archive.md`):
 *
 *   1. an introductory comment;                         9. `images/`;
 *   2. `library/header.cex` (a template);              10. the authority lists;
 *   3. `datamodels/datamodels.cex`;                    11. the scholia-to-Iliad index (`headers/commentary.cex`, rows made from the XML);
 *   4. the diplomatic editions;                        12. the personal name index (`headers/personalnames.cex`);
 *   5. the normalized editions;                        13. the place name index (`headers/placenames.cex`);
 *   6. `textconfigs/catalog.cex`;                      14. the ethnic group index (`headers/ethnics.cex`);
 *   7. the DSE (`dse-catalog/dse-header.cex`, rows of `dse-data/`);   15. `relations/`.
 *   8. `codices/`;
 *   16. (if there are any) the scansions: for each `scansion/FILE.cex`, the text of `scansion/headers/FILE-header.cex` (or `FILE-headers.cex`), then `#!citedata` and the text of `FILE.cex`;
 *   17. (if there are any) the collections of the Venetus A, the same way: each `venetusAcollections/FILE.cex` after `venetusAcollections/headers/FILE-header.cex` (or `FILE-headers.cex`);
 *   18. (if there are any) the quires, the same way: each `quires/FILE.cex` after `quires/headers/FILE-header.cex` (or `FILE-headers.cex`).
 *
 * The editions and the three kinds of index are made from the TEI XML exactly as `hmt-mom.html` does (`mom.js`).  No DOM
 * access; the repositories are reached through `RepoSource`s.  Convention for inlining (see scripts/build.js): imports are
 * single-line.
 */
import { parseXml } from './xml-lite.js';
import { parseCitation, splitCtsUrn, catalogHasText, makeEditions, scholiaCommentary, nameIndexRows, ctsDataBlock, cexNames, MOM_SCHEMES, NAME_KINDS, MOM_NAME_INDEXES } from './mom.js';

/** A release id: a four-digit year and one or more letters (`2026a`), or such an id and `-rc` and one or more digits for a release candidate (`2026h-rc1`).  @param {string} id */
export function validReleaseId(id) { return /^\d{4}[A-Za-z]+(-rc\d+)?$/.test(id); }

/** Where the pieces are, relative to the root of the `archive` directory or of `hmt-authlists`. */
export const ARCHIVE_PATHS = {
  header: 'library/header.cex',
  models: 'datamodels/datamodels.cex',
  catalog: 'textconfigs/catalog.cex',
  citation: 'textconfigs/citation.cex',
  teiDir: 'tei-editions',
  dseHeader: 'dse-catalog/dse-header.cex',
  dseData: 'dse-data',
  codices: 'codices',
  images: 'images',
  commentary: 'headers/commentary.cex',
  pers: 'headers/personalnames.cex',
  place: 'headers/placenames.cex',
  ethnic: 'headers/ethnics.cex',
  relations: 'relations',
  scansion: 'scansion',
  scansionHeaders: 'scansion/headers',
  venetusA: 'venetusAcollections',
  venetusAHeaders: 'venetusAcollections/headers',
  quires: 'quires',
  quiresHeaders: 'quires/headers',
};
export const AUTHLIST_PATHS = ['catalog/catalog-data.cex', 'data/astronomy.cex', 'data/citedworks.cex', 'data/hmtnames.cex', 'data/hmtplaces.cex'];

/**
 * @typedef {Object} ArchiveReport
 * @property {{n: number, name: string, lines: number, from: string}[]} parts  The parts of the release as they were made.
 * @property {{path: string, lines: number}[]} files   Every file read, in order.
 * @property {{urn: string, kind: string, file: string, passages: number}[]} editions
 * @property {{pers: number, place: number, ethnic: number}} names  Rows of each name index.
 * @property {number} commentary   Rows of the index of scholia to Iliad passages.
 * @property {number} dse          Rows of the DSE.
 * @property {number} scansions    Scansion files added (each with its header).
 * @property {number} venetusACollections  Files of `venetusAcollections` added (each with its header).
 * @property {number} quires       Files of `quires` added (each with its header).
 * @property {string[]} warnings
 * @property {Record<string, string[]>} details  The lines or passages behind a warning, by the warning's text.
 */

/** Text ending in one newline and an empty line.  @param {string} t */
const blockText = t => t.replace(/\s+$/, '') + '\n\n';

/**
 * Remove the comment lines (those beginning `//`) of a text.
 * @param {string} t
 */
export function withoutComments(t) {
  return t.split('\n').filter(l => !l.trimStart().startsWith('//')).join('\n');
}

/**
 * The data lines of a DSE file: the lines after its own configuration (`#!citerelationset`, `urn|…`, `label|…` and the line of
 * column names), when it has one; those with three values.  Others are returned apart.
 * @param {string} text
 * @returns {{rows: string[], bad: string[]}}
 */
export function dseDataLines(text) {
  const lines = text.split(/\r?\n/);
  let i = 0;
  while (i < lines.length && !lines[i].trim()) i++;
  if (i < lines.length && lines[i].startsWith('#!citerelationset')) {
    i++;
    let consumed = 0;
    while (i < lines.length && consumed < 3) {
      if (lines[i].trim() && !lines[i].trimStart().startsWith('//')) consumed++;
      i++;
    }
  }
  /** @type {string[]} */ const rows = [], bad = [];
  for (; i < lines.length; i++) {
    const l = lines[i];
    if (!l.trim() || l.trimStart().startsWith('//')) continue;
    if (l.startsWith('#!')) { bad.push(l); continue; }
    (l.split('|').length === 3 ? rows : bad).push(l);
  }
  return { rows, bad };
}

/**
 * Find the XML file a citation line names: as written, under `tei-editions/`, or anywhere under `tei-editions/` by its path or its name.
 * @param {string} file
 * @param {string[]} paths  Every path of the archive.
 * @returns {string | null}
 */
export function findXml(file, paths) {
  const f = file.replace(/^\.?\//, '');
  const tei = ARCHIVE_PATHS.teiDir + '/';
  for (const c of [f, tei + f]) if (paths.includes(c)) return c;
  const under = paths.filter(p => p.startsWith(tei));
  const tail = under.filter(p => p.endsWith('/' + f));
  if (tail.length === 1) return tail[0];
  const base = f.split('/').pop();
  const named = under.filter(p => p.split('/').pop() === base);
  return named.length === 1 ? named[0] : null;
}

/**
 * Build the release.
 * @param {{archive: import('./mom.js').RepoSource, authlists: import('./mom.js').RepoSource, releaseId: string, appVersion: string}} input
 * @returns {Promise<{cex: string, report: ArchiveReport}>}
 * @throws {Error}  If the release id is not valid, or a file the release needs cannot be read.
 */
export async function assembleArchive({ archive, authlists, releaseId, appVersion }) {
  if (!validReleaseId(releaseId)) throw new Error(`“${releaseId}” is not a release id: it needs four digits and then one or more letters, as in 2026a, or for a release candidate also -rc and digits, as in 2026h-rc1`);
  /** @type {ArchiveReport} */
  const report = { parts: [], files: [], editions: [], names: { pers: 0, place: 0, ethnic: 0 }, commentary: 0, dse: 0, scansions: 0, venetusACollections: 0, quires: 0, warnings: [], details: {} };
  /** @type {string[]} */
  const out = [];
  /** @param {number} n @param {string} name @param {string} from @param {string} text */
  const part = (n, name, from, text) => { out.push(blockText(text)); report.parts.push({ n, name, from, lines: text.replace(/\s+$/, '').split('\n').length }); };
  /** Read a file the release needs.  @param {import('./mom.js').RepoSource} src @param {string} path @param {string} where */
  const need = async (src, path, where) => {
    let text;
    try { text = await src.read(path); } catch { throw new Error(`Could not read ${path} in ${where}`); }
    report.files.push({ path: `${where}/${path}`, lines: text.replace(/\s+$/, '').split('\n').length });
    return text;
  };
  /** The `.cex` files of a directory, concatenated in file-name order.  @param {import('./mom.js').RepoSource} src @param {string} dir @param {string} where */
  const concatDir = async (src, dir, where) => {
    const names = cexNames(await src.list(dir));
    if (!names.length) report.warnings.push(`${where}/${dir}/: no CEX files found`);
    /** @type {string[]} */ const texts = [];
    for (const nm of names) texts.push((await need(src, `${dir}/${nm}`, where)).replace(/\s+$/, ''));
    return texts.join('\n\n');
  };

  // 1. introductory comment
  part(1, 'Introduction', '', `// CEX representation of HMT archive.\n// - data release: ${releaseId}\n// - assembled by archive.html version ${appVersion}`);
  // 2. library header, a template
  part(2, 'Library header', ARCHIVE_PATHS.header, withoutComments(await need(archive, ARCHIVE_PATHS.header, 'archive')).replaceAll('RELEASE_ID', releaseId));
  // 3. data models
  part(3, 'Data models', ARCHIVE_PATHS.models, await need(archive, ARCHIVE_PATHS.models, 'archive'));

  // 4 and 5. editions made from the TEI, and the indexes that come from the same reading
  const catalog = await need(archive, ARCHIVE_PATHS.catalog, 'archive');
  const citationText = await need(archive, ARCHIVE_PATHS.citation, 'archive');
  const { rows, warnings } = parseCitation(citationText);
  report.warnings.push(...warnings);
  const inCatalog = new Set([...catalog.matchAll(/^(urn:cts:[^|\s]+)\|/gm)].map(m => m[1]));
  const paths = archive.paths ? await archive.paths() : [];
  /** @type {Map<string, import('./xml-lite.js').XmlElement | Error>} */
  const xml = new Map();
  /** XML files that could not be read, by the name in `citation.cex`: a release made without them would silently lack texts.  @type {Map<string, string>} */
  const unreadable = new Map();
  /** @type {import('./mom.js').Edition[]} */
  const editions = [];
  /** @type {{scholion: string, iliad: string}[]} */
  const index = [];
  const indexed = new Set();
  /** @type {Record<'pers' | 'place' | 'ethnic', string[]>} */
  const nameRows = { pers: [], place: [], ethnic: [] };
  for (const row of rows) {
    if (!MOM_SCHEMES.includes(row.scheme)) { report.warnings.push(`${row.urn}: unknown citation scheme "${row.scheme}" (text skipped)`); continue; }
    if (!catalogHasText(inCatalog, row.urn)) report.warnings.push(`${row.urn}: its version is not in ${ARCHIVE_PATHS.catalog}`);
    if (!xml.has(row.file)) {
      const path = findXml(row.file, paths) ?? ARCHIVE_PATHS.teiDir + '/' + row.file.replace(/^\.?\//, '');
      /** @type {string | null} */ let source = null;
      try { source = await archive.read(path); }
      catch (e) { unreadable.set(row.file, `${path}: ${e instanceof Error ? e.message : String(e)}`); }
      if (source !== null) {
        try { xml.set(row.file, parseXml(source)); report.files.push({ path: `archive/${path}`, lines: 0 }); }
        catch (e) { xml.set(row.file, e instanceof Error ? e : new Error(String(e))); }
      }
    }
    if (unreadable.has(row.file)) continue;
    const root = xml.get(row.file);
    if (root instanceof Error) { report.warnings.push(`${row.urn}: ${row.file}: ${root.message}`); continue; }
    const el = /** @type {import('./xml-lite.js').XmlElement} */ (root);
    const made = makeEditions(row, el);
    report.warnings.push(...made.warnings);
    Object.assign(report.details, made.details);
    editions.push(...made.editions);
    if (row.scheme === 'TEIThreeDivsGrouped') {
      const c = scholiaCommentary(row, el);
      report.warnings.push(...c.warnings);
      Object.assign(report.details, c.details);
      for (const p of c.pairs) { const k = `${p.scholion}|${p.iliad}`; if (!indexed.has(k)) { indexed.add(k); index.push(p); } }
    }
    const nm = nameIndexRows(row, el);
    report.warnings.push(...nm.warnings);
    Object.assign(report.details, nm.details);
    for (const kd of NAME_KINDS) nameRows[kd].push(...nm.rows[kd]);
  }
  if (unreadable.size) {
    const names = [...unreadable.values()];
    throw new Error(`Could not read ${names.length === 1 ? '1 XML file' : `${names.length} XML files`} that ${ARCHIVE_PATHS.citation} names, so the release would lack their texts and nothing was built (choose the folder again if its files have changed since you chose it): ${names.slice(0, 5).join('; ')}${names.length > 5 ? `; and ${names.length - 5} more` : ''}`);
  }
  for (const kind of /** @type {const} */ (['diplomatic', 'normalized'])) {
    const eds = editions.filter(e => e.kind === kind);
    part(kind === 'diplomatic' ? 4 : 5, kind === 'diplomatic' ? 'Diplomatic corpus' : 'Normalized corpus', ARCHIVE_PATHS.teiDir + '/',
      eds.map(e => ctsDataBlock(e).replace(/\s+$/, '')).join('\n\n') || '// (no editions)');
    for (const e of eds) report.editions.push({ urn: e.urn, kind: e.kind, file: e.file, passages: e.passages.length });
  }
  // 6. text catalog, literally
  part(6, 'Text catalog', ARCHIVE_PATHS.catalog, catalog);

  // 7. DSE: the header, then the rows of every file in dse-data
  const dseHeader = (await need(archive, ARCHIVE_PATHS.dseHeader, 'archive')).replace(/\s+$/, '');
  /** @type {string[]} */
  const dseRows = [];
  for (const nm of cexNames(await archive.list(ARCHIVE_PATHS.dseData))) {
    const { rows: r, bad } = dseDataLines(await need(archive, `${ARCHIVE_PATHS.dseData}/${nm}`, 'archive'));
    dseRows.push(...r);
    if (bad.length) {
      const w = `${ARCHIVE_PATHS.dseData}/${nm}: ${bad.length} line${bad.length === 1 ? '' : 's'} without three values left out`;
      report.warnings.push(w);
      report.details[w] = bad;
    }
  }
  report.dse = dseRows.length;
  part(7, 'DSE', ARCHIVE_PATHS.dseHeader, dseHeader + (dseRows.length ? '\n' + dseRows.join('\n') : ''));
  // 8. codices, 9. images
  part(8, 'Codices', ARCHIVE_PATHS.codices + '/', await concatDir(archive, ARCHIVE_PATHS.codices, 'archive'));
  part(9, 'Images', ARCHIVE_PATHS.images + '/', await concatDir(archive, ARCHIVE_PATHS.images, 'archive'));
  // 10. authority lists, from the other repository
  /** @type {string[]} */
  const auth = [];
  for (const path of AUTHLIST_PATHS) auth.push((await need(authlists, path, 'authlists')).replace(/\s+$/, ''));
  part(10, 'Authority lists', 'hmt-authlists', auth.join('\n\n'));
  // 11. scholia to Iliad, 12-14 names
  const commentaryHeader = (await need(archive, ARCHIVE_PATHS.commentary, 'archive')).replace(/\s+$/, '');
  report.commentary = index.length;
  part(11, 'Scholia to Iliad index', ARCHIVE_PATHS.commentary, commentaryHeader + (index.length ? '\n' + index.map(p => `${p.scholion}|${p.iliad}`).join('\n') : ''));
  /** @type {Record<'pers' | 'place' | 'ethnic', [number, string]>} */
  const nameParts = { pers: [12, 'Personal name index'], place: [13, 'Place name index'], ethnic: [14, 'Ethnic group index'] };
  for (const kd of NAME_KINDS) {
    const header = (await need(archive, ARCHIVE_PATHS[kd], 'archive')).replace(/\s+$/, '');
    report.names[kd] = nameRows[kd].length;
    if (!/^passage\|name\|type\s*$/m.test(header)) report.warnings.push(`${ARCHIVE_PATHS[kd]}: the header line is not passage|name|type, but the rows have a third column (the type of name: ${MOM_NAME_INDEXES[kd].type})`);
    part(nameParts[kd][0], nameParts[kd][1], ARCHIVE_PATHS[kd], header + (nameRows[kd].length ? '\n' + nameRows[kd].map(r => `${r}|${MOM_NAME_INDEXES[kd].type}`).join('\n') : ''));
  }
  // 15. relation sets
  part(15, 'Relation sets', ARCHIVE_PATHS.relations + '/', await concatDir(archive, ARCHIVE_PATHS.relations, 'archive'));
  /**
   * Each data file of a directory after its own header file, which documents it: the header `FILE-header.cex` (or `FILE-headers.cex`)
   * in the `headers` subdirectory, then `#!citedata`, then the data file `FILE.cex`.  A data file without a header, and a header
   * without a data file, are warned about; the data file is left out.
   * @param {string} dir @param {string} headerDir @param {string} what  What the files are, for warnings.
   * @returns {Promise<string[]>}
   */
  const withHeaders = async (dir, headerDir, what) => {
    const names = cexNames(await archive.list(dir));
    if (!names.length) report.warnings.push(`archive/${dir}/: no CEX files found (no ${what} added)`);
    /** @type {string[]} */ const texts = [];
    const headerNames = cexNames(await archive.list(headerDir));
    /** @type {Set<string>} */ const usedHeaders = new Set();
    for (const nm of names) {
      const base = nm.replace(/\.cex$/i, '');
      const found = [`${base}-header.cex`, `${base}-headers.cex`].find(c => headerNames.includes(c));
      if (!found) {
        report.warnings.push(`${dir}/${nm}: no ${headerDir}/${base}-header.cex (or ${base}-headers.cex); the file was left out`);
        continue;
      }
      usedHeaders.add(found);
      const header = (await need(archive, `${headerDir}/${found}`, 'archive')).replace(/\s+$/, '');
      let data = (await need(archive, `${dir}/${nm}`, 'archive')).replace(/\s+$/, '');
      data = data.replace(/^(\s*(\/\/[^\n]*)?\n)*\s*#!citedata[ \t]*\n/, '');   // the label is added here; do not repeat it if the file has it
      texts.push(`${header}\n\n#!citedata\n${data}`);
    }
    for (const h of headerNames) {
      if (!usedHeaders.has(h)) report.warnings.push(`${headerDir}/${h}: no ${dir}/${h.replace(/-headers?\.cex$/i, '')}.cex to go with it`);
    }
    return texts;
  };
  // 16. scansions
  const scans = await withHeaders(ARCHIVE_PATHS.scansion, ARCHIVE_PATHS.scansionHeaders, 'scansions');
  report.scansions = scans.length;
  if (scans.length) part(16, 'Scansions', ARCHIVE_PATHS.scansion + '/', scans.join('\n\n'));
  // 17. the collections of the Venetus A (similes, text blocks, ...)
  const vaCollections = await withHeaders(ARCHIVE_PATHS.venetusA, ARCHIVE_PATHS.venetusAHeaders, 'Venetus A collections');
  report.venetusACollections = vaCollections.length;
  if (vaCollections.length) part(17, 'Venetus A collections', ARCHIVE_PATHS.venetusA + '/', vaCollections.join('\n\n'));
  // 18. the quires of the manuscripts
  const quires = await withHeaders(ARCHIVE_PATHS.quires, ARCHIVE_PATHS.quiresHeaders, 'quires');
  report.quires = quires.length;
  if (quires.length) part(18, 'Quires', ARCHIVE_PATHS.quires + '/', quires.join('\n\n'));
  return { cex: out.join(''), report };
}
