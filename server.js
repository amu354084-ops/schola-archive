// АРХИВ — сервер. Ин файл танҳо барномаро ҷамъ мекунад; кори асосӣ дар lib/:
//   core.js            — танзимот, база, санҷиши дохилшавӣ ва ёрдамчиҳо
//   school-routes.js   — сабти ном, даромад, «Мактаби ман», сайти мактаб, хабарҳо
//   student-routes.js  — хонандагон, воридот аз Excel, хатм
//   transfer-routes.js — интиқолҳо
//   stats-routes.js    — омор ва нусхаи эҳтиётӣ
//   chat.js            — чат байни мактабҳо
//   maorif-routes.js   — панели мақомоти маориф
//   xlsx.js            — сохтани файлҳои Excel
const express = require('express');
const cookieParser = require('cookie-parser'), path = require('path'), fs = require('fs');
const c = require('./lib/core.js');
const { pool, q, bcrypt, PROD } = c;
const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
// Сарлавҳаҳои бехатарӣ: скриптҳо танҳо аз ҳамин сайт, саҳифаро дар frame-и бегона кушодан мумкин нест
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'");
  if (PROD) res.setHeader('Strict-Transport-Security', 'max-age=15552000; includeSubDomains');
  if (req.path.startsWith('/api/')) res.setHeader('Cache-Control', 'no-store');
  next();
});
// Ҷавобҳои JSON-и калон (рӯйхати хонандагон, мактабҳо) фишурда фиристода мешаванд — дар интернети мобилӣ ~10 маротиба камтар
const zlib = require('zlib');
app.use((req, res, next) => {
  if (!req.path.startsWith('/api/') || !/\bgzip\b/.test(req.headers['accept-encoding'] || '')) return next();
  const send = res.send.bind(res);
  res.send = body => {
    const type = String(res.getHeader('Content-Type') || '');
    if ((typeof body === 'string' || Buffer.isBuffer(body)) && body.length > 2048 && type.includes('json') && !res.getHeader('Content-Encoding')) {
      res.setHeader('Content-Encoding', 'gzip'); res.setHeader('Vary', 'Accept-Encoding');
      return send(zlib.gzipSync(body, { level: 6 }));
    }
    return send(body);
  };
  next();
});
// Дар сайти воқеӣ ҳама гуна дархости http:// ба https:// (рамзшуда) гузаронида мешавад
app.use((req, res, next) => PROD && !req.secure && req.path !== '/healthz' ? res.redirect(301, 'https://' + req.headers.host + req.originalUrl) : next());
// Суроғаҳои кӯтоҳ: номи файлҳо (index.html, maorif.html, school.html) дар суроға нишон дода намешавад
const CLEAN = { '/index.html': '/', '/maorif.html': '/maorif', '/school.html': '/' };
app.use((req, res, next) => CLEAN[req.path] ? res.redirect(301, CLEAN[req.path] + req.originalUrl.slice(req.path.length)) : next());
app.get('/healthz', (req, res) => pool.query('SELECT 1').then(() => res.send('ok'), () => res.status(503).send('db')));
app.use(express.json({ limit: '6mb' }));
// Матни аз ҳад дароз (ғайр аз сурат) қабул намешавад — база аз маълумоти бемаъно пур намешавад
const tooLong = (o, d = 0) => o && typeof o === 'object' && d < 3 && Object.entries(o).some(([k, v]) => typeof v === 'string' ? k !== 'photo' && v.length > 10000 : tooLong(v, d + 1));
app.use((req, res, next) => !req.path.startsWith('/api/chat/') && tooLong(req.body) ? res.status(400).json({ error: 'Матн аз ҳад дароз аст (ҳадди аксар 10 000 аломат)' }) : next());
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

// Модулҳо бо ҳамон тартиб пайваст мешаванд (тартиби роҳҳо муҳим аст)
Object.assign(c, require('./lib/school-routes.js')(app, c));
Object.assign(c, require('./lib/student-routes.js')(app, c));
require('./lib/transfer-routes.js')(app, c);
Object.assign(c, require('./lib/stats-routes.js')(app, c));

/* ---------- Панели мақомоти маориф ---------- */
/* ---------- Чат байни мактабҳо ---------- */
const chat = require('./lib/chat.js')(app, c);

require('./lib/maorif-routes.js')(app, { ...c, chatKick: chat.kick });

/* ---------- 404 ва хатогиҳо ---------- */
app.use((req, res, next) => req.path.startsWith('/api/') ? res.status(404).json({ error: 'Чунин амал нест' }) : next());
app.use((req, res) => res.status(404).type('html').send('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Ёфт нашуд</title><body style="font-family:system-ui,sans-serif;background:#0b1c38;color:#e8edf5;text-align:center;padding:80px 20px"><h1 style="color:#e8cf8e;font-weight:400">Саҳифа ёфт нашуд</h1><p><a style="color:#e8cf8e" href="/">← Ба саҳифаи асосӣ</a></p></body>'));
app.use((err, req, res, next) => {
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Маълумот ё сурат аз ҳад калон аст' });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Маълумоти нодуруст фиристода шуд' });
  console.error(err); res.status(500).json({ error: 'Хатогии сервер' });
});
process.on('unhandledRejection', e => console.error('unhandledRejection:', e));

