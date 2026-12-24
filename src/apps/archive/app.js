// Browser UI for archive.html: choose the folders of hmt-archive/archive and hmt-authlists and a release id; the release is built
// (see src/archive.js) and saved as hmt-<id>.cex.  Uses the shared sources inlined ahead of this file (see index.html).
(function () {
  const $ = id => document.getElementById(id);
  const n = x => x.toLocaleString('en');
  const plural = (k, one, many) => `${n(k)} ${k === 1 ? one : many}`;
  const version = document.querySelector('meta[name=app-version]').content;
  /** @type {{cex: string, name: string} | null} */ let built = null;

  function setStatus(msg) { $('status').textContent = msg; }

  /** A source for a chosen folder.  If the folder is the repository (it holds `archive/`), the `archive` directory in it is used. @param {FileList | File[]} files @param {string} [inner] */
  function sourceOf(files, inner) {
    const src = folderSource([...files]);
    if (!inner) return src;
    const prefix = inner + '/';
    return {
      list: dir => src.list(prefix + dir),
      read: path => src.read(prefix + path),
      paths: async () => (await src.paths()).filter(p => p.startsWith(prefix)).map(p => p.slice(prefix.length)),
    };
  }

  /** Does the folder hold `archive/library/header.cex` and not `library/header.cex`? @param {FileList | File[]} files */
  async function archiveInside(files) {
    const paths = await folderSource([...files]).paths();
    return !paths.includes(ARCHIVE_PATHS.header) && paths.includes('archive/' + ARCHIVE_PATHS.header) ? 'archive' : '';
  }

  function ready() {
    $('build').disabled = !($('archive-dir').files.length && $('auth-dir').files.length && validReleaseId($('release').value.trim()));
  }

  function fillTable(id, rows) {
    const tb = $(id).querySelector('tbody');
    tb.textContent = '';
    for (const r of rows) {
      const tr = document.createElement('tr');
      r.forEach((v, i) => {
        const td = document.createElement('td');
        if (typeof v === 'number') { td.className = 'num'; td.textContent = n(v); } else td.textContent = String(v);
        tr.appendChild(td);
      });
      tb.appendChild(tr);
    }
  }

  function showReport(report) {
    $('result').hidden = false;
    const eds = report.editions.filter(e => e.kind === 'diplomatic');
    const passages = report.editions.reduce((s, e) => s + e.passages, 0);
    $('summary').textContent = `${plural(report.editions.length, 'edition', 'editions')} (${plural(passages, 'passage', 'passages')}) made from TEI XML; ` +
      `${plural(report.dse, 'DSE record', 'DSE records')}; ${plural(report.commentary, 'scholion-to-Iliad row', 'scholion-to-Iliad rows')}; name indexes: ` +
      `${plural(report.names.pers, 'personal-name row', 'personal-name rows')}, ${plural(report.names.place, 'place-name row', 'place-name rows')}, ${plural(report.names.ethnic, 'ethnic-group row', 'ethnic-group rows')}; ${plural(report.scansions, 'scansion file', 'scansion files')}, ${plural(report.venetusACollections, 'Venetus A collection file', 'Venetus A collection files')} and ${plural(report.quires, 'quire file', 'quire files')} (each with its header).`;
    $('parts-sum').textContent = `The ${report.parts.length} parts of the release`;
    fillTable('parts', report.parts.map(p => [p.n, p.name, p.from, p.lines]));
    $('eds-sum').textContent = `Editions made from XML (${report.editions.length}; ${eds.length} texts)`;
    fillTable('eds', report.editions.map(e => [e.urn, e.file, e.passages]));
    const warns = report.warnings;
    $('warn-box').hidden = warns.length === 0;
    $('warn-sum').textContent = plural(warns.length, 'warning', 'warnings');
    const ul = $('warn');
    ul.textContent = '';
    for (const w of warns) {
      const li = document.createElement('li');
      const list = report.details[w];
      if (list && list.length) {
        const d = document.createElement('details');
        const sm = document.createElement('summary'); sm.textContent = w;
        const inner = document.createElement('ul'); inner.className = 'passages';
        for (const u of list) { const x = document.createElement('li'); const c = document.createElement('code'); c.textContent = u.length > 400 ? u.slice(0, 400) + '…' : u; x.appendChild(c); inner.appendChild(x); }
        d.append(sm, inner); li.appendChild(d);
      } else li.textContent = w;
      ul.appendChild(li);
    }
  }

  /** Save the built release as `hmt-<id>.cex`: with the file picker where the browser has one, else as a download. */
  async function save() {
    if (!built) return;
    const blob = new Blob([built.cex], { type: 'text/plain;charset=utf-8' });
    try {
      if (window.showSaveFilePicker) {
        const h = await window.showSaveFilePicker({ suggestedName: built.name, types: [{ description: 'CEX release', accept: { 'text/plain': ['.cex'] } }] });
        const w = await h.createWritable();
        await w.write(blob);
        await w.close();
        $('saved').hidden = false;
        $('saved').textContent = `Saved ${h.name} (${n(built.cex.length)} characters).`;
        return;
      }
    } catch (e) {
      if (e && e.name === 'AbortError') return;
      /* fall back to a download */
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = built.name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    $('saved').hidden = false;
    $('saved').textContent = `Downloaded ${built.name} (${n(built.cex.length)} characters); the browser puts it in its downloads folder.`;
  }

  async function run() {
    $('problem').textContent = '';
    $('result').hidden = true;
    $('saved').hidden = true;
    built = null;
    const releaseId = $('release').value.trim();
    $('build').disabled = true;
    setStatus('Building the release…');
    await new Promise(r => setTimeout(r, 30));
    try {
      const af = $('archive-dir').files, lf = $('auth-dir').files;
      const archive = sourceOf(af, await archiveInside(af));
      const authlists = sourceOf(lf);
      const { cex, report } = await assembleArchive({ archive, authlists, releaseId, appVersion: version });
      built = { cex, name: `hmt-${releaseId}.cex` };
      showReport(report);
      setStatus(`Built release ${releaseId}: ${n(cex.split('\n').length)} lines.`);
      await save();
    } catch (e) {
      $('problem').textContent = e && e.message ? e.message : String(e);
      setStatus('The release was not built.');
    }
    ready();
  }

  $('form').addEventListener('submit', e => { e.preventDefault(); run(); });
  for (const id of ['archive-dir', 'auth-dir']) $(id).addEventListener('change', ready);
  $('release').addEventListener('input', ready);
  $('save').addEventListener('click', save);
})();
