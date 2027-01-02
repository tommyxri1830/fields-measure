// Εξαγωγή σε Excel: ένα αρχείο ανά ΑΦΜ, μία καρτέλα ανά τεμάχιο, μόνο συντεταγμένες. Πολλά ΑΦΜ: όλα μέσα σε ένα ZIP.
const Excel = (() => {
  const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const NS = 'http://schemas.openxmlformats.org/', MAIN = `xmlns="${NS}spreadsheetml/2006/main"`, REL = NS + 'officeDocument/2006/relationships', PKG = NS + 'package/2006/';
  const SYS = {
    egsa: { cols: ['X', 'Y'], pt: q => Geo.egsa(q)?.map(v => +v.toFixed(3)), style: 1 },
    wgs: { cols: ['Γεωγραφικό πλάτος', 'Γεωγραφικό μήκος'], pt: q => q.map(v => +v.toFixed(8)), style: 2 }
  };
  // Όνομα καρτέλας όπως το δέχεται το Excel: έως 31 χαρακτήρες, χωρίς []:*?/\ και χωρίς διπλά
  const tabs = l => {
    const used = new Set(['history']);
    return l.map((o, i) => {
      const base = o.name.replace(/[\[\]:*?\/\\]/g, '_').replace(/[\x00-\x1f\ufffe\uffff]|[\ud800-\udbff](?![\udc00-\udfff])|(^|[^\ud800-\udbff])[\udc00-\udfff]/g, ' ').replace(/^['\s]+|['\s]+$/g, ''), cut = n => [...base].reduce((s, c) => s.length + c.length <= n ? s + c : s, '').replace(/['\s]+$/, '');
      let name = cut(31) || `Τεμάχιο ${i + 1}`; for (let k = 2; used.has(name.toLowerCase()); k++) { const end = ` (${k})`; name = (cut(31 - end.length) || 'Τεμάχιο') + end; }
      used.add(name.toLowerCase()); return name;
    });
  };
  const book = (l, sys) => {
    const te = new TextEncoder(), z = Backup.zip(true), now = Date.now(), add = (n, s) => z.add(n, te.encode(X + s), now), S = SYS[sys], text = (c, t) => `<c r="${c}1" s="3" t="inlineStr"><is><t>${esc(t)}</t></is></c>`;
    add('[Content_Types].xml', `<Types xmlns="${PKG}content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${XLSX}.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${l.map((o, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`);
    add('_rels/.rels', `<Relationships xmlns="${PKG}relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
    add('xl/workbook.xml', `<workbook ${MAIN} xmlns:r="${REL}"><sheets>${tabs(l).map((n, i) => `<sheet name="${esc(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`);
    add('xl/_rels/workbook.xml.rels', `<Relationships xmlns="${PKG}relationships">${l.map((o, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${l.length + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>`);
    add('xl/styles.xml', `<styleSheet ${MAIN}><numFmts count="2"><numFmt numFmtId="164" formatCode="0.000"/><numFmt numFmtId="165" formatCode="0.00000000"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`);
    l.forEach((o, i) => add(`xl/worksheets/sheet${i + 1}.xml`, `<worksheet ${MAIN}><cols><col min="1" max="2" width="22" customWidth="1"/></cols><sheetData><row r="1">${text('A', S.cols[0])}${text('B', S.cols[1])}</row>${o.pts.map((q, n) => { const v = S.pt(q); return `<row r="${n + 2}"><c r="A${n + 2}" s="${S.style}"><v>${v[0]}</v></c><c r="B${n + 2}" s="${S.style}"><v>${v[1]}</v></c></row>`; }).join('')}</sheetData></worksheet>`));
    return z.bytes();
  };
  // {όνομα, τύπος, περιεχόμενο}: xlsx για ένα ΑΦΜ, zip για πολλά
  const make = (l, sys) => {
    const groups = Map.groupBy ? Map.groupBy(l, o => o.afm || '') : l.reduce((m, o) => m.set(o.afm || '', [...(m.get(o.afm || '') || []), o]), new Map());
    const files = [...groups].map(([afm, g]) => [`${afm || 'xoris-afm'}.xlsx`, book(g, sys)]);
    if (files.length === 1) return { name: files[0][0], mime: XLSX, blob: new Blob([files[0][1]], { type: XLSX }) };
    const z = Backup.zip(); files.forEach(([n, b]) => z.add(n, b, Date.now()));
    return { name: `dma-excel-${today()}.zip`, mime: 'application/zip', blob: z.end() };
  };
  function open(l) {
    const afms = new Set(l.map(o => o.afm || '')).size, out = l.some(o => !o.pts.every(Geo.egsa));
    sheet('Εξαγωγή σε Excel', `<p>${l.length === 1 ? '1 τεμάχιο' : l.length + ' τεμάχια, κάθε τεμάχιο σε δική του καρτέλα'}. ${afms > 1 ? `Θα βγει ένα ZIP με ${afms} αρχεία, ένα για κάθε ΑΦΜ.` : `Αρχείο: ${esc(l[0].afm || 'xoris-afm')}.xlsx`}</p>
      <h3>Σύστημα συντεταγμένων</h3><div class="acts" style="margin:0"><button id="xE" class="main wide" ${out ? 'disabled' : ''}>ΕΓΣΑ87 (X, Y σε μέτρα)</button><button id="xW" class="wide">WGS84 (πλάτος, μήκος σε μοίρες)</button></div>${out ? '<p>Κάποιο τεμάχιο είναι έξω από την Ελλάδα και δεν έχει συντεταγμένες ΕΓΣΑ87.</p>' : ''}`);
    const go = sys => () => { const f = make(l, sys); exportFile(f.name, f.mime, f.blob); };
    $('xE').onclick = go('egsa'); $('xW').onclick = go('wgs');
  }
  return { open, make };
})();
