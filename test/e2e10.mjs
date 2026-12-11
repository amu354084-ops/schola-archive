// Чат байни мактабҳо: ҷустуҷӯ, паём, ✓/✓✓/хонда, онлайн/офлайн, менависад, файлҳо (сурат, видео, ҳуҷҷат), Range, амният
import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const B='http://localhost:3123'; let f=0; const ok=(c,m)=>{console.log((c?'✔ ':'✘ ')+m); if(!c) f++;};
const ag=(ip)=>{let ck={};const fn=async(m,u,b,h={})=>{const raw=Buffer.isBuffer(b);const r=await fetch(B+u,{method:m,headers:{...(raw?{'Content-Type':'application/octet-stream'}:{'Content-Type':'application/json'}),'X-Forwarded-For':ip,Cookie:Object.entries(ck).map(([k,v])=>k+'='+v).join('; '),...h},body:b!==undefined?(raw?b:JSON.stringify(b)):undefined});
  (r.headers.getSetCookie?.()||[]).forEach(s=>{const [kv]=s.split(';');const i=kv.indexOf('=');ck[kv.slice(0,i)]=kv.slice(i+1)});const buf=Buffer.from(await r.arrayBuffer());let j;try{j=JSON.parse(buf.toString())}catch{j=buf}return{s:r.status,j,h:r.headers}};fn.ck=()=>Object.entries(ck).map(([k,v])=>k+'='+v).join('; ');return fn};
// ҷараёни SSE: рӯйдодҳоро ҷамъ мекунад
function stream(agent){const ev=[];const ac=new AbortController();const p=fetch(B+'/api/chat/stream',{headers:{Cookie:agent.ck()},signal:ac.signal}).then(async r=>{const rd=r.body.getReader();let buf='';const td=new TextDecoder();
  for(;;){const {value,done}=await rd.read();if(done)break;buf+=td.decode(value,{stream:true});let i;while((i=buf.indexOf('\n\n'))>=0){const blk=buf.slice(0,i);buf=buf.slice(i+2);const e=/^event: (.+)$/m.exec(blk),d=/^data: (.+)$/m.exec(blk);if(e&&d)ev.push({e:e[1],d:JSON.parse(d[1])})}}}).catch(()=>{});
  return {ev,close:()=>ac.abort(),wait:async(pred,ms=3000)=>{const t=Date.now();while(Date.now()-t<ms){const x=ev.find(pred);if(x)return x;await new Promise(r=>setTimeout(r,50))}return null}}}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const A=ag('10.11.0.1'), Bs=ag('10.11.0.2'), C=ag('10.11.0.3'), P=ag('10.11.0.4');
