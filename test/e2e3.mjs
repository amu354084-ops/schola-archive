const B='http://localhost:3123'; let f=0; const ok=(c,m)=>{console.log((c?'✔ ':'✘ ')+m); if(!c) f++;};
const ag=()=>{let ck='';return async(m,u,b)=>{const r=await fetch(B+u,{method:m,headers:{'Content-Type':'application/json',Cookie:ck},body:b?JSON.stringify(b):undefined});const s=r.headers.get('set-cookie');if(s)ck=s.split(';')[0];const t=await r.text();let j;try{j=JSON.parse(t)}catch{j=t}return{s:r.status,j,h:r.headers}}};
const A=ag(), Bs=ag();
await A('POST','/api/login',{login:'demo2',password:'Maktab-7391'}); await Bs('POST','/api/login',{login:'demo5',password:'Maktab-7391'});
let r=await A('GET','/api/schools?all=1');
ok(r.j.filter(x=>!x.mine).every(x=>x.active_count==null) && r.j.find(x=>x.mine).active_count!=null,'other schools\' counts hidden, own visible: '+JSON.stringify(r.j.map(x=>[x.name,x.active_count])));
r=await A('GET','/api/schools'); ok(r.j.every(x=>x.active_count==null),'transfer picker list has no counts');
// partial update must not wipe
r=await Bs('GET','/api/students'); const st=r.j.find(x=>x.familiya==='Раҳимов'&&x.status==='active'); const before=(await Bs('GET',`/api/students/${st.id}`)).j.student;
r=await Bs('PUT',`/api/students/${st.id}`,{kharak:'Хуб мехонад'}); ok(r.s===200,'partial PUT ok');
const after=(await Bs('GET',`/api/students/${st.id}`)).j.student;
ok(after.name===before.name&&after.otch===before.otch&&after.birth_year===before.birth_year&&after.kharak==='Хуб мехонад','partial PUT keeps other fields ('+after.otch+', '+after.birth_year+')');
r=await Bs('PUT',`/api/students/${st.id}`,{name:''}); ok(r.s===400,'cannot blank the name');
// export
r=await A('GET','/api/export'); ok(r.s===200 && /attachment; filename="arxiv-demo2-/.test(r.h.get('content-disposition')) && r.j.format==='schola-archive/1','export downloads');
ok(r.j.students.length===4 && r.j.students.every(s=>Array.isArray(s.enrollments)) && !JSON.stringify(r.j).includes('password_hash'),'export has all 4 students incl. transferred, no password hash');
r=await fetch(B+'/api/export'); ok(r.status===401,'export requires login');
console.log(f?f+' FAILED':'ALL PASSED');
