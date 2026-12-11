// АРХИВ — асоси сервер: танзимот, пайваст ба база ва ёрдамчиҳои умумӣ (санҷиши дохилшавӣ, ҳимоя аз тахмини парол, санаҳо).
// Ҳамаи модулҳои lib/*-routes.js инҳоро аз ҳамин ҷо мегиранд.
const { Pool } = require('pg'), bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken'), path = require('path'), crypto = require('crypto');
const fs = require('fs');
const ROOT = path.join(__dirname, '..');
// .env танҳо дар компютери худ лозим аст; дар хостинг тағйирёбандаҳо дар танзимоти сервис гузошта мешаванд
if (fs.existsSync(path.join(ROOT, '.env'))) process.loadEnvFile(path.join(ROOT, '.env'));
const { buildIdentity, GEO } = require('../public/js/geo.js');

if (!process.env.DATABASE_URL) { console.error('DATABASE_URL гузошта нашудааст (суроғаи базаи PostgreSQL).'); process.exit(1); }
const PROD = process.env.NODE_ENV === 'production';
const SECRET = process.env.JWT_SECRET || (PROD ? null : 'dev-secret-change-me');
if (!SECRET) { console.error('JWT_SECRET гузошта нашудааст. Дар хостинг як сатри дарози тасодуфӣ гузоред.'); process.exit(1); }
// Базаҳои абрӣ (Neon, Supabase, ...) SSL талаб мекунанд; базаи маҳаллӣ — не
// Сатрро тоза мекунем: аз Neon баъзан бо «psql '...'» ё бо нохунак нусха гирифта мешавад
const rawDb = process.env.DATABASE_URL.trim().replace(/^psql\s+/, '').replace(/^['"]|['"]$/g, '').trim();
let dbUrl;
try { dbUrl = new URL(rawDb); if (!/^postgres(ql)?:$/.test(dbUrl.protocol)) throw 0; }
catch { console.error('DATABASE_URL нодуруст аст. Он бояд бо postgresql:// оғоз шавад, масалан: postgresql://user:parol@host/neondb?sslmode=require'); process.exit(1); }
const local = ['localhost', '127.0.0.1', '::1', '[::1]'].includes(dbUrl.hostname) || process.env.PGSSL === 'off';
['sslmode', 'channel_binding', 'sslrootcert'].forEach(k => dbUrl.searchParams.delete(k));   // SSL дар поён танзим мешавад
// connectionTimeoutMillis: агар база ҷавоб надиҳад, дархост абадан интизор намемонад (Neon пас аз хоб ~1–5 сония бедор мешавад)
// Сертификати сервери база санҷида мешавад (ҳимоя аз «одами мобайн»). Neon сертификати эътимоднок дорад.
// Агар хизматрасон сертификати худимзо дошта бошад ва пайваст нашавад: PGSSL=noverify (танҳо рамзгузорӣ, бе санҷиш).
const pool = new Pool({ connectionString: dbUrl.toString(), ssl: local ? false : { rejectUnauthorized: process.env.PGSSL !== 'noverify' }, max: 10,
  connectionTimeoutMillis: 20000, idleTimeoutMillis: 30000, keepAlive: true });
pool.on('error', e => console.error('PostgreSQL:', e.message));

const q = (t, p) => pool.query(t, p);
const bad = (m, s = 400) => Object.assign(new Error(m), { status: s });
const wrap = fn => (req, res) => Promise.resolve(fn(req, res)).catch(e => {
  // Ду дархости якхела дар як вақт (масалан, ду бор пахш кардан): база дуюмашро қабул намекунад
  if (e.code === '23505' && !e.status) Object.assign(e, { status: 409, message: 'Ин сабт аллакай ҳаст — саҳифаро нав кунед' });
  if (!e.status) console.error(e);
  if (res.headersSent) { try { res.destroy(); } catch { } return; }   // хато дар мобайни фиристодани файл
  // field — кадом майдон хато аст, left — чанд кӯшиш монд, retry — пас аз чанд сония (барои интерфейс)
  res.status(e.status || 500).json({ error: e.status ? e.message : (e.message.includes('манъ аст') ? e.message : 'Хатогии сервер'), duplicate: e.duplicate || undefined,
    field: e.status ? e.field : undefined, left: e.status ? e.left : undefined, retry: e.status ? e.retry : undefined });
});
const mask = l => l.length > 3 ? l.slice(0, 2) + '***' + l.slice(-1) : l[0] + '**';
const dupSchool = (id, row) => Object.assign(new Error(`«${id.name}» (${id.district}) аллакай дар система сабт шудааст. Логини он: ${mask(row.login)}. Бо ҳамин логин ворид шавед — ду бор сабт кардан лозим нест.`), { status: 409, duplicate: true });
const toInt = v => { const n = parseInt(v, 10); return isNaN(n) ? null : n; };
const txt = v => (String(v ?? '').trim() || null);
const str = v => (typeof v === 'string' ? v : '');
const likeQ = v => '%' + String(v).trim().toLowerCase().replace(/[\\%_]/g, '\\$&') + '%';
const idParam = v => { const n = toInt(v); if (!n || String(n) !== String(v)) throw bad('Ёфт нашуд', 404); return n; };
// Соли қабул: аз 1950 то соли таҳсили оянда (қабул пеш аз 1 сентябр)
const admYear = (v, def) => { if (v === undefined || v === null || v === '') return def; const y = toInt(v); if (!y || y < 1950 || y > acYear() + 1) throw bad(`Соли қабулро дуруст нависед (1950–${acYear() + 1})`); return y; };
const LETTERS = ['А', 'Б', 'В', 'Г', 'Д', 'Е', 'Ж', 'З'];
const DEST = ['university', 'college', 'other'];
// Хатм: 11 — мактаби миёна; 9 — таҳсилоти умумии асосӣ (баъд аз он ба коллеҷ, литсейи касбӣ ва ғ. мераванд)
function gradInfo(b) {
  const gc = toInt(b.grad_class) === 9 ? 9 : 11;
  const gy = toInt(b.grad_year); if (!gy || gy < 1950 || gy > acYear() + 1) throw bad(`Соли хатмро дуруст ворид кунед (на дертар аз ${acYear() + 1})`);
  if (!DEST.includes(b.dest_type) || !txt(b.dest_name)) throw bad('Ҷойи дохилшавиро интихоб кунед');
  if (gc === 9 && b.dest_type === 'university') throw bad('Пас аз синфи 9 ба донишгоҳ дохил намешаванд — «Коллеҷ» ё «Дигар»-ро интихоб кунед');
  return { gc, gy, dest_type: b.dest_type, dest_name: txt(b.dest_name), dest_note: txt(b.dest_note) };
}
// Санаҳо бо вақти Душанбе (ё APP_TZ), на бо вақти сервер
const TZ = process.env.APP_TZ || 'Asia/Dushanbe';
const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: TZ }).format(new Date());
const acYear = () => { const [y, m] = today().split('-').map(Number); return m >= 9 ? y : y - 1; };
// Паролҳои маъмул ва осон қабул намешаванд (тавсияи байналмилалии NIST SP 800-63B); ҳамон рӯйхат дар js/ux.js
const COMMON_PW = new Set(['12345678', '123456789', '1234567890', '87654321', '11111111', '00000000', '12341234', '11223344', '123123123', '147258369',
  'password', 'password1', 'password123', 'qwertyui', 'qwerty123', 'qwertyuiop', '1q2w3e4r', '1qaz2wsx', 'asdfghjk', 'iloveyou', 'abc12345', 'abcd1234',
  'zxcvbnm1', 'parol123', 'parol1234', 'maktab123', 'maktab1234', 'admin123', 'admin1234', 'welcome1', 'tajikistan']);
