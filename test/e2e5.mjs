import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const B='http://localhost:3123'; let f=0; const ok=(c,m)=>{console.log((c?'✔ ':'✘ ')+m); if(!c) f++;};
const ag=()=>{let ck={};return async(m,u,b)=>{const r=await fetch(B+u,{method:m,headers:{'Content-Type':'application/json','X-Forwarded-For':'10.5.5.5',Cookie:Object.entries(ck).map(([k,v])=>k+'='+v).join('; ')},body:b?JSON.stringify(b):undefined});
  (r.headers.getSetCookie?.()||[]).forEach(s=>{const [kv]=s.split(';');const i=kv.indexOf('=');ck[kv.slice(0,i)]=kv.slice(i+1)});
  const buf=Buffer.from(await r.arrayBuffer());let j;try{j=JSON.parse(buf.toString())}catch{j=buf}return{s:r.status,j}}};
const S=ag(), M=ag();
await S('POST','/api/login',{login:'demo5',password:'Maktab-7391'}); await M('POST','/api/m/login',{login:'vazorat',password:'Dushanbe-2027!'});
const ay=(await M('GET','/api/m/me')).j.year;
// student in class 4 cannot finish grade 9 yet
let list=(await S('GET','/api/students?status=active')).j; const young=list.find(x=>x.class_num+ay-x.admitted_year<9);
let r=await S('POST',`/api/students/${young.id}/graduate`,{grad_class:9,grad_year:ay+1,dest_type:'college',dest_name:'Коллеҷи тиббӣ'}); ok(r.s===400,'class '+(young.class_num+ay-young.admitted_year)+' cannot finish grade 9: '+r.j.error);
// class-9 student
r=await S('POST','/api/students',{name:'Нигина',familiya:'Тошева',class_num:9,admitted_year:ay-1,class_letter:'А'}); const n9=r.j.id; // admitted last year in 9 → now 10
r=await S('POST','/api/students',{name:'Фирӯз',familiya:'Олимов',class_num:9,admitted_year:ay,class_letter:'Б'}); const c9=r.j.id; // now in 9
r=await S('POST',`/api/students/${n9}/graduate`,{grad_class:9,grad_year:ay,dest_type:'university',dest_name:'Донишгоҳ'}); ok(r.s===400,'grade 9 → university rejected');
r=await S('POST',`/api/students/${n9}/graduate`,{grad_class:11,grad_year:ay,dest_type:'college',dest_name:'Коллеҷ'}); ok(r.s===400,'class-10 student cannot be recorded as grade-11 graduate');
const before=(await S('GET','/api/counts')).j;
r=await S('POST',`/api/students/${n9}/graduate`,{grad_class:9,grad_year:ay,dest_type:'college',dest_name:'Литсейи касбӣ',dest_note:'Барқкашӣ'}); ok(r.s===200,'grade-9 leaver recorded (finished 9 in June '+ay+')');
r=await S('POST',`/api/students/${c9}/graduate`,{grad_class:9,grad_year:ay+1,dest_type:'other',dest_name:'Ба кор рафтааст'}); ok(r.s===200,'current class-9 student recorded');
const after=(await S('GET','/api/counts')).j; ok(after.graduated===before.graduated+2 && after.active===before.active-2,'counts: active −2, graduated +2');
list=(await S('GET','/api/students?status=graduated')).j; const x9=list.find(x=>x.id===n9); ok(x9.grad_class===9 && x9.dest_name==='Литсейи касбӣ','list returns grad_class 9');
const old11=list.find(x=>x.status==='graduated'&&x.id!==n9&&x.id!==c9); ok(!old11 || old11.grad_class===11,'older graduates backfilled as grade 11');
r=await S('GET',`/api/students/${n9}`); ok(r.j.enrollments.at(-1).grad_class===9 && r.j.log[0].action.includes('синфи 9'),'card + log mention grade 9');
const st=(await S('GET','/api/stats')).j; ok(st.gr.some(g=>g.c===9 && g.y===ay-1 && g.t==='college') && st.gr.some(g=>g.c===9 && g.y===ay && g.t==='other'),'school stats split by grade '+JSON.stringify(st.gr.filter(g=>g.c===9)));
// retro grade 9
r=await S('POST','/api/graduates',{name:'Мавзуна',familiya:'Раҳимова',grad_class:9,grad_year:2020,dest_type:'college',dest_name:'Коллеҷи омӯзгорӣ'}); ok(r.s===200,'retro grade-9 graduate');
r=await S('GET',`/api/students/${r.j.id}`); ok(r.j.enrollments[0].class_num===9 && r.j.enrollments[0].grad_class===9,'retro enrollment stored as class 9');
r=await S('POST','/api/graduates',{name:'X',familiya:'Y',grad_class:9,grad_year:2020,dest_type:'university',dest_name:'Z'}); ok(r.s===400,'retro grade 9 → university rejected');
// ministry
const ov=(await M('GET',`/api/m/overview?year=${ay-1}`)).j; ok(ov.grS.some(g=>g.c===9) && ov.grU.some(g=>g.c===9) && ov.top.some(t=>t.c===9 && t.name==='Литсейи касбӣ'),'ministry overview has grade-9 data');
const ov2=(await M('GET','/api/m/overview')).j; ok(typeof ov2.c9==='number','current class-9 count provided ('+ov2.c9+')');
r=await M('GET',`/api/m/export/graduates?year=${ay-1}&grad_class=9`); require('fs').writeFileSync((process.env.TEST_OUT||'/tmp')+'/g9.xlsx', r.j); ok(r.s===200,'export grade-9 graduates');
r=await M('GET',`/api/m/export/schools?year=${ay-1}`); require('fs').writeFileSync((process.env.TEST_OUT||'/tmp')+'/s9.xlsx', r.j); ok(r.s===200,'schools report');
const srch=(await M('GET','/api/m/students?q=тошева')).j; ok(srch[0]?.grad_class===9,'ministry search shows grade 9');
console.log(f?f+' FAILED':'ALL PASSED');
