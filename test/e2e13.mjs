// Барқарор кардани ҳисоби вазорат аз хостинг: ADMIN_RESET_PASSWORD=1 пароли нав мегузорад, сессияҳои кӯҳна бекор мешаванд
import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const B = 'http://localhost:3123'; let f = 0; const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) f++; };
const ck = {}; const A = async (m, u, b) => { const r = await fetch(B + u, { method: m, headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '10.14.0.1', Cookie: Object.entries(ck).map(([k, v]) => k + '=' + v).join('; ') }, body: b ? JSON.stringify(b) : undefined });
  (r.headers.getSetCookie?.() || []).forEach(s => { const [kv] = s.split(';'); const i = kv.indexOf('='); ck[kv.slice(0, i)] = kv.slice(i + 1); }); let j; try { j = await r.json(); } catch { j = {}; } return { s: r.status, j }; };
const psql = sql => require('child_process').execSync(`psql -X -q -At -d ${process.env.TEST_DB || 'schola_archive'} -c "${sql}"`, { stdio: 'pipe' }).toString().trim();
ok(psql(`select must_change_pw from officials where login='vazorat'`) === 't', 'ADMIN_RESET_PASSWORD: ministry must set a new password');
let r = await A('POST', '/api/m/login', { login: 'vazorat', password: 'Dushanbe-2027!' }); ok(r.s === 401, 'old password no longer works');
r = await A('POST', '/api/m/login', { login: 'vazorat', password: 'Reset-Admin-2026' }); ok(r.s === 200 && r.j.ok && !r.j.step, 'new password works (only the main password)');
r = await A('GET', '/api/m/me'); ok(r.j.must_change_pw === true, 'must change the password');
r = await A('PUT', '/api/m/password', { old_password: 'Reset-Admin-2026', new_password: 'Dushanbe-Back-27' }); ok(r.s === 200, 'password changed');
r = await A('GET', '/api/m/overview'); ok(r.s === 200, 'ministry panel works again');
console.log(f ? `FAILED: ${f}` : 'ALL PASSED'); process.exit(f ? 1 : 0);