// null — парол мувофиқ аст; вагарна — сабаб (барои паёми корбар)
const weakPw = (pw, login) => {
  const l = String(pw || '').toLowerCase();
  if (COMMON_PW.has(l) || /^(.)\1+$/.test(l) || '012345678901234567890'.includes(l) || '987654321098765432109'.includes(l))
    return 'Ин парол хеле маъмул аст ва зуд тахмин мешавад — пароли дигар интихоб кунед';
  if (login && String(login).length >= 3 && l.includes(String(login).toLowerCase())) return 'Парол набояд логинро дар бар гирад';
  return null;
};
const PERSONAL = ['name', 'familiya', 'otch', 'birth_day', 'birth_month', 'birth_year', 'kharak', 'father_name', 'father_phone', 'mother_name', 'mother_phone', 'address_region', 'address_district', 'address_street'];
const LABEL = { name: 'Ном', familiya: 'Фамилия', otch: 'Отчество', birth_day: 'Рӯзи таваллуд', birth_month: 'Моҳи таваллуд', birth_year: 'Соли таваллуд', kharak: 'Характеристика', father_name: 'Номи падар', father_phone: 'Телефони падар', mother_name: 'Номи модар', mother_phone: 'Телефони модар', address_region: 'Вилояти истиқомат', address_district: 'Шаҳр/ноҳияи истиқомат', address_street: 'Суроғаи хона', photo: 'Сурат', admitted_date: 'Санаи қабул', admitted_year: 'Соли қабул', class_num: 'Синф', class_letter: 'Гурӯҳ', from_school_name: 'Аз кадом мактаб омадааст' };