await A('POST','/api/login',{login:'demo5',password:'Maktab-7391'}); await Bs('POST','/api/login',{login:'demo2',password:'Maktab-7391'});
const meA=(await A('GET','/api/me')).j, meB=(await Bs('GET','/api/me')).j;
let r=await P('GET','/api/chat/conversations'); ok(r.s===401,'chat needs login');
r=await A('GET','/api/chat/search?q='+encodeURIComponent('№2')); ok(r.j.some(x=>x.id===meB.id) && !r.j.some(x=>x.id===meA.id),'search finds the other school, not itself');
r=await A('GET','/api/chat/search?q='+encodeURIComponent((await Bs('GET','/api/school')).j.director_name.slice(0,4))); ok(r.j.some(x=>x.id===meB.id),'search by director name');
r=await A('GET','/api/chat/search?q='+encodeURIComponent('РАХИМОВ')); ok(r.j.some(x=>x.id===meB.id),'search ignores case and Tajik/Russian letters (Рахимов = Раҳимов)');
r=await A('GET','/api/chat/search?q='+encodeURIComponent('хучанд №2')); ok(r.j.some(x=>x.id===meB.id) && r.j.every(x=>/№2/.test(x.name)),'search: every word must match');
r=await A('GET','/api/chat/search?q='+encodeURIComponent('50%_')); ok(r.s===200 && r.j.length===0,'search: % and _ are plain characters');
r=await A('GET',`/api/chat/peer/${meB.id}`); ok(r.j.name===meB.name && r.j.online===false && r.j.can_send,'peer info: offline');
// B офлайн: паём бо як ✓
r=await A('POST',`/api/chat/peer/${meB.id}/send`,{body:'Салом! <b>санҷиш</b>'}); const m1=r.j; ok(r.s===200 && m1.delivered_at===null && m1.read_at===null,'sent while offline → one tick');
r=await A('POST',`/api/chat/peer/${meB.id}/send`,{body:'   '}); ok(r.s===400,'empty message rejected');
r=await A('POST',`/api/chat/peer/${meB.id}/send`,{body:'x'.repeat(65537)}); ok(r.s===400,'too long rejected (over 65 536)');
r=await A('POST',`/api/chat/peer/${meA.id}/send`,{body:'худам'}); ok(r.s===404,'cannot chat with yourself');
r=await A('POST','/api/chat/peer/99999/send',{body:'x'}); ok(r.s===404,'unknown school → 404');
r=await Bs('GET','/api/chat/unread'); ok(r.j.n===1,'B has 1 unread');
// A онлайн мешавад, баъд B — A хабари «расид» мегирад
const sa=stream(A); await sa.wait(e=>e.e==='hello');
const sb=stream(Bs); ok(!!await sb.wait(e=>e.e==='hello'),'B stream open');
const st=await sa.wait(e=>e.e==='status'&&e.d.ids.includes(m1.id)&&e.d.delivered_at); ok(!!st,'A sees ✓✓ delivered when B comes online');
const pr=await sa.wait(e=>e.e==='presence'&&e.d.school===meB.id&&e.d.online); ok(!!pr,'A sees B online');
r=await A('GET',`/api/chat/peer/${meB.id}`); ok(r.j.online===true,'peer info: online');
// B онлайн: паём фавран ✓✓
r=await A('POST',`/api/chat/peer/${meB.id}/send`,{body:'Дуюм'}); const m2=r.j; ok(m2.delivered_at!==null,'sent while online → ✓✓ at once');
ok(!!await sb.wait(e=>e.e==='message'&&e.d.id===m2.id),'B receives the message live');
r=await A('POST',`/api/chat/peer/${meB.id}/send`,{body:'cid',cid:'abc123-1'}); ok(r.j.cid==='abc123-1','sender gets its temporary id (cid) back');
const own=await sa.wait(e=>e.e==='message'&&e.d.id===r.j.id), their=await sb.wait(e=>e.e==='message'&&e.d.id===r.j.id);
ok(own&&own.d.cid==='abc123-1'&&their&&their.d.cid===undefined,'cid goes only to the sender stream');
r=await A('POST',`/api/chat/peer/${meB.id}/send`,{body:'bad cid',cid:'<x>'}); ok(r.s===200&&r.j.cid===undefined,'invalid cid ignored');
// менависад
await Bs('POST',`/api/chat/peer/${meA.id}/typing`); ok(!!await sa.wait(e=>e.e==='typing'&&e.d.school===meB.id),'typing indicator relayed');
// B мехонад → ✓✓ сабз
r=await Bs('POST',`/api/chat/peer/${meA.id}/read`); ok(r.j.n===4,'B read 4 messages');
const rd=await sa.wait(e=>e.e==='status'&&e.d.read_at&&e.d.ids.includes(m2.id)); ok(!!rd,'A sees green ✓✓ read');
r=await Bs('GET','/api/chat/unread'); ok(r.j.n===0,'no unread after reading');
// рӯйхат ва таърих
r=await A('GET','/api/chat/conversations'); const cv=r.j.find(x=>x.peer===meB.id); ok(cv && cv.body==='bad cid' && cv.unread===0 && cv.online===true,'conversation list: last message, online');
r=await Bs('GET',`/api/chat/peer/${meA.id}/messages`); ok(r.j.messages.length===4 && r.j.messages[0].body.includes('<b>') && r.j.messages[3].read_at,'history in order, text stored as typed');
// файлҳо
const png=Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010806000000'+'1f15c4890000000d49444154789c6300010000050001'+'0d0a2db40000000049454e44ae426082','hex');
r=await A('POST',`/api/chat/peer/${meB.id}/file?name=${encodeURIComponent('сурат.png')}&type=image/png&caption=${encodeURIComponent('Расми мактаб')}`,png);
const mf=r.j; ok(r.s===200 && mf.file_type==='image/png' && mf.file_name==='сурат.png' && mf.body==='Расми мактаб','image sent with caption');
ok(!!await sb.wait(e=>e.e==='message'&&e.d.id===mf.id),'B receives the image live');
r=await Bs('GET',`/api/chat/file/${mf.file_id}`); ok(r.s===200 && r.h.get('content-type')==='image/png' && Buffer.compare(r.j,png)===0,'B downloads the exact image');
const vid=Buffer.alloc(300000,7); r=await Bs('POST',`/api/chat/peer/${meA.id}/file?name=clip.mp4&type=video/mp4`,vid); const mv=r.j; ok(r.s===200 && mv.file_size===300000,'video sent');
r=await A('GET',`/api/chat/file/${mv.file_id}`,undefined,{Range:'bytes=1000-1999'}); ok(r.s===206 && r.j.length===1000 && r.h.get('content-range')==='bytes 1000-1999/300000','video range request (206)');
r=await A('GET',`/api/chat/file/${mv.file_id}`,undefined,{Range:'bytes=999999-'}); ok(r.s===416,'range out of bounds → 416');
const html=Buffer.from('<script>alert(1)</script>'); r=await A('POST',`/api/chat/peer/${meB.id}/file?name=x.html&type=text/html`,html);
r=await Bs('GET',`/api/chat/file/${r.j.file_id}`); ok(r.h.get('content-type')==='application/octet-stream' && /attachment/.test(r.h.get('content-disposition')),'html file forced to download (no XSS)');
// ҳаҷм маҳдуд нест: 20 МБ бо як дархост → 6 қисм дар база; Range дар сарҳади қисмҳо
const psql=sql=>require('child_process').execSync(`psql -X -q -At -d ${process.env.TEST_DB||'schola_archive'} -c "${sql}"`,{stdio:'pipe'}).toString().trim();
const big=Buffer.alloc(20*1024*1024+123); for(let i=0;i+4<=big.length;i+=4096) big.writeUInt32LE(i>>>0,i);
r=await A('POST',`/api/chat/peer/${meB.id}/file?name=big.bin&type=application/zip`,big); const bigId=r.j.file_id; ok(r.s===200 && r.j.file_size===big.length,'20 MB file accepted (no size limit)');
ok(psql(`select count(*)||'/'||sum(length(data)) from chat_file_parts where file_id=${bigId}`)===`6/${big.length}`,'stored as 6 parts of 4 MB');
r=await Bs('GET',`/api/chat/file/${bigId}`); ok(r.s===200 && Buffer.compare(r.j,big)===0 && r.h.get('content-length')===String(big.length),'big file downloads byte-exact');
r=await Bs('GET',`/api/chat/file/${bigId}`,undefined,{Range:`bytes=${4*1048576-10}-${4*1048576+9}`}); ok(r.s===206 && Buffer.compare(r.j,big.subarray(4*1048576-10,4*1048576+10))===0,'range across part boundary');
r=await Bs('GET',`/api/chat/file/${bigId}`,undefined,{Range:'bytes=-50'}); ok(r.s===206 && Buffer.compare(r.j,big.subarray(big.length-50))===0,'suffix range');
// қисм-қисм (барои файлҳои хеле калон ва интернети суст)
const vb=Buffer.alloc(9*1048576+7,9); vb.write('hello',0); vb.write('tail',vb.length-4);
r=await A('POST',`/api/chat/peer/${meB.id}/upload`,{name:'видео.mp4',type:'video/mp4',size:vb.length}); const up=r.j; ok(r.s===200 && up.parts===3 && up.chunk===4194304,'chunked upload started');
const part=n=>vb.subarray(n*up.chunk,Math.min(vb.length,(n+1)*up.chunk));
r=await A('PUT',`/api/chat/upload/${up.id}/2`,part(2)); ok(r.s===200,'parts in any order');
r=await A('POST',`/api/chat/upload/${up.id}/finish`,{}); ok(r.s===409,'finish before all parts → 409');
r=await A('PUT',`/api/chat/upload/${up.id}/0`,part(0).subarray(0,100)); ok(r.s===400,'short part rejected');
r=await A('PUT',`/api/chat/upload/${up.id}/0`,Buffer.concat([part(0),Buffer.alloc(5)])); ok(r.s===413,'oversized part rejected');
r=await Bs('PUT',`/api/chat/upload/${up.id}/0`,part(0)); ok(r.s===404,'other school cannot write into my upload');
r=await A('PUT',`/api/chat/upload/${up.id}/3`,part(1)); ok(r.s===400,'part number out of range');
await A('PUT',`/api/chat/upload/${up.id}/0`,part(0)); r=await A('PUT',`/api/chat/upload/${up.id}/0`,part(0)); ok(r.s===200,'resending a part is safe');
await A('PUT',`/api/chat/upload/${up.id}/1`,part(1));
r=await Bs('GET',`/api/chat/file/${up.id}`); ok(r.s===404,'unfinished file cannot be opened');
r=await A('POST',`/api/chat/upload/${up.id}/finish`,{caption:'Видеои калон',cid:'up-1'}); ok(r.s===200 && r.j.file_size===vb.length && r.j.body==='Видеои калон' && r.j.cid==='up-1' && r.j.file_name==='видео.мп4'.replace('мп4','mp4'),'finish → message with caption');
ok(!!await sb.wait(e=>e.e==='message'&&e.d.file_id===up.id),'B receives the big video live');
r=await A('POST',`/api/chat/upload/${up.id}/finish`,{}); ok(r.s===409,'second finish → 409 (no duplicate message)');
r=await Bs('GET',`/api/chat/file/${up.id}`); ok(Buffer.compare(r.j,vb)===0 && r.h.get('content-type')==='video/mp4','chunked file byte-exact');
r=await Bs('GET',`/api/chat/file/${up.id}`,undefined,{Range:'bytes=8388600-'}); ok(r.s===206 && Buffer.compare(r.j,vb.subarray(8388600))===0,'open-ended range from the last part');
r=await A('POST',`/api/chat/peer/${meB.id}/upload`,{name:'x',size:0}); ok(r.s===400,'size 0 rejected');
// бекор кардан: қисмҳои нотамом нест мешаванд; қисмҳои файли фиристодашуда — не
r=await A('POST',`/api/chat/peer/${meB.id}/upload`,{name:'cancel.bin',type:'application/zip',size:5*1048576}); const cu=r.j;
await A('PUT',`/api/chat/upload/${cu.id}/0`,Buffer.alloc(4194304,1));
r=await Bs('POST',`/api/chat/upload/${cu.id}/cancel`); ok(r.s===404,'other school cannot cancel my upload');
r=await A('POST',`/api/chat/upload/${cu.id}/cancel`); ok(r.s===200 && r.j.parts===1 && psql(`select count(*) from chat_file_parts where file_id=${cu.id}`)==='0','cancel frees the unfinished parts');
r=await A('POST',`/api/chat/upload/${up.id}/cancel`); ok(r.s===409 && psql(`select count(*) from chat_file_parts where file_id=${up.id}`)==='3','a sent file cannot be cancelled');
r=await A('POST',`/api/chat/peer/${meB.id}/upload`,{name:'old.bin',type:'application/zip',size:10}); const ou=r.j; await A('PUT',`/api/chat/upload/${ou.id}/0`,Buffer.alloc(10,2));
psql(`delete from chat_file_parts where file_id=${ou.id}`); ok(psql(`select count(*) from chat_file_parts where file_id=${ou.id}`)==='0','database lets only unfinished parts be removed (abandoned uploads)');
// матни дароз
r=await A('POST',`/api/chat/peer/${meB.id}/send`,{body:'а'.repeat(60000)}); ok(r.s===200,'long text (60 000 chars) accepted');
r=await A('POST',`/api/chat/peer/${meB.id}/send`,{body:'а'.repeat(65537)}); ok(r.s===400,'over 65 536 chars → 400 (browser sends it as a .txt file)');
r=await A('POST',`/api/chat/peer/${meB.id}/file?name=empty.txt&type=text/plain`,Buffer.alloc(0)); ok(r.s===400,'empty file rejected');
// мактаби сеюм файлро дида наметавонад
await C('POST','/api/register',{region:'sughd',district:'шаҳри Хуҷанд',kind:'school',number:333,director_name:'Сеюм',login:'chat333',password:'Maktab-7391'});
psql(`UPDATE schools SET status='approved' WHERE login='chat333'`);   // мактаби сеюми тасдиқшуда — ҷудоӣ дуруст санҷида шавад
r=await C('GET','/api/me'); const third=r.j;
r=await C('GET',`/api/chat/file/${mf.file_id}`); ok(r.s===404 || r.s===403,'third school cannot open the file ('+r.s+')');
r=await C('GET',`/api/chat/peer/${meA.id}/messages`); ok(r.s!==200 || r.j.messages.length===0,'third school sees no A–B history');
r=await C('GET',`/api/chat/file/${up.id}`); ok(r.s===404 || r.s===403,'third school cannot open the big file ('+r.s+')'); ok(r.s===404,'… even when approved');
r=await Bs('GET',`/api/chat/peer/${meA.id}/media`); ok(r.j.total===5 && r.j.items[0].file_id===up.id && r.j.items.every(x=>x.file_name && typeof x.file_size==='number'),'profile media list ('+r.j.total+')');
r=await C('GET',`/api/chat/peer/${meA.id}/media`); ok(r.s===200 && r.j.total===0,'media list only for this conversation ('+r.s+')');
r=await Bs('GET',`/api/chat/peer/${meA.id}`); ok(r.j.region==='sughd' && r.j.city && r.j.director_name && !('login' in r.j) && !('students' in r.j),'profile: region, district, director only');
// B офлайн мешавад
sb.close(); const off=await sa.wait(e=>e.e==='presence'&&e.d.school===meB.id&&e.d.online===false,4000); ok(!!off && off.d.last_seen,'A sees B offline with last seen');
// пагинатсия
for(let i=0;i<55;i++) await A('POST',`/api/chat/peer/${meB.id}/send`,{body:'п'+i});
r=await A('GET',`/api/chat/peer/${meB.id}/messages`); ok(r.j.messages.length===50 && r.j.more,'first page 50 + more');
r=await A('GET',`/api/chat/peer/${meB.id}/messages?before=${r.j.messages[0].id}`); ok(r.j.messages.length>=10,'older page');
// ҳимояи база
let del='';try{require('child_process').execSync(`psql -X -q -d ${process.env.TEST_DB||'schola_archive'} -c "DELETE FROM chat_messages WHERE id=${m1.id}"`,{stdio:'pipe'})}catch(e){del=String(e.stderr)}
ok(/манъ/.test(del),'database refuses to delete chat messages');
del='';try{psql(`DELETE FROM chat_file_parts WHERE file_id=${bigId}`)}catch(e){del=String(e.stderr)} ok(/манъ/.test(del),'database refuses to delete file parts');
sa.close();
console.log(f?f+' FAILED':'ALL PASSED');
