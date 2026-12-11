import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const B='http://localhost:3123'; let f=0; const ok=(c,m)=>{console.log((c?'✔ ':'✘ ')+m); if(!c) f++;};
const AY=(()=>{const d=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Dushanbe'}).format(new Date());const [y,m]=d.split('-').map(Number);return m>=9?y:y-1})(); // соли таҳсили ҷорӣ
const ag=()=>{let ck={};return async(m,u,b)=>{const r=await fetch(B+u,{method:m,headers:{'Content-Type':'application/json','X-Forwarded-For':'10.1.1.1',Cookie:Object.entries(ck).map(([k,v])=>k+'='+v).join('; ')},body:b?JSON.stringify(b):undefined});
  (r.headers.getSetCookie?.()||[]).forEach(s=>{const [kv]=s.split(';');const i=kv.indexOf('=');ck[kv.slice(0,i)]=kv.slice(i+1)});
  const t=await r.text();let j;try{j=JSON.parse(t)}catch{j=t}return{s:r.status,j,h:r.headers}}};
// --- headers & 404
let r=await fetch(B+'/'); const csp=r.headers.get('content-security-policy')||'';
ok(csp.includes("script-src 'self'") && !csp.includes("script-src 'self' 'unsafe-inline'") && r.headers.get('x-frame-options')==='DENY' && r.headers.get('x-content-type-options')==='nosniff','security headers (CSP without inline scripts, no framing)');
for (const p of ['/','/maorif','/s/demo5']) { const t=await (await fetch(B+p)).text(); ok(!/<script>(?!<\/script>)[^<]/.test(t),'no inline <script> in '+p); }
r=await fetch(B+'/api/nope'); ok(r.status===404 && (await r.json()).error,'unknown API → JSON 404');
r=await fetch(B+'/no-such-page'); ok(r.status===404 && (await r.text()).includes('Саҳифа ёфт нашуд'),'unknown page → friendly 404');
r=await fetch(B+'/api/me'); ok(r.headers.get('cache-control')==='no-store','API responses not cached');
// --- school sessions end after password change elsewhere
const A1=ag(), A2=ag(), M=ag(); const sleep=ms=>new Promise(r=>setTimeout(r,ms));
await A1('POST','/api/login',{login:'real33',password:'Maktab-7391'}); await A2('POST','/api/login',{login:'real33',password:'Maktab-7391'});
r=await A1('GET','/api/me'); const realSt=r.j.status;
await M('POST','/api/m/login',{login:'vazorat',password:'Dushanbe-2027!'});
const rs=(await M('GET','/api/m/schools?status=pending')).j.find(s=>s.name==='Мактаби №33'); if (rs) await M('POST',`/api/m/schools/${rs.id}/approve`);
r=await A1('PUT','/api/school/password',{old_password:'Maktab-7391',new_password:'short'}); ok(r.s===400,'school password < 8 rejected');
r=await A1('PUT','/api/school/password',{old_password:'Maktab-7391',new_password:'Maktab-7391'}); ok(r.s===400,'new password must differ');
await sleep(1100); r=await A1('PUT','/api/school/password',{old_password:'Maktab-7391',new_password:'NewPass-33'}); ok(r.s===200,'school changes password');
r=await A1('GET','/api/me'); ok(r.s===200,'own session survives the change');
r=await A2('GET','/api/me'); ok(r.s===401,'other session (other device) is logged out');
// --- identity lock
r=await A1('GET','/api/school'); ok(r.j.identity_locked===true,'identity locked when officials exist');
const base={region:r.j.region,district:r.j.city,kind:r.j.kind,number:r.j.number,director_name:'Ҳақиқӣ',about:'Мактаби нав'};
r=await A1('PUT','/api/school',{...base,number:'99'}); ok(r.s===403,'school cannot change its own number: '+r.j.error?.slice(0,40));
r=await A1('PUT','/api/school',{...base,phone:'+992 900'}); ok(r.s===200,'school can still edit phone/about');
// --- graduation only from class 11
const S5=ag(); await S5('POST','/api/login',{login:'demo5',password:'Maktab-7391'});
let list=(await S5('GET','/api/students')).j; const young=list.find(x=>x.eff==='active');
r=await S5('POST',`/api/students/${young.id}/graduate`,{grad_year:AY+1,dest_type:'college',dest_name:'Коллеҷ'}); ok(r.s===400,'cannot graduate a class-'+(young.class_num)+' student');
// --- leave outside the system + restore
const c0=(await S5('GET','/api/counts')).j;
r=await S5('POST',`/api/students/${young.id}/leave`,{kind:'abroad',destination:''}); ok(r.s===400,'destination required for abroad');
r=await S5('POST',`/api/students/${young.id}/leave`,{kind:'abroad',destination:'Россия, ш. Москва',date:'2099-01-01'}); ok(r.s===400,'future date rejected');
r=await S5('POST',`/api/students/${young.id}/leave`,{kind:'abroad',destination:'Россия, ш. Москва',note:'Бо оила'}); ok(r.s===200,'record leaving abroad');
const c1=(await S5('GET','/api/counts')).j; ok(c1.active===c0.active-1 && c1.transferred===c0.transferred+1 && c1.ever===c0.ever,'active −1, kept in archive '+JSON.stringify(c1));
list=(await S5('GET','/api/students')).j; const lv=list.find(x=>x.id===young.id); ok(lv.status==='transferred' && lv.to_school_id===null && lv.to_school_name.includes('Москва'),'list shows external leave');
r=await S5('GET',`/api/students/${young.id}`); ok(r.j.log[0].action==='Аз мактаб рафт' && r.j.redacted===false,'leave logged; own card not redacted');
r=await S5('POST',`/api/students/${young.id}/restore`); ok(r.s===200,'restore after mistake');
const c2=(await S5('GET','/api/counts')).j; ok(c2.active===c0.active,'restored to active');
r=await S5('POST',`/api/students/${young.id}/leave`,{kind:'dropout'}); ok(r.s===200,'dropout without destination');
r=await S5('POST',`/api/students/${young.id}/restore`);
// cannot "restore" a real transfer
const A=ag(); await A('POST','/api/login',{login:'demo2',password:'Maktab-7391'});
const moved=(await A('GET','/api/students?status=transferred')).j.find(x=>x.to_school_id);
r=await A('POST',`/api/students/${moved.id}/restore`); ok(r.s===403,'transfer to a real school cannot be undone by old school');
// --- privacy: old school no longer sees new address/phones
await S5('PUT',`/api/students/${moved.id}`,{address_region:'sughd',address_district:'шаҳри Хуҷанд',address_street:'кӯчаи Нав 5',father_phone:'+992 111'});
r=await A('GET',`/api/students/${moved.id}`); ok(r.j.redacted===true && r.j.student.address_street===null && r.j.student.father_phone===null && r.j.enrollments.every(e=>e.school_id===r.j.enrollments[0].school_id),'old school: address/phones hidden, history cut at departure');
ok(r.j.enrollments.at(-1).to_school_name && r.j.log.every(l=>l.school_name!=='Мактаби №5'),'old school still sees where the student went, not new school log');
r=await S5('GET',`/api/students/${moved.id}`); ok(r.j.redacted===false && r.j.student.address_street==='кӯчаи Нав 5','current school sees full data');
const exp=(await A('GET','/api/export')).j; const es=exp.students.find(s=>s.id===moved.id); ok(es && es.address_street===null && es.father_phone===null,'old school JSON export redacted');
const la=(await A('GET','/api/students?status=transferred')).j.find(x=>x.id===moved.id); ok(la.address_street===null,'old school list hides address');
// --- officials: redaction outside scope, identity fix, session invalidation
const D=ag(); r=await M('POST','/api/m/officials',{level:'district',region:'sughd',district:'шаҳри Истаравшан',full_name:'Санҷиш Истаравшан',login:'ist.test'});
const tp=r.j.password; await D('POST','/api/m/login',{login:'ist.test',password:tp}); await D('PUT','/api/m/password',{old_password:tp,new_password:'IstTest-2026'});
r=await D('GET','/api/m/me'); ok(r.s===200 && r.j.must_change_pw===false,'district official changed temp password and stays logged in');
const C=ag(); await C('POST','/api/login',{login:'ist2',password:'Maktab-7391'});
const cst=(await C('GET','/api/students?status=active')).j[0]; const dst=(await C('GET','/api/schools')).j.find(s=>s.name==='Мактаби №5');
await C('POST',`/api/students/${cst.id}/transfer`,{to_school_id:dst.id,reason:'Кӯчидан'}); const tin=(await S5('GET','/api/transfers')).j.incoming.find(t=>t.student_id===cst.id);
r=await S5('POST',`/api/transfers/${tin.id}/accept`,{class_num:5}); ok(r.s===200,'Истаравшан → Хуҷанд transfer accepted');
await S5('PUT',`/api/students/${cst.id}`,{address_region:'sughd',address_district:'шаҳри Хуҷанд',address_street:'Махфӣ 1'});
r=await D('GET',`/api/m/students/${cst.id}`); ok(r.s===200 && r.j.redacted===true && r.j.student.address_street===null && r.j.enrollments.length===1,'district official: student moved out of scope → redacted');
r=await M('GET',`/api/m/students/${cst.id}`); ok(r.j.redacted===false && r.j.student.address_street==='Махфӣ 1','ministry sees full card');
const ist=(await M('GET','/api/m/schools')).j.find(s=>s.city==='шаҳри Истаравшан' && s.name==='Мактаби №2');
r=await D('PUT',`/api/m/schools/${ist.id}/identity`,{region:'sughd',district:'шаҳри Хуҷанд',kind:'school',number:'3'}); ok(r.s===403,'district official cannot move school outside own district');
r=await M('PUT',`/api/m/schools/${ist.id}/identity`,{region:'sughd',district:'шаҳри Истаравшан',kind:'school',number:'3'}); ok(r.s===200,'ministry corrects school number №2 → №3');
r=await S5('GET',`/api/students/${cst.id}`); ok(r.j.enrollments[0].school_name==='Мактаби №3' && r.j.enrollments[1].from_school_name==='Мактаби №3','renamed everywhere (history + from_school_name)');
r=await C('GET','/api/me'); ok(r.j.name==='Мактаби №3','school sees corrected name');
r=await M('GET','/api/m/audit?action=edit_school'); ok(r.j.length===1 && r.j[0].details.includes('№2'),'identity fix in audit log');
await sleep(1100); const oid=(await M('GET','/api/m/officials')).j.find(o=>o.login==='ist.test').id; await M('POST',`/api/m/officials/${oid}/reset-password`);
r=await D('GET','/api/m/me'); ok(r.s===401,'official session ends after password reset');
// school password reset ends school sessions
const Sx=ag(); await Sx('POST','/api/login',{login:'ist2',password:'Maktab-7391'}); await sleep(1100);
await M('POST',`/api/m/schools/${ist.id}/reset-password`); r=await Sx('GET','/api/me'); ok(r.s===401,'school session ends after official resets password');
// login lock is per login+IP (other users unaffected): simulate via different X-Forwarded-For
const lockA=async ip=>{for(let i=0;i<5;i++) await fetch(B+'/api/login',{method:'POST',headers:{'Content-Type':'application/json','X-Forwarded-For':ip},body:JSON.stringify({login:'demo5',password:'bad'})}); return (await fetch(B+'/api/login',{method:'POST',headers:{'Content-Type':'application/json','X-Forwarded-For':ip},body:JSON.stringify({login:'demo5',password:'Maktab-7391'})})).status;};
ok(await lockA('10.0.0.66')===429,'attacker IP locked out');
r=await fetch(B+'/api/login',{method:'POST',headers:{'Content-Type':'application/json','X-Forwarded-For':'10.0.0.77'},body:JSON.stringify({login:'demo5',password:'Maktab-7391'})}); ok(r.status===200,'real school from another IP can still log in');
// registration is unlimited: a district office registers 40 schools from one computer within a minute
let okN=0; for (let i=0;i<40;i++){ const r=await fetch(B+'/api/register',{method:'POST',headers:{'Content-Type':'application/json','X-Forwarded-For':'10.9.9.9'},body:JSON.stringify({region:'sughd',district:'ноҳияи Бобоҷон Ғафуров',kind:'school',number:501+i,director_name:'Директор '+i,login:'bg'+(501+i),password:'Maktab-7391'})}); if(r.status===200) okN++; }
ok(okN===40,'40 registrations from one IP in a row all accepted ('+okN+')');
console.log(f?f+' FAILED':'ALL PASSED');
