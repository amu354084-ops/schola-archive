// Пеш аз пайдо шудани мақомоти маориф: мактаб номи худро ислоҳ мекунад → ном дар ҳамаи сабтҳо иваз мешавад
const B='http://localhost:3123'; let f=0; const ok=(c,m)=>{console.log((c?'✔ ':'✘ ')+m); if(!c) f++;};
const ag=(ip)=>{let ck={};return async(m,u,b)=>{const r=await fetch(B+u,{method:m,headers:{'Content-Type':'application/json','X-Forwarded-For':ip,Cookie:Object.entries(ck).map(([k,v])=>k+'='+v).join('; ')},body:b!==undefined?JSON.stringify(b):undefined});
  (r.headers.getSetCookie?.()||[]).forEach(s=>{const [kv]=s.split(';');const i=kv.indexOf('=');ck[kv.slice(0,i)]=kv.slice(i+1)});const t=await r.text();let j;try{j=JSON.parse(t)}catch{j=t}return{s:r.status,j}}};
const A=ag('10.7.1.1'), Bs=ag('10.7.1.2');
let r0=await A('POST','/api/register',{region:'khatlon',district:'шаҳри Бохтар',kind:'school',number:301,director_name:'Директор',login:'rn301',password:'Maktab-7391'}); ok(r0.s===200,'school A registered '+JSON.stringify(r0.j));
r0=await Bs('POST','/api/register',{region:'khatlon',district:'шаҳри Бохтар',kind:'school',number:302,director_name:'Директор',login:'rn302',password:'Maktab-7391'}); ok(r0.s===200,'school B registered');
const meA=(await A('GET','/api/me')).j, sch=(await A('GET','/api/school')).j;
const id=(await A('POST','/api/students',{name:'Ном',familiya:'Иваззода',class_num:4})).j.id;
const toB=(await A('GET','/api/schools')).j.find(s=>s.slug==='rn302');
await A('POST',`/api/students/${id}/transfer`,{to_school_id:toB.id,reason:'Кӯчидан'});
const t=(await Bs('GET','/api/transfers')).j.incoming.find(x=>x.student_id===id); await Bs('POST',`/api/transfers/${t.id}/accept`,{class_num:4});
let r=await A('PUT','/api/school',{...sch,district:sch.city,number:77}); ok(r.s===200,'school renamed itself (no education office yet)');
r=await Bs('GET',`/api/students/${id}`); ok(r.j.enrollments[0].school_name==='Мактаби №77' && r.j.enrollments[1].from_school_name==='Мактаби №77','new name in all records ('+r.j.enrollments[0].school_name+')');
r=await A('PUT','/api/school',{...sch,district:sch.city}); ok(r.s===200 && (await A('GET','/api/me')).j.name===meA.name,'renamed back');
console.log(f?f+' FAILED':'ALL PASSED');
