// Мактаб: сабти ном, даромад, маълумоти мактаб, парол, рӯйхати мактабҳо, сайти оммавӣ ва хабарҳо.
module.exports = function (app, c) {
  const { weakPw, PIN_LEN, PIN_RE, weakPin, secErr, secCheck, endSession } = c;
  const { q, tx, bad, wrap, dupSchool, toInt, txt, str, idParam, today, acYear, auth, guardCheck, guardFail, guardOk, rateLimit, floodCheck, floodFail, DUMMY_HASH, setTok, bcrypt, path, buildIdentity, ROOT } = c;

/* ---------- Мактаб: сабти ном ва даромад ---------- */
app.post('/api/register', wrap(async (req, res) => {
  // Шӯъба метавонад аз як компютер бисёр мактаб сабт кунад, бинобар ин ҳад калон аст: 200 дархост дар як соат аз як IP.
  // Ин ҳад танҳо барномаҳои спамро бозмедорад (ҳазорҳо мактаби қалбакӣ → база пур мешавад).
  // Ҳимояи дуюм: агар мақомоти маориф дар система бошад, мактаби нав то тасдиқ «дар интизор» мемонад.
  await rateLimit('reg:' + (req.ip || ''), 200);
  const { director_name } = req.body, login = str(req.body.login), password = str(req.body.password);
  const id = buildIdentity(req.body);                       // вилоят + шаҳр/ноҳия + намуд + рақам
  if (!txt(director_name)) throw bad('Номи директорро нависед');
  if (!/^[a-z0-9_-]{3,30}$/i.test(login || '')) throw bad('Логин: 3–30 ҳарфи лотинӣ, рақам, _ ё -');
  if ((password || '').length < 8) throw bad('Парол бояд ақаллан 8 аломат бошад');
  const wk = weakPw(password, login); if (wk) throw bad(wk);
  const slug = login.toLowerCase();
  const dup = (await q('SELECT login FROM schools WHERE city=$1 AND name_key=$2', [id.district, id.name_key])).rows[0];
  if (dup) throw dupSchool(id, dup);                         // мактаб аллакай сабт шудааст
  if ((await q('SELECT 1 FROM schools WHERE login=$1', [slug])).rowCount) throw bad('Ин логин банд аст');
  // Агар мақомоти маориф дар система бошад, мактаби нав то тасдиқ «дар интизор» мемонад
  const status = (await q('SELECT 1 FROM officials WHERE active LIMIT 1')).rowCount ? 'pending' : 'approved';
  let row;
  try {
    row = (await q('INSERT INTO schools(slug,login,password_hash,name,region,city,kind,number,name_key,director_name,status) VALUES($1,$1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id',
      [slug, await bcrypt.hash(password, 10), id.name, id.region, id.district, id.kind, id.number, id.name_key, txt(director_name), status])).rows[0];
  } catch (e) { if (e.code === '23505') throw bad('Ин мактаб ё логин аллакай сабт шудааст'); throw e; }
  setTok(res, row.id); res.json({ ok: true });
}));
app.post('/api/login', wrap(async (req, res) => {
  const login = String(req.body.login || '').toLowerCase().trim(), key = `s:${login}|${req.ip || ''}`;
  const all = `s:${login}|*`;                                // ҳисоби умумии ин логин аз ҳамаи IP-ҳо
  await guardCheck(key); await floodCheck(all);
  const s = (await q('SELECT id,password_hash,status FROM schools WHERE login=$1', [login])).rows[0];
  const okPw = await bcrypt.compare(str(req.body.password), s ? s.password_hash : DUMMY_HASH);
  if (!s || !okPw) { await guardFail(key); await floodFail(all); throw bad('Логин ё парол нодуруст аст', 401); }
  await guardOk(key);
  if (s.status === 'blocked') throw bad('Ҳисоби мактаб аз ҷониби мақомоти маориф баста шудааст. Ба шӯъбаи маорифи худ муроҷиат кунед.', 403);
  await logLogin(s.id, req);
  setTok(res, s.id); res.json({ ok: true });
}));
// Таърихи даромадҳо: танҳо 50 сатри охирини ҳар мактаб нигоҳ дошта мешавад
async function logLogin(sid, req) {
  await q('INSERT INTO login_history(school_id,ip,agent) VALUES($1,$2,$3)', [sid, req.ip || null, String(req.headers['user-agent'] || '').slice(0, 300) || null]);
  await q('DELETE FROM login_history WHERE school_id=$1 AND id < (SELECT min(id) FROM (SELECT id FROM login_history WHERE school_id=$1 ORDER BY id DESC LIMIT 50) x)', [sid]);
}
app.get('/api/school/logins', auth, wrap(async (req, res) =>
  res.json((await q('SELECT at, ip, agent FROM login_history WHERE school_id=$1 ORDER BY id DESC LIMIT 20', [req.school.id])).rows)));
// Аз ҳама дастгоҳҳо баромадан: ҳамаи сессияҳо бекор мешаванд, ба ҷуз ҳамин дастгоҳ (он сессияи нав мегирад)
app.post('/api/school/logout-all', auth, wrap(async (req, res) => {
  const at = (await q('UPDATE schools SET sess_reset_at=now() WHERE id=$1 RETURNING sess_reset_at', [req.school.id])).rows[0].sess_reset_at;
  setTok(res, req.school.id, new Date(at).getTime() + 1);
  res.json({ ok: true });
}));
app.post('/api/logout', wrap(async (req, res) => { await endSession(req, res, 'tok'); res.json({ ok: true }); }));
app.get('/api/me', auth, (req, res) => res.json({ ...req.school, year: acYear(), today: today() }));
app.get('/maorif', (req, res) => res.sendFile(path.join(ROOT, 'public', 'maorif.html')));

/* ---------- Маълумоти мактаб (танҳо соҳиби аккаунт = директор) ---------- */
// Вақте мақомоти маориф дар система ҳаст, ном, рақам ва ҷойгиршавии мактабро танҳо онҳо иваз мекунанд
const identityLocked = async () => (await q('SELECT 1 FROM officials WHERE active LIMIT 1')).rowCount > 0;
app.get('/api/school', auth, wrap(async (req, res) =>
  res.json({ ...(await q('SELECT slug,name,region,city,kind,number,address,phone,email,director_name,about,pin_hash IS NOT NULL has_pin,pin_set_at,pw_changed_at FROM schools WHERE id=$1', [req.school.id])).rows[0], identity_locked: await identityLocked() })));
app.put('/api/school', auth, wrap(async (req, res) => {
  const b = req.body, id = buildIdentity(b);
  const cur = (await q('SELECT name,region,city,name_key FROM schools WHERE id=$1', [req.school.id])).rows[0];
  if ((cur.name_key !== id.name_key || cur.city !== id.district || cur.region !== id.region) && await identityLocked())
    throw bad('Ном, рақам ва ҷойгиршавии мактабро танҳо шӯъбаи маориф иваз карда метавонад. Ба шӯъбаи маорифи худ муроҷиат кунед.', 403);
  const dup = (await q('SELECT login FROM schools WHERE city=$1 AND name_key=$2 AND id<>$3', [id.district, id.name_key, req.school.id])).rows[0];
  if (dup) throw dupSchool(id, dup);
  await tx(async c => {
    await c.query('UPDATE schools SET name=$2,region=$3,city=$4,kind=$5,number=$6,name_key=$7,address=$8,phone=$9,email=$10,director_name=$11,about=$12 WHERE id=$1',
      [req.school.id, id.name, id.region, id.district, id.kind, id.number, id.name_key, txt(b.address), txt(b.phone), txt(b.email), txt(b.director_name), txt(b.about)]);
    if (cur.name !== id.name) {   // номи нав дар ҳамаи сабтҳое, ки ба ин мактаб ишора мекунанд
      await c.query('UPDATE enrollments SET school_name=$2 WHERE school_id=$1 AND school_name IS DISTINCT FROM $2', [req.school.id, id.name]);
      await c.query('UPDATE enrollments SET from_school_name=$2 WHERE from_school_id=$1 AND from_school_name IS DISTINCT FROM $2', [req.school.id, id.name]);
      await c.query('UPDATE enrollments SET to_school_name=$2 WHERE to_school_id=$1 AND to_school_name IS DISTINCT FROM $2', [req.school.id, id.name]);
    }
  });
  res.json({ ok: true });
}));
// Амнияти ҳисоби мактаб. Пароли мактаб бо пароли ҳозира + рамзи амниятии 6-рақама (агар гузошта шуда бошад) иваз мешавад.
// Кӯшишҳои нодуруст (парол ё рамз) якҷоя ҳисоб мешаванд: 5 бор хато → 15 дақиқа баста. Ҷавоби хато майдонро (field)
// ва шумораи кӯшишҳои боқимондаро (left) мегӯяд, то интерфейс онро возеҳ нишон диҳад.
const checkSecret = (req, row, { password, pin, needPw = true, needPin = false }) =>
  secCheck(`sec:${req.school.id}`, { hash: row.password_hash, password, needPw, pinHash: row.pin_hash, pin, needPin });
const pinOf = v => str(v).trim();
app.put('/api/school/password', auth, wrap(async (req, res) => {
  const old_password = str(req.body.old_password), new_password = str(req.body.new_password), pin = pinOf(req.body.pin);
  // Аввал қоидаҳои пароли нав (кӯшиш сарф намешавад), баъд парол ва рамз
  if ((new_password || '').length < 8) throw secErr('Пароли нав бояд ақаллан 8 аломат бошад', 'new_password');
  if (new_password === old_password) throw secErr('Пароли нав бояд аз пароли кӯҳна фарқ кунад', 'new_password');
  const wk = weakPw(new_password, req.school.slug); if (wk) throw secErr(wk, 'new_password');
  const row = (await q('SELECT password_hash, pin_hash FROM schools WHERE id=$1', [req.school.id])).rows[0];
  if (row.pin_hash && !pin) throw secErr('Рамзи амниятиро ворид кунед', 'pin_required');
  await checkSecret(req, row, { password: old_password, pin, needPin: !!row.pin_hash });
  const ch = (await q('UPDATE schools SET password_hash=$2, must_change_pw=false, pw_changed_at=now() WHERE id=$1 RETURNING pw_changed_at', [req.school.id, await bcrypt.hash(new_password, 10)])).rows[0];
  setTok(res, req.school.id, new Date(ch.pw_changed_at).getTime() + 1);   // сессияи ҳозира боқӣ мемонад, дигарҳо бекор мешаванд
  res.json({ ok: true });
}));
// Санҷиши зуди рамз (масалан, пеш аз иваз кардани он): кӯшиши нодуруст ҳисоб мешавад
app.post('/api/school/pin/check', auth, wrap(async (req, res) => {
  const row = (await q('SELECT password_hash, pin_hash FROM schools WHERE id=$1', [req.school.id])).rows[0];
  if (!row.pin_hash) throw secErr('Рамзи амниятӣ гузошта нашудааст', 'no_pin');
  await checkSecret(req, row, { pin: pinOf(req.body.pin), needPw: false, needPin: true });
  res.json({ ok: true });
}));
// Гузоштан: пароли ҳозира лозим аст. Иваз кардан: рамзи ҳозира кифоя аст (мисли телефон).
app.put('/api/school/pin', auth, wrap(async (req, res) => {
  const pin = pinOf(req.body.pin), old_pin = pinOf(req.body.old_pin);
  if (!PIN_RE.test(pin)) throw secErr(`Рамз бояд аз ${PIN_LEN} рақам иборат бошад`, 'new_pin');
  if (weakPin(pin)) throw secErr('Ин рамз хеле осон аст (123456, 111111, 121212 ва ғ.) — рамзи дигар интихоб кунед', 'new_pin');
  const row = (await q('SELECT password_hash, pin_hash FROM schools WHERE id=$1', [req.school.id])).rows[0];
  if (row.pin_hash) {
    if (!old_pin) throw secErr('Рамзи ҳозираро ворид кунед', 'pin_required');
    await checkSecret(req, row, { pin: old_pin, needPw: false, needPin: true });
    if (pin === old_pin) throw secErr('Рамзи нав бояд аз рамзи ҳозира фарқ кунад', 'new_pin');
  } else await checkSecret(req, row, { password: str(req.body.password) });
  await q('UPDATE schools SET pin_hash=$2, pin_set_at=now() WHERE id=$1', [req.school.id, await bcrypt.hash(pin, 10)]);
  res.json({ ok: true });
}));
app.get('/api/schools', auth, wrap(async (req, res) =>
  res.json((await q(`SELECT s.id,s.name,s.region,s.city,s.slug,s.director_name,(s.id=$1) AS mine,
      -- Шумораи хонандагон танҳо барои мактаби худ; мактабҳои дигар онро намебинанд
      CASE WHEN s.id=$1 THEN (SELECT count(*) FROM (SELECT DISTINCT ON (e.student_id) e.status FROM enrollments e WHERE e.school_id=s.id
        ORDER BY e.student_id,e.created_at DESC,e.id DESC) z WHERE z.status='active')::int END AS active_count
    FROM schools s WHERE ($2 OR s.id<>$1) AND (s.id=$1 OR s.status='approved') ORDER BY s.region NULLS LAST,s.city NULLS LAST,s.name`, [req.school.id, req.query.all === '1'])).rows)));
app.get('/api/public/school/:slug', wrap(async (req, res) => {
  const { rows } = await q(`SELECT name,region,city,address,phone,email,director_name,about,created_at
    FROM schools WHERE slug=$1 AND status='approved'`, [req.params.slug.toLowerCase()]);
  if (!rows[0]) throw bad('Мактаб ёфт нашуд', 404); res.json(rows[0]);
}));
app.get('/s/:slug', (req, res) => res.sendFile(path.join(ROOT, 'public', 'school.html')));

/* ---------- Хабарҳо ва маҷлисҳои мактаб (дар сайти оммавӣ) ---------- */
const NEWS_COLS = 'id,kind,title,body,event_date,event_time,place,created_at,updated_at';
function newsInput(b) {
  const kind = b.kind === 'meeting' ? 'meeting' : 'news';
  const title = txt(b.title); if (!title) throw bad('Сарлавҳаро нависед');
  if (title.length > 200) throw bad('Сарлавҳа аз ҳад дароз аст (то 200 аломат)');
  const body = txt(b.body); if (body && body.length > 5000) throw bad('Матн аз ҳад дароз аст (то 5000 аломат)');
  let event_date = null, event_time = null, place = null;
  if (kind === 'meeting') {
    event_date = txt(b.event_date); event_time = txt(b.event_time); place = txt(b.place);
    const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(event_date || '');
    if (!d || +d[2] < 1 || +d[2] > 12 || +d[3] < 1 || +d[3] > 31 || +d[1] < 2000 || +d[1] > 2100) throw bad('Санаи маҷлисро интихоб кунед');
    if (event_time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(event_time)) throw bad('Вақтро дуруст нависед, масалан 14:30');
    if (place && place.length > 200) throw bad('Ҷойи маҷлис аз ҳад дароз аст (то 200 аломат)');
  } else if (!body) throw bad('Матни хабарро нависед');
  return [kind, title, body, event_date, event_time, place];
}
app.get('/api/news', auth, wrap(async (req, res) =>
  res.json((await q(`SELECT ${NEWS_COLS},hidden FROM news WHERE school_id=$1 ORDER BY id DESC LIMIT 500`, [req.school.id])).rows)));
app.post('/api/news', auth, wrap(async (req, res) => {
  const v = newsInput(req.body);
  res.json({ id: (await q('INSERT INTO news(school_id,kind,title,body,event_date,event_time,place) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id', [req.school.id, ...v])).rows[0].id });
}));
app.put('/api/news/:id', auth, wrap(async (req, res) => {
  const v = newsInput(req.body);
  const r = await q('UPDATE news SET kind=$3,title=$4,body=$5,event_date=$6,event_time=$7,place=$8,updated_at=now() WHERE id=$1 AND school_id=$2', [idParam(req.params.id), req.school.id, ...v]);
  if (!r.rowCount) throw bad('Хабар ёфт нашуд', 404);
  res.json({ ok: true });
}));
// «Нест кардан» нест: хабар пинҳон мешавад ва ҳар вақт боз нишон дода мешавад
app.post('/api/news/:id/:act', auth, wrap(async (req, res) => {
  if (!['hide', 'show'].includes(req.params.act)) throw bad('Чунин амал нест', 404);
  const r = await q('UPDATE news SET hidden=$3 WHERE id=$1 AND school_id=$2', [idParam(req.params.id), req.school.id, req.params.act === 'hide']);
  if (!r.rowCount) throw bad('Хабар ёфт нашуд', 404);
  res.json({ ok: true });
}));
// Барои сайти мактаб: маҷлисҳои наздик (аз имрӯз) дар боло, баъд хабарҳо ва маҷлисҳои гузашта (20-тоӣ, «боз»)
app.get('/api/public/school/:slug/news', wrap(async (req, res) => {
  const s = (await q(`SELECT id FROM schools WHERE slug=$1 AND status='approved'`, [String(req.params.slug).toLowerCase()])).rows[0];
  if (!s) throw bad('Мактаб ёфт нашуд', 404);
  const t = today(), before = toInt(req.query.before);
  const upcoming = before ? [] : (await q(`SELECT ${NEWS_COLS} FROM news WHERE school_id=$1 AND NOT hidden AND kind='meeting' AND event_date >= $2
    ORDER BY event_date, event_time NULLS FIRST, id LIMIT 20`, [s.id, t])).rows;
  const items = (await q(`SELECT ${NEWS_COLS} FROM news WHERE school_id=$1 AND NOT hidden AND NOT (kind='meeting' AND event_date >= $2)
      AND ($3::int IS NULL OR id < $3) ORDER BY id DESC LIMIT 21`, [s.id, t, before])).rows;
  res.json({ today: t, upcoming, items: items.slice(0, 20), more: items.length > 20 });
}));


  return { NEWS_COLS };
};