async function tx(fn) {
  const c = await pool.connect();
  try { await c.query('BEGIN'); const r = await fn(c); await c.query('COMMIT'); return r; }
  catch (e) { await c.query('ROLLBACK'); throw e; } finally { c.release(); }
}
const logIt = (c, stid, school, action, details) =>
  c.query('INSERT INTO change_log(student_id,school_id,school_name,action,details) VALUES($1,$2,$3,$4,$5)', [stid, school.id, school.name, action, details || null]);

async function auth(req, res, next) {
  let s;
  try {
    const t = await session(req, 'tok');
    s = (await q('SELECT id,name,slug,status,must_change_pw,region,city,pw_changed_at,sess_reset_at FROM schools WHERE id=$1', [t.sid])).rows[0];
    if (!s) throw 0;
    // Пас аз иваз кардани парол ё «аз ҳама дастгоҳҳо баромадан» ҳамаи сессияҳои кӯҳна бекор мешаванд
    if (before(t, s.pw_changed_at) || before(t, s.sess_reset_at)) throw 0;
    delete s.pw_changed_at; delete s.sess_reset_at;
    slide(res, 'tok', t, { sid: s.id }, 'lax');   // мактаб фаъол аст — сессия дароз мешавад
  } catch { res.clearCookie('tok', { path: '/' }); return res.status(401).json({ error: 'Лутфан ворид шавед' }); }
  if (s.status === 'blocked') { res.clearCookie('tok', { path: '/' }); return res.status(401).json({ error: 'Ҳисоби мактаб аз ҷониби мақомоти маориф баста шудааст' }); }
  // Мактаби тасдиқнашуда танҳо ҳолати худро дида ва паролро иваз карда метавонад
  if (s.status !== 'approved' && !['/api/me', '/api/school/password'].includes(req.path))
    return res.status(403).json({ error: 'Мактаб ҳанӯз аз ҷониби шӯъбаи маориф тасдиқ нашудааст', pending: true });
  req.school = s; next();
}

/* ---------- Ҳимоя аз тахмини парол: 5 кӯшиши нодуруст → 15 дақиқа баста ---------- */
async function guardCheck(key) {
  const r = (await q('SELECT locked_until FROM login_guard WHERE key=$1', [key])).rows[0];
  if (r?.locked_until && new Date(r.locked_until) > new Date()) {
    const sec = Math.ceil((new Date(r.locked_until) - Date.now()) / 1000);
    throw Object.assign(bad(`Аз ҳад зиёд кӯшиши нодуруст. Пас аз ${Math.ceil(sec / 60)} дақиқа боз кӯшиш кунед.`, 429), { field: 'locked', retry: sec });
  }
}
const guardFail = key => q(`INSERT INTO login_guard(key,fails) VALUES($1,1) ON CONFLICT (key) DO UPDATE SET
    locked_until = CASE WHEN login_guard.fails + 1 >= 5 THEN now() + interval '15 minutes' ELSE login_guard.locked_until END,
    fails = CASE WHEN login_guard.fails + 1 >= 5 THEN 0 ELSE login_guard.fails + 1 END
    RETURNING fails, locked_until`, [key]);
