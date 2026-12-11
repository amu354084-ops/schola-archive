// Хабарҳо ва маҷлисҳои мактаб: илова, тағйир, пинҳон/нишон, сайти оммавӣ, ҳимоя
import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const B='http://localhost:3123'; let f=0; const ok=(c,m)=>{console.log((c?'✔ ':'✘ ')+m); if(!c) f++;};
const ag=(ip)=>{let ck={};return async(m,u,b)=>{const r=await fetch(B+u,{method:m,headers:{'Content-Type':'application/json','X-Forwarded-For':ip,Cookie:Object.entries(ck).map(([k,v])=>k+'='+v).join('; ')},body:b!==undefined?JSON.stringify(b):undefined});
  (r.headers.getSetCookie?.()||[]).forEach(s=>{const [kv]=s.split(';');const i=kv.indexOf('=');ck[kv.slice(0,i)]=kv.slice(i+1)});const t=await r.text();let j;try{j=JSON.parse(t)}catch{j=t}return{s:r.status,j}}};
const A=ag('10.8.8.1'), Bs=ag('10.8.8.2'), P=ag('10.8.8.3');
await A('POST','/api/login',{login:'demo5',password:'Maktab-7391'}); await Bs('POST','/api/login',{login:'demo2',password:'Maktab-7391'});
const me=(await A('GET','/api/me')).j, T=me.today, slug=me.slug;
const add=d=>{const t=new Date(T+'T00:00:00Z');t.setUTCDate(t.getUTCDate()+d);return t.toISOString().slice(0,10)};
let r=await A('POST','/api/news',{kind:'news',title:'',body:'x'}); ok(r.s===400,'title required');
r=await A('POST','/api/news',{kind:'news',title:'Хабар'}); ok(r.s===400,'news needs text');
r=await A('POST','/api/news',{kind:'meeting',title:'Маҷлис'}); ok(r.s===400 && /Санаи/.test(r.j.error),'meeting needs a date');
r=await A('POST','/api/news',{kind:'meeting',title:'Маҷлис',event_date:add(3),event_time:'25:99'}); ok(r.s===400,'bad time rejected');
r=await A('POST','/api/news',{kind:'meeting',title:'Маҷлис',event_date:'2026-13-45'}); ok(r.s===400,'bad date rejected');
r=await A('POST','/api/news',{kind:'news',title:'x'.repeat(201),body:'y'}); ok(r.s===400,'long title rejected');
r=await A('POST','/api/news',{kind:'news',title:'Ғолибони олимпиада',body:'Табрик! <script>alert(1)</script> https://maorif.tj'}); const n1=r.j.id; ok(r.s===200,'news published');
r=await A('POST','/api/news',{kind:'meeting',title:'Маҷлиси волидайн',body:'Рӯзнома: семоҳа',event_date:add(5),event_time:'15:00',place:'Толор'}); const m1=r.j.id; ok(r.s===200,'upcoming meeting published');
r=await A('POST','/api/news',{kind:'meeting',title:'Маҷлиси наздиктар',event_date:add(1)}); const m0=r.j.id;
r=await A('POST','/api/news',{kind:'meeting',title:'Маҷлиси гузашта',event_date:add(-10),event_time:'10:00'}); const mp=r.j.id;
r=await A('POST','/api/news',{kind:'news',title:'Танҳо матн',body:'z',event_date:add(3),place:'бояд холӣ шавад'}); const n2=r.j.id;
let pub=(await P('GET',`/api/public/school/${slug}/news`)).j;
ok(pub.upcoming.map(x=>x.id).join()===[m0,m1].join(),'upcoming meetings first, soonest first');
ok(pub.items.some(x=>x.id===mp) && pub.items.some(x=>x.id===n1) && !pub.items.some(x=>x.id===m1),'past meeting and news in the feed, upcoming not duplicated');
ok(pub.items[0].id===n2 && pub.items.find(x=>x.id===n2).place===null,'feed newest first; news has no meeting fields');
ok(!('hidden' in pub.items[0]) && !('school_id' in pub.items[0]),'public data has no internal fields');
ok(pub.items.find(x=>x.id===n1).body.includes('<script>'),'text stored as typed (page escapes it)');
r=await A('PUT',`/api/news/${m1}`,{kind:'meeting',title:'Маҷлиси волидайн (вақт иваз шуд)',event_date:add(6),event_time:'16:00',place:'Толори калон'}); ok(r.s===200,'meeting edited');
pub=(await P('GET',`/api/public/school/${slug}/news`)).j; const e1=pub.upcoming.find(x=>x.id===m1); ok(e1.event_time==='16:00' && e1.updated_at,'edit visible, marked as edited');
r=await A('POST',`/api/news/${n1}/hide`); ok(r.s===200,'news hidden');
pub=(await P('GET',`/api/public/school/${slug}/news`)).j; ok(!pub.items.some(x=>x.id===n1),'hidden news not on site');
r=await A('GET','/api/news'); ok(r.j.find(x=>x.id===n1).hidden===true && r.j.length>=5,'school still sees hidden news');
r=await A('POST',`/api/news/${n1}/show`); pub=(await P('GET',`/api/public/school/${slug}/news`)).j; ok(pub.items.some(x=>x.id===n1),'shown again');
r=await Bs('PUT',`/api/news/${n1}`,{kind:'news',title:'Ҳак',body:'x'}); ok(r.s===404,'another school cannot edit');
r=await Bs('POST',`/api/news/${n1}/hide`); ok(r.s===404,'another school cannot hide');
r=await A('POST',`/api/news/${n1}/delete`); ok(r.s===404,'no delete action');
r=await A('POST','/api/news/abc/hide'); ok(r.s===404,'bad id → 404');
r=await P('GET','/api/news'); ok(r.s===401,'school list needs login');
r=await P('GET','/api/public/school/yoq-mактаб/news'); ok(r.s===404,'unknown school → 404');
// pagination
for(let i=0;i<22;i++) await Bs('POST','/api/news',{kind:'news',title:'Хабар '+i,body:'Матн '+i});
const s2=(await Bs('GET','/api/me')).j.slug; let p1=(await P('GET',`/api/public/school/${s2}/news`)).j;
ok(p1.items.length===20 && p1.more,'first page 20 + more');
let p2=(await P('GET',`/api/public/school/${s2}/news?before=${p1.items.at(-1).id}`)).j; ok(p2.items.length>=2 && !p2.more && p2.upcoming.length===0,'second page');
// backup + protection
const ex=(await A('GET','/api/export')).j; ok(Array.isArray(ex.news) && ex.news.length>=5,'school backup includes news');
let del='';try{require('child_process').execSync(`psql -X -q -d ${process.env.TEST_DB||'schola_archive'} -c "DELETE FROM news WHERE id=${n1}"`,{stdio:'pipe'})}catch(e){del=String(e.stderr)}
ok(/манъ/.test(del),'database refuses to delete news');
console.log(f?f+' FAILED':'ALL PASSED');
