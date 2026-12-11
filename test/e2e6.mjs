import { createRequire } from 'module'; const require = createRequire(import.meta.url);
// Санҷиши ислоҳҳои баррасии 3: соли хатмкунандагони воріднашуда, санҷишҳои қабул/хатм, бекор кардани хатм, хонандаи бозгашта
const B='http://localhost:3123'; let f=0; const ok=(c,m)=>{console.log((c?'✔ ':'✘ ')+m); if(!c) f++;};
const ag=(ip)=>{let ck={};return async(m,u,b)=>{const r=await fetch(B+u,{method:m,headers:{'Content-Type':'application/json','X-Forwarded-For':ip,Cookie:Object.entries(ck).map(([k,v])=>k+'='+v).join('; ')},body:b!==undefined?JSON.stringify(b):undefined});
  (r.headers.getSetCookie?.()||[]).forEach(s=>{const [kv]=s.split(';');const i=kv.indexOf('=');ck[kv.slice(0,i)]=kv.slice(i+1)});
  const t=await r.text();let j;try{j=JSON.parse(t)}catch{j=t}return{s:r.status,j}}};
const A=ag('10.6.6.1'), Bs=ag('10.6.6.2'), M=ag('10.6.6.3');
let r=await A('POST','/api/login',{login:'demo5',password:{x:1}}); ok(r.s===401,'non-string password → 401, not 500 ('+r.s+')');
await A('POST','/api/login',{login:'demo5',password:'Maktab-7391'}); await Bs('POST','/api/login',{login:'demo2',password:'Maktab-7391'}); await M('POST','/api/m/login',{login:'vazorat',password:'Dushanbe-2027!'});
const me=(await A('GET','/api/me')).j; const AY=me.year; ok(AY>=2025 && /^\d{4}-\d\d-\d\d$/.test(me.today),'/api/me returns academic year and today ('+AY+', '+me.today+')');
// birth date + very long text
r=await A('POST','/api/students',{name:'Тест',familiya:'Рӯзов',class_num:1,birth_day:45}); ok(r.s===400 && /Рӯзи/.test(r.j.error),'birth day 45 rejected');
r=await A('POST','/api/students',{name:'Тест',familiya:'Рӯзов',class_num:1,birth_month:13}); ok(r.s===400,'birth month 13 rejected');
r=await A('POST','/api/students',{name:'Тест',familiya:'Рӯзов',class_num:1,birth_year:2999}); ok(r.s===400,'birth year in the future rejected');
r=await A('POST','/api/students',{name:'Тест',familiya:'Рӯзов',class_num:1,kharak:'x'.repeat(20000)}); ok(r.s===400 && /дароз/.test(r.j.error),'20 000-character text rejected');
// admitted year validation
r=await A('POST','/api/students',{name:'Тест',familiya:'Солов',class_num:1,admitted_year:1800}); ok(r.s===400,'admitted_year 1800 rejected');
r=await A('POST','/api/students',{name:'Тест',familiya:'Солов',class_num:1,admitted_year:AY+5}); ok(r.s===400,'admitted_year far future rejected');
// unrecorded graduate year: class 1 admitted AY-11 → grade 11 in AY-1
r=await A('POST','/api/students',{name:'Бахтовар',familiya:'Қодиров',class_num:1,admitted_year:AY-11,class_letter:'А'}); ok(r.s===400 && /хатм/.test(r.j.error),'new student already past grade 11 → refused, points to graduates form');
r=await A('POST','/api/students',{name:'Бахтовар',familiya:'Қодиров',class_num:11,admitted_year:AY,class_letter:'А'}); const un=r.j.id; ok(r.s===200,'grade-11 student added');
r=await A('PUT',`/api/students/${un}`,{enrollment:{admitted_year:AY-3}}); ok(r.s===400,'edit that would make a current student a graduate → refused');
// time passes: simulate that he was admitted a year earlier (finished grade 11 in June) directly in the DB
require('child_process').execSync(`psql -X -q -d ${process.env.TEST_DB||'schola_archive'} -c "UPDATE enrollments SET admitted_year=${AY-1} WHERE student_id=${un}"`);
let st=(await A('GET','/api/stats')).j; ok(st.unrec.some(x=>x.y===AY-1),'school stats: unrecorded graduate counted in '+(AY-1)+' '+JSON.stringify(st.unrec));
let ov=(await M('GET',`/api/m/overview?year=${AY-1}`)).j; ok(ov.unS.some(x=>x.y===AY-1) && ov.unU.length>0,'ministry overview: unrecorded graduate in the right year');
// grade-9 rules
r=await A('POST','/api/students',{name:'Шаҳло',familiya:'Наимова',class_num:10,admitted_year:AY,class_letter:'Б'}); const c10=r.j.id;
r=await A('POST',`/api/students/${c10}/graduate`,{grad_class:9,grad_year:AY,dest_type:'college',dest_name:'Коллеҷ'}); ok(r.s===400 && /синфи 10/.test(r.j.error),'admitted in class 10 → no grade-9 graduation here');
r=await A('POST','/api/students',{name:'Ориф',familiya:'Саидов',class_num:9,admitted_year:AY,class_letter:'А',address_region:'sughd',address_district:'шаҳри Хуҷанд',address_street:'кӯчаи Ленин 5',father_phone:'+992 900 11 22 33'}); const c9=r.j.id;
r=await A('POST',`/api/students/${c9}/graduate`,{grad_class:9,grad_year:AY+3,dest_type:'college',dest_name:'Коллеҷ'}); ok(r.s===400,'grad year in the future rejected');
// pending transfer blocks graduation
const schools=(await A('GET','/api/schools')).j; const demo2=schools.find(s=>s.slug==='demo2');
r=await A('POST',`/api/students/${c9}/transfer`,{to_school_id:demo2.id,reason:'Кӯчидан'}); ok(r.s===200,'transfer request sent');
r=await A('POST',`/api/students/${c9}/graduate`,{grad_class:9,grad_year:AY+1,dest_type:'college',dest_name:'Коллеҷ'}); ok(r.s===400 && /интиқол/.test(r.j.error),'graduation blocked while a transfer is pending');
const tid=(await A('GET','/api/transfers')).j.outgoing.find(t=>t.student_id===c9).id;
r=await A('POST','/api/transfers/abc/cancel'); ok(r.s===404,'bad transfer id → 404 ('+r.s+')');
r=await A('POST',`/api/transfers/${tid}/cancel`); ok(r.s===200,'transfer cancelled');
const before=(await A('GET','/api/counts')).j;
r=await A('POST',`/api/students/${c9}/graduate`,{grad_class:9,grad_year:AY+1,dest_type:'college',dest_name:'Литсейи касбӣ'}); ok(r.s===200,'grade-9 leaver recorded');
r=await A('POST',`/api/students/${c9}/graduate`,{grad_class:11,grad_year:AY+1,dest_type:'university',dest_name:'ДМТ'}); ok(r.s===400,'grade-9 leaver cannot be switched to grade 11 before reaching it');
// ungraduate
r=await A('POST',`/api/students/${c9}/ungraduate`); ok(r.s===200,'graduation undone');
let after=(await A('GET','/api/counts')).j; ok(after.active===before.active && after.graduated===before.graduated,'counts back to before');
r=await A('GET',`/api/students/${c9}`); ok(r.j.enrollments.at(-1).status==='active' && r.j.enrollments.at(-1).grad_class===null && r.j.log[0].action==='Хатм бекор карда шуд','card active again + logged');
r=await A('POST',`/api/students/${c9}/ungraduate`); ok(r.s===403,'second undo refused');
// retro graduates cannot be undone
r=await A('POST','/api/graduates',{name:'Зарина',familiya:'Ретрова',grad_class:11,grad_year:AY-3,dest_type:'university',dest_name:'ДМТ'}); const rid=r.j.id;
r=await A('POST',`/api/students/${rid}/ungraduate`); ok(r.s===403,'retro graduate cannot be undone');
r=await A('POST',`/api/students/${rid}/graduate`,{grad_class:9,grad_year:AY-5,dest_type:'college',dest_name:'Коллеҷи тиббӣ'}); r=await A('GET',`/api/students/${rid}`); ok(r.j.enrollments[0].class_num===9 && r.j.enrollments[0].admitted_year===AY-6,'retro record re-classified consistently');
// returning student: leaves A abroad, comes back to B
r=await A('POST',`/api/students/${c9}/leave`,{kind:'abroad',destination:'Россия, Москва',date:me.today}); ok(r.s===200,'student left abroad');
const code=(await A('GET',`/api/students/${c9}`)).j.student.code;
r=await Bs('POST','/api/students',{name:'Ориф',familiya:'Саидов',class_num:9,birth_year:2011}); // no birth year on original → no dup
r=await Bs('POST','/api/students/readmit',{code,familiya:'Нодуруст',class_num:10}); ok(r.s===404,'wrong surname → not found');
r=await Bs('POST','/api/students/readmit',{code:'12',familiya:'Саидов',class_num:10}); ok(r.s===400,'malformed code rejected');
r=await Bs('POST','/api/students/readmit',{code:code.toLowerCase(),familiya:'саидов',class_num:10,class_letter:'В'}); ok(r.s===200 && r.j.id===c9,'returning student re-admitted by code + surname');
r=await Bs('GET',`/api/students/${c9}`); ok(r.j.mine && r.j.enrollments.length===2 && r.j.enrollments[1].from_school_id===me.id && r.j.student.address_street==='кӯчаи Ленин 5','new school sees full history');
r=await A('GET',`/api/students/${c9}`); ok(r.j.redacted && r.j.student.address_street===null && r.j.enrollments.length===1,'old school: redacted after re-admission');
r=await Bs('POST','/api/students/readmit',{code,familiya:'Саидов',class_num:10}); ok(r.s===400,'already studying → refused');
r=await A('POST','/api/students/readmit',{code,familiya:'Саидов',class_num:10}); ok(r.s===400 && /мехонад/.test(r.j.error),'cannot claim a student active elsewhere');
// dup message for a student who left the system
r=await A('POST','/api/students',{name:'Тимур',familiya:'Бозгаштов',class_num:5,birth_year:2015,birth_month:3,birth_day:4}); const tb=r.j.id;
await A('POST',`/api/students/${tb}/leave`,{kind:'abroad',destination:'Қазоқистон',date:me.today});
r=await Bs('POST','/api/students',{name:'Тимур',familiya:'Бозгаштов',class_num:6,birth_year:2015,birth_month:3,birth_day:4}); ok(r.s===409 && /бозгашта/.test(r.j.error),'dup warning points to re-admission');
// search wildcard is literal
r=await A('GET','/api/students?q=%25'); ok(r.s===200 && r.j.length===0,'search "%" is literal ('+r.j.length+')');
r=await A('GET','/api/students?q=саидов'); ok(r.j.some(x=>x.id===c9),'search by surname works');
ov=(await M('GET',`/api/m/overview?year=${AY-1}`)).j; ok(ov.top.filter(t=>t.c===9).length<=15 && ov.top.filter(t=>t.c===11).length<=15,'top list per grade');
const sl=(await M('GET','/api/m/schools')).j; ok(sl.length>0 && 'login' in sl[0],'ministry school list includes login');
console.log(f?f+' FAILED':'ALL PASSED');
