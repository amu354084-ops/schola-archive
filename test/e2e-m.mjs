import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const B='http://localhost:3123'; let f=0; const ok=(c,m)=>{console.log((c?'✔ ':'✘ ')+m); if(!c) f++;};
const AY=(()=>{const d=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Dushanbe'}).format(new Date());const [y,m]=d.split('-').map(Number);return m>=9?y:y-1})(); // соли таҳсили ҷорӣ
const ag=()=>{let ck={};return async(m,u,b)=>{const r=await fetch(B+u,{method:m,headers:{'Content-Type':'application/json',Cookie:Object.entries(ck).map(([k,v])=>k+'='+v).join('; ')},body:b?JSON.stringify(b):undefined});
  (r.headers.getSetCookie?.()||[]).forEach(s=>{const [kv]=s.split(';');const i=kv.indexOf('=');ck[kv.slice(0,i)]=kv.slice(i+1)});
  const buf=Buffer.from(await r.arrayBuffer());let j;try{j=JSON.parse(buf.toString())}catch{j=buf}return{s:r.status,j,h:r.headers}}};
const M=ag(), R=ag(), D=ag(), D2=ag(), Sch=ag(), New=ag();
// ministry login, forced password change
let r=await M('POST','/api/m/login',{login:'vazorat',password:'wrong'}); ok(r.s===401,'bad password rejected');
r=await M('POST','/api/m/login',{login:'VAZORAT',password:'Vazorat-2026'}); ok(r.s===200,'ministry login (case-insensitive)');
r=await M('GET','/api/m/me'); ok(r.j.must_change_pw===true && r.j.level==='ministry' && r.j.scope_label==='Ҳамаи ҷумҳурӣ','me: must change pw, ministry scope');
r=await M('GET','/api/m/overview'); ok(r.s===403 && r.j.must_change_pw,'blocked until password changed');
r=await M('PUT','/api/m/password',{old_password:'Vazorat-2026',new_password:'short'}); ok(r.s===400,'short pw rejected');
r=await M('PUT','/api/m/password',{old_password:'Vazorat-2026',new_password:'Dushanbe-2027!'}); ok(r.s===200,'pw changed');
// create officials
r=await M('POST','/api/m/officials',{level:'region',region:'sughd',full_name:'Саидов Бахтиёр',position:'Сардори раёсат',login:'sughd'}); ok(r.s===200&&r.j.password?.length===10,'create region official'); const rp=r.j.password;
r=await M('POST','/api/m/officials',{level:'district',region:'sughd',district:'шаҳри Хуҷанд',full_name:'Каримов Фирдавс',login:'khujand'}); ok(r.s===200,'create district official (Хуҷанд)'); const dp=r.j.password;
r=await M('POST','/api/m/officials',{level:'district',region:'sughd',district:'шаҳри Бохтар',full_name:'X',login:'x1'}); ok(r.s===400,'district not in region rejected');
r=await M('POST','/api/m/officials',{level:'district',region:'sughd',district:'шаҳри Истаравшан',full_name:'Олимова Шаҳло',login:'istaravshan'}); const ip=r.j.password;
for (const [A,l,p] of [[R,'sughd',rp],[D,'khujand',dp],[D2,'istaravshan',ip]]) { await A('POST','/api/m/login',{login:l,password:p}); await A('PUT','/api/m/password',{old_password:p,new_password:p+'X1'}); }
r=await R('POST','/api/m/officials',{level:'region',region:'khatlon',full_name:'Y',login:'y1'}); ok(r.s===403,'region cannot create region-level account');
r=await R('POST','/api/m/officials',{level:'district',region:'khatlon',district:'шаҳри Бохтар',full_name:'Y',login:'y2'}); ok(r.s===403,'region cannot create district in another region');
r=await D('POST','/api/m/officials',{level:'district',region:'sughd',district:'шаҳри Хуҷанд',full_name:'Z',login:'z1'}); ok(r.s===403,'district cannot create accounts');
// schools in scope
r=await M('GET','/api/m/schools'); const all=r.j; ok(all.length===3 && all.every(s=>typeof s.active_count==='number'),'ministry sees all 3 schools with counts '+all.map(s=>s.name+':'+s.city+':'+s.active_count).join(' | '));
r=await D('GET','/api/m/schools'); ok(r.j.length===2 && r.j.every(s=>s.city==='шаҳри Хуҷанд'),'Хуҷанд district sees only its 2 schools');
r=await D2('GET','/api/m/schools'); ok(r.j.length===1 && r.j[0].city==='шаҳри Истаравшан','Истаравшан district sees only its school');
const ist=r.j[0], kh=all.find(s=>s.name==='Мактаби №5');
r=await D('GET',`/api/m/schools/${ist.id}`); ok(r.s===404,'Хуҷанд cannot open Истаравшан school');
r=await D('GET',`/api/m/schools/${kh.id}`); ok(r.s===200 && r.j.counts.active>=1 && r.j.stats.adm && !('password_hash' in r.j.school),'district opens own school: counts, stats, no hash');
r=await D('GET',`/api/m/schools/${kh.id}/students`); ok(r.s===200 && r.j.length>=2,'district lists school students ('+r.j.length+')');
// search & card
r=await D('GET','/api/m/students?q=р'); ok(r.s===400,'1-letter search rejected');
r=await D('GET','/api/m/students?q=раҳимов'); ok(r.s===200 && r.j.length>=1 && r.j[0].school_name,'district search finds Раҳимов ('+r.j.length+', '+r.j[0]?.school_name+')'); const stid=r.j[0].id;
r=await D2('GET','/api/m/students?q=раҳимов'); ok(r.j.every(x=>x.cur_city==='шаҳри Истаравшан') && !r.j.some(x=>x.id===stid),'other district sees only its own Раҳимов, not Хуҷанд\'s');
r=await D2('GET',`/api/m/students/${stid}`); ok(r.s===404,'other district cannot open student card');
r=await D('GET',`/api/m/students/${stid}`); ok(r.s===200 && r.j.enrollments.length>=1 && r.j.student.familiya.toLowerCase()==='раҳимов','district opens student card');
r=await M('GET','/api/m/students?birth_year=2014'); ok(r.s===200 && r.j.length>=1,'search by birth year');
// overview
r=await M('GET','/api/m/overview'); ok(r.s===200 && r.j.unit==='region' && r.j.schools.length>=1 && r.j.admS.length>=1,'ministry overview grouped by region');
r=await M('GET','/api/m/overview?region=sughd'); ok(r.j.unit==='district','drill to region → districts');
r=await M('GET','/api/m/overview?region=sughd&district='+encodeURIComponent('шаҳри Хуҷанд')); ok(r.j.unit==='school' && Object.keys(r.j.labels).length===2,'drill to district → schools');
r=await D('GET','/api/m/overview?region=khatlon'); ok(r.j.schools.length===0,'district cannot widen scope via filter');
r=await R('GET','/api/m/overview'); ok(r.j.unit==='district' && r.j.now.reduce((a,b)=>a+b.n,0)>=1,'region overview by district');
// approval flow
r=await New('POST','/api/register',{region:'sughd',district:'шаҳри Хуҷанд',kind:'school',number:'33',director_name:'Нав',login:'newsch33',password:'Maktab-7391'}); ok(r.s===200,'new school registers');
r=await New('GET','/api/me'); ok(r.j.status==='pending','new school is pending');
r=await New('GET','/api/students'); ok(r.s===403 && r.j.pending,'pending school blocked from data');
r=await D('GET','/api/m/me'); ok(r.j.pending===1,'district sees 1 pending');
r=await D2('GET','/api/m/me'); ok(r.j.pending===0,'other district sees 0 pending');
const nsid=(await D('GET','/api/m/schools?status=pending')).j[0].id;
r=await Sch('POST','/api/login',{login:'demo2',password:'Maktab-7391'}); r=await Sch('GET','/api/schools'); ok(!r.j.some(s=>s.id===nsid),'pending school not in transfer picker');
r=await D2('POST',`/api/m/schools/${nsid}/approve`); ok(r.s===404,'other district cannot approve');
r=await D('POST',`/api/m/schools/${nsid}/approve`); ok(r.s===200,'district approves');
r=await New('GET','/api/students'); ok(r.s===200,'approved school works');
// block / unblock / squatter freed
r=await D('POST',`/api/m/schools/${nsid}/block`,{}); ok(r.s===400,'block requires reason');
r=await D('POST',`/api/m/schools/${nsid}/block`,{reason:'Сабти қалбакӣ'}); ok(r.s===200,'district blocks');
r=await New('GET','/api/students'); ok(r.s===401,'blocked school session ends');
r=await New('POST','/api/login',{login:'newsch33',password:'Maktab-7391'}); ok(r.s===403,'blocked school cannot log in');
r=await C1(); async function C1(){const X=ag();return X('POST','/api/register',{region:'sughd',district:'шаҳри Хуҷанд',kind:'school',number:'33',director_name:'Ҳақиқӣ',login:'real33',password:'Maktab-7391'})}
ok(r.s===200,'real school can register the freed name');
r=await M('POST',`/api/m/schools/${nsid}/unblock`); ok(r.s===400,'unblock refused while real school holds the name');
// reset school password
r=await D('POST',`/api/m/schools/${kh.id}/reset-password`); ok(r.s===200 && r.j.password,'reset school password'); const tpw=r.j.password;
const S5=ag(); r=await S5('POST','/api/login',{login:'demo5',password:tpw}); r=await S5('GET','/api/me'); ok(r.j.must_change_pw===true,'school must change temp password');
r=await S5('PUT','/api/school/password',{old_password:tpw,new_password:'Maktab-7391'}); r=await S5('GET','/api/me'); ok(r.j.must_change_pw===false,'school changed password');
// login guard
const G=ag(); for(let i=0;i<5;i++) await G('POST','/api/login',{login:'demo2',password:'bad'}); r=await G('POST','/api/login',{login:'demo2',password:'Maktab-7391'}); ok(r.s===429,'5 bad attempts lock login: '+r.j.error);
// officials management
r=await R('GET','/api/m/officials'); ok(r.j.length===3 && r.j.every(o=>o.level==='district'||o.login==='sughd'),'region sees self + its districts ('+r.j.length+')');
const kj=r.j.find(o=>o.login==='khujand');
r=await R('POST',`/api/m/officials/${kj.id}/toggle`); ok(r.s===200 && r.j.active===false,'region deactivates district account');
r=await D('GET','/api/m/me'); ok(r.s===401,'deactivated official logged out');
r=await R('POST',`/api/m/officials/${kj.id}/toggle`); r=await R('POST',`/api/m/officials/${kj.id}/reset-password`); ok(r.s===200&&r.j.password,'region resets district password');
// audit
r=await M('GET','/api/m/audit'); const acts=new Set(r.j.map(a=>a.action)); ok(['view_student','search','approve_school','block_school','reset_school_password','create_official','login','login_failed','view_school','list_students'].every(a=>acts.has(a)),'audit has all actions: '+[...acts].join(','));
ok(r.j.find(a=>a.action==='view_student').student_name?.toLowerCase().includes('раҳимов'),'audit shows which student was viewed');
r=await R('GET','/api/m/audit'); ok(r.j.every(a=>a.official_region==='sughd'),'region audit limited to its officials');
r=await D2('GET','/api/m/audit'); ok(r.j.every(a=>a.official_name==='Олимова Шаҳло'),'district sees only own audit');
// export
for (const k of ['schools','students','graduates','transfers']) { r=await M('GET',`/api/m/export/${k}?year=${AY}`); ok(r.s===200 && r.h.get('content-type').includes('spreadsheetml') && r.j.slice(0,2).toString()==='PK','export '+k+' xlsx ('+r.j.length+' bytes)'); require('fs').writeFileSync(`${process.env.TEST_OUT||'/tmp'}/m-${k}.xlsx`, r.j); }
r=await D2('GET',`/api/m/export/students?school=${kh.id}`); ok(r.s===200,'D2 export with foreign school filter returns (scoped)'); require('fs').writeFileSync((process.env.TEST_OUT||'/tmp')+'/m-d2.xlsx', r.j);
r=await fetch(B+'/api/m/overview'); ok(r.status===401,'panel API requires login');
r=await fetch(B+'/maorif'); ok(r.status===200,'GET /maorif page');
console.log(f?f+' FAILED':'ALL PASSED');
