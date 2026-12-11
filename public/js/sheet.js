// Хондани рӯйхати хонандагон аз файли Excel (.xlsx) ё CSV дар худи браузер — бе китобхонаи иловагӣ.
// SHEET.read(file) → сатрҳо; SHEET.students(rows) → { list, warn, header } барои воридот.
window.SHEET = (() => {
  /* ---------- .xlsx = архиви ZIP бо XML ---------- */
  async function inflateRaw(u8) {
    if (typeof DecompressionStream === 'undefined')
      throw new Error('Браузери шумо кӯҳна аст. Файлро дар Excel ҳамчун «CSV UTF-8» захира кунед ва ҳамонро интихоб кунед ё браузерро нав кунед.');
    const st = new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(st).arrayBuffer());
  }
  async function unzip(buf) {
    const u8 = new Uint8Array(buf), dv = new DataView(buf), td = new TextDecoder();
    let e = -1;
    for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65600); i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
    if (e < 0) throw new Error('Файл вайрон аст ё файли Excel нест');
    const files = {}; let p = dv.getUint32(e + 16, true);
    for (let k = 0, n = dv.getUint16(e + 10, true); k < n && dv.getUint32(p, true) === 0x02014b50; k++) {
      const nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true);
      files[td.decode(u8.subarray(p + 46, p + 46 + nl))] = { m: dv.getUint16(p + 10, true), size: dv.getUint32(p + 20, true), off: dv.getUint32(p + 42, true) };
      p += 46 + nl + xl + cl;
    }
    return async name => {
      const f = files[name]; if (!f) return null;
      const s = f.off + 30 + dv.getUint16(f.off + 26, true) + dv.getUint16(f.off + 28, true), data = u8.subarray(s, s + f.size);
      if (f.m === 0) return td.decode(data);
      if (f.m === 8) return td.decode(await inflateRaw(data));
      throw new Error('Шакли фишурдаи файл дастгирӣ намешавад');
    };
  }
  const xml = s => new DOMParser().parseFromString(s, 'application/xml');
  const colIdx = ref => { let n = 0; for (const ch of /^[A-Z]+/.exec(ref)[0]) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
  const tag = (el, name) => [...el.getElementsByTagName(name)];
  async function readXlsx(buf) {
    const get = await unzip(buf), wbText = await get('xl/workbook.xml');
    if (!wbText) throw new Error('Ин файли Excel (.xlsx) нест');
    const sh0 = tag(xml(wbText), 'sheet')[0]; if (!sh0) throw new Error('Дар файл варақ нест');
    const rid = sh0.getAttribute('r:id') || sh0.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
    const rels = await get('xl/_rels/workbook.xml.rels');
    let target = (rels && tag(xml(rels), 'Relationship').find(r => r.getAttribute('Id') === rid)?.getAttribute('Target')) || 'worksheets/sheet1.xml';
    target = target.startsWith('/') ? target.slice(1) : 'xl/' + target.replace(/^\.\//, '');
    const ssText = await get('xl/sharedStrings.xml');
    const ss = ssText ? tag(xml(ssText), 'si').map(si => tag(si, 't').filter(t => t.parentNode.nodeName !== 'rPh').map(t => t.textContent).join('')) : [];
    const sheet = await get(target); if (!sheet) throw new Error('Варақи аввал хонда нашуд');
    const rows = [];
    tag(xml(sheet), 'row').forEach(r => {
      const ri = (+r.getAttribute('r') || rows.length + 1) - 1, row = [];
      tag(r, 'c').forEach(c => {
        const t = c.getAttribute('t'), ref = c.getAttribute('r'), i = ref ? colIdx(ref) : row.length;
        let v;
        if (t === 'inlineStr') v = tag(c, 't').map(x => x.textContent).join('');
        else { const ve = tag(c, 'v')[0]; v = ve ? ve.textContent : ''; if (t === 's') v = ss[+v] ?? ''; }
        row[i] = v;
      });
      rows[ri] = row;
    });
    return Array.from(rows, r => Array.from(r || [], v => v ?? ''));
  }
  /* ---------- CSV (UTF-8 ё Windows-1251; ҷудокунанда «;» ё «,») ---------- */
  const decode = u8 => { try { return new TextDecoder('utf-8', { fatal: true }).decode(u8); } catch { return new TextDecoder('windows-1251').decode(u8); } };
  function parseCsv(text) {
    text = text.replace(/^﻿/, '');
    const first = text.split(/\r?\n/, 1)[0] || '', cnt = ch => first.split(ch).length - 1;
    const sep = cnt('\t') > cnt(';') && cnt('\t') > cnt(',') ? '\t' : cnt(';') >= cnt(',') && cnt(';') ? ';' : ',';
    const rows = []; let row = [], f = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += ch; }
      else if (ch === '"' && f === '') q = true;
      else if (ch === sep) { row.push(f); f = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
      else f += ch;
    }
    if (f !== '' || row.length) { row.push(f); rows.push(row); }
    return rows;
  }
  async function read(file) {
    if (file.size > 15e6) throw new Error('Файл аз ҳад калон аст (то 15 МБ)');
    const buf = await file.arrayBuffer(), u8 = new Uint8Array(buf);
    if (u8[0] === 0x50 && u8[1] === 0x4b) return readXlsx(buf);
    if (u8[0] === 0xd0 && u8[1] === 0xcf) throw new Error('Шакли кӯҳнаи Excel (.xls) хонда намешавад. Дар Excel: «Файл → Захира ҳамчун → Книга Excel (.xlsx)».');
    return parseCsv(decode(u8));
  }

  /* ---------- Сарлавҳаҳо → майдонҳо ---------- */
  const norm = s => String(s ?? '').toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/[*:.№"']/g, ' ').replace(/\s*\/\s*/g, '/').replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
  const H = {
    familiya: ['фамилия', 'насаб', 'фамилияи хонанда'], name: ['ном', 'номи хонанда', 'имя'], otch: ['отчество', 'номи падарӣ'],
    birth_day: ['рӯзи таваллуд', 'рӯз', 'день', 'день рождения'], birth_month: ['моҳи таваллуд', 'моҳ', 'месяц'], birth_year: ['соли таваллуд', 'год рождения', 'год'],
    birth_date: ['санаи таваллуд', 'дата рождения', 'таваллуд'], class_num: ['синф', 'класс', 'синфи ҳозира'], class_letter: ['гурӯҳ', 'гурух', 'литер', 'буква'],
    father_name: ['номи падар', 'падар', 'ному насаби падар', 'отец', 'фио отца'], father_phone: ['телефони падар', 'тел падар', 'телефон отца'],
    mother_name: ['номи модар', 'модар', 'ному насаби модар', 'мать', 'фио матери'], mother_phone: ['телефони модар', 'тел модар', 'телефон матери'],
    address_region: ['вилоят', 'область', 'регион'], address_district: ['шаҳр/ноҳия', 'ноҳия', 'шаҳр', 'район', 'город', 'город/район'],
    address_street: ['суроға', 'суроғаи хона', 'адрес'], admitted_year: ['соли қабул ба ин мактаб', 'соли қабул', 'год поступления'], kharak: ['характеристика', 'тавсиф']
  };
  const FIELD = new Map(); Object.entries(H).forEach(([k, a]) => a.forEach(h => FIELD.set(norm(h), k)));

  /* ---------- Вилоят ва ноҳия аз матн ---------- */
  // «ш. Хуҷанд», «Худжанд», «Бобочон Гафуров» → калиди умумӣ (ҳарфҳои тоҷикӣ ва русӣ баробар)
  const TJ = { 'ғ': 'г', 'ӣ': 'и', 'қ': 'к', 'ӯ': 'у', 'ҳ': 'х', 'ҷ': 'ч' };
  const core = s => norm(s).replace(/^(шаҳри|шахри|ноҳияи|нохияи|ш|н|г|р-н|город|район)\s+/, '').replace(/\s+(шаҳр|ноҳия|район)$/, '')
    .replace(/[ғӣқӯҳҷ]/g, c => TJ[c]).replace(/дж/g, 'ч').replace(/[^a-zа-я0-9]/g, '')
    .replace(/заде$/, 'зода').replace(/^кургантюбе$/, 'бохтар').replace(/^ленинабад$/, 'хучанд');   // навиштаҳои русӣ ва номҳои кӯҳна
  function region(t) {
    const s = norm(t); if (!s) return null;
    if (/суғд|сугд|согд|sughd/.test(s)) return 'sughd'; if (/хатлон|khatlon/.test(s)) return 'khatlon';
    if (/бадахшон|бадахшан|вмкб|гбао|gbao/.test(s)) return 'gbao'; if (/тобеи|нтҷ|ррп|nth|республиканского/.test(s)) return 'nth';
    if (/душанбе|dushanbe/.test(s)) return 'dushanbe'; return undefined;
  }
  function district(t, reg) {
    const s = norm(t); if (!s) return null;
    const pool = GEO.filter(r => !reg || r.key === reg).flatMap(r => r.districts.map(d => ({ r: r.key, d })));
    const exact = pool.filter(x => norm(x.d) === s); if (exact.length === 1) return exact[0];
    const c = core(t), m = pool.filter(x => core(x.d) === c);
    if (m.length === 1) return m[0];
    if (m.length > 1) {   // «Бохтар», «Кӯлоб», «Истаравшан» ва ғ. — ҳам шаҳр, ҳам ноҳия: агар «ноҳияи» навишта нашуда бошад, шаҳр
      const city = m.filter(x => x.d.startsWith('шаҳри')), dist = m.filter(x => x.d.startsWith('ноҳияи'));
      if (/^(н|ноҳияи|нохияи|р-н|район)(\s|$)/.test(s) && dist.length === 1) return dist[0];
      if (city.length === 1) return /^(ш|г|шаҳри|шахри|город)(\s|$)/.test(s) ? city[0] : { ...city[0], guess: true };
      return 'ambiguous';
    }
    return undefined;
  }
  // санаи таваллуд: 05.03.2014 · 2014-03-05 · рақами санаи Excel
  function birth(t) {
    const s = String(t ?? '').trim(); if (!s) return {};
    let m = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(s); if (m) return { birth_day: +m[1], birth_month: +m[2], birth_year: +m[3] };
    m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s); if (m) return { birth_day: +m[3], birth_month: +m[2], birth_year: +m[1] };
    if (/^\d{4}$/.test(s)) return { birth_year: +s };
    if (/^\d{4,5}(\.\d+)?$/.test(s) && +s > 3000) { const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(+s) * 864e5); return { birth_day: d.getUTCDate(), birth_month: d.getUTCMonth() + 1, birth_year: d.getUTCFullYear() }; }
    return { bad: s };
  }
  const LAT = { A: 'А', B: 'В', E: 'Е' };
  function students(rows) {
    let hi = -1, map = [];
    for (let i = 0; i < Math.min(rows.length, 15) && hi < 0; i++) {
      const m = rows[i].map(h => FIELD.get(norm(h)) || null);
      if (m.includes('familiya') && m.includes('name')) { hi = i; map = m; }
    }
    if (hi < 0) throw new Error('Дар файл сатри сарлавҳа бо «Фамилия» ва «Ном» ёфт нашуд. Намунаи Excel-ро истифода баред.');
    if (!map.includes('class_num')) throw new Error('Сутуни «Синф» ёфт нашуд. Намунаи Excel-ро истифода баред.');
    const list = [];
    for (let i = hi + 1; i < rows.length; i++) {
      const r = rows[i]; if (!r || !r.some(v => String(v).trim())) continue;
      const o = { line: i + 1 }, warn = [];
      map.forEach((k, j) => { if (k && o[k] === undefined) o[k] = String(r[j] ?? '').trim(); });
      // «5А», «5 - Б» → синф ва гурӯҳ
      const cm = /^(\d{1,2})\s*[-–\s]?\s*([А-ЯЁA-Zа-яa-z])?\.?$/.exec(o.class_num || '');
      if (cm) { o.class_num = cm[1]; if (cm[2] && !o.class_letter) o.class_letter = cm[2]; }
      if (o.class_letter) { const L = o.class_letter.toUpperCase().slice(0, 1); o.class_letter = LAT[L] || L; }
      if (o.birth_date && !o.birth_year) { const b = birth(o.birth_date); if (b.bad) warn.push(`санаи таваллуд «${b.bad}» шинохта нашуд`); else Object.assign(o, b); }
      // санаи пурра дар сутуни «Рӯзи таваллуд» (05.03.2014 ё санаи Excel)
      else if (!o.birth_year && (/^\d{1,2}[./-]\d{1,2}[./-]\d{4}$/.test(o.birth_day || '') || (/^\d{4,5}(\.\d+)?$/.test(o.birth_day || '') && +o.birth_day > 3000))) Object.assign(o, birth(o.birth_day));
      delete o.birth_date;
      // суроға: вилоят ва ноҳия аз рӯйхат; агар шинохта нашавад — матн ба «суроға» илова мешавад
      const rg = region(o.address_region), ds = district(o.address_district, rg || null);
      if (ds && typeof ds === 'object') { o.address_region = ds.r; o.address_district = ds.d; if (ds.guess) warn.push(`«${o.address_district}» интихоб шуд (агар ноҳия бошад, баъдан дар корт ислоҳ кунед)`); }
      else {
        const lost = [o.address_district, rg === undefined ? o.address_region : ''].filter(Boolean);
        o.address_region = rg || ''; o.address_district = '';
        if (lost.length) { o.address_street = [lost.join(', '), o.address_street].filter(Boolean).join(', '); warn.push(ds === 'ambiguous' ? `«${lost[0]}»: шаҳр ё ноҳия? Дар суроға навишта шуд` : 'вилоят/ноҳия шинохта нашуд — ба суроға навишта шуд'); }
      }
      if (warn.length) o._warn = warn.join('; ');
      list.push(o);
    }
    if (!list.length) throw new Error('Дар файл хонанда нест (баъди сатри сарлавҳа ҳама холӣ аст)');
    return list;
  }
  return { read, students, parseCsv };
})();
