// Хонандагон: рӯйхат, илова, воридот аз Excel, корт, тағйир, хатм, бозгашт.
const { xlsx } = require('./xlsx.js'), XLBOOK = require('./xlbook.js');
module.exports = function (app, c) {
  const { q, tx, bad, wrap, toInt, txt, likeQ, admYear, LETTERS, gradInfo, today, acYear, PERSONAL, LABEL, logIt, auth, rateLimit, latest, needAccess, okPhoto, crypto, GEO } = c;

/* ---------- Хонандагон ---------- */
const EFF = `CASE WHEN e.status='active' AND e.class_num+$2-e.admitted_year>11 THEN 'graduated' ELSE e.status END`;
async function studentList(sid, qtext, status) {
  const p = [sid, acYear()]; let w = '';
  if (txt(qtext)) { p.push(likeQ(txt(qtext))); w += ` AND (lower(x.name||' '||x.familiya||' '||coalesce(x.otch,'')) LIKE $${p.length} OR lower(x.familiya||' '||x.name) LIKE $${p.length} OR lower(x.code) LIKE $${p.length})`; }
  if (['active', 'graduated', 'transferred'].includes(status)) { p.push(status); w += ` AND x.eff=$${p.length}`; }
  // Барои ҳар хонанда танҳо сабти охирини ин мактаб (агар баргашта бошад, такрор намешавад)
  return (await q(`SELECT * FROM (
      SELECT DISTINCT ON (s.id) s.id,s.code,s.name,s.familiya,s.otch,s.birth_day,s.birth_month,s.birth_year,
        CASE WHEN e.status='transferred' THEN NULL ELSE s.address_district END address_district, CASE WHEN e.status='transferred' THEN NULL ELSE s.address_street END address_street,(coalesce(s.photo,'')<>'') AS has_photo,
        e.class_num,e.class_letter,e.status,${EFF} AS eff,e.admitted_year,e.grad_year,CASE WHEN e.status='graduated' THEN coalesce(e.grad_class,11) END grad_class,e.dest_type,e.dest_name,e.dest_note,e.retro,
        e.from_school_name,e.to_school_id,e.to_school_name,e.left_class,e.left_letter,e.left_date,
        EXISTS(SELECT 1 FROM transfers t WHERE t.student_id=s.id AND t.status='pending') AS pending
      FROM enrollments e JOIN students s ON s.id=e.student_id
      WHERE e.school_id=$1 ORDER BY s.id,e.created_at DESC,e.id DESC) x
    WHERE true ${w} ORDER BY x.familiya,x.name LIMIT 20000`, p)).rows;
}
app.get('/api/students', auth, wrap(async (req, res) => res.json(await studentList(req.school.id, req.query.q, req.query.status))));

// Ҳисоби пурраи хонандагон: танҳо «ҳозир мехонанд» ҳисоб мешавад; рафтагон ва хатмкардагон дар архиванд
app.get('/api/counts', auth, wrap(async (req, res) => {
  const { rows } = await q(`SELECT eff, count(*)::int n FROM (
      SELECT DISTINCT ON (e.student_id) ${EFF} AS eff FROM enrollments e
      WHERE e.school_id=$1 ORDER BY e.student_id,e.created_at DESC,e.id DESC) x GROUP BY eff`, [req.school.id, acYear()]);
  const c = { active: 0, transferred: 0, graduated: 0 }; rows.forEach(r => c[r.eff] = r.n);
  res.json({ ...c, archive: c.transferred + c.graduated, ever: c.active + c.transferred + c.graduated });
}));

const personal = b => {
  const v = {}; PERSONAL.forEach(k => v[k] = k.startsWith('birth') ? toInt(b[k]) : txt(b[k]));
  const yNow = +today().slice(0, 4);
  if (v.birth_day !== null && (v.birth_day < 1 || v.birth_day > 31)) throw bad('Рӯзи таваллуд бояд аз 1 то 31 бошад');
  if (v.birth_month !== null && (v.birth_month < 1 || v.birth_month > 12)) throw bad('Моҳи таваллуд бояд аз 1 то 12 бошад');
  if (v.birth_year !== null && (v.birth_year < 1930 || v.birth_year > yNow)) throw bad(`Соли таваллуд бояд аз 1930 то ${yNow} бошад`);
  // Суроғаи хона: вилоят ва шаҳр/ноҳия аз рӯйхат, кӯча/деҳа/хона — матни озод
  const r = GEO.find(x => x.key === v.address_region);
  if (!r) { v.address_region = null; v.address_district = null; }
  else if (v.address_district && !r.districts.includes(v.address_district)) throw bad('Шаҳр ё ноҳияи истиқоматро аз рӯйхат интихоб кунед');
  return v;
};
// Пешгирии такрор: ҳамон хонанда аллакай дар мактаби дигар сабт шудааст?
async function checkDup(req, v) {
  if (req.body.force || !v.birth_year) return;
  const d = (await q(`SELECT l.school_name AS name, l.status, l.to_school_id FROM students s
      JOIN LATERAL (SELECT * FROM enrollments z WHERE z.student_id=s.id ORDER BY z.created_at DESC, z.id DESC LIMIT 1) l ON true
    WHERE lower(s.familiya)=lower($1) AND lower(s.name)=lower($2) AND s.birth_year=$3
      AND ($4::int IS NULL OR s.birth_day IS NULL OR s.birth_day=$4) AND ($5::int IS NULL OR s.birth_month IS NULL OR s.birth_month=$5)
      AND NOT EXISTS(SELECT 1 FROM enrollments m WHERE m.student_id=s.id AND m.school_id=$6) LIMIT 1`,
    [v.familiya, v.name, v.birth_year, v.birth_day, v.birth_month, req.school.id])).rows[0];
  if (d) throw Object.assign(new Error(d.status === 'active'
    ? `Хонандаи ҳамном бо ҳамин санаи таваллуд ҳоло дар «${d.name}» мехонад. Беҳтар аст аз он мактаб интиқол пурсед, то такрор нашавад. Ба ҳар ҳол нав илова кунам?`
    : `Хонандаи ҳамном бо ҳамин санаи таваллуд пештар дар «${d.name}» буд (ҳоло дар он ҷо намехонад). Агар ин ҳамон кас бошад, «↙ Қабули хонандаи бозгашта»-ро бо рақами ӯ истифода баред — таърихаш нигоҳ дошта мешавад. Ба ҳар ҳол нав илова кунам?`), { status: 409, duplicate: true });
}
async function newCode(c) {
  for (;;) { const code = crypto.randomBytes(4).toString('hex').toUpperCase(); if (!(await c.query('SELECT 1 FROM students WHERE code=$1', [code])).rowCount) return code; }
}
const insertStudent = async (c, v, photo, sid) => (await c.query(`INSERT INTO students(code,${PERSONAL.join(',')},photo,created_by) VALUES($1,${PERSONAL.map((_, i) => '$' + (i + 2)).join(',')},$${PERSONAL.length + 2},$${PERSONAL.length + 3}) RETURNING id`,
  [await newCode(c), ...PERSONAL.map(k => v[k]), photo || null, sid])).rows[0].id;

/* ---------- Воридоти хонандагон аз Excel/CSV ---------- */
// Намунаи Excel: сатри аввал — сарлавҳаҳо; варақи дуюм — дастур ва намуна
const IMPORT_HEAD = ['Фамилия*', 'Ном*', 'Отчество', 'Рӯзи таваллуд', 'Моҳи таваллуд', 'Соли таваллуд', 'Синф (ҳозира)*', 'Гурӯҳ', 'Номи падар', 'Телефони падар',
  'Номи модар', 'Телефони модар', 'Вилоят', 'Шаҳр / ноҳия', 'Суроға (деҳа, кӯча, хона)', 'Соли қабул ба ин мактаб', 'Характеристика'];
// Намунаи Excel барои пур кардан (сохтор — lib/xlbook.js → studentTemplate; ҳамон дар файли намоиш)
app.get('/api/students/template.xlsx', auth, wrap(async (req, res) => {
  res.set({ 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'Content-Disposition': `attachment; filename="namuna.xlsx"; filename*=UTF-8''${encodeURIComponent('Намунаи рӯйхати хонандагон.xlsx')}` });
  res.send(xlsx(XLBOOK.studentTemplate(req.school.name, acYear(), GEO, IMPORT_HEAD, LETTERS), { title: 'Намунаи рӯйхати хонандагон' }));
}));

// rows — аз браузер (сатрҳои Excel, аллакай ба майдонҳо ҷудо шуда). dry=true: танҳо санҷиш; dry=false: ворид кардан.
app.post('/api/students/import', auth, wrap(async (req, res) => {
  const rows = req.body.rows, dry = req.body.dry !== false, withOthers = req.body.include_others === true;
  if (!Array.isArray(rows) || !rows.length) throw bad('Дар файл хонанда ёфт нашуд');
  if (rows.length > 3000) throw bad('Дар як бор то 3000 хонанда ворид кардан мумкин аст — файлро ба қисмҳо тақсим кунед');
  const sid = req.school.id, ay = acYear();
  const analyze = async cq => {
    const mine = (await cq(`SELECT lower(s.familiya) f, lower(s.name) n, s.birth_year y, e.class_num + $2 - e.admitted_year g
      FROM students s JOIN enrollments e ON e.student_id=s.id WHERE e.school_id=$1`, [sid, ay])).rows;
    const mineY = new Set(mine.filter(r => r.y).map(r => `${r.f}|${r.n}|${r.y}`)), mineG = new Set(mine.map(r => `${r.f}|${r.n}|g${r.g}`));
    const out = [], good = [], seen = new Set();
    rows.forEach((b, i) => {
      const line = toInt(b?.line) || i + 2;
      try {
        if (!b || typeof b !== 'object') throw bad('Сатр холӣ аст');
        const v = personal(b); if (!v.familiya || !v.name) throw bad('Фамилия ва ном лозим аст');
        const g = toInt(b.class_num); if (!g || g < 1 || g > 11) throw bad('Синф бояд аз 1 то 11 бошад');
        let cn = 1, adY = ay - (g - 1);
        if (txt(b.admitted_year)) {
          adY = toInt(b.admitted_year); if (!adY || adY < 1950 || adY > ay) throw bad(`Соли қабул бояд аз 1950 то ${ay} бошад`);
          cn = g - (ay - adY); if (cn < 1) throw bad(`Соли қабул (${adY}) бо синфи ${g} мувофиқ нест`);
        }
        const letter = LETTERS.includes(b.class_letter) ? b.class_letter : null;
        const kf = `${v.familiya.toLowerCase()}|${v.name.toLowerCase()}|`, key = v.birth_year ? kf + v.birth_year : kf + 'g' + g;
        if (seen.has(key)) return out.push({ line, st: 'skip', msg: 'Дар файл такрор шудааст' });
        seen.add(key);
        if (v.birth_year ? mineY.has(key) : mineG.has(key)) return out.push({ line, st: 'skip', msg: 'Аллакай дар мактаби шумо ҳаст' });
        const r = { line, st: 'ok' }; out.push(r); good.push({ r, v, cn, adY, letter, g });
      } catch (e) { if (!e.status) throw e; out.push({ line, st: 'error', msg: e.message }); }
    });
    // ҳамном бо ҳамин соли таваллуд дар мактаби дигар — эҳтимол ҳамон хонанда (беҳтар аст интиқол пурсед)
    const wy = good.filter(x => x.v.birth_year);
    if (wy.length) {
      const o = (await cq(`SELECT lower(s.familiya)||'|'||lower(s.name)||'|'||s.birth_year k, max(l.school_name) school FROM students s
          JOIN LATERAL (SELECT school_name FROM enrollments z WHERE z.student_id=s.id ORDER BY z.created_at DESC, z.id DESC LIMIT 1) l ON true
        WHERE (lower(s.familiya), lower(s.name), s.birth_year) IN (SELECT * FROM unnest($1::text[], $2::text[], $3::int[]))
          AND NOT EXISTS (SELECT 1 FROM enrollments m WHERE m.student_id=s.id AND m.school_id=$4) GROUP BY 1`,
        [wy.map(x => x.v.familiya.toLowerCase()), wy.map(x => x.v.name.toLowerCase()), wy.map(x => x.v.birth_year), sid])).rows;
      const om = new Map(o.map(r => [r.k, r.school]));
      wy.forEach(x => { const sc = om.get(`${x.v.familiya.toLowerCase()}|${x.v.name.toLowerCase()}|${x.v.birth_year}`);
        if (sc) { x.other = true; x.r.st = withOthers ? 'warn' : 'other'; x.r.msg = `Ҳамном бо ҳамин соли таваллуд дар «${sc}» ҳаст${withOthers ? ' — ба ҳар ҳол илова мешавад' : ' — беҳтар аст аз он мактаб интиқол пурсед'}`; } });
    }
    const add = good.filter(x => !x.other || withOthers), cnt = st => out.filter(r => r.st === st).length;
    return { out, add, sum: { add: add.length, skip: cnt('skip'), error: cnt('error'), other: cnt('other') } };
  };
  if (dry) { const a = await analyze(q); return res.json({ rows: a.out, sum: a.sum }); }
  const a = await tx(async c => {
    await c.query('SELECT pg_advisory_xact_lock(778, $1)', [sid]);   // ду воридоти якхела дар як вақт такрор намесозанд
    const a = await analyze((t, p) => c.query(t, p));
    if (!a.add.length) return a;
    let codes = a.add.map(() => crypto.randomBytes(4).toString('hex').toUpperCase());
    for (let k = 0; k < 6; k++) {   // рақамҳои ягона
      const taken = new Set((await c.query('SELECT code FROM students WHERE code = ANY($1::text[])', [codes])).rows.map(r => r.code)), seen = new Set(); let again = false;
      codes = codes.map(cd => { if (taken.has(cd) || seen.has(cd)) { again = true; cd = crypto.randomBytes(4).toString('hex').toUpperCase(); } seen.add(cd); return cd; });
      if (!again) break;
    }
    const ins = await c.query(`INSERT INTO students(code,${PERSONAL.join(',')},created_by)
      SELECT * FROM unnest($1::text[], ${PERSONAL.map((k, i) => `$${i + 2}::${k.startsWith('birth') ? 'int' : 'text'}[]`).join(', ')}, $${PERSONAL.length + 2}::int[]) RETURNING id, code`,
      [codes, ...PERSONAL.map(k => a.add.map(x => x.v[k])), a.add.map(() => sid)]);
    const idBy = new Map(ins.rows.map(r => [r.code, r.id])), ids = codes.map(cd => idBy.get(cd)), N = ids.map(() => req.school.name), S = ids.map(() => sid);
    await c.query(`INSERT INTO enrollments(student_id,school_id,school_name,admitted_year,class_num,class_letter)
      SELECT * FROM unnest($1::int[], $2::int[], $3::text[], $4::int[], $5::int[], $6::text[])`, [ids, S, N, a.add.map(x => x.adY), a.add.map(x => x.cn), a.add.map(x => x.letter)]);
    await c.query(`INSERT INTO change_log(student_id,school_id,school_name,action,details) SELECT * FROM unnest($1::int[], $2::int[], $3::text[], $4::text[], $5::text[])`,
      [ids, S, N, ids.map(() => 'Сабт шуд (аз рӯйхати Excel)'), a.add.map(x => `Синфи ${x.g}${x.letter ? '-' + x.letter : ''}`)]);
    return a;
  });
  res.json({ rows: a.out, sum: a.sum, added: a.add.length });
}));

app.post('/api/students', auth, wrap(async (req, res) => {
  const b = req.body, v = personal(b);
  if (!v.name || !v.familiya) throw bad('Ном ва Фамилияро пур кунед');
  const cn = toInt(b.class_num); if (!cn || cn < 1 || cn > 11) throw bad('Синф бояд аз 1 то 11 бошад');
  const ay = admYear(b.admitted_year, acYear());
  if (cn + acYear() - ay > 11) throw bad('Аз рӯи соли қабул ва синф ин хонанда аллакай мактабро хатм кардааст. Барои хатмкунандагон «Хатмкунандагон → + Хатмкунандаи пештара»-ро истифода баред ё соли қабулро санҷед.');
  if (!okPhoto(b.photo)) throw bad('Сурат нодуруст аст');
  await checkDup(req, v);
  const id = await tx(async c => {
    const sid = await insertStudent(c, v, b.photo, req.school.id);
    await c.query(`INSERT INTO enrollments(student_id,school_id,school_name,admitted_date,admitted_year,class_num,class_letter,from_school_name)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8)`, [sid, req.school.id, req.school.name, txt(b.admitted_date), ay, cn, LETTERS.includes(b.class_letter) ? b.class_letter : null, txt(b.from_school_name)]);
    await logIt(c, sid, req.school, 'Сабт шуд', txt(b.from_school_name) ? 'Аз мактаби: ' + b.from_school_name : null);
    return sid;
  });
  res.json({ id });
}));

// Хатмкунандаи пештара: мактаб баъдан ӯро бо ҷойи дохилшавӣ ворид мекунад
app.post('/api/graduates', auth, wrap(async (req, res) => {
  const b = req.body, v = personal(b);
  if (!v.name || !v.familiya) throw bad('Ном ва Фамилияро пур кунед');
  const g = gradInfo(b);
  await checkDup(req, v);
  const id = await tx(async c => {
    const sid = await insertStudent(c, v, null, req.school.id);
    await c.query(`INSERT INTO enrollments(student_id,school_id,school_name,admitted_year,class_num,status,grad_year,grad_class,dest_type,dest_name,dest_note,retro)
      VALUES($1,$2,$3,$4,$5,'graduated',$6,$7,$8,$9,$10,true)`, [sid, req.school.id, req.school.name, g.gy - 1, g.gc, g.gy, g.gc, g.dest_type, g.dest_name, g.dest_note]);
    await logIt(c, sid, req.school, 'Хатмкунандаи пешина сабт шуд', `Синфи ${g.gc}, ${g.gy}: ${g.dest_name}`);
    return sid;
  });
  res.json({ id });
}));

app.get('/api/students/:id/photo', auth, wrap(async (req, res) => {
  await needAccess(req); await sendPhoto(res, +req.params.id);
}));

async function studentCard(id) {
  const student = (await q(`SELECT id,code,${PERSONAL.join(',')},(coalesce(photo,'')<>'') AS has_photo FROM students WHERE id=$1`, [id])).rows[0];
  const enrollments = (await q('SELECT * FROM enrollments WHERE student_id=$1 ORDER BY created_at,id', [id])).rows;
  const log = (await q('SELECT school_id,school_name,action,details,created_at FROM change_log WHERE student_id=$1 ORDER BY created_at DESC,id DESC LIMIT 100', [id])).rows;
  return { student, enrollments, log };
}
// Мактаби пешин (ё корманде, ки мактаби ҳозираи хонанда дар доираи ӯ нест) суроға ва телефонҳои навро намебинад
// ва таърихро танҳо то лаҳзаи рафтани хонанда мебинад.
const PRIVATE = ['address_region', 'address_district', 'address_street', 'father_phone', 'mother_phone'];
function redactCard(card, visibleSchoolIds) {
  const E = card.enrollments, last = E.length - 1;
  if (visibleSchoolIds.has(E[last]?.school_id)) return card;
  let cut = -1; E.forEach((e, i) => { if (visibleSchoolIds.has(e.school_id)) cut = i; });
  const student = { ...card.student }; PRIVATE.forEach(k => student[k] = null);
  const keep = new Set(E.slice(0, cut + 1).map(e => e.school_id));
  return { student, enrollments: E.slice(0, cut + 1), log: card.log.filter(l => keep.has(l.school_id)), redacted: true };
}
const sendPhoto = async (res, id) => {
  const m = /^data:(image\/[\w+.-]+);base64,(.+)$/s.exec((await q('SELECT photo FROM students WHERE id=$1', [id])).rows[0]?.photo || '');
  if (!m) return res.status(404).end();
  res.set({ 'Content-Type': m[1], 'Cache-Control': 'private, max-age=300' }).send(Buffer.from(m[2], 'base64'));
};
app.get('/api/students/:id', auth, wrap(async (req, res) => {
  await needAccess(req); const id = +req.params.id;
  const raw = await studentCard(id), real = raw.enrollments[raw.enrollments.length - 1];   // сабти воқеан охирин
  const { student, enrollments, log, redacted } = redactCard(raw, new Set([req.school.id]));
  const pending = (await q(`SELECT t.id,s.name to_name,s.city FROM transfers t JOIN schools s ON s.id=t.to_school_id WHERE t.student_id=$1 AND t.status='pending' AND t.from_school_id=$2`, [id, req.school.id])).rows[0] || null;
  const shown = enrollments[enrollments.length - 1];
  res.json({ student, enrollments, log, pending, redacted: !!redacted, mine: real.school_id === req.school.id, cur_id: shown.id });
}));

// «Тағйир додан»: маълумоти шахсӣ + маълумоти қабул (танҳо мактаби ҳозира)
app.put('/api/students/:id', auth, wrap(async (req, res) => {
  await needAccess(req); const id = +req.params.id, b = req.body;
  const cur = await latest(id); if (cur.school_id !== req.school.id) throw bad('Танҳо мактаби ҳозираи хонанда метавонад тағйир диҳад', 403);
  // Танҳо майдонҳое, ки фиристода шудаанд, иваз мешаванд — дигарҳо ҳеҷ гоҳ холӣ намешаванд
  const all = personal(b), sent = new Set(PERSONAL.filter(k => k in b));
  if (['address_region', 'address_district', 'address_street'].some(k => sent.has(k))) ['address_region', 'address_district', 'address_street'].forEach(k => sent.add(k));
  const v = {}; sent.forEach(k => v[k] = all[k]);
  const old0 = (await q('SELECT name,familiya FROM students WHERE id=$1', [id])).rows[0];
  if (('name' in v && !v.name) || ('familiya' in v && !v.familiya) || !(v.name ?? old0.name) || !(v.familiya ?? old0.familiya)) throw bad('Ном ва Фамилияро пур кунед');
  if (b.photo !== undefined) { if (!okPhoto(b.photo)) throw bad('Сурат нодуруст аст'); v.photo = b.photo || null; }
  const e = b.enrollment || {}, ev = {};
  if ('class_num' in e) { const cn = toInt(e.class_num); if (!cn || cn < 1 || cn > 11) throw bad('Синф бояд аз 1 то 11 бошад'); ev.class_num = cn; }
  if ('class_letter' in e) ev.class_letter = LETTERS.includes(e.class_letter) ? e.class_letter : null;
  if ('admitted_year' in e) ev.admitted_year = admYear(e.admitted_year, cur.admitted_year);
  if ('admitted_date' in e) ev.admitted_date = txt(e.admitted_date);
  if ('from_school_name' in e) ev.from_school_name = txt(e.from_school_name);
  if (cur.status === 'active' && ('class_num' in ev || 'admitted_year' in ev)) {
    const was = cur.class_num + acYear() - cur.admitted_year, now = (ev.class_num ?? cur.class_num) + acYear() - (ev.admitted_year ?? cur.admitted_year);
    if (now > 11 && was <= 11) throw bad('Бо ин соли қабул ва синф хонанда аллакай хатмкарда ҳисоб мешавад. Соли қабулро санҷед (агар хонанда синфро такрор карда бошад, соли қабулро дертар нависед).');
  }
  await tx(async c => {
    const old = (await c.query('SELECT * FROM students WHERE id=$1', [id])).rows[0];
    const diffs = [];
    for (const k of Object.keys(v)) if (k !== 'photo' && (old[k] ?? null) !== v[k]) diffs.push(`${LABEL[k]}: «${old[k] ?? '—'}» → «${v[k] ?? '—'}»`);
    if ('photo' in v && (old.photo || null) !== v.photo) diffs.push('Сурат иваз шуд');
    for (const k of Object.keys(ev)) if ((cur[k] ?? null) !== ev[k]) diffs.push(`${LABEL[k]}: «${cur[k] ?? '—'}» → «${ev[k] ?? '—'}»`);
    const ks = Object.keys(v); if (ks.length) await c.query(`UPDATE students SET ${ks.map((k, i) => k + '=$' + (i + 2)).join(',')} WHERE id=$1`, [id, ...ks.map(k => v[k])]);
    const eks = Object.keys(ev); if (eks.length) await c.query(`UPDATE enrollments SET ${eks.map((k, i) => k + '=$' + (i + 2)).join(',')} WHERE id=$1`, [cur.id, ...eks.map(k => ev[k])]);
    if (diffs.length) await logIt(c, id, req.school, 'Тағйир дода шуд', diffs.join('; '));
  });
  res.json({ ok: true });
}));

// Хатм ва дохилшавӣ ба донишгоҳ/коллеҷ
app.post('/api/students/:id/graduate', auth, wrap(async (req, res) => {
  await needAccess(req); const id = +req.params.id, b = req.body;
  const cur = await latest(id);
  if (cur.school_id !== req.school.id || cur.status === 'transferred') throw bad('Ин амал имконнопазир аст', 403);
  const g = gradInfo(b), grade = cur.class_num + acYear() - cur.admitted_year;
  if (!cur.retro) {
    if ((cur.status === 'active' || (cur.status === 'graduated' && (cur.grad_class ?? 11) !== g.gc)) && grade < g.gc)
      throw bad(g.gc === 9 ? 'Хонанда ҳанӯз синфи 9-ро тамом накардааст.' : 'Хонанда ҳанӯз ба синфи 11 нарасидааст. Хатмро пас аз синфи 11 ворид кунед.');
    if (g.gc === 9 && cur.class_num > 9) throw bad(`Хонанда ба мактаби шумо дар синфи ${cur.class_num} омадааст — синфи 9-ро дар мактаби дигар тамом кардааст.`);
    if (g.gy <= cur.admitted_year) throw bad('Соли хатм бояд баъд аз соли қабул бошад');
  }
  if ((await q(`SELECT 1 FROM transfers WHERE student_id=$1 AND status='pending'`, [id])).rowCount) throw bad('Аввал дархости интиқоли кушодаро бекор кунед');
  await tx(async c => {
    await c.query(`UPDATE enrollments SET status='graduated',grad_year=$2,grad_class=$3,dest_type=$4,dest_name=$5,dest_note=$6 WHERE id=$1`, [cur.id, g.gy, g.gc, g.dest_type, g.dest_name, g.dest_note]);
    if (cur.retro) await c.query('UPDATE enrollments SET class_num=$2, admitted_year=$3 WHERE id=$1 AND (class_num<>$2 OR admitted_year<>$3)', [cur.id, g.gc, g.gy - 1]);
    await logIt(c, id, req.school, g.gc === 9 ? 'Хатми синфи 9 / дохилшавӣ' : 'Хатм / дохилшавӣ', `${g.gy}: ${g.dest_name}${g.dest_note ? ' (' + g.dest_note + ')' : ''}`);
  });
  res.json({ ok: true });
}));

// Хатм хато сабт шуда буд (масалан, хонанда ба синфи 10 монд): хонанда боз «ҳозир мехонад» мешавад
app.post('/api/students/:id/ungraduate', auth, wrap(async (req, res) => {
  await needAccess(req); const id = +req.params.id;
  const cur = await latest(id);
  if (cur.school_id !== req.school.id || cur.status !== 'graduated') throw bad('Ин амал имконнопазир аст', 403);
  if (cur.retro) throw bad('Хатмкунандаи пештара, ки бе таърихи таҳсил ворид шудааст, ба мактаб баргардонида намешавад', 403);
  await tx(async c => {
    await c.query(`UPDATE enrollments SET status='active',grad_year=NULL,grad_class=NULL,dest_type=NULL,dest_name=NULL,dest_note=NULL WHERE id=$1`, [cur.id]);
    await logIt(c, id, req.school, 'Хатм бекор карда шуд', `Пештар сабт шуда буд: ${(cur.grad_class ?? 11) === 9 ? 'хатми синфи 9' : 'хатм'}, ${cur.grad_year} → ${cur.dest_name}`);
  });
  res.json({ ok: true });
}));

// Хонандаи бозгашта: пештар дар система буд (аз система рафта буд ё баъд аз синфи 9 рафта буд) ва боз ба мактаб меояд.
// Бо рақами хонанда (аз маълумотнома) ва фамилия ёфта мешавад — таърихаш нигоҳ дошта мешавад, такрор сохта намешавад.
app.post('/api/students/readmit', auth, wrap(async (req, res) => {
  const b = req.body, code = String(b.code ?? '').toUpperCase().replace(/[^0-9A-F]/g, '');
  if (code.length !== 8) throw bad('Рақами хонандаро дуруст нависед — 8 аломат, масалан 4F2A91C0');
  if (!txt(b.familiya)) throw bad('Фамилияи хонандаро нависед');
  await rateLimit('readmit:' + req.school.id, 40);
  const st = (await q('SELECT id,name,familiya FROM students WHERE code=$1 AND lower(familiya)=lower($2)', [code, txt(b.familiya)])).rows[0];
  if (!st) throw bad('Хонанда бо ин рақам ва фамилия ёфт нашуд', 404);
  const cur = await latest(st.id);
  if (cur.status === 'active') throw bad(cur.school_id === req.school.id ? 'Ин хонанда аллакай дар мактаби шумо мехонад' : `Ин хонанда ҳоло дар «${cur.school_name}» мехонад. Аз он мактаб хоҳиш кунед, ки дархости интиқол фиристад.`);
  if (cur.status === 'graduated' && (cur.grad_class ?? 11) === 11) throw bad('Ин хонанда мактабро (синфи 11) хатм кардааст');
  if (cur.status === 'transferred' && cur.to_school_id) throw bad('Ин хонанда ба мактаби дигар интиқол ёфтааст');
  const cn = toInt(b.class_num); if (!cn || cn < 1 || cn > 11) throw bad('Синфро интихоб кунед');
  const letter = LETTERS.includes(b.class_letter) ? b.class_letter : null, other = cur.school_id !== req.school.id;
  await tx(async c => {
    await c.query(`INSERT INTO enrollments(student_id,school_id,school_name,admitted_date,admitted_year,class_num,class_letter,from_school_id,from_school_name)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)`, [st.id, req.school.id, req.school.name, today(), acYear(), cn, letter, other ? cur.school_id : null, other ? cur.school_name : null]);
    await logIt(c, st.id, req.school, 'Қабул шуд (бозгашт)', `Пештар: «${cur.school_name}» — ${cur.status === 'graduated' ? 'баъд аз синфи 9 рафта буд' : cur.to_school_name || 'рафта буд'}; ба синфи ${cn}${letter || ''}, ${today()}`);
  });
  res.json({ id: st.id });
}));


  return { studentList, studentCard, redactCard, sendPhoto, EFF, PRIVATE };
};
