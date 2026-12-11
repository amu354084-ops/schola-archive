// Даромад, сабти ном, интизори тасдиқ, пароли нав ва гузариш байни бахшҳо (go).
/* ---------- Даромад / Регистратсия ---------- */
const TR={а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ё:'yo',ж:'j',з:'z',и:'i',й:'y',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'x',ч:'ch',ш:'sh',щ:'sh',ъ:'',ы:'i',ь:'',э:'e',ю:'yu',я:'ya',ғ:'gh',ӣ:'i',қ:'q',ӯ:'u',ҳ:'h',ҷ:'j'};
const cleanLogin=v=>v.toLowerCase().split('').map(c=>TR[c]??c).join('').replace(/\s/g,'_').replace(/[^a-z0-9_-]/g,'').slice(0,30);
let mode = 'login';
function identityFields(v = {}) {
  return `<div class="row r2"><div class="field"><label>Вилоят</label><select name="region"><option value="">— интихоб кунед —</option>${GEO.map(r => `<option value="${r.key}" ${v.region === r.key ? 'selected' : ''}>${r.name}</option>`).join('')}</select></div>
  <div class="field"><label>Шаҳр / ноҳия</label><select name="district"><option value="">— аввал вилоятро интихоб кунед —</option></select></div></div>
  <div class="row r2"><div class="field"><label>Намуди муассиса</label><select name="kind">${[['school', 'Мактаб №'], ['gym', 'Гимназия №'], ['lyc', 'Лицей №'], ['boarding', 'Мактаб-интернат №'], ['other', 'Дигар (бо ном)']].map(([k, l]) => `<option value="${k}" ${(v.kind || 'school') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
  <div class="field" data-f="num"><label>Рақам</label><input name="number" type="number" min="1" max="999" value="${esc(v.number ?? '')}" placeholder="12"></div>
  <div class="field hidden" data-f="nm"><label>Ном</label><input name="custom_name" value="${esc(v.custom_name || '')}" placeholder="Гимназияи Ғафуров"></div></div>
  <div class="idprev" data-f="prev"></div>`;
}
function bindIdentity(form, v = {}) {
  const g = n => form.elements[n];
  const fill = sel => { g('district').innerHTML = '<option value="">— интихоб кунед —</option>' + (GEO.find(r => r.key === g('region').value)?.districts || []).map(d => `<option ${d === sel ? 'selected' : ''}>${esc(d)}</option>`).join(''); };
  const upd = () => {
    const o = g('kind').value === 'other'; form.querySelector('[data-f=num]').classList.toggle('hidden', o); form.querySelector('[data-f=nm]').classList.toggle('hidden', !o);
    let t; try { const b = buildIdentity({ region: g('region').value, district: g('district').value, kind: g('kind').value, number: g('number').value, custom_name: g('custom_name').value }); t = `📍 <b>${esc(b.name)}</b> · ${esc(b.district)}`; }
    catch { t = '<span class="mut">Вилоят, шаҳр ва рақамро пур кунед — номи мактаб худкор сохта мешавад</span>'; }
    form.querySelector('[data-f=prev]').innerHTML = t;
  };
  g('region').onchange = () => { fill(); upd(); }; ['district', 'kind'].forEach(n => g(n).onchange = upd); ['number', 'custom_name'].forEach(n => g(n).oninput = upd);
  fill(v.city); upd();
}
const fld = (n, l, v = '', ph = '', type = 'text') => `<div class="field"><label>${l}</label><input name="${n}" type="${type}" value="${esc(v)}" placeholder="${ph}"></div>`;
async function postForce(url, body) {
  try { return await api(url, 'POST', body); }
  catch (err) { if (!err.dup) throw err; if (!await ask(err.message, 'Ҳа, сабт кардан')) return null; return api(url, 'POST', { ...body, force: true }); }
}

function authForm(m) {
  mode = m; show('authView'); $('#authMsg').textContent = '';
  $('#authTitle').textContent = m === 'register' ? 'Сабти номи мактаб' : 'Ворид шудан';
  const f = (n, l, t = 'text', ph = '', ac = 'off') => `<div class="field"><label>${l}</label>${t === 'password' ? `<div class="pwrap"><input name="${n}" type="password" autocomplete="${ac}"><button type="button" class="eye" aria-label="Паролро нишон додан">👁</button></div>` : `<input name="${n}" type="${t}" placeholder="${ph}" autocomplete="${ac}" autocapitalize="none" spellcheck="false">`}</div>`;
  $('#authForm').innerHTML = (m === 'register' ? identityFields() + f('director_name', 'Номи директор', 'text', '', 'name') : '') +
    f('login', m === 'register' ? 'Логин <span class="hint">(лотинӣ, барои суроғаи сайт низ)</span>' : 'Логин', 'text', '', 'username') +
    f('password', m === 'register' ? 'Парол <span class="hint">(ақаллан 8 аломат)</span>' : 'Парол', 'password', '', m === 'register' ? 'new-password' : 'current-password') +
    `<button class="btn full">${m === 'register' ? 'Сабти ном' : 'Ворид шудан'}</button>` +
    (m === 'login' ? '<p class="m-note">Паролро фаромӯш кардед? Ба шӯъбаи маорифи шаҳр ё ноҳияи худ муроҷиат кунед — онҳо пароли нав медиҳанд.</p>' : '<p class="m-note">Пас аз сабти ном шӯъбаи маорифи шаҳр ё ноҳия мактабро месанҷад ва тасдиқ мекунад. Бо сабти ном шумо қоидаҳои <a href="#" data-privacy>махфият ва ҳифзи маълумот</a>-ро қабул мекунед.</p>');
  const lg = $('#authForm [name=login]'); lg.placeholder = 'maktab12';
  if (m === 'register') { lg.oninput = () => { lg.value = cleanLogin(lg.value); }; bindIdentity($('#authForm')); }
}
document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => authForm(b.dataset.go));
$('#backBtn').onclick = () => show('landing');
$('#authForm').onsubmit = async e => {
  e.preventDefault();
  try { await api(mode === 'register' ? '/api/register' : '/api/login', 'POST', fd(e.target)); e.target.password.value = ''; await boot(); }
  catch (err) {
    say($('#authMsg'), err.message, true);
    // Корманди маориф (вазорат, раёсат, шӯъба) аз ин ҷо ворид намешавад — роҳи дурустро нишон медиҳем
    if (mode === 'login' && /нодуруст/.test(err.message)) {
      $('#authMsg').insertAdjacentHTML('beforeend', '<span class="mhint">Шумо корманди маориф (вазорат, раёсат ё шӯъба) ҳастед? Аз ин ҷо ворид шавед: <a href="maorif" id="toPanel">🏛 Даромад барои мақомоти маориф →</a></span>');
      $('#toPanel').onclick = ev => { const l = $('#authForm [name=login]').value.trim(); try { sessionStorage.setItem('mlogin', l); } catch { }
        const m = document.querySelector('#landing .mlink'); if (m && window.MAORIF_BACK) { ev.preventDefault(); show('landing'); m.click(); } };
    }
  }
};
$('#logout').onclick = async () => { idle.stop(); await api('/api/logout', 'POST').catch(() => {}); window.CHAT?.stop(); location.reload(); };
/* ---------- Бефаъолиятӣ: 30 дақиқа → баромади худкор ----------
   Маълумоти хонандагон дар экрани бепарастор намемонад; баъд пароли мактаб боз пурсида мешавад. Як дақиқа пеш огоҳӣ. */
const idle = (() => {
  const LIMIT = () => window.S_IDLE_MS || 30 * 60e3, evs = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'scroll'];
  let last = 0, ping = 0, iv = null, warned = false;
  const act = () => { last = Date.now(); warned = false; };
  async function tick() {
    if (!me) return stop();
    const quiet = Date.now() - last;
    if (quiet >= LIMIT()) {
      stop(); await fetch('/api/logout', { method: 'POST' }).catch(() => {}); window.CHAT?.stop();
      me = null; closeModal(); $('#main').innerHTML = ''; authForm('login');
      return say($('#authMsg'), 'Барои бехатарӣ: пас аз 30 дақиқаи бефаъолиятӣ сессия худкор баста шуд. Аз нав ворид шавед.', true);
    }
    if (!warned && quiet >= LIMIT() - 60e3) { warned = true; toast('Сессия пас аз 1 дақиқа барои бехатарӣ баста мешавад — барои давом ягон амал кунед'); }
    if (last > ping && Date.now() - ping > 10 * 60e3) { ping = Date.now(); fetch('/api/me').catch(() => {}); }   // мактаб фаъол аст — сессия дар сервер дароз мешавад
  }
  function start() { last = ping = Date.now(); warned = false; if (iv) return; evs.forEach(t => document.addEventListener(t, act, { passive: true, capture: true })); iv = setInterval(tick, Math.min(15e3, Math.max(500, LIMIT() / 6))); }
  function stop() { if (!iv) return; clearInterval(iv); iv = null; evs.forEach(t => document.removeEventListener(t, act, { capture: true })); }
  return { start, stop };
})();

/* ---------- Суроғаи QR-код (/?st=рақам): то даромад дар хотир мемонад, суроға фавран тоза мешавад ---------- */
(() => { const st = new URLSearchParams(location.search).get('st');
  if (st) { try { sessionStorage.setItem('openSt', st); } catch { } history.replaceState(null, '', '/'); } })();

/* ---------- Панел ---------- */
async function boot() {
  try { me = await api('/api/me'); } catch { return show('landing'); }
  if (me.status === 'pending') {
    $('#waitTitle').textContent = me.name;
    $('#waitText').innerHTML = `Мактаби шумо сабт шуд ва дар интизори тасдиқ аст. Шӯъбаи маорифи <b>${esc(me.city || '')}</b> онро месанҷад ва тасдиқ мекунад. Баъд аз тасдиқ ҳамаи имкониятҳо кушода мешаванд.`;
    return show('waitView');
  }
  $('#schoolName').textContent = me.name; show('app'); go(tab); window.CHAT?.start(); idle.start();
  if (me.must_change_pw) return forcePw();
  // Аз QR-код омадааст: корти хонанда фавран кушода мешавад
  let st = null; try { st = sessionStorage.getItem('openSt'); sessionStorage.removeItem('openSt'); } catch { }
  if (/^\d+$/.test(st || '')) detail(+st);
}
$('#waitRe').onclick = () => boot().then(() => { if (me?.status === 'pending') toast('Ҳанӯз тасдиқ нашудааст'); });
$('#waitOut').onclick = () => $('#logout').click();
function forcePw() {
  openModal(`<h2 class="t">Пароли нав гузоред</h2><p class="cnt">Шумо бо пароли муваққатӣ ворид шудед, ки онро шӯъбаи маориф дод. Барои бехатарӣ пароли нави худро гузоред.</p>
   <form id="fpw"><div class="field"><label>Пароли муваққатӣ</label><div class="pwrap"><input type="password" name="old_password" autocomplete="current-password"><button type="button" class="eye" aria-label="Паролро нишон додан">👁</button></div></div>
   <div class="row r2"><div class="field"><label>Пароли нав <span class="hint">(≥ 8 аломат)</span></label><div class="pwrap"><input type="password" name="new_password" autocomplete="new-password"><button type="button" class="eye" aria-label="Паролро нишон додан">👁</button></div></div><div class="field"><label>Такрори пароли нав</label><div class="pwrap"><input type="password" name="new2" autocomplete="new-password"><button type="button" class="eye" aria-label="Паролро нишон додан">👁</button></div></div></div>
   <button class="btn full">Захира кардан</button><div class="msg" id="fpwm"></div></form>`);
  $('#mx').classList.add('hidden'); $('#modal').dataset.lock = '1';
  $('#fpw').onsubmit = async e => {
    e.preventDefault(); const v = fd(e.target);
    if (v.new_password !== v.new2) return say($('#fpwm'), 'Паролҳои нав якхела нестанд', true);
    try { await api('/api/school/password', 'PUT', { old_password: v.old_password, new_password: v.new_password }); $('#mx').classList.remove('hidden'); delete $('#modal').dataset.lock; closeModal(); toast('Парол иваз шуд ✓'); }
    catch (err) { say($('#fpwm'), err.message, true); }
  };
}
$('#tabs').onclick = e => { const b = e.target.closest('[data-tab]'); if (b) go(b.dataset.tab); };
function go(t, arg) {
  if (tab === 'chat' && t !== 'chat') window.CHAT?.leave();
  tab = t; $('#main').onclick = null; document.querySelector(`#tabs [data-tab=${t}]`)?.scrollIntoView({ inline: 'center', block: 'nearest' }); document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
  const mn = $('#main'); mn.classList.remove('in'); void mn.offsetWidth; mn.classList.add('in');
  Promise.resolve(({ students: viewStudents, grads: viewGrads, transfers: viewTransfers, chat: () => CHAT.view(arg), stats: viewStats, schools: viewSchools, school: viewSchool })[t]())
    .catch(err => { if (!me) return; $('#main').innerHTML = `<div class="panel errbox"><h3>Маълумот бор нашуд</h3><p class="cnt">${esc(err.message)}</p><button class="btn" id="retry">↻ Боз кӯшиш кардан</button></div>`; $('#retry').onclick = () => go(t); });
  api('/api/transfers').then(d => { const c = $('#inCount'); c.textContent = d.incoming.length; c.classList.toggle('hidden', !d.incoming.length); }).catch(() => {});
}
