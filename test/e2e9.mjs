// Воридот аз Excel: намуна, санҷиш (dry), ворид кардан, такрор, хатоҳо, омор; инчунин нишона ва манифест
const B='http://localhost:3123'; let f=0; const ok=(c,m)=>{console.log((c?'✔ ':'✘ ')+m); if(!c) f++;};
const ag=(ip)=>{let ck={};return async(m,u,b)=>{const r=await fetch(B+u,{method:m,headers:{'Content-Type':'application/json','X-Forwarded-For':ip,Cookie:Object.entries(ck).map(([k,v])=>k+'='+v).join('; ')},body:b!==undefined?JSON.stringify(b):undefined});
  (r.headers.getSetCookie?.()||[]).forEach(s=>{const [kv]=s.split(';');const i=kv.indexOf('=');ck[kv.slice(0,i)]=kv.slice(i+1)});const buf=Buffer.from(await r.arrayBuffer());let j;try{j=JSON.parse(buf.toString())}catch{j=buf}return{s:r.status,j,h:r.headers}}};
const A=ag('10.9.1.1'), Bs=ag('10.9.1.2'), P=ag('10.9.1.3');
await A('POST','/api/login',{login:'demo5',password:'Maktab-7391'}); await Bs('POST','/api/login',{login:'demo2',password:'Maktab-7391'});
const me=(await A('GET','/api/me')).j, AY=me.year;
let r=await A('GET','/api/students/template.xlsx'); ok(r.s===200 && r.j.slice(0,2).toString()==='PK' && /spreadsheetml/.test(r.h.get('content-type')),'template .xlsx');
r=await P('GET','/api/students/template.xlsx'); ok(r.s===401,'template needs login');
const before=(await A('GET','/api/counts')).j, admBefore=((await A('GET','/api/stats')).j.adm.find(x=>x.y===AY)||{total:0}).total;
const rows=[
  {line:2,familiya:'Импортов',name:'Алишер',otch:'Ҷамшедович',birth_day:'5',birth_month:'3',birth_year:String(AY-9),class_num:'4',class_letter:'А',father_name:'Импортов Ҷамшед',father_phone:'+992 900 00 00 01',address_region:'sughd',address_district:'шаҳри Хуҷанд',address_street:'кӯчаи Ленин 1'},
  {line:3,familiya:'Импортова',name:'Мадина',birth_year:String(AY-6),class_num:'1',class_letter:'Б'},
  {line:4,familiya:'Импортов',name:'Сафар',class_num:'9',admitted_year:String(AY-2)},
  {line:5,familiya:'',name:'Беном',class_num:'3'},
  {line:6,familiya:'Синфов',name:'Хато',class_num:'12'},
  {line:7,familiya:'Импортов',name:'Алишер',birth_year:String(AY-9),class_num:'4'},
  {line:8,familiya:'Солов',name:'Номувофиқ',class_num:'3',admitted_year:String(AY-5)},
  {line:9,familiya:'Ноҳиев',name:'Хато',class_num:'5',address_region:'sughd',address_district:'шаҳри Бохтар'},
  {line:10,familiya:'Таваллудов',name:'Хато',class_num:'5',birth_month:'14'}
];
r=await A('POST','/api/students/import',{rows,dry:true}); const st=Object.fromEntries(r.j.rows.map(x=>[x.line,x.st]));
ok(r.s===200 && r.j.sum.add===3,'dry run: 3 to add '+JSON.stringify(r.j.sum));
ok(st[5]==='error'&&st[6]==='error'&&st[8]==='error'&&st[9]==='error'&&st[10]==='error','errors: no surname, class 12, admission year mismatch, district outside region, month 14');
ok(st[7]==='skip' && /такрор/.test(r.j.rows.find(x=>x.line===7).msg),'duplicate inside file skipped');
ok((await A('GET','/api/counts')).j.ever===before.ever,'dry run writes nothing');
r=await A('POST','/api/students/import',{rows,dry:false}); ok(r.s===200 && r.j.added===3,'imported 3');
const after=(await A('GET','/api/counts')).j; ok(after.active===before.active+3,'active +3');
let L=(await A('GET','/api/students?q=импорт')).j; const al=L.find(x=>x.name==='Алишер'), mad=L.find(x=>x.name==='Мадина'), saf=L.find(x=>x.name==='Сафар');
ok(al && al.class_num+AY-al.admitted_year===4 && al.class_letter==='А','Алишер is in class 4-А now');
ok(mad && mad.admitted_year===AY && mad.class_num===1,'first-grader admitted this year');
ok(saf && saf.admitted_year===AY-2 && saf.class_num===7,'given admission year → class 7 at admission, 9 now');
const card=(await A('GET',`/api/students/${al.id}`)).j; ok(card.student.father_phone==='+992 900 00 00 01' && card.student.address_district==='шаҳри Хуҷанд' && card.log[0].action.includes('Excel'),'details + log saved');
const admAfter=((await A('GET','/api/stats')).j.adm.find(x=>x.y===AY)||{total:0}).total; ok(admAfter===admBefore+1,'this-year admissions grow only by the first-grader ('+admBefore+'→'+admAfter+')');
r=await A('POST','/api/students/import',{rows,dry:false}); ok(r.s===200 && r.j.added===0 && r.j.sum.skip>=3,'re-import of the same file adds nothing');
// same student in another school
r=await Bs('POST','/api/students/import',{rows:[{line:2,familiya:'Импортов',name:'Алишер',birth_year:String(AY-9),class_num:'4'}],dry:true});
ok(r.j.rows[0].st==='other' && r.j.sum.add===0,'other school: flagged, not added by default');
r=await Bs('POST','/api/students/import',{rows:[{line:2,familiya:'Импортов',name:'Алишер',birth_year:String(AY-9),class_num:'4'}],dry:false,include_others:true}); ok(r.j.added===1,'added when explicitly allowed');
// limits and robustness
r=await A('POST','/api/students/import',{rows:[]}); ok(r.s===400,'empty file rejected');
r=await A('POST','/api/students/import',{rows:Array.from({length:3001},(_,i)=>({familiya:'X',name:'Y'+i,class_num:'1'}))}); ok(r.s===400,'over 3000 rows rejected');
r=await A('POST','/api/students/import',{rows:[null,'abc',{familiya:'Ок',name:'Ок',class_num:'2'}],dry:true}); ok(r.s===200 && r.j.sum.error===2 && r.j.sum.add===1,'garbage rows reported, not crashing');
// bulk speed: 1500 students in one go
const big=Array.from({length:1500},(_,i)=>({line:i+2,familiya:'Калонов'+i,name:'Ном'+(i%50),birth_year:String(AY-7-(i%10)),class_num:String(1+(i%11)),class_letter:['А','Б','В'][i%3]}));
const t0=Date.now(); r=await A('POST','/api/students/import',{rows:big,dry:false}); const ms=Date.now()-t0;
ok(r.s===200 && r.j.added===1500,`1500 students imported in ${ms} ms`);
const codes=(await A('GET','/api/students?q=калонов')).j.map(x=>x.code); ok(codes.length===1500 && new Set(codes).size===1500,'every imported student has a unique number');
// icons and manifests
for (const u of ['/manifest.json','/maorif.json','/favicon.ico','/img/icon-192.png','/img/icon-512.png','/img/apple-touch-icon.png']) { r=await P('GET',u); ok(r.s===200 && (Buffer.isBuffer(r.j) ? r.j.length>100 : !!r.j.name), 'served '+u); }
const man=(await P('GET','/manifest.json')).j, mm=(await P('GET','/maorif.json')).j; ok(man.short_name==='АРХИВ' && man.icons.length===2 && mm.start_url==='/maorif','manifest content');
console.log(f?f+' FAILED':'ALL PASSED');
