// Даромад танҳо бо пароли асосӣ (бе рамзи иловагӣ) ва қоидаҳои сессия:
// cookie то пӯшидани браузер, «Баромадан» сессияро дар сервер бекор мекунад, 30–35 дақиқа бефаъолиятӣ, ҳадди аксар 12 соат.
import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const jwt = require('jsonwebtoken'); const SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';
const B = 'http://localhost:3123'; let f = 0; const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) f++; };
const ag = ip => {
  const ck = {};
  const fn = async (m, u, b) => {
    const r = await fetch(B + u, { method: m, headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': ip, Cookie: Object.entries(ck).map(([k, v]) => k + '=' + v).join('; ') }, body: b ? JSON.stringify(b) : undefined });
    fn.raw = r.headers.getSetCookie?.() || [];
    fn.raw.forEach(s => { const [kv] = s.split(';'); const i = kv.indexOf('='), k = kv.slice(0, i), v = kv.slice(i + 1); if (!v || /Expires=Thu, 01 Jan 1970/i.test(s)) delete ck[k]; else ck[k] = v; });
    let j; try { j = await r.json(); } catch { j = {}; } return { s: r.status, j };
  };
  fn.ck = ck; fn.raw = []; return fn;
};
const psql = sql => require('child_process').execSync(`psql -X -q -At -d ${process.env.TEST_DB || 'schola_archive'} -c "${sql}"`, { stdio: 'pipe' }).toString().trim();
const now = () => Math.floor(Date.now() / 1000), cookieOf = (A, n) => A.raw.find(s => s.startsWith(n + '=')) || '';
let r;

// ---------- Корманд: логин + парол → панел (рамзи иловагӣ нест) ----------
const M = ag('10.13.0.1');
r = await M('POST', '/api/m/login', { login: 'vazorat', password: 'Dushanbe-2027!' });
ok(r.s === 200 && r.j.ok && !r.j.step && !!M.ck.mtok, 'official: login + main password → straight into the panel (no extra code)');
const mc = cookieOf(M, 'mtok');
ok(/HttpOnly/i.test(mc) && /SameSite=Strict/i.test(mc) && !/Max-Age|Expires/i.test(mc), 'panel cookie: HttpOnly, SameSite=Strict, lives only until the browser is closed');
r = await M('GET', '/api/m/me'); ok(r.s === 200 && !('needs_pin' in r.j) && !('pin_hash' in r.j), 'me: no PIN fields');
r = await M('POST', '/api/m/login/pin', { pin: '123456' }); ok(r.s === 404, 'no PIN-at-login endpoint exists');
r = await M('PUT', '/api/m/pin', { pin: '528164' }); ok(r.s === 404, 'no official PIN endpoint exists');
r = await M('POST', '/api/m/login', { login: 'vazorat', password: 'wrong-pass-1' }); ok(r.s === 401, 'wrong password → refused');
r = await M('POST', '/api/m/login', { login: 'vazorat', password: '' }); ok(r.s === 400 || r.s === 401, 'empty password → refused');

// ---------- Корманди нав: танҳо пароли муваққатӣ → пароли худ ----------
r = await M('POST', '/api/m/officials', { level: 'district', region: 'khatlon', district: 'ноҳияи Ёвон', full_name: 'Санҷиш Ёвон', login: 'two.yovon' });
ok(r.s === 200 && r.j.password, 'ministry creates the Yovon district account');
const D = ag('10.13.0.5');
r = await D('POST', '/api/m/login', { login: 'two.yovon', password: r.j.password }); ok(r.s === 200 && !r.j.step, 'new official: login with the temporary password only');
r = await D('GET', '/api/m/overview'); ok(r.s === 403 && r.j.must_change_pw, 'must set an own password first');
r = await D('PUT', '/api/m/password', { old_password: 'xxxxxxxx', new_password: 'Yovon-Pilot-26' }); ok(r.s === 400, 'wrong temporary password refused');
const tmpRow = await M('GET', '/api/m/officials'); const did = tmpRow.j.find(x => x.login === 'two.yovon').id;
r = await M('POST', `/api/m/officials/${did}/reset-password`); const tmp2 = r.j.password;
r = await D('GET', '/api/m/me'); ok(r.s === 401, 'superior gives a new password → the official\'s open session is closed');
r = await D('POST', '/api/m/login', { login: 'two.yovon', password: tmp2 }); ok(r.s === 200, 'login with the new temporary password');
r = await D('PUT', '/api/m/password', { old_password: tmp2, new_password: 'Yovon-Pilot-26' }); ok(r.s === 200, 'own password set');
r = await D('GET', '/api/m/overview'); ok(r.s === 200, 'district panel works (no PIN needed)');
await D('POST', '/api/m/logout'); ok(!D.ck.mtok, 'logout removes the cookie');
r = await D('GET', '/api/m/me'); ok(r.s === 401, 'after logout the main password is needed again');
r = await D('POST', '/api/m/login', { login: 'two.yovon', password: 'Yovon-Pilot-26' }); ok(r.s === 200 && !r.j.step, 'login again: only the main password');

// ---------- «Баромадан» сессияро дар сервер бекор мекунад ----------
const stolen = D.ck.mtok; await D('POST', '/api/m/logout');
const T = ag('10.13.0.6'); T.ck.mtok = stolen; r = await T('GET', '/api/m/me'); ok(r.s === 401, 'a copied panel cookie stops working after logout (revoked on the server)');
ok(+psql(`select count(*) from session_revoked`) >= 1, 'revoked session recorded');
psql(`insert into session_revoked(ss,until) values ('old-test-ss', now() - interval '1 hour')`);
await M('POST', '/api/m/logout'); ok(psql(`select count(*) from session_revoked where ss='old-test-ss'`) === '0', 'expired revocation rows are cleaned automatically');

// ---------- Мактаб: танҳо парол, ҳатто агар рамзи амниятӣ дошта бошад ----------
const S = ag('10.13.1.1');
r = await S('POST', '/api/register', { region: 'khatlon', district: 'ноҳияи Ёвон', kind: 'school', number: '81', director_name: 'Ёвонов С.', login: 'yovon81', password: 'Yovon-School-81' });
const sc = cookieOf(S, 'tok'); ok(/HttpOnly/i.test(sc) && /SameSite=Lax/i.test(sc) && !/Max-Age|Expires/i.test(sc), 'school cookie: HttpOnly, lives only until the browser is closed');
const sid = (await S('GET', '/api/me')).j.id;
const M2 = ag('10.13.0.2'); await M2('POST', '/api/m/login', { login: 'vazorat', password: 'Dushanbe-2027!' });
r = await M2('POST', `/api/m/schools/${sid}/approve`); ok(r.s === 200, 'Yovon school approved');
r = await S('PUT', '/api/school/pin', { password: 'Yovon-School-81', pin: '384615' }); ok(r.s === 200, 'school sets its security PIN (for password changes)');
await S('POST', '/api/logout'); r = await S('GET', '/api/me'); ok(r.s === 401, 'school logout → password needed again');
r = await S('POST', '/api/login', { login: 'yovon81', password: 'Yovon-School-81' });
ok(r.s === 200 && r.j.ok && !r.j.step && !!S.ck.tok, 'school with a PIN still logs in with the main password only');
r = await S('POST', '/api/login/pin', { pin: '384615' }); ok(r.s === 404, 'no PIN-at-login endpoint for schools');
r = await S('PUT', '/api/school/password', { old_password: 'Yovon-School-81', new_password: 'Yovon-School-82' }); ok(r.s === 400 && r.j.field === 'pin_required', '… but changing the password still needs the PIN');
const S2 = ag('10.13.1.2'); await S2('POST', '/api/login', { login: 'yovon81', password: 'Yovon-School-81' });
r = await S('PUT', '/api/school/password', { old_password: 'Yovon-School-81', new_password: 'Yovon-School-82', pin: '384615' }); ok(r.s === 200, 'password changed with PIN');
r = await S2('GET', '/api/me'); ok(r.s === 401, 'password change closes the school\'s other sessions');
r = await S('GET', '/api/me'); ok(r.s === 200, '… and keeps the current one');
const sstolen = S.ck.tok; await S('POST', '/api/logout');
const Q = ag('10.13.1.3'); Q.ck.tok = sstolen; r = await Q('GET', '/api/me'); ok(r.s === 401, 'a copied school cookie stops working after logout');

// ---------- Бефаъолиятӣ ва ҳадди 12 соат ----------
const vid = +psql(`select id from officials where login='vazorat'`);
const I = ag('10.13.2.1');
I.ck.mtok = jwt.sign({ oid: vid, t0: now() - 13 * 3600, ss: 'x1' }, SECRET, { expiresIn: 2100 }); r = await I('GET', '/api/m/me'); ok(r.s === 401, 'session older than 12 hours → password again');
I.ck.mtok = jwt.sign({ oid: vid, t0: now() - 5, ss: 'x2', iat: now() - 36 * 60 }, SECRET, { expiresIn: 2100 }); r = await I('GET', '/api/m/me'); ok(r.s === 401, '35 minutes without activity → password again');
I.ck.mtok = jwt.sign({ oid: vid, iat: now() - 13 * 3600 }, SECRET, { expiresIn: '30d' }); r = await I('GET', '/api/m/me'); ok(r.s === 401, 'old-style long token (from before the update) is refused after 12 hours');
const t0 = now() - 5; I.ck.mtok = jwt.sign({ oid: vid, t0, ss: 'x3', iat: now() - 400 }, SECRET, { expiresIn: 2100 });
r = await I('GET', '/api/m/me'); const nt = jwt.decode(I.ck.mtok || '');
ok(r.s === 200 && nt && nt.t0 === t0 && nt.ss === 'x3' && nt.iat >= now() - 5 && nt.exp - nt.iat === 2100, 'activity extends the session (same session, new 35-minute window)');
const sidn = +psql(`select id from schools where login='yovon81'`), J = ag('10.13.2.2');
J.ck.tok = jwt.sign({ sid: sidn, t0: now() - 13 * 3600, ss: 'y1' }, SECRET, { expiresIn: 2100 }); r = await J('GET', '/api/me'); ok(r.s === 401, 'school session older than 12 hours → password again');
J.ck.tok = jwt.sign({ sid: sidn, iat: now() - 36 * 60, t0: now() - 5, ss: 'y2' }, SECRET, { expiresIn: 2100 }); r = await J('GET', '/api/me'); ok(r.s === 401, 'school: 35 minutes idle → password again');

// ---------- Таърих калидҳоро нигоҳ намедорад ----------
ok(+psql(`select count(*) from history where tbl in ('officials','schools')`) > 0, 'officials/schools history is kept');
ok(psql(`select count(*) from history where old_row ? 'password_hash' or old_row ? 'pin_hash'`) === '0', 'no password or PIN hash is ever copied into the history');

console.log(f ? `FAILED: ${f}` : 'ALL PASSED'); process.exit(f ? 1 : 0);