const guardOk = key => q('DELETE FROM login_guard WHERE key=$1', [key]);
const guardClear = prefix => q('DELETE FROM login_guard WHERE key LIKE $1', [prefix.replace(/[%_\\]/g, '\\$&') + '%']);
/* ---------- Рамзи амниятӣ (6 рақам) ва санҷиши «қулфи дуюм» ---------- */
const PIN_LEN = 6, PIN_RE = /^\d{6}$/;
const PIN_COMMON = new Set(['123123', '112233', '100400', '159753', '147258', '258369', '753951', '789456', '102030', '121314', '696969', '202020', '101010', '520520', '131313', '199119', '200020']);
const weakPin = p => /^(\d)\1+$/.test(p) || '01234567890'.includes(p) || '09876543210'.includes(p) || /^(\d\d)\1\1$/.test(p) || /^(\d{3})\1$/.test(p)
  || /^(\d)\1(\d)\2(\d)\3$/.test(p) || PIN_COMMON.has(p);
// Хато бо маълумот барои интерфейс: field — кадом майдон, left — чанд кӯшиш монд, retry — пас аз чанд сония
const secErr = (msg, field, extra = {}) => Object.assign(bad(msg, extra.status || 400), { field }, extra);
// Парол ва/ё рамзро месанҷад. Ҳар хато дар калиди key ҳисоб мешавад: 5 бор → 15 дақиқа баста.
async function secCheck(key, { hash, password, needPw = true, pinHash, pin, needPin = false }) {
  await guardCheck(key);
  const okPw = !needPw || await bcrypt.compare(typeof password === 'string' ? password : '', hash || '');
  const okPin = !needPin || (!!pinHash && await bcrypt.compare(typeof pin === 'string' ? pin : '', pinHash));
  if (okPw && okPin) return guardOk(key);
  const g = (await guardFail(key)).rows[0] || {};
  if (g.locked_until && new Date(g.locked_until) > new Date())
    throw secErr('Аз ҳад зиёд кӯшиши нодуруст. Пас аз 15 дақиқа боз кӯшиш кунед.', 'locked', { status: 429, retry: Math.ceil((new Date(g.locked_until) - Date.now()) / 1000) });
  throw secErr(!okPw ? 'Пароли ҳозира нодуруст аст' : 'Рамзи амниятӣ нодуруст аст', !okPw ? 'password' : 'pin', { left: Math.max(1, 5 - (g.fails || 0)) });
}
/* ---------- Сессия (мактаб ва корманд) ----------
   Ба ҳамаи талаботи маъмули ҷаҳонӣ (OWASP ASVS, сатҳи 2): cookie-и HttpOnly танҳо то пӯшидани браузер (пас аз пӯшидан парол
   боз пурсида мешавад); 30 дақиқа бефаъолиятӣ → баромад (бо ҳар амал дароз мешавад); ҳадди аксар 12 соат аз даромад;
   «Баромадан» сессияро дар сервер низ бекор мекунад; пас аз иваз кардани парол ҳамаи сессияҳои кӯҳна бекор мешаванд. */
const IDLE_S = 35 * 60, MAX_S = 12 * 3600, nowS = () => Math.floor(Date.now() / 1000);
// t0 — оғози сессия (сония, барои 12 соат), tm — ҳамон бо миллисония (барои муқоиса бо вақти иваз кардани парол), ss — рақами сессия
function issue(res, name, claims, sameSite, { t0 = nowS(), tm = Date.now(), ss = crypto.randomBytes(12).toString('base64url') } = {}) {
  res.cookie(name, jwt.sign({ ...claims, t0, tm, ss }, SECRET, { expiresIn: IDLE_S }), { httpOnly: true, sameSite, secure: PROD, path: '/' });
}
// Сессия пеш аз иваз кардани парол оғоз шудааст? (токенҳои кӯҳна бе tm — бо дақиқии сония)
const before = (t, changedAt) => !!changedAt && (t.tm || t.t0 * 1000 + 999) < new Date(changedAt).getTime();
async function session(req, name) {   // → claims ё хато
  const t = jwt.verify(req.cookies[name] || '', SECRET); t.t0 = t.t0 || t.iat;
  if (nowS() - t.t0 > MAX_S) throw new Error('old');
  if (t.ss && (await q('SELECT 1 FROM session_revoked WHERE ss=$1', [t.ss])).rowCount) throw new Error('revoked');
  return t;
}
const slide = (res, name, t, claims, sameSite) => { if (nowS() - t.iat > 300) issue(res, name, claims, sameSite, { t0: t.t0, tm: t.tm || t.t0 * 1000, ss: t.ss }); };
async function endSession(req, res, name) {
  try {
    const t = jwt.verify(req.cookies[name] || '', SECRET);
    if (t.ss) await q('INSERT INTO session_revoked(ss, until) VALUES($1, to_timestamp($2)) ON CONFLICT DO NOTHING', [t.ss, (t.t0 || t.iat) + MAX_S]);
    await q('DELETE FROM session_revoked WHERE until < now()');
  } catch { /* токен нест ё кӯҳна — танҳо cookie тоза мешавад */ }
  res.clearCookie(name, { path: '/' });
}