// Ҳангоми оғоз сохтори база худкор сохта/навсозӣ мешавад (маълумот нест намешавад)
async function migrate() {
  const sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  const c = await pool.connect();
  try {
    // Ҳама дар як транзаксия: ё пурра иҷро мешавад, ё ҳеҷ чиз иваз намешавад.
    // Қулф дар сатҳи транзаксия (pg_advisory_xact_lock): бо пули пайвастҳои Neon (PgBouncer) низ дуруст кор мекунад
    // ва пас аз COMMIT/ROLLBACK худкор кушода мешавад — сервер ҳеҷ гоҳ дар оғоз «овезон» намемонад.
    await c.query('BEGIN');
    try { await c.query('SELECT pg_advisory_xact_lock(424242)'); await c.query("SET LOCAL archive.migrating = 'on'"); await c.query(sql); await c.query('COMMIT'); }
    catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e; }
  } finally { c.release(); }
  const g = (await pool.query(`SELECT count(*)::int n FROM pg_event_trigger WHERE evtname LIKE 'archive_guard%'`)).rows[0].n;
  console.log(g === 2 ? 'Ҳимояи база: пурра (DELETE, TRUNCATE, DROP)' : 'Ҳимояи база: DELETE ва TRUNCATE (барои DROP ҳуқуқи суперкорбар нест)');
}
const port = process.env.PORT || 3000;
// Аввалин ҳисоби вазорат аз тағйирёбандаҳои ADMIN_LOGIN ва ADMIN_PASSWORD сохта мешавад
async function bootstrapAdmin() {
  const login = String(process.env.ADMIN_LOGIN || '').toLowerCase().trim(), pw = process.env.ADMIN_PASSWORD || '';
  if (!login || !pw) return;
  if (!/^[a-z0-9_.-]{3,30}$/.test(login) || pw.length < 8) return console.error('ADMIN_LOGIN (3–30 ҳарфи лотинӣ) ва ADMIN_PASSWORD (ақаллан 8 аломат) нодурустанд');
  const ex = (await q('SELECT id FROM officials WHERE login=$1', [login])).rows[0];
  if (!ex) {
    await q(`INSERT INTO officials(login,password_hash,full_name,position,level,must_change_pw) VALUES($1,$2,$3,$4,'ministry',true)`,
      [login, await bcrypt.hash(pw, 10), process.env.ADMIN_NAME || 'Маъмури вазорат', 'Маъмури система']);
    console.log(`Ҳисоби вазорат сохта шуд: ${login}`);
  } else if (process.env.ADMIN_RESET_PASSWORD === '1') {
    // Пароли нав; сессияҳои кӯҳна бекор ва қулфҳои кӯшиши даромад тоза мешаванд
    await q('UPDATE officials SET password_hash=$2, active=true, must_change_pw=true, pw_changed_at=now() WHERE id=$1', [ex.id, await bcrypt.hash(pw, 10)]);
    await q('DELETE FROM login_guard WHERE key LIKE $1', [`m:${login}|%`]);
    console.log(`Пароли ҳисоби вазорат (${login}) аз нав гузошта шуд. ADMIN_RESET_PASSWORD-ро тоза кунед.`);
  }
}
migrate().then(bootstrapAdmin).then(async () => {
  // Бе ҳисоби фаъоли маориф ҳар мактаби нав худкор «тасдиқшуда» мешавад — дар сайти воқеӣ ин хатарнок аст
  if (PROD && !(await q('SELECT 1 FROM officials WHERE active LIMIT 1')).rowCount)
    console.warn('ОГОҲӢ: ҳисоби мақомоти маориф нест — мактабҳои нав бе тасдиқ қабул мешаванд. ADMIN_LOGIN ва ADMIN_PASSWORD гузоред.');
  const server = app.listen(port, () => console.log(`АРХИВ омода аст: http://localhost:${port}`));
  // Ҳангоми навсозӣ дар хостинг дархостҳои ҷорӣ ба охир мерасанд ва пайвастҳои база бехатар баста мешаванд
  const stop = () => { server.close(() => Promise.resolve().then(() => pool.end()).catch(() => {}).finally(() => process.exit(0))); setTimeout(() => process.exit(0), 8000).unref(); };
  process.on('SIGTERM', stop); process.on('SIGINT', stop);
})
  .catch(e => {
    console.error('Ба база пайваст нашуд:', e.message);
    if (/certificate|self.signed/i.test(e.message || '')) console.error('Сертификати SSL-и база санҷида нашуд. Агар ба хизматрасон боварӣ дошта бошед, PGSSL=noverify гузоред.');
    process.exit(1);
  });
