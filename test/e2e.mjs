const B = 'http://localhost:' + (process.env.P || 3123);
const AY=(()=>{const d=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Dushanbe'}).format(new Date());const [y,m]=d.split('-').map(Number);return m>=9?y:y-1})(); // соли таҳсили ҷорӣ
let fails = 0; const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) fails++; };
function agent() { let ck = ''; return async (method, url, body) => {
  const r = await fetch(B + url, { method, headers: { 'Content-Type': 'application/json', Cookie: ck }, body: body ? JSON.stringify(body) : undefined });
  const sc = r.headers.get('set-cookie'); if (sc) ck = sc.split(';')[0];
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t; } return { s: r.status, j }; }; }
const A = agent(), Bs = agent(), C = agent();
const stage = process.argv[2];
if (stage === '1') {
  let r = await A('POST', '/api/register', { region: 'sughd', district: 'шаҳри Хуҷанд', kind: 'school', number: '2', director_name: 'Раҳимов', login: 'demo2', password: 'Maktab-7391' });
  ok(r.s === 200, 'A register ' + JSON.stringify(r.j));
  r = await C('POST', '/api/register', { region: 'sughd', district: 'шаҳри Хуҷанд', kind: 'school', number: '2', director_name: 'X', login: 'other2', password: 'Maktab-7391' });
  ok(r.s === 409 && r.j.duplicate && /de\*\*\*2/.test(r.j.error), 'duplicate school blocked: ' + r.j.error);
  r = await C('POST', '/api/register', { region: 'sughd', district: 'шаҳри Хуҷанд', kind: 'school', number: '2', director_name: 'X', login: 'demo2', password: 'Maktab-7391' });
  ok(r.s === 409, 'dup school w/ same login also blocked');
  r = await Bs('POST', '/api/register', { region: 'sughd', district: 'шаҳри Хуҷанд', kind: 'school', number: '5', director_name: 'Саидов', login: 'demo5', password: 'Maktab-7391' });
  ok(r.s === 200, 'B register');
  r = await C('POST', '/api/register', { region: 'sughd', district: 'шаҳри Истаравшан', kind: 'school', number: '2', director_name: 'Y', login: 'ist2', password: 'Maktab-7391' });
  ok(r.s === 200, 'same number in other district allowed');
  r = await C('POST', '/api/register', { region: 'sughd', district: 'Нью-Йорк', kind: 'school', number: '2', director_name: 'Y', login: 'ny2', password: 'Maktab-7391' });
  ok(r.s === 400, 'invalid district rejected: ' + r.j.error);
  r = await A('GET', '/api/me'); ok(r.j.name === 'Мактаби №2', 'me: ' + r.j.name);
  // student
  r = await A('POST', '/api/students', { name: 'Аҳмад', familiya: 'Раҳимов', birth_day: 5, birth_month: 3, birth_year: 2014, class_num: 4, class_letter: 'Б', admitted_year: AY, admitted_date: '1 сентябр', photo: 'data:image/png;base64,iVBORw0KGgo=' });
  ok(r.s === 200 && r.j.id, 'add student'); const sid = r.j.id;
  r = await A('POST', '/api/students', { name: 'Зарина', familiya: 'Шарипова', class_num: 11, class_letter: 'З', admitted_year: AY }); const s2 = r.j.id; ok(r.s === 200, 'add student class 11 letter З');
  r = await A('POST', '/api/students', { name: 'X', familiya: 'Y', class_num: 3, class_letter: 'И' }); ok(r.s === 200, 'invalid letter coerced to null');
  r = await A('GET', '/api/students'); ok(r.j.length === 3, 'list 3 students');
  r = await A('GET', '/api/students?q=раҳ'); ok(r.j.length === 1 && r.j[0].familiya === 'Раҳимов', 'search works (case-insensitive cyrillic)');
  r = await A('GET', `/api/students/${sid}/photo`); ok(r.s === 200, 'photo served');
  r = await A('PUT', `/api/students/${sid}`, { name: 'Аҳмад', familiya: 'Раҳимов', otch: 'Каримович', birth_day: 5, birth_month: 3, birth_year: 2014, enrollment: { class_num: 4, class_letter: 'А', admitted_year: AY } });
  ok(r.s === 200, 'edit student');
  r = await A('GET', `/api/students/${sid}`); ok(r.j.log.some(l => /Отчество/.test(l.details || '') && /Гурӯҳ/.test(l.details)), 'change log records diffs'); ok(r.j.mine === true, 'mine flag');
  // transfer
  r = await A('GET', '/api/schools'); const bId = r.j.find(x => x.name === 'Мактаби №5').id; ok(r.j.length === 2 && !r.j.some(x => x.name === 'Мактаби №2' && x.city === 'шаҳри Хуҷанд'), 'schools list excludes self, shows all others (' + r.j.length + ')');
  r = await A('GET', '/api/schools?all=1'); ok(r.j.length === 3 && r.j.some(x => x.mine), 'schools ?all=1 includes self');
  r = await A('POST', `/api/students/${sid}/transfer`, { to_school_id: bId, reason: 'Кӯчидан' }); ok(r.s === 200, 'transfer request');
  r = await A('POST', `/api/students/${sid}/transfer`, { to_school_id: bId, reason: 'Кӯчидан' }); ok(r.s === 400, 'double request blocked');
  r = await Bs('GET', '/api/transfers'); ok(r.j.incoming.length === 1, 'B sees incoming'); const tid = r.j.incoming[0].id;
  r = await Bs('GET', `/api/students/${sid}`); ok(r.s === 404, 'B cannot see student before accept');
  r = await Bs('POST', `/api/transfers/${tid}/accept`, { class_num: 4, class_letter: 'В' }); ok(r.s === 200, 'B accepts ' + JSON.stringify(r.j));
  r = await A('GET', '/api/counts'); ok(r.j.active === 2 && r.j.transferred === 1 && r.j.ever === 3, 'A counts: active -1, data kept ' + JSON.stringify(r.j));
  r = await A('GET', `/api/students/${sid}`); const old = r.j.enrollments[0];
  ok(old.status === 'transferred' && old.left_class === 4 && old.left_letter === 'А' && old.to_school_name === 'Мактаби №5', 'A keeps record: from class 4-А to №5'); ok(r.j.mine === false, 'A can no longer edit');
  r = await A('PUT', `/api/students/${sid}`, { name: 'Z', familiya: 'Z' }); ok(r.s === 403, 'A edit blocked after transfer');
  r = await Bs('GET', `/api/students/${sid}`); ok(r.j.mine && r.j.enrollments[1].from_school_name === 'Мактаби №2' && r.j.enrollments.length === 2, 'B sees history + from school');
  r = await Bs('GET', '/api/counts'); ok(r.j.active === 1, 'B counts active 1');
  // duplicate student
  r = await Bs('POST', '/api/students', { name: 'аҳмад', familiya: 'раҳимов', birth_year: 2014, class_num: 4 }); ok(r.s === 200, 'same name in own school is not flagged (already mine)');
  r = await C('POST', '/api/students', { name: 'Аҳмад', familiya: 'Раҳимов', birth_day: 5, birth_month: 3, birth_year: 2014, class_num: 4 }); ok(r.s === 409 && r.j.duplicate, 'dup student warned: ' + (r.j.error || '').slice(0, 60));
  r = await C('POST', '/api/students', { name: 'Аҳмад', familiya: 'Раҳимов', birth_day: 5, birth_month: 3, birth_year: 2014, class_num: 4, force: true }); ok(r.s === 200, 'force add');
  // graduate
  r = await A('POST', `/api/students/${s2}/graduate`, { grad_year: AY + 1, dest_type: 'college', dest_name: 'Коллеҷи тиббӣ', dest_note: 'Ҳамшира' }); ok(r.s === 200, 'graduate');
  r = await A('POST', '/api/graduates', { name: 'Дилшод', familiya: 'Рустамов', grad_year: AY - 3, dest_type: 'university', dest_name: 'Донишгоҳи миллии Тоҷикистон' }); ok(r.s === 200, 'retro graduate');
  r = await A('GET', '/api/students?status=graduated'); ok(r.j.length === 2, 'graduates list 2');
  r = await A('GET', '/api/stats'); ok(r.j.gr.length === 2 && r.j.adm.every(x => x.y !== AY - 4), 'stats ok, retro excluded from admissions ' + JSON.stringify(r.j.adm));
  // school edit / public
  r = await A('PUT', '/api/school', { region: 'sughd', district: 'шаҳри Хуҷанд', kind: 'school', number: '5', director_name: 'R' }); ok(r.s === 409, 'cannot rename into existing school');
  r = await A('PUT', '/api/school', { region: 'sughd', district: 'шаҳри Хуҷанд', kind: 'gym', number: '2', director_name: 'Раҳимов А.', about: 'Мактаби намунавӣ', phone: '+992' }); ok(r.s === 200, 'edit school');
  r = await A('GET', '/api/public/school/demo2'); ok(r.j.name === 'Гимназияи №2' && !('active_count' in r.j), 'public school api hides student count');
  r = await fetch(B + '/s/demo2'); ok(r.status === 200 && (await r.text()).includes('logo.js'), 'school site page');
  r = await A('PUT', '/api/school/password', { old_password: 'bad', new_password: '1234567' }); ok(r.s === 400, 'wrong old pw rejected');
  r = await A('POST', '/api/logout'); r = await A('GET', '/api/me'); ok(r.s === 401, 'logout');
  r = await A('POST', '/api/login', { login: 'DEMO2', password: 'wrong' }); ok(r.s === 401, 'bad login rejected');
}
if (stage === '2') { // after restart
  let r = await A('POST', '/api/login', { login: 'demo2', password: 'Maktab-7391' }); ok(r.s === 200, 'login after restart');
  r = await A('GET', '/api/counts'); ok(r.j.ever >= 4 && r.j.transferred === 1, 'data persisted after restart ' + JSON.stringify(r.j));
  r = await Bs('POST', '/api/login', { login: 'demo5', password: 'Maktab-7391' }); r = await Bs('GET', '/api/students'); ok(r.j.length === 2, 'B data persisted');
}
console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED'); process.exit(fails ? 1 : 0);