// Маҳдудияти оддӣ: N амал дар як соат аз як IP
async function rateLimit(key, max) {
  const n = (await q(`INSERT INTO login_guard(key,fails,locked_until) VALUES($1,1,now()+interval '1 hour') ON CONFLICT (key) DO UPDATE SET
      fails = CASE WHEN login_guard.locked_until < now() THEN 1 ELSE login_guard.fails + 1 END,
      locked_until = CASE WHEN login_guard.locked_until < now() THEN now()+interval '1 hour' ELSE login_guard.locked_until END RETURNING fails`, [key])).rows[0].fails;
  if (n > max) throw bad('Аз ҳад зиёд кӯшиш. Пас аз як соат боз кӯшиш кунед.', 429);
}
// Қулфи умумии як логин (аз ҳамаи IP-ҳо якҷоя): 50 кӯшиши нодуруст дар як соат → то охири ҳамон соат баста.
// Қулфи 5-кӯшиша (боло) аз рӯи логин+IP аст; ин ҳад намегузорад, ки бо иваз кардани IP паролро беохир тахмин кунанд.
const FLOOD_MAX = 50;
async function floodCheck(key) {
  if ((await q('SELECT 1 FROM login_guard WHERE key=$1 AND fails >= $2 AND locked_until > now()', [key, FLOOD_MAX])).rowCount)
    throw Object.assign(bad('Аз ҳад зиёд кӯшиши нодуруст. Пас аз як соат боз кӯшиш кунед.', 429), { field: 'locked' });
}
const floodFail = key => rateLimit(key, Infinity);   // танҳо ҳисоб мекунад
// Барои логини номавҷуд низ bcrypt иҷро мешавад — аз вақти ҷавоб фаҳмидан намешавад, ки логин ҳаст ё не
const DUMMY_HASH = bcrypt.hashSync('archive-dummy-password', 10);
const setTok = (res, sid, tm) => issue(res, 'tok', { sid }, 'lax', tm ? { tm } : {});

const latest = async stid => (await q('SELECT * FROM enrollments WHERE student_id=$1 ORDER BY created_at DESC,id DESC LIMIT 1', [stid])).rows[0];
const hasAccess = async (stid, sid) => (await q('SELECT 1 FROM enrollments WHERE student_id=$1 AND school_id=$2 LIMIT 1', [stid, sid])).rowCount > 0;
const needAccess = async (req) => { const id = toInt(req.params.id); if (!id || String(id) !== String(req.params.id) || !(await hasAccess(id, req.school.id))) throw bad('Хонанда ёфт нашуд', 404); };
const okPhoto = p => p == null || p === '' || (typeof p === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(p) && p.length < 4e6);


module.exports = { PIN_LEN, PIN_RE, weakPin, secErr, secCheck, issue, session, slide, endSession, before, IDLE_S, MAX_S, weakPw, pool, q, tx, bad, wrap, mask, dupSchool, toInt, txt, str, likeQ, idParam, admYear, LETTERS, DEST, gradInfo, TZ, today, acYear, PERSONAL, LABEL, logIt, auth, guardCheck, guardFail, guardOk, guardClear, rateLimit, floodCheck, floodFail, DUMMY_HASH, setTok, latest, hasAccess, needAccess, okPhoto, PROD, SECRET, bcrypt, jwt, crypto, path, fs, GEO, buildIdentity, ROOT };
