// Панели мақомоти маориф: вазорат → раёсати вилоят → шӯъбаи шаҳр/ноҳия.
// Қоидаҳо: танҳо дидан (маълумоти хонандаро иваз намекунанд); ҳар нигоҳ, ҷустуҷӯ ва боргирӣ дар access_log сабт мешавад.
const { xlsx } = require('./xlsx.js');

module.exports = function (app, c) {
  const { q, tx, wrap, bad, toInt, txt, acYear, GEO, bcrypt, crypto,
    schoolStats, studentList, studentCard, redactCard, sendPhoto, guardCheck, guardFail, guardOk, guardClear,
    issue, session, slide, endSession, before } = c;
  const { buildIdentity } = require('../public/js/geo.js');

  const LEVEL = { ministry: 'Вазорат', region: 'Раёсати маорифи вилоят', district: 'Шӯъбаи маорифи шаҳр/ноҳия' };
  const DEST = { university: 'Донишгоҳ', college: 'Коллеҷ', other: 'Дигар' };
  const regionName = k => GEO.find(r => r.key === k)?.name || '';
  const tempPassword = () => { const a = 'abcdefghjkmnpqrstuvwxyz23456789'; return Array.from(crypto.randomBytes(10), b => a[b % a.length]).join(''); };
  const scopeLabel = o => o.level === 'ministry' ? 'Ҳамаи ҷумҳурӣ' : o.level === 'region' ? regionName(o.region) : `${o.district}, ${regionName(o.region)}`;

  /* ---------- Даромад ---------- */
  // Сессияи корманд: танҳо то пӯшидани браузер, 30 дақиқа бефаъолиятӣ → баромад, ҳадди аксар 12 соат (core.js → session)
  async function mauth(req, res, next) {
    try {
      const t = await session(req, 'mtok');
      const o = (await q('SELECT id,login,full_name,position,level,region,district,must_change_pw,pw_changed_at FROM officials WHERE id=$1 AND active', [t.oid])).rows[0];
      if (!o) throw 0;
      if (before(t, o.pw_changed_at)) throw 0;   // сессия пеш аз иваз шудани парол оғоз шудааст
      delete o.pw_changed_at; req.off = o;
      slide(res, 'mtok', t, { oid: o.id }, 'strict');   // корманд фаъол аст — сессия дароз мешавад
    } catch { res.clearCookie('mtok', { path: '/' }); return res.status(401).json({ error: 'Лутфан ворид шавед' }); }
    if (req.off.must_change_pw && !['/api/m/me', '/api/m/password', '/api/m/logout'].includes(req.path))
      return res.status(403).json({ error: 'Аввал пароли худро иваз кунед', must_change_pw: true });
    next();
  }
  const setMTok = (res, oid, tm) => issue(res, 'mtok', { oid }, 'strict', tm ? { tm } : {});

  const audit = (req, action, o = {}) => q(`INSERT INTO access_log(official_id,official_name,official_level,official_region,official_district,action,school_id,student_id,details,ip)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`, [req.off.id, req.off.full_name, req.off.level, req.off.region, req.off.district, action,
    o.school ?? null, o.student ?? null, o.details ?? null, req.ip || null]);

  /* ---------- Доираи дастрасӣ ---------- */
  // Шарти SQL барои мактабҳо: корманд танҳо мактабҳои вилоят/ноҳияи худро мебинад
  function scope(o, f, P, s = 's') {
    const w = [], add = (sql, val) => { P.push(val); w.push(sql.replace('?', '$' + P.length)); };
    if (o.level !== 'ministry') add(`${s}.region=?`, o.region);
    if (o.level === 'district') add(`${s}.city=?`, o.district);
    if (f.region) add(`${s}.region=?`, String(f.region));
    if (f.district) add(`${s}.city=?`, String(f.district));
    if (toInt(f.school)) add(`${s}.id=?`, toInt(f.school));
    return w.length ? w.join(' AND ') : 'true';
  }
  async function schoolInScope(o, id) {
    const P = [toInt(id)];
    const s = (await q(`SELECT s.* FROM schools s WHERE s.id=$1 AND ${scope(o, {}, P)}`, P)).rows[0];
    if (!s) throw bad('Мактаб ёфт нашуд', 404);
    return s;
  }
  async function studentInScope(o, id) {
    const P = [toInt(id)];
    if (!(await q(`SELECT 1 FROM enrollments e JOIN schools s ON s.id=e.school_id WHERE e.student_id=$1 AND ${scope(o, {}, P)} LIMIT 1`, P)).rowCount)
      throw bad('Хонанда ёфт нашуд', 404);
  }
  const pendingCount = async o => { const P = []; return (await q(`SELECT count(*)::int n FROM schools s WHERE s.status='pending' AND ${scope(o, {}, P)}`, P)).rows[0].n; };

  app.post('/api/m/login', wrap(async (req, res) => {
    const login = String(req.body.login || '').toLowerCase().trim(), key = `m:${login}|${req.ip || ''}`;
    const all = `m:${login}|*`;                              // ҳисоби умумии ин логин аз ҳамаи IP-ҳо
    await guardCheck(key); await c.floodCheck(all);
    const o = (await q('SELECT * FROM officials WHERE login=$1', [login])).rows[0];
    const okPw = await bcrypt.compare(typeof req.body.password === 'string' ? req.body.password : '', o ? o.password_hash : c.DUMMY_HASH);
    if (!o || !o.active || !okPw) {
      await guardFail(key); await c.floodFail(all);
      if (o) { req.off = o; await audit(req, 'login_failed'); }
      throw bad('Логин ё парол нодуруст аст', 401);
    }
    await guardOk(key); req.off = o; await audit(req, 'login');
    setMTok(res, o.id); res.json({ ok: true });
  }));
  app.post('/api/m/logout', wrap(async (req, res) => { await endSession(req, res, 'mtok'); res.json({ ok: true }); }));
  app.get('/api/m/me', mauth, wrap(async (req, res) =>
    res.json({ ...req.off, level_name: LEVEL[req.off.level], scope_label: scopeLabel(req.off), pending: await pendingCount(req.off), year: acYear() })));
  app.put('/api/m/password', mauth, wrap(async (req, res) => {
    const str = v => (typeof v === 'string' ? v : ''), old_password = str(req.body.old_password), new_password = str(req.body.new_password);
    const o = (await q('SELECT password_hash FROM officials WHERE id=$1', [req.off.id])).rows[0];
    if (!(await bcrypt.compare(old_password || '', o.password_hash))) throw bad('Пароли ҳозира нодуруст аст');
    if ((new_password || '').length < 8) throw bad('Пароли нав бояд ақаллан 8 аломат бошад');
    if (new_password === old_password) throw bad('Пароли нав бояд аз пароли кӯҳна фарқ кунад');
    const wk = c.weakPw(new_password, req.off.login); if (wk) throw bad(wk);
    const ch = (await q('UPDATE officials SET password_hash=$2, must_change_pw=false, pw_changed_at=now() WHERE id=$1 RETURNING pw_changed_at', [req.off.id, await bcrypt.hash(new_password, 10)])).rows[0];
    setMTok(res, req.off.id, new Date(ch.pw_changed_at).getTime() + 1);
    await audit(req, 'change_password'); res.json({ ok: true });
  }));

  /* ---------- Шарҳи умумӣ (омор бо drill-down) ---------- */
  const yearOf = `(CASE WHEN substr(e.left_date,6,2)::int >= 9 THEN substr(e.left_date,1,4)::int ELSE substr(e.left_date,1,4)::int - 1 END)`;
  // Сабти «ҳозир мехонад» ҳамеша сабти охирини хонанда аст (ҳар хонанда ақаллан як сабти фаъол дорад — индекси
  // one_active_enrollment; ҳангоми интиқол ва бозгашт сабти пешина «transferred» мешавад). Бинобар ин барои хонандагони
  // ҳозира ҷустуҷӯи «сабти охирин» лозим нест — дархост дар базаи калон ~10 маротиба тезтар аст.
  const LATEST = `(SELECT * FROM enrollments WHERE status = 'active')`;

  async function overview(o, f) {
    const ay = acYear(), Y = toInt(f.year) ?? ay;
    const unit = toInt(f.school) ? null : (o.level === 'district' || f.district) ? 'school' : (o.level === 'region' || f.region) ? 'district' : 'region';
    const U = { region: 's.region', district: 's.city', school: 's.id::text' }[unit] || `''`;
    const run = async (sql, extra = []) => { const P = [...extra]; const w = scope(o, f, P); return (await q(sql.replaceAll('%W', w).replaceAll('%U', U), P)).rows; };
    const J = 'FROM enrollments e JOIN schools s ON s.id=e.school_id';
    const [schools, now, admS, admU, grS, grU, unS, unU, outS, outU, top, c11] = await Promise.all([
      run(`SELECT %U u, s.status st, count(*)::int n FROM schools s WHERE %W GROUP BY 1,2`),
      run(`SELECT %U u, count(*)::int n FROM ${LATEST} e JOIN schools s ON s.id=e.school_id WHERE e.status='active' AND e.class_num+$1-e.admitted_year<=11 AND %W GROUP BY 1`, [ay]),
      run(`SELECT e.admitted_year y, count(*)::int n, count(*) FILTER (WHERE e.class_num=1)::int first, count(*) FILTER (WHERE e.from_school_name IS NOT NULL)::int other ${J} WHERE NOT e.retro AND %W GROUP BY 1`),
      run(`SELECT %U u, count(*)::int n ${J} WHERE NOT e.retro AND e.admitted_year=$1 AND %W GROUP BY 1`, [Y]),
      run(`SELECT e.grad_year-1 y, e.dest_type t, coalesce(e.grad_class,11)::int c, count(*)::int n ${J} WHERE e.status='graduated' AND %W GROUP BY 1,2,3`),
      run(`SELECT %U u, e.dest_type t, coalesce(e.grad_class,11)::int c, count(*)::int n ${J} WHERE e.status='graduated' AND e.grad_year=$1 AND %W GROUP BY 1,2,3`, [Y + 1]),
      run(`SELECT e.admitted_year+11-e.class_num y, count(*)::int n ${J} WHERE e.status='active' AND e.class_num+$1-e.admitted_year>11 AND %W GROUP BY 1`, [ay]),
      run(`SELECT %U u, count(*)::int n ${J} WHERE e.status='active' AND e.class_num+$1-e.admitted_year>11 AND e.admitted_year+11-e.class_num=$2 AND %W GROUP BY 1`, [ay, Y]),
      run(`SELECT ${yearOf} y, count(*)::int n ${J} WHERE e.status='transferred' AND e.left_date ~ '^\\d{4}-\\d{2}-\\d{2}' AND %W GROUP BY 1`),
      run(`SELECT %U u, count(*)::int n ${J} WHERE e.status='transferred' AND e.left_date ~ '^\\d{4}-\\d{2}-\\d{2}' AND ${yearOf}=$1 AND %W GROUP BY 1`, [Y]),
      run(`SELECT t, name, c, n FROM (SELECT e.dest_type t, e.dest_name name, coalesce(e.grad_class,11)::int c, count(*)::int n,
          row_number() OVER (PARTITION BY coalesce(e.grad_class,11) ORDER BY count(*) DESC, e.dest_name) rn
        ${J} WHERE e.status='graduated' AND e.grad_year=$1 AND %W GROUP BY 1,2,3) z WHERE rn <= 15 ORDER BY n DESC, name`, [Y + 1]),
      run(`SELECT count(*) FILTER (WHERE e.class_num+$1-e.admitted_year=11)::int n, count(*) FILTER (WHERE e.class_num+$1-e.admitted_year=9)::int n9 FROM ${LATEST} e JOIN schools s ON s.id=e.school_id WHERE e.status='active' AND %W`, [ay])
    ]);
    let labels = {};
    if (unit === 'region') GEO.forEach(r => labels[r.key] = r.name);
    if (unit === 'school') (await run(`SELECT s.id::text u, s.name, s.city, s.status FROM schools s WHERE %W`)).forEach(r => labels[r.u] = { name: r.name, city: r.city, status: r.status });
    return { year: ay, Y, unit, schools, now, admS, admU, grS, grU, unS, unU, outS, outU, top, labels, c11: c11[0]?.n || 0, c9: c11[0]?.n9 || 0 };
  }
  app.get('/api/m/overview', mauth, wrap(async (req, res) => res.json(await overview(req.off, req.query))));

  /* ---------- Мактабҳо ---------- */
  const ACTIVE_BY_SCHOOL = `(SELECT e.school_id, count(*)::int n FROM ${LATEST} e WHERE e.status='active' AND e.class_num+$1-e.admitted_year<=11 GROUP BY 1)`;
  app.get('/api/m/schools', mauth, wrap(async (req, res) => {
    const P = [acYear()], f = req.query; let w = scope(req.off, f, P);
    if (['pending', 'approved', 'blocked'].includes(f.status)) { P.push(f.status); w += ` AND s.status=$${P.length}`; }
    if (txt(f.q)) { P.push('%' + txt(f.q).toLowerCase().replace(/[\\%_]/g, '\\$&') + '%'); w += ` AND lower(s.name||' '||coalesce(s.city,'')||' '||coalesce(s.director_name,'')||' '||s.login) LIKE $${P.length}`; }
    res.json((await q(`SELECT s.id,s.name,s.login,s.region,s.city,s.director_name,s.phone,s.status,s.created_at,s.status_at,s.status_by,coalesce(a.n,0) AS active_count
      FROM schools s LEFT JOIN ${ACTIVE_BY_SCHOOL} a ON a.school_id=s.id WHERE ${w}
      ORDER BY (s.status='pending') DESC, s.region NULLS LAST, s.city NULLS LAST, s.number NULLS LAST, s.name LIMIT 20000`, P)).rows);
  }));
  app.get('/api/m/schools/:id', mauth, wrap(async (req, res) => {
    const s = await schoolInScope(req.off, req.params.id);
    const counts = (await q(`SELECT eff, count(*)::int n FROM (SELECT DISTINCT ON (e.student_id) ${c.EFF} AS eff FROM enrollments e
      WHERE e.school_id=$1 ORDER BY e.student_id,e.created_at DESC,e.id DESC) x GROUP BY eff`, [s.id, acYear()])).rows;
    const cnt = { active: 0, transferred: 0, graduated: 0 }; counts.forEach(r => cnt[r.eff] = r.n);
    await audit(req, 'view_school', { school: s.id });
    const { password_hash, name_key, ...info } = s;
    res.json({ school: info, counts: cnt, stats: await schoolStats(s.id) });
  }));
  app.get('/api/m/schools/:id/students', mauth, wrap(async (req, res) => {
    const s = await schoolInScope(req.off, req.params.id);
    await audit(req, 'list_students', { school: s.id });
    res.json(await studentList(s.id, null, null));
  }));

  const nameKey = s => ['school', 'gym', 'lyc', 'boarding'].includes(s.kind) && s.number ? `${s.kind}:${s.number}` : 'n:' + String(s.name).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
  app.post('/api/m/schools/:id/:act', mauth, wrap(async (req, res) => {
    if (!['approve', 'block', 'unblock', 'reset-password'].includes(req.params.act)) throw bad('Чунин амал нест', 404);
    const s = await schoolInScope(req.off, req.params.id), act = req.params.act, who = `${req.off.full_name} (${LEVEL[req.off.level]})`;
    if (act === 'approve') {
      if (s.status !== 'pending') throw bad('Ин мактаб дар интизори тасдиқ нест');
      await q(`UPDATE schools SET status='approved', status_at=now(), status_by=$2 WHERE id=$1`, [s.id, who]);
      await audit(req, 'approve_school', { school: s.id }); return res.json({ ok: true });
    }
    if (act === 'block') {
      if (s.status === 'blocked') throw bad('Мактаб аллакай баста аст');
      const reason = txt(req.body.reason); if (!reason) throw bad('Сабаби бастанро нависед');
      // Ном озод мешавад, то мактаби ҳақиқӣ худро сабт карда тавонад
      await q(`UPDATE schools SET status='blocked', name_key=NULL, status_at=now(), status_by=$2 WHERE id=$1`, [s.id, who]);
      if (c.chatKick) c.chatKick(s.id);   // пайвастҳои зиндаи чат қатъ мешаванд
      await audit(req, 'block_school', { school: s.id, details: reason }); return res.json({ ok: true });
    }
    if (act === 'unblock') {
      if (s.status !== 'blocked') throw bad('Мактаб баста нест');
      const key = nameKey(s);
      if ((await q('SELECT 1 FROM schools WHERE city=$1 AND name_key=$2 AND id<>$3', [s.city, key, s.id])).rowCount)
        throw bad('Дар ин шаҳр/ноҳия мактаби дигаре бо ҳамин ном аллакай фаъол аст');
      await q(`UPDATE schools SET status='approved', name_key=$3, status_at=now(), status_by=$2 WHERE id=$1`, [s.id, who, key]);
      await audit(req, 'unblock_school', { school: s.id }); return res.json({ ok: true });
    }
    const pw = tempPassword();
    await q('UPDATE schools SET password_hash=$2, must_change_pw=true, pw_changed_at=now(), pin_hash=NULL, pin_set_at=NULL WHERE id=$1', [s.id, await bcrypt.hash(pw, 10)]);
    await guardOk(`sec:${s.id}`);   // рамзи амниятӣ низ тоза мешавад — мактаб рамзи нав мегузорад
    await guardClear(`s:${s.login}|`);
    await audit(req, 'reset_school_password', { school: s.id });
    res.json({ ok: true, login: s.login, password: pw });
  }));

  // Ислоҳи ном, рақам ё ҷойгиршавии мактаб (танҳо мақомоти маориф; мактаб худаш инро иваз карда наметавонад)
  app.put('/api/m/schools/:id/identity', mauth, wrap(async (req, res) => {
    const s = await schoolInScope(req.off, req.params.id), id = buildIdentity(req.body);
    if (req.off.level !== 'ministry' && (id.region !== req.off.region || (req.off.level === 'district' && id.district !== req.off.district)))
      throw bad('Мактабро танҳо дар доираи худ ҷойгир карда метавонед', 403);
    if ((await q('SELECT 1 FROM schools WHERE city=$1 AND name_key=$2 AND id<>$3', [id.district, id.name_key, s.id])).rowCount) throw bad(`«${id.name}» (${id.district}) аллакай дар система ҳаст`);
    const before = `${s.name}, ${s.city}`;
    await tx(async cn => {
      await cn.query('UPDATE schools SET name=$2,region=$3,city=$4,kind=$5,number=$6,name_key=$7 WHERE id=$1', [s.id, id.name, id.region, id.district, id.kind, id.number, s.status === 'blocked' ? null : id.name_key]);
      // Номи ислоҳшуда дар ҳамаи сабтҳое, ки ба ин мактаб ишора мекунанд
      await cn.query('UPDATE enrollments SET school_name=$2 WHERE school_id=$1 AND school_name IS DISTINCT FROM $2', [s.id, id.name]);
      await cn.query('UPDATE enrollments SET from_school_name=$2 WHERE from_school_id=$1 AND from_school_name IS DISTINCT FROM $2', [s.id, id.name]);
      await cn.query('UPDATE enrollments SET to_school_name=$2 WHERE to_school_id=$1 AND to_school_name IS DISTINCT FROM $2', [s.id, id.name]);
    });
    await audit(req, 'edit_school', { school: s.id, details: `${before} → ${id.name}, ${id.district}` });
    res.json({ ok: true });
  }));

  /* ---------- Хонандагон ---------- */
  app.get('/api/m/students', mauth, wrap(async (req, res) => {
    const f = req.query, qt = txt(f.q), by = toInt(f.birth_year);
    if ((!qt || qt.length < 2) && !by) throw bad('Ақаллан 2 ҳарф ё соли таваллудро нависед');
    const P = []; let w = scope(req.off, f, P);
    // Ҳамон ифода, ки индекси students_search дорад: «насаб ном падарӣ ном насаб рақам»
    if (qt) { P.push('%' + qt.toLowerCase().replace(/[\\%_]/g, '\\$&') + '%'); w += ` AND lower(st.familiya || ' ' || st.name || ' ' || coalesce(st.otch, '') || ' ' || st.name || ' ' || st.familiya || ' ' || st.code) LIKE $${P.length}`; }
    if (by) { P.push(by); w += ` AND st.birth_year=$${P.length}`; }
    const rows = (await q(`SELECT DISTINCT ON (st.id) st.id, st.code, st.name, st.familiya, st.otch, st.birth_day, st.birth_month, st.birth_year,
        (coalesce(st.photo,'')<>'') has_photo, cur.school_name, cur.status, cur.class_num, cur.admitted_year, cur.class_letter, cur.grad_year, coalesce(cur.grad_class,11) grad_class, cur.dest_name, cur.dest_type,
        cs.city cur_city
      FROM students st JOIN enrollments e ON e.student_id=st.id JOIN schools s ON s.id=e.school_id
      JOIN LATERAL (SELECT * FROM enrollments z WHERE z.student_id=st.id ORDER BY z.created_at DESC, z.id DESC LIMIT 1) cur ON true
      JOIN schools cs ON cs.id=cur.school_id
      WHERE ${w} ORDER BY st.id LIMIT 300`, P)).rows;
    rows.sort((a, b) => a.familiya.localeCompare(b.familiya) || a.name.localeCompare(b.name));
    await audit(req, 'search', { details: [qt, by && `соли таваллуд ${by}`].filter(Boolean).join(', ') + ` → ${rows.length} натиҷа` });
    res.json(rows);
  }));
  app.get('/api/m/students/:id', mauth, wrap(async (req, res) => {
    await studentInScope(req.off, req.params.id);
    const raw = await studentCard(toInt(req.params.id)), ids = [...new Set(raw.enrollments.map(e => e.school_id))], P = [ids];
    const vis = new Set((await q(`SELECT s.id FROM schools s WHERE s.id = ANY($1::int[]) AND ${scope(req.off, {}, P)}`, P)).rows.map(r => r.id));
    const card = redactCard(raw, vis);
    await audit(req, 'view_student', { student: card.student.id, school: card.enrollments.at(-1)?.school_id, details: `${card.student.familiya} ${card.student.name}` });
    res.json({ ...card, redacted: !!card.redacted });
  }));
  app.get('/api/m/students/:id/photo', mauth, wrap(async (req, res) => { await studentInScope(req.off, req.params.id); await sendPhoto(res, toInt(req.params.id)); }));

  /* ---------- Кормандон ---------- */
  const canManage = (o, t) => o.level === 'ministry' || (o.level === 'region' && t.level === 'district' && t.region === o.region);
  app.get('/api/m/officials', mauth, wrap(async (req, res) => {
    const o = req.off, P = []; let w = 'true';
    if (o.level === 'region') { P.push(o.region, o.id); w = `(f.region=$1 AND f.level='district') OR f.id=$2`; }
    if (o.level === 'district') { P.push(o.id); w = 'f.id=$1'; }
    res.json((await q(`SELECT f.id,f.login,f.full_name,f.position,f.level,f.region,f.district,f.active,f.must_change_pw,f.created_at,c.full_name created_by_name,
        (SELECT max(at) FROM access_log a WHERE a.official_id=f.id AND a.action='login') last_login
      FROM officials f LEFT JOIN officials c ON c.id=f.created_by WHERE ${w}
      ORDER BY CASE f.level WHEN 'ministry' THEN 0 WHEN 'region' THEN 1 ELSE 2 END, f.region NULLS FIRST, f.district NULLS FIRST, f.full_name`, P)).rows);
  }));
  app.post('/api/m/officials', mauth, wrap(async (req, res) => {
    const b = req.body, t = { level: b.level, region: txt(b.region), district: txt(b.district) };
    if (!LEVEL[t.level]) throw bad('Сатҳро интихоб кунед');
    if (t.level === 'ministry') { t.region = null; t.district = null; }
    else {
      const r = GEO.find(x => x.key === t.region); if (!r) throw bad('Вилоятро интихоб кунед');
      if (t.level === 'district') { if (!r.districts.includes(t.district)) throw bad('Шаҳр ё ноҳияро интихоб кунед'); } else t.district = null;
    }
    if (!canManage(req.off, t)) throw bad('Шумо ҳуқуқи сохтани чунин ҳисобро надоред', 403);
    const login = String(b.login || '').toLowerCase().trim();
    if (!/^[a-z0-9_.-]{3,30}$/.test(login)) throw bad('Логин: 3–30 ҳарфи лотинӣ, рақам, нуқта, _ ё -');
    if (!txt(b.full_name)) throw bad('Ному насаби кормандро нависед');
    if ((await q('SELECT 1 FROM officials WHERE login=$1', [login])).rowCount) throw bad('Ин логин банд аст');
    const pw = tempPassword();
    const id = (await q(`INSERT INTO officials(login,password_hash,full_name,position,level,region,district,must_change_pw,created_by)
      VALUES($1,$2,$3,$4,$5,$6,$7,true,$8) RETURNING id`, [login, await bcrypt.hash(pw, 10), txt(b.full_name), txt(b.position), t.level, t.region, t.district, req.off.id])).rows[0].id;
    await audit(req, 'create_official', { details: `${txt(b.full_name)} — ${LEVEL[t.level]}${t.region ? ', ' + regionName(t.region) : ''}${t.district ? ', ' + t.district : ''} (${login})` });
    res.json({ id, login, password: pw });
  }));
  /* ---------- Ҳисоби ман (тугмаи нишона дар сарлавҳа) ---------- */
  app.get('/api/m/account', mauth, wrap(async (req, res) => {
    const o = (await q(`SELECT f.login, f.full_name, f.position, f.phone, f.level, f.region, f.district, f.created_at, c.full_name created_by_name
      FROM officials f LEFT JOIN officials c ON c.id=f.created_by WHERE f.id=$1`, [req.off.id])).rows[0];
    const logins = (await q(`SELECT at, ip FROM access_log WHERE official_id=$1 AND action='login' ORDER BY id DESC LIMIT 5`, [req.off.id])).rows;
    res.json({ ...o, level_name: LEVEL[o.level], scope_label: scopeLabel(o), logins });
  }));
  app.put('/api/m/account', mauth, wrap(async (req, res) => {
    const full_name = txt(req.body.full_name), position = txt(req.body.position), phone = txt(req.body.phone);
    if (!full_name) throw bad('Ному насабро нависед');
    if ([full_name, position, phone].some(v => v && v.length > 120)) throw bad('Матн аз ҳад дароз аст');
    if (phone && !/^[+\d][\d\s()-]{4,24}$/.test(phone)) throw bad('Рақами телефонро дуруст нависед, масалан +992 90 123 45 67');
    await q('UPDATE officials SET full_name=$2, position=$3, phone=$4 WHERE id=$1', [req.off.id, full_name, position, phone]);
    req.off.full_name = full_name; await audit(req, 'update_profile');
    res.json({ ok: true });
  }));

  /* ---------- Ҳисобҳо барои ҳамаи минтақаҳо якбора ---------- */
  // Вазорат: раёсати ҳар вилоят + шӯъбаи ҳар шаҳр/ноҳия; раёсати вилоят: шӯъбаҳои ҳамон вилоят.
  // Танҳо барои минтақаҳое, ки ҳисоби фаъол надоранд. Паролҳо муваққатӣанд ва ТАНҲО ҲАМИН ЯК БОР нишон дода мешаванд;
  // корманд бори аввал ворид шуда, пароли худро мегузорад.
  const TR = { а: 'a', б: 'b', в: 'v', г: 'g', ғ: 'gh', д: 'd', е: 'e', ё: 'yo', ж: 'zh', з: 'z', и: 'i', ӣ: 'i', й: 'y', к: 'k', қ: 'q', л: 'l', м: 'm', н: 'n', о: 'o',
    п: 'p', р: 'r', с: 's', т: 't', у: 'u', ӯ: 'u', ф: 'f', х: 'kh', ҳ: 'h', ч: 'ch', ҷ: 'j', ш: 'sh', щ: 'sh', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya' };
  const latin = s => s.toLowerCase().split('').map(ch => TR[ch] ?? (/[a-z0-9]/.test(ch) ? ch : '-')).join('').replace(/-+/g, '-').replace(/^-|-$/g, '');
  const unitLogin = (level, region, district) => {
    if (level === 'region') return 'vil-' + region;
    const m = /^(шаҳри|ноҳияи)\s+(.+)$/.exec(district);
    return ((m && m[1] === 'шаҳри') ? 'sh-' : 'n-') + latin(m ? m[2] : district).slice(0, 26);
  };
  const lower1 = s => s[0].toLowerCase() + s.slice(1);
  app.post('/api/m/officials/bulk', mauth, wrap(async (req, res) => {
    const o = req.off;
    if (o.level === 'district') throw bad('Шумо ҳуқуқи сохтани ҳисобҳоро надоред', 403);
    const units = [];
    for (const r of GEO) {
      if (o.level === 'region' && r.key !== o.region) continue;
      if (o.level === 'ministry') units.push({ level: 'region', region: r.key, district: null, full_name: 'Раёсати маорифи ' + lower1(r.name) });
      for (const d of r.districts) units.push({ level: 'district', region: r.key, district: d, full_name: 'Шӯъбаи маорифи ' + d });
    }
    const created = [], skipped = [];
    await tx(async cn => {
      await cn.query('SELECT pg_advisory_xact_lock(779)');   // ду пахши ҳамзамон ду ҳисоб намесозад
      const have = (await cn.query(`SELECT level, region, district, login FROM officials WHERE active AND level IN ('region','district')`)).rows;
      const taken = new Set((await cn.query('SELECT login FROM officials')).rows.map(r => r.login));
      for (const u of units) {
        const ex = have.find(h => h.level === u.level && h.region === u.region && (u.level === 'region' || h.district === u.district));
        if (ex) { skipped.push({ ...u, login: ex.login }); continue; }
        let login = unitLogin(u.level, u.region, u.district), base = login;
        for (let i = 2; taken.has(login); i++) login = `${base}-${i}`;
        taken.add(login);
        const pw = tempPassword();
        await cn.query(`INSERT INTO officials(login,password_hash,full_name,level,region,district,must_change_pw,created_by) VALUES($1,$2,$3,$4,$5,$6,true,$7)`,
          [login, await bcrypt.hash(pw, 10), u.full_name, u.level, u.region, u.district, o.id]);
        created.push({ ...u, login, password: pw });
      }
    });
    const nr = created.filter(x => x.level === 'region').length;
    if (created.length) await audit(req, 'bulk_officials', { details: `${created.length} ҳисоб${nr ? ` (раёсатҳо: ${nr}, шӯъбаҳо: ${created.length - nr})` : ''}` });
    const nm = u => ({ ...u, region_name: regionName(u.region), level_name: LEVEL[u.level] });
    res.json({ created: created.map(nm), skipped: skipped.map(nm) });
  }));
  // Рӯйхати логину паролҳо ҳамчун Excel — аз ҳамон маълумоте, ки браузер ҳоло дорад (паролҳо дар сервер нигоҳ дошта намешаванд)
  app.post('/api/m/officials/sheet', mauth, wrap(async (req, res) => {
    if (req.off.level === 'district') throw bad('Ҳуқуқ нест', 403);
    const rows = Array.isArray(req.body.rows) ? req.body.rows.slice(0, 1000) : [];
    const s = v => String(v ?? '').slice(0, 200);
    const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() || (req.secure ? 'https' : 'http');
    const site = `${proto}://${req.headers.host}/maorif`;
    const body = rows.map((r, i) => [i + 1, s(r.region_name), s(r.district) || '—', s(r.level_name), s(r.login), s(r.password)]);
    res.set({ 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="maorif-logins.xlsx"; filename*=UTF-8''${encodeURIComponent('Ҳисобҳои маориф.xlsx')}` });
    await audit(req, 'export', { details: `Рӯйхати логинҳо (${rows.length})` });
    const dt = new Date().toLocaleDateString('ru-RU', { timeZone: 'Asia/Dushanbe' });
    res.send(xlsx([{ name: 'Ҳисобҳо', tab: 'C8A14A', title: 'АРХИВ · Ҳисобҳои мақомоти маориф', subtitle: `Тартиб дод: ${s(req.off.full_name)} · ${dt} · Маълумоти махфӣ — пас аз супоридан нест кунед`,
        rows: [['№', 'Вилоят', 'Шаҳр / ноҳия', 'Сатҳ', 'Логин', 'Пароли муваққатӣ'], ...body], text: [4, 5], widths: [6, 30, 30, 26, 22, 22] },
      { name: 'Дастур', doc: true, tab: '1F3A68', title: 'Чӣ тавр ворид шудан', subtitle: 'АРХИВ — панели мақомоти маориф', widths: [5, 22, 22, 22, 22, 22], width: 6,
        rows: [{ h: 'Қадамҳо' }, ['1', `Суроға: ${site}`], ['2', 'Логин ва пароли муваққатиро аз варақи «Ҳисобҳо» нависед.'],
          ['3', 'Бори аввал барнома пароли навро талаб мекунад — пароли худро гузоред (ақаллан 8 аломат). Пароли муваққатӣ дигар кор намекунад.'],
          ['4', 'Дар «Ҳисоби ман» (нишонаи болои чап) ному насаб, вазифа ва телефони худро нависед.'],
          ['5', 'Баъди кор «Баромадан»-ро пахш кунед. Пас аз 30 дақиқаи бефаъолиятӣ ё пӯшидани браузер парол боз пурсида мешавад.'],
          '', { note: 'Ин файлро пас аз супоридани паролҳо нест кунед.' }] }], { title: 'Ҳисобҳои маориф' }));
  }));

  app.post('/api/m/officials/:id/:act', mauth, wrap(async (req, res) => {
    if (!['toggle', 'reset-password'].includes(req.params.act)) throw bad('Чунин амал нест', 404);
    const t = (await q('SELECT * FROM officials WHERE id=$1', [toInt(req.params.id)])).rows[0];
    if (!t || !canManage(req.off, t)) throw bad('Корманд ёфт нашуд', 404);
    if (t.id === req.off.id) throw bad('Ҳисоби худро аз ин ҷо иваз карда наметавонед');
    if (req.params.act === 'toggle') {
      await q('UPDATE officials SET active=NOT active WHERE id=$1', [t.id]);
      await audit(req, t.active ? 'deactivate_official' : 'activate_official', { details: `${t.full_name} (${t.login})` });
      return res.json({ ok: true, active: !t.active });
    }
    const pw = tempPassword();
    await q('UPDATE officials SET password_hash=$2, must_change_pw=true, pw_changed_at=now() WHERE id=$1', [t.id, await bcrypt.hash(pw, 10)]);
    await guardClear(`m:${t.login}|`);
    await audit(req, 'reset_official_password', { details: `${t.full_name} (${t.login})` });
    res.json({ ok: true, login: t.login, password: pw });
  }));

  /* ---------- Журнал ---------- */
  app.get('/api/m/audit', mauth, wrap(async (req, res) => {
    const o = req.off, f = req.query, P = []; const w = [];
    if (o.level === 'region') { P.push(o.region); w.push(`a.official_region=$${P.length}`); }
    if (o.level === 'district') { P.push(o.id); w.push(`a.official_id=$${P.length}`); }
    if (txt(f.action)) { P.push(f.action); w.push(`a.action=$${P.length}`); }
    if (toInt(f.official)) { P.push(toInt(f.official)); w.push(`a.official_id=$${P.length}`); }
    if (/^\d{4}-\d{2}-\d{2}$/.test(f.from || '')) { P.push(f.from); w.push(`a.at >= $${P.length}::date`); }
    if (/^\d{4}-\d{2}-\d{2}$/.test(f.to || '')) { P.push(f.to); w.push(`a.at < $${P.length}::date + 1`); }
    if (toInt(f.before)) { P.push(toInt(f.before)); w.push(`a.id < $${P.length}`); }
    res.json((await q(`SELECT a.id,a.at,a.official_id,a.official_name,a.official_level,a.official_region,a.official_district,a.action,a.details,a.ip,
        a.school_id, sc.name school_name, a.student_id, (st.familiya||' '||st.name) student_name
      FROM access_log a LEFT JOIN schools sc ON sc.id=a.school_id LEFT JOIN students st ON st.id=a.student_id
      WHERE ${w.length ? w.join(' AND ') : 'true'} ORDER BY a.id DESC LIMIT 100`, P)).rows);
  }));

  /* ---------- Ҳисобот (Excel) ---------- */
  const dob = s => [s.birth_day, s.birth_month, s.birth_year].some(Boolean) ? `${s.birth_day || '?'}.${s.birth_month || '?'}.${s.birth_year || '?'}` : '';
  app.get('/api/m/export/:kind', mauth, wrap(async (req, res) => {
    const o = req.off, f = req.query, ay = acYear(), Y = toInt(f.year) ?? ay, kind = req.params.kind;
    if (!['schools', 'students', 'graduates', 'transfers'].includes(kind)) throw bad('Чунин ҳисобот нест', 404);
    let sheets, title;
    if (kind === 'schools') {
      const P2 = [ay, Y, Y + 1], w2 = scope(o, f, P2);
      const rows = (await q(`SELECT s.*, coalesce(a.n,0) active_now, coalesce(g.adm,0) adm, coalesce(g.gr,0) gr, coalesce(g.g9,0) g9, coalesce(g.gu,0) gu, coalesce(g.gc,0) gc, coalesce(g.tr,0) tr
        FROM schools s LEFT JOIN ${ACTIVE_BY_SCHOOL} a ON a.school_id=s.id
        LEFT JOIN (SELECT e.school_id,
            count(*) FILTER (WHERE NOT e.retro AND e.admitted_year=$2)::int adm,
            count(*) FILTER (WHERE e.status='graduated' AND e.grad_year=$3 AND coalesce(e.grad_class,11)=11)::int gr,
            count(*) FILTER (WHERE e.status='graduated' AND e.grad_year=$3 AND e.grad_class=9)::int g9,
            count(*) FILTER (WHERE e.status='graduated' AND e.grad_year=$3 AND coalesce(e.grad_class,11)=11 AND e.dest_type='university')::int gu,
            count(*) FILTER (WHERE e.status='graduated' AND e.grad_year=$3 AND coalesce(e.grad_class,11)=11 AND e.dest_type='college')::int gc,
            count(*) FILTER (WHERE e.status='transferred' AND e.left_date ~ '^\\d{4}-\\d{2}-\\d{2}' AND ${yearOf}=$2)::int tr
          FROM enrollments e GROUP BY e.school_id) g ON g.school_id=s.id
        WHERE ${w2} ORDER BY s.region, s.city, s.number NULLS LAST, s.name`, P2)).rows;
      title = `Мактабҳо ${Y}-${Y + 1}`;
      sheets = [{ name: 'Мактабҳо', rows: [['Вилоят', 'Шаҳр / ноҳия', 'Мактаб', 'Директор', 'Телефон', 'Ҳолат', 'Хонандагони ҳозира', `Қабул ${Y}-${Y + 1}`, `Хатми синфи 11 (${Y + 1})`, 'Ба донишгоҳ', 'Ба коллеҷ', `Баъд аз синфи 9 рафтанд`, `Ба мактаби дигар рафтанд`],
        ...rows.map(s => [regionName(s.region), s.city, s.name, s.director_name, s.phone, { pending: 'Дар интизор', approved: 'Фаъол', blocked: 'Баста' }[s.status], s.active_now, s.adm, s.gr, s.gu, s.gc, s.g9, s.tr])] }];
    } else if (kind === 'students') {
      const P2 = [ay]; const w2 = scope(o, f, P2);
      const rows = (await q(`SELECT st.*, e.class_num+$1-e.admitted_year AS cls, e.class_letter, s.name school, s.city, s.region
        FROM ${LATEST} e JOIN students st ON st.id=e.student_id JOIN schools s ON s.id=e.school_id
        WHERE e.status='active' AND e.class_num+$1-e.admitted_year<=11 AND ${w2} ORDER BY s.region, s.city, s.name, cls, e.class_letter, st.familiya, st.name`, P2)).rows;
      title = 'Хонандагони ҳозира';
      sheets = [{ name: 'Хонандагон', rows: [['Фамилия', 'Ном', 'Отчество', 'Санаи таваллуд', 'Синф', 'Гурӯҳ', 'Мактаб', 'Шаҳр / ноҳия', 'Вилоят', 'Суроғаи хона', 'Падар', 'Телефони падар', 'Модар', 'Телефони модар', 'Рақами хонанда'],
        ...rows.map(s => [s.familiya, s.name, s.otch, dob(s), s.cls, s.class_letter, s.school, s.city, regionName(s.region), [s.address_street, s.address_district].filter(Boolean).join(', '), s.father_name, s.father_phone, s.mother_name, s.mother_phone, s.code])] }];
    } else if (kind === 'graduates') {
      const gcf = [9, 11].includes(toInt(f.grad_class)) ? toInt(f.grad_class) : null;
      const P2 = [Y + 1, gcf]; const w2 = scope(o, f, P2);
      const rows = (await q(`SELECT st.familiya, st.name, st.otch, st.birth_day, st.birth_month, st.birth_year, s.name school, s.city, s.region, e.dest_type, e.dest_name, e.dest_note, coalesce(e.grad_class,11) gcl
        ${'FROM enrollments e JOIN schools s ON s.id=e.school_id'} JOIN students st ON st.id=e.student_id
        WHERE e.status='graduated' AND e.grad_year=$1 AND ($2::int IS NULL OR coalesce(e.grad_class,11)=$2) AND ${w2} ORDER BY gcl DESC, s.region, s.city, s.name, st.familiya`, P2)).rows;
      const sum = {}; rows.forEach(r => { const k = r.gcl + '|' + (r.dest_name || '—'); sum[k] ??= [r.gcl, DEST[r.dest_type], r.dest_name || '—', 0]; sum[k][3]++; });
      title = `Хатмкунандагон ${Y + 1}${gcf ? ` (синфи ${gcf})` : ''}`;
      sheets = [{ name: `Хатм ${Y + 1}`, rows: [['Синф', 'Фамилия', 'Ном', 'Отчество', 'Санаи таваллуд', 'Мактаб', 'Шаҳр / ноҳия', 'Вилоят', 'Ба куҷо', 'Номи муассиса', 'Ихтисос'],
        ...rows.map(r => [r.gcl, r.familiya, r.name, r.otch, dob(r), r.school, r.city, regionName(r.region), DEST[r.dest_type], r.dest_name, r.dest_note])] },
        { name: 'Ҷамъбаст', rows: [['Синф', 'Навъ', 'Муассиса', 'Шумора'], ...Object.values(sum).sort((a, b) => b[0] - a[0] || b[3] - a[3])] }];
    } else {
      const P2 = [Y]; const w2 = scope(o, f, P2);
      const rows = (await q(`SELECT st.familiya, st.name, e.school_name from_name, s.city from_city, e.to_school_name, e.left_date, e.left_class, e.left_letter, e.left_reason
        FROM enrollments e JOIN schools s ON s.id=e.school_id JOIN students st ON st.id=e.student_id
        WHERE e.status='transferred' AND e.left_date ~ '^\\d{4}-\\d{2}' AND ${yearOf}=$1 AND ${w2} ORDER BY e.left_date, st.familiya`, P2)).rows;
      title = `Интиқолҳо ${Y}-${Y + 1}`;
      sheets = [{ name: 'Интиқолҳо', rows: [['Фамилия', 'Ном', 'Аз мактаб', 'Шаҳр / ноҳия', 'Ба мактаб', 'Сана', 'Синф', 'Сабаб'],
        ...rows.map(r => [r.familiya, r.name, r.from_name, r.from_city, r.to_school_name, r.left_date, r.left_class ? `${r.left_class}${r.left_letter || ''}` : '', r.left_reason])] }];
    }
    const area = toInt(f.school) ? (await q('SELECT name FROM schools WHERE id=$1', [toInt(f.school)])).rows[0]?.name : f.district || (f.region ? regionName(f.region) : scopeLabel(o));
    await audit(req, 'export', { school: toInt(f.school), details: `${title} — ${area} (${sheets[0].rows.length - 1} сатр)` });
    const when = new Date().toLocaleString('ru-RU', { timeZone: 'Asia/Dushanbe', dateStyle: 'short', timeStyle: 'short' });
    sheets.forEach((sh, i) => Object.assign(sh, { tab: i ? '1F3A68' : 'C8A14A', title: `АРХИВ · ${title}`, subtitle: `${area} · ${sh.rows.length - 1} сатр · тартиб дод: ${o.full_name || o.login} (${LEVEL[o.level]}) · ${when}` }));
    const file = `${title} - ${area}.xlsx`.replace(/[\\/:*?"<>|]/g, ' ');
    res.set({ 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="report.xlsx"; filename*=UTF-8''${encodeURIComponent(file)}` });
    res.send(xlsx(sheets, { title }));
  }));
};
