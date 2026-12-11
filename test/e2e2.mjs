const B='http://localhost:3123'; let ck='', f=0; const ok=(c,m)=>{console.log((c?'✔ ':'✘ ')+m); if(!c) f++;};
const AY=(()=>{const d=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Dushanbe'}).format(new Date());const [y,m]=d.split('-').map(Number);return m>=9?y:y-1})(); // соли таҳсили ҷорӣ
const R=async(m,u,b)=>{const r=await fetch(B+u,{method:m,headers:{'Content-Type':'application/json',Cookie:ck},body:b?JSON.stringify(b):undefined});const s=r.headers.get('set-cookie');if(s)ck=s.split(';')[0];const t=await r.text();let j;try{j=JSON.parse(t)}catch{j=t}return{s:r.status,j}};
await R('POST','/api/login',{login:'demo2',password:'Maktab-7391'});
let r=await R('POST','/api/students',{name:'Ориф',familiya:'Ҳакимов',class_num:2,address_region:'sughd',address_district:'шаҳри Хуҷанд',address_street:'кӯчаи Рӯдакӣ 12'}); ok(r.s===200,'add with address'); const id=r.j.id;
r=await R('GET',`/api/students/${id}`); ok(r.j.student.address_district==='шаҳри Хуҷанд'&&r.j.student.address_street==='кӯчаи Рӯдакӣ 12','address saved');
r=await R('POST','/api/students',{name:'A',familiya:'B',class_num:2,address_region:'sughd',address_district:'шаҳри Бохтар'}); ok(r.s===400,'district outside region rejected: '+r.j.error);
r=await R('PUT',`/api/students/${id}`,{name:'Ориф',familiya:'Ҳакимов',address_region:'khatlon',address_district:'шаҳри Бохтар',address_street:'деҳаи Навобод'}); ok(r.s===200,'edit address');
r=await R('GET',`/api/students/${id}`); ok(r.j.log[0].details.includes('Суроғаи хона')&&r.j.log[0].details.includes('Вилояти истиқомат'),'address change logged');
r=await R('GET','/api/students?q=ҳаким'); ok(r.j[0]?.address_street==='деҳаи Навобод','list returns address');
r=await R('GET','/api/stats'); const st=r.j;
ok(Array.isArray(st.admc)&&Array.isArray(st.out)&&Array.isArray(st.unrec)&&Array.isArray(st.now),'stats shape '+Object.keys(st).join(','));
ok(st.out.some(x=>x.n===1),'transferred-out counted by academic year '+JSON.stringify(st.out));
ok(st.gr.some(x=>x.y===AY&&x.t==='college')&&st.gr.some(x=>x.y===AY-4&&x.t==='university'),'graduates mapped to academic year '+JSON.stringify(st.gr));
ok(st.now.reduce((a,b)=>a+b.n,0)===2,'now-by-class counts active '+JSON.stringify(st.now));
console.log(f?f+' FAILED':'ALL PASSED');
