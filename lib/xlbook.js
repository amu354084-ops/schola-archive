// Сохтори файли Excel (.xlsx) бо ороиш: сарлавҳаи тиллоӣ, ҷадвали ҳошиядор, сатрҳои рахдор, рӯйхатҳои интихобӣ,
// маслиҳат ҳангоми пур кардан, варақи дастур, чоп дар як саҳифа. Бе китобхонаи берунӣ.
// Ҳам сервер (lib/xlsx.js — бо фишурдан) ва ҳам файли намоиш (бе фишурдан) ҳаминро истифода мебаранд.
//
// sheets: [{
//   name, rows,               rows[0] — сарлавҳаи сутунҳо, баъд маълумот
//   title?, subtitle?,        банд дар боло (номи ҳисобот, мактаб, сана)
//   required?: [i...]         сутунҳои ҳатмӣ (сарлавҳаи тиллоӣ); бе ин — сарлавҳаҳое, ки бо «*» тамом мешаванд
//   widths?: [n...]           паҳнои сутунҳо (аломат); бе ин — аз рӯи матн
//   text?: [i...]             сутунҳои матнӣ (телефон: «+992…» ҳамчун матн мемонад)
//   blank?: n                 сатрҳои холии омода (барои намунаи пуркунӣ)
//   validations?: [{ col, list?: [..] | ref?: 'Варақ'!$A$1:$A$9, min?, max?, prompt?: [сарлавҳа, матн], strict? }]
//   freezeCols?: n, doc?: true (варақи дастур), hidden?: true, tab?: 'C8A14A'
// }]
(function (root) {
  const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const x = s => String(s).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const col = i => { let s = ''; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
  const NAVY = 'FF0B1C38', NAVY2 = 'FF1F3A68', GOLD = 'FFC8A14A', GOLD2 = 'FFE8CF8E', CREAM = 'FFFBF6E9', BAND = 'FFF5F7FB', LINE = 'FFD5DCE6', INK = 'FF1F2937', MUTED = 'FF5B6475';
  // Услубҳо (рақами cellXfs)
  const S = { def: 0, head: 1, title: 2, sub: 3, req: 4, opt: 5, cell: 6, cellB: 7, txt: 8, txtB: 9, num: 10, numB: 11, para: 12, h: 13, note: 14, foot: 15, step: 16 };
  const styles = H + `<styleSheet xmlns="${NS}">`
    + `<fonts count="8"><font><sz val="11"/><color rgb="${INK}"/><name val="Calibri"/><family val="2"/></font>`
    + `<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font>`
    + `<font><b/><sz val="17"/><color rgb="${GOLD2}"/><name val="Cambria"/><family val="1"/></font>`
    + `<font><i/><sz val="10"/><color rgb="${MUTED}"/><name val="Calibri"/><family val="2"/></font>`
    + `<font><b/><sz val="11"/><color rgb="${NAVY}"/><name val="Calibri"/><family val="2"/></font>`
    + `<font><b/><sz val="13"/><color rgb="${NAVY}"/><name val="Cambria"/><family val="1"/></font>`
    + `<font><i/><sz val="9"/><color rgb="${MUTED}"/><name val="Calibri"/><family val="2"/></font>`
    + `<font><b/><sz val="12"/><color rgb="${GOLD}"/><name val="Calibri"/><family val="2"/></font></fonts>`
    + `<fills count="7"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>`
    + [NAVY, CREAM, GOLD, NAVY2, BAND].map(c => `<fill><patternFill patternType="solid"><fgColor rgb="${c}"/><bgColor indexed="64"/></patternFill></fill>`).join('') + `</fills>`
    + `<borders count="3"><border><left/><right/><top/><bottom/><diagonal/></border>`
    + `<border><left style="thin"><color rgb="${LINE}"/></left><right style="thin"><color rgb="${LINE}"/></right><top style="thin"><color rgb="${LINE}"/></top><bottom style="thin"><color rgb="${LINE}"/></bottom><diagonal/></border>`
    + `<border><left style="thin"><color rgb="FF8090A8"/></left><right style="thin"><color rgb="FF8090A8"/></right><top style="thin"><color rgb="FF8090A8"/></top><bottom style="medium"><color rgb="${NAVY}"/></bottom><diagonal/></border></borders>`
    + `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="17">`
    + `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>`
    + `<xf numFmtId="0" fontId="1" fillId="5" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>`
    + `<xf numFmtId="0" fontId="2" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="left" vertical="center" indent="1"/></xf>`
    + `<xf numFmtId="0" fontId="3" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1" indent="1"/></xf>`
    + `<xf numFmtId="0" fontId="4" fillId="4" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>`
    + `<xf numFmtId="0" fontId="1" fillId="5" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>`
    + `<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>`
    + `<xf numFmtId="0" fontId="0" fillId="6" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>`
    + `<xf numFmtId="49" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>`
    + `<xf numFmtId="49" fontId="0" fillId="6" borderId="1" xfId="0" applyNumberFormat="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>`
    + `<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>`
    + `<xf numFmtId="0" fontId="0" fillId="6" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>`
    + `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>`
    + `<xf numFmtId="0" fontId="5" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="center"/></xf>`
    + `<xf numFmtId="0" fontId="3" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center" wrapText="1" indent="1"/></xf>`
    + `<xf numFmtId="0" fontId="6" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="center"/></xf>`
    + `<xf numFmtId="0" fontId="7" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="top"/></xf>`
    + `</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

  const cell = (ref, v, s) => {
    if (v == null || v === '') return s ? `<c r="${ref}" s="${s}"/>` : '';
    return typeof v === 'number' && isFinite(v) ? `<c r="${ref}" s="${s}"><v>${v}</v></c>` : `<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${x(v)}</t></is></c>`;
  };

  // Варақи дастур: ҳар сатр — сарлавҳа ({h}), қадам ([рақам, матн]), эзоҳ ({note}), ё ҷадвали намуна ({table: [[сар...], [..]]})
  function docSheet(s) {
    const out = [], merges = []; let r = 0; const W = s.width || 6;
    const row = (cells, ht) => { r++; out.push(`<row r="${r}"${ht ? ` ht="${ht}" customHeight="1"` : ''}>${cells}</row>`); };
    if (s.title) { row(cell(`A${r + 1}`, s.title, S.title) + Array.from({ length: W - 1 }, (_, i) => cell(col(i + 1) + (r + 1), '', S.title)).join(''), 36); merges.push(`A${r}:${col(W - 1)}${r}`); }
    if (s.subtitle) { row(cell(`A${r + 1}`, s.subtitle, S.sub) + Array.from({ length: W - 1 }, (_, i) => cell(col(i + 1) + (r + 1), '', S.sub)).join(''), 24); merges.push(`A${r}:${col(W - 1)}${r}`); }
    row('', 8);
    for (const it of s.rows) {
      if (it && it.h) { row(cell(`A${r + 1}`, it.h, S.h), 24); merges.push(`A${r}:${col(W - 1)}${r}`); }
      else if (it && it.note) { row(cell(`A${r + 1}`, it.note, S.note) + Array.from({ length: W - 1 }, (_, i) => cell(col(i + 1) + (r + 1), '', S.note)).join(''), Math.max(22, 15 * Math.ceil(String(it.note).length / 110))); merges.push(`A${r}:${col(W - 1)}${r}`); }
      else if (it && it.table) {
        it.table.forEach((tr, ti) => row(tr.map((v, ci) => cell(col(ci + 1) + (r + 1), v, ti === 0 ? S.opt : (typeof v === 'number' ? S.num : S.cell) + (ti % 2 ? 0 : 1))).join(''), ti === 0 ? 30 : 20));   // аз сутуни B
      }
      else if (Array.isArray(it)) { row(cell(`A${r + 1}`, it[0], S.step) + cell(`B${r + 1}`, it[1], S.para), Math.max(20, 15 * Math.ceil(String(it[1]).length / 95))); merges.push(`B${r}:${col(W - 1)}${r}`); }
      else row('', 10);
    }
    const widths = s.widths || [6, 16, 16, 16, 16, 16];
    return H + `<worksheet xmlns="${NS}" xmlns:r="${R}"><sheetPr>${s.tab ? `<tabColor rgb="FF${s.tab}"/>` : ''}<pageSetUpPr fitToPage="1"/></sheetPr>`
      + `<sheetViews><sheetView workbookViewId="0" showGridLines="0"/></sheetViews><sheetFormatPr defaultRowHeight="18"/>`
      + `<cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>`
      + `<sheetData>${out.join('')}</sheetData>${merges.length ? `<mergeCells count="${merges.length}">${merges.map(m => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>` : ''}`
      + `<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="portrait" fitToWidth="1" fitToHeight="0"/></worksheet>`;
  }

  function dataSheet(s) {
    const head = s.rows[0] || ['—'], data = s.rows.slice(1), n = head.length;
    const req = new Set(s.required || head.map((h, i) => /\*\s*$/.test(String(h)) ? i : -1).filter(i => i >= 0));
    const txt = new Set(s.text || []), top = (s.title ? 1 : 0) + (s.subtitle ? 1 : 0), hr = top + 1;   // сатри сарлавҳаи сутунҳо
    const total = Math.max(data.length, s.blank || 0), last = hr + Math.max(total, 1);
    const widths = s.widths || head.map((h, i) => Math.min(48, Math.max(10, String(h).length + 4, ...data.slice(0, 500).map(r => String(r[i] ?? '').length + 3))));
    const rows = [], merges = [];
    const band = (st, ri) => ri % 2 ? st + 1 : st;   // ҳар сатри дуюм — рахи сабук
    if (s.title) { rows.push(`<row r="1" ht="38" customHeight="1">${Array.from({ length: n }, (_, i) => cell(col(i) + 1, i ? '' : s.title, S.title)).join('')}</row>`); merges.push(`A1:${col(n - 1)}1`); }
    if (s.subtitle) { const r = top; rows.push(`<row r="${r}" ht="26" customHeight="1">${Array.from({ length: n }, (_, i) => cell(col(i) + r, i ? '' : s.subtitle, S.sub)).join('')}</row>`); merges.push(`A${r}:${col(n - 1)}${r}`); }
    rows.push(`<row r="${hr}" ht="34" customHeight="1">${head.map((h, i) => cell(col(i) + hr, h, req.has(i) ? S.req : S.opt)).join('')}</row>`);
    for (let k = 0; k < total; k++) {
      const r = hr + 1 + k, d = data[k] || [];
      rows.push(`<row r="${r}" ht="19" customHeight="1">${Array.from({ length: n }, (_, i) => {
        const v = d[i], st = txt.has(i) ? S.txt : typeof v === 'number' ? S.num : S.cell;
        return cell(col(i) + r, txt.has(i) && typeof v === 'number' ? String(v) : v, band(st, k));
      }).join('')}</row>`);
    }
    const dv = (s.validations || []).map(v => {
      const ref = `${col(v.col)}${hr + 1}:${col(v.col)}${last}`, pr = v.prompt ? ` showInputMessage="1" promptTitle="${x(v.prompt[0]).slice(0, 32)}" prompt="${x(v.prompt[1]).slice(0, 255)}"` : '';
      const er = v.strict ? ` showErrorMessage="1" errorStyle="stop" errorTitle="Қимати нодуруст" error="${x(v.error || 'Қиматро аз рӯйхат интихоб кунед ё рақами дуруст нависед')}"` : ' showErrorMessage="0"';
      if (v.min == null && !v.list && !v.ref) return `<dataValidation allowBlank="1"${pr} showErrorMessage="0" sqref="${ref}"/>`;   // танҳо маслиҳат
      if (v.list || v.ref) return `<dataValidation type="list" allowBlank="1"${pr}${er} sqref="${ref}"><formula1>${v.ref ? x(v.ref) : '"' + x(v.list.join(',')) + '"'}</formula1></dataValidation>`;
      return `<dataValidation type="whole" operator="between" allowBlank="1"${pr}${er} sqref="${ref}"><formula1>${v.min}</formula1><formula2>${v.max}</formula2></dataValidation>`;
    });
    const fc = s.freezeCols || 0, tl = col(fc) + (hr + 1);
    const pane = `<pane${fc ? ` xSplit="${fc}"` : ''} ySplit="${hr}" topLeftCell="${tl}" activePane="${fc ? 'bottomRight' : 'bottomLeft'}" state="frozen"/><selection pane="${fc ? 'bottomRight' : 'bottomLeft'}" activeCell="${tl}" sqref="${tl}"/>`;
    return H + `<worksheet xmlns="${NS}" xmlns:r="${R}"><sheetPr>${s.tab ? `<tabColor rgb="FF${s.tab}"/>` : ''}<pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:${col(n - 1)}${last}"/>`
      + `<sheetViews><sheetView workbookViewId="0" showGridLines="0"${s.selected ? ' tabSelected="1"' : ''}>${pane}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="19"/>`
      + `<cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>`
      + `<sheetData>${rows.join('')}</sheetData>`
      + `<autoFilter ref="A${hr}:${col(n - 1)}${last}"/>`
      + (merges.length ? `<mergeCells count="${merges.length}">${merges.map(m => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>` : '')
      + (dv.length ? `<dataValidations count="${dv.length}">${dv.join('')}</dataValidations>` : '')
      + `<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>`
      + `<headerFooter><oddFooter>&amp;L&amp;8АРХИВ&amp;R&amp;8Саҳифаи &amp;P аз &amp;N</oddFooter></headerFooter></worksheet>`;
  }

  function files(sheets, meta = {}) {
    if (!sheets.length) sheets = [{ name: 'Варақ 1', rows: [['—']] }];
    const names = sheets.map((s, i) => (String(s.name || `Варақ ${i + 1}`).replace(/[\[\]:*?\/\\]/g, ' ').slice(0, 31)) || `Варақ ${i + 1}`);
    const first = sheets.findIndex(s => !s.hidden); if (first >= 0 && !sheets.some(s => s.selected)) sheets[first] = { ...sheets[first], selected: true };
    const top = s => (s.title ? 1 : 0) + (s.subtitle ? 1 : 0);
    const defs = sheets.map((s, i) => s.doc || s.hidden ? '' : `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${x(names[i]).replace(/'/g, "''")}'!$A$${top(s) + 1}:$${col(Math.max(1, (s.rows[0] || ['']).length) - 1)}$${top(s) + 1 + Math.max(s.rows.length - 1, s.blank || 0, 1)}</definedName>`
      + `<definedName name="_xlnm.Print_Titles" localSheetId="${i}">'${x(names[i]).replace(/'/g, "''")}'!$${top(s) + 1}:$${top(s) + 1}</definedName>`).join('');
    const now = (meta.date || new Date()).toISOString().replace(/\.\d+Z$/, 'Z');
    return [
      { name: '[Content_Types].xml', data: H + `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>` },
      { name: '_rels/.rels', data: H + `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="${R}/extended-properties" Target="docProps/app.xml"/></Relationships>` },
      { name: 'docProps/core.xml', data: H + `<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${x(meta.title || sheets[0].title || names[0])}</dc:title><dc:creator>АРХИВ</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified></cp:coreProperties>` },
      { name: 'docProps/app.xml', data: H + `<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>АРХИВ</Application></Properties>` },
      { name: 'xl/workbook.xml', data: H + `<workbook xmlns="${NS}" xmlns:r="${R}"><bookViews><workbookView activeTab="${Math.max(0, first)}"/></bookViews><sheets>${names.map((nm, i) => `<sheet name="${x(nm)}" sheetId="${i + 1}"${sheets[i].hidden ? ' state="hidden"' : ''} r:id="rId${i + 1}"/>`).join('')}</sheets>${defs ? `<definedNames>${defs}</definedNames>` : ''}</workbook>` },
      { name: 'xl/_rels/workbook.xml.rels', data: H + `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="${R}/styles" Target="styles.xml"/></Relationships>` },
      { name: 'xl/styles.xml', data: styles },
      ...sheets.map((s, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, data: s.doc ? docSheet(s) : dataSheet(s) })),
    ];
  }
  // Намунаи Excel барои пур кардан: сарлавҳаи тиллоӣ, сутунҳои ҳатмӣ ҷудо, 300 сатри омода, рӯйхатҳои интихобӣ
  // (синф, гурӯҳ, вилоят, шаҳр/ноҳия), маслиҳат ҳангоми пур кардан, санҷиши рӯз/моҳ/сол, варақи «Дастур» бо намуна.
  function studentTemplate(school, ay, GEO, IMPORT_HEAD, LETTERS) {
    const regions = GEO.map(r => r.name), districts = [...new Set(GEO.flatMap(r => r.districts))];
    const lists = [['Вилоят', 'Шаҳр / ноҳия'], ...Array.from({ length: Math.max(regions.length, districts.length) }, (_, i) => [regions[i] || '', districts[i] || ''])];
    const steps = [
      ['1', 'Дар варақи «Хонандагон» ҳар хонанда дар як сатр, аз сатри 4 сар карда. Сатрҳои сарлавҳаро иваз накунед ва сутунҳоро ҷойиваз накунед.'],
      ['2', 'Ҳатмӣ (сарлавҳаи тиллоӣ): Фамилия, Ном ва Синф — синфе, ки хонанда ҳозир дар он мехонад (1–11).'],
      ['3', 'Синф ва гурӯҳро аз рӯйхат интихоб кунед (тирчаи ▾ дар катак). Метавонед якҷоя ҳам нависед: 5А ё 5-А.'],
      ['4', 'Санаи таваллуд: рӯз (1–31), моҳ (1–12) ва сол дар се сутун. Excel рақами нодурустро қабул намекунад.'],
      ['5', 'Вилоят ва шаҳр/ноҳияро аз рӯйхат интихоб кунед — ҳамон номҳое, ки дар АРХИВ ҳастанд. Деҳа, кӯча ва хона — дар «Суроға».'],
      ['6', 'Телефон ҳамон тавре ки навиштед мемонад: +992 900 11 22 33.'],
      ['7', `«Соли қабул ба ин мактаб» ихтиёрӣ аст (масалан ${ay - 3}). Агар холӣ бошад, ҳисоб мешавад, ки хонанда аз синфи 1 дар ҳамин мактаб аст.`],
      ['8', 'Файлро ҳамчун .xlsx захира кунед. Дар АРХИВ: «Хонандагон → ⬆ Аз Excel» → файлро интихоб кунед → пеш аз илова кардан рӯйхатро санҷед.'],
      ['9', 'Хонандае, ки аллакай дар мактаби шумо ҳаст, дубора илова намешавад — файлро якчанд бор бор кардан бехатар аст.'],
    ];
    return [
      { name: 'Хонандагон', tab: 'C8A14A', title: 'АРХИВ · Рӯйхати хонандагон барои воридот',
        subtitle: `${school ? school + ' · ' : ''}Соли таҳсил ${ay}–${ay + 1} · Ҳар хонанда — як сатр · Сутунҳои тиллоӣ (*) ҳатмӣ · Дастур дар варақи «Дастур»`,
        rows: [IMPORT_HEAD], blank: 300, freezeCols: 2, text: [9, 11],
        widths: [18, 16, 18, 10, 10, 11, 12, 9, 22, 18, 22, 18, 22, 26, 30, 14, 34],
        validations: [
          { col: 3, min: 1, max: 31, strict: true, prompt: ['Рӯзи таваллуд', 'Рақам аз 1 то 31'], error: 'Рӯз бояд рақами 1–31 бошад' },
          { col: 4, min: 1, max: 12, strict: true, prompt: ['Моҳи таваллуд', 'Рақам аз 1 то 12 (3 = март)'], error: 'Моҳ бояд рақами 1–12 бошад' },
          { col: 5, min: ay - 30, max: ay - 3, strict: true, prompt: ['Соли таваллуд', `Чор рақам, масалан ${ay - 10}`], error: `Сол бояд байни ${ay - 30} ва ${ay - 3} бошад` },
          { col: 6, list: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'], prompt: ['Синф (ҳозира)', 'Аз рӯйхат 1–11 ё якҷоя бо гурӯҳ: 5А'] },
          { col: 7, list: LETTERS, prompt: ['Гурӯҳ', 'А, Б, В, Г, Д, Е, Ж ё З'] },
          { col: 9, prompt: ['Телефони падар', 'Масалан: +992 900 11 22 33'] },
          { col: 11, prompt: ['Телефони модар', 'Масалан: +992 900 11 22 33'] },
          { col: 12, ref: `'Рӯйхатҳо'!$A$2:$A$${regions.length + 1}`, prompt: ['Вилоят', 'Аз рӯйхат интихоб кунед'] },
          { col: 13, ref: `'Рӯйхатҳо'!$B$2:$B$${districts.length + 1}`, prompt: ['Шаҳр / ноҳия', 'Аз рӯйхат интихоб кунед (шаҳр ё ноҳия)'] },
          { col: 15, min: 1990, max: ay, strict: true, prompt: ['Соли қабул', `Ихтиёрӣ, масалан ${ay - 3}`], error: `Сол бояд байни 1990 ва ${ay} бошад` },
        ] },
      { name: 'Дастур', doc: true, tab: '1F3A68', title: 'Чӣ тавр рӯйхатро пур кардан', subtitle: 'АРХИВ — феҳристи ягонаи хонандагон · 5 дақиқа вақт мегирад',
        widths: [5, 18, 16, 18, 9, 9, 10, 9, 9, 18, 24], width: 11,
        rows: [{ h: 'Қадамҳо' }, ...steps, '', { h: 'Намуна' },
          { table: [['Фамилия*', 'Ном*', 'Отчество', 'Рӯз', 'Моҳ', 'Сол', 'Синф*', 'Гурӯҳ', 'Вилоят', 'Шаҳр / ноҳия'],
            ['Раҳимов', 'Аҳмад', 'Каримович', 5, 3, ay - 9, 4, 'А', 'Вилояти Суғд', 'шаҳри Хуҷанд'],
            ['Шарипова', 'Зарина', 'Алиевна', 17, 11, ay - 16, 11, 'Б', 'Вилояти Хатлон', 'ноҳияи Ёвон']] },
          '', { note: 'Маълумоти хонандагон шахсӣ аст: файлро ба шахсони бегона надиҳед ва пас аз воридот онро аз компютер ва почта нест кунед.' }] },
      { name: 'Рӯйхатҳо', hidden: true, rows: lists },
    ];
  }
  const XLBOOK = { files, col, studentTemplate };
  if (typeof module !== 'undefined' && module.exports) module.exports = XLBOOK; else root.XLBOOK = XLBOOK;
})(globalThis);   // дар браузер globalThis === window
