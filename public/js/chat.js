// Чат байни мактабҳо (дар барномаи мактаб): матн, сурат, видео ва ҳар файл — бе маҳдудияти ҳаҷм;
// ✓ фиристода · ✓✓ расид · ✓✓ сабз — хонда шуд; онлайн / «менависад…»; профили мактаб (вилоят, ноҳия, директор).
// Аз app.js истифода мебарад: $, esc, api, toast, openModal, me, go, tab, sInit, NEWS, compress, regionName.
window.CHAT = (() => {
  let es = null, errs = 0, convs = [], unread = 0, cur = null, presT = null, typingSent = 0, schoolsAll = null, searchT = null, ding = null, tmp = 0;
  let atts = [];                                   // файлҳои интихобшуда то фиристодан: { file, blob, url }
  let hd = false;                                  // «Сифати аслӣ»: сурат бе хурд кардан фиристода мешавад
  let blobs = [];                                  // blob-суроғаҳои файлҳои худамон, ки ҳоло дар экран ҳастанд
  const drafts = new Map();                        // матни нотамом барои ҳар сӯҳбат
  const queue = new Set();                         // паёмҳои дар роҳ (ё нафиристодашуда) дар ҳамаи сӯҳбатҳо — ҳангоми гузаштан ба сӯҳбати дигар гум намешаванд
  const CHUNK = 4 * 1024 * 1024, TEXT_MAX = 65536, GROUP_MS = 5 * 60 * 1000;
  const DEMO = !!window.MOCK_FILE;
  const fileUrl = (id, dl) => DEMO ? window.MOCK_FILE(id) : `/api/chat/file/${id}${dl ? '?dl=1' : ''}`;
  const cidBase = Math.random().toString(36).slice(2, 8);
  const hhmm = d => new Date(d).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  const dkey = d => new Date(d).toDateString();
  const dayLabel = d => { const t = new Date(d), n = new Date(), y = new Date(); y.setDate(n.getDate() - 1);
    return t.toDateString() === n.toDateString() ? 'Имрӯз' : t.toDateString() === y.toDateString() ? 'Дирӯз' : NEWS.dateShort(d); };
  const ago = d => { if (!d) return 'офлайн'; const t = new Date(d); return 'охирин бор: ' + (dayLabel(t) === 'Имрӯз' ? 'имрӯз ' : dayLabel(t) === 'Дирӯз' ? 'дирӯз ' : dayLabel(t) + ', ') + hhmm(t); };
  const size = n => n < 1024 ? n + ' Б' : n < 1048576 ? (n / 1024).toFixed(0) + ' КБ' : n < 1073741824 ? (n / 1048576).toFixed(1).replace('.0', '') + ' МБ' : (n / 1073741824).toFixed(2) + ' ГБ';
  const kind = t => /^image\/(jpeg|png|webp|gif)$/.test(t || '') ? 'img' : /^video\/(mp4|webm|quicktime|ogg)$/.test(t || '') ? 'vid' : /^audio\//.test(t || '') ? 'aud' : 'file';
  const link = t => esc(t).replace(/https?:\/\/[^\s<]+/g, u => `<a href="${u}" target="_blank" rel="noopener nofollow">${u}</a>`);
  const tick = m => m.failed ? '<i class="tk f" title="Фиристода нашуд">!</i>' : m.pending ? '<i class="tk p" title="Фиристода мешавад">🕓</i>' : m.read_at ? '<i class="tk r" title="Хонда шуд">✓✓</i>' : m.delivered_at ? '<i class="tk d" title="Расид">✓✓</i>' : '<i class="tk s" title="Фиристода шуд">✓</i>';
  const preview = m => { const k = m.file_id || m.local ? kind(m.file_type) : ''; const f = k === 'img' ? '📷 Сурат' : k === 'vid' ? '🎬 Видео' : k === 'aud' ? '🎵 Аудио' : k ? '📎 ' + (m.file_name || 'Файл') : '';
    return [f, m.body && m.body.slice(0, 200)].filter(Boolean).join(' · ') || ''; };
  const sav = (name, on, big) => `<span class="sav chav${big ? ' big' : ''}">${esc(sInit(name))}${on ? '<i class="on"></i>' : ''}</span>`;
  const TYPING = '<em class="typ">менависад<i class="dots"><b></b><b></b><b></b></i></em>';
  const isTmp = m => String(m.id).startsWith('tmp');
  const sameGroup = (a, b) => a && b && a.from_school === b.from_school && dkey(a.created_at) === dkey(b.created_at) && Math.abs(new Date(b.created_at) - new Date(a.created_at)) < GROUP_MS;
  const EMO = '😀 😃 😄 😁 😊 🙂 😉 😍 🥰 😘 😎 🤗 🤔 😐 😮 😢 😭 😅 😂 🤣 😇 🥳 😴 😷 🙏 🤲 👍 👎 👌 ✌️ 👏 🙌 💪 🤝 👋 ✋ 👀 ❤️ 💛 💚 💙 💜 🧡 🤍 💯 ✅ ❌ ⚠️ ❗ ❓ 🔥 ⭐ 🌟 ✨ 🎉 🎊 🎁 🏆 🥇 🎓 📚 📖 ✏️ 📝 📌 📎 📅 ⏰ 📞 📱 💻 🖨️ 📄 📊 📈 🏫 🏛️ 🇹🇯 🌷 🌹 🌸 ☀️ 🌙 ☕ 🍵 🍉 🚗 🚌 ✈️ 🏠 🔔 💬'.split(' ');

  /* ---------- Пайвасти зинда ---------- */
  function start() {
    if (es) return;
    const ES = window.ChatStream || (typeof EventSource !== 'undefined' ? () => new EventSource('/api/chat/stream') : null);
    if (!ES) return;
    es = ES();
    let hellos = 0;   // пас аз қатъ шудани интернет пайваст худ барқарор мешавад — он чӣ дар ин муддат омад, аз нав гирифта мешавад
    es.addEventListener('hello', () => { errs = 0; if (hellos++) resync(); });
    es.addEventListener('message', e => onMessage(JSON.parse(e.data)));
    es.addEventListener('status', e => onStatus(JSON.parse(e.data)));
    es.addEventListener('presence', e => onPresence(JSON.parse(e.data)));
    es.addEventListener('typing', e => onTyping(JSON.parse(e.data)));
    es.addEventListener('transfer', e => onTransfer(JSON.parse(e.data)));
    es.addEventListener('error', () => { if (++errs >= 3) { errs = 0; api('/api/me').catch(() => { }); } });   // агар сессия тамом шуда бошад, api() ба саҳифаи даромад мебарад
    refreshUnread();
  }
  function resync() {
    refreshUnread();
    if (tab === 'chat' && $('#chlist')) { loadConvs(); if (cur) open(cur.peer, true); }
  }
  function stop() { if (es) { es.close(); es = null; } cur = null; clearInterval(presT); unread = 0; badge(); }
  async function refreshUnread() { try { unread = (await api('/api/chat/unread', 'GET', undefined, true)).n; badge(); } catch { } }
  function badge() {
    const c = $('#chCount'); if (c) { c.textContent = unread > 99 ? '99+' : unread; c.classList.toggle('hidden', !unread); }
    document.title = (unread ? `(${unread}) ` : '') + 'АРХИВ — Феҳристи хонандагон';
  }
  function chime() {   // садои нарм бе файл
    try { ding = ding || new (window.AudioContext || window.webkitAudioContext)(); const t = ding.currentTime;
      [[880, 0], [1320, .11]].forEach(([f, d]) => { const o = ding.createOscillator(), g = ding.createGain(); o.frequency.value = f; o.type = 'sine';
        g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(.08, t + d + .02); g.gain.exponentialRampToValueAtTime(.0001, t + d + .35);
        o.connect(g).connect(ding.destination); o.start(t + d); o.stop(t + d + .4); }); } catch { }
  }

  /* ---------- Огоҳиномаи интиқол: дархости нав, қабул, рад ё бекор ---------- */
  function onTransfer(d) {
    chime();
    const who = `«${d.school || ''}»`;
    toast(d.kind === 'new' ? `🔔 Дархости нави интиқол: ${d.student || ''} аз ${who}` : d.kind === 'accepted' ? `✓ ${who} хонандаро қабул кард` : d.kind === 'rejected' ? `✕ ${who} дархости интиқолро рад кард` : `Дархости интиқол аз ${who} бекор шуд`);
    if (tab === 'transfers') go('transfers');
    else api('/api/transfers', 'GET', undefined, true).then(r => { const c = $('#inCount'); c.textContent = r.incoming.length; c.classList.toggle('hidden', !r.incoming.length); c.classList.remove('ping'); void c.offsetWidth; c.classList.add('ping'); }).catch(() => { });
  }

  /* ---------- Рӯйдодҳо ---------- */
  function onMessage(m) {
    const peer = m.from_school === me.id ? m.to_school : m.from_school, mine = m.from_school === me.id;
    const isOpen = cur && cur.peer === peer && tab === 'chat';
    if (!mine) { const c0 = convs.find(x => x.peer === peer); if (c0) c0.typing = 0; if (cur && cur.peer === peer) { cur.typing = 0; headStatus(); } }   // паём омад — «менависад…» тамом
    if (cur && cur.peer === peer) {
      const t = mine && m.cid && cur.msgs.find(x => (x.pending || x.failed) && x.cid === m.cid);
      t ? settle(t, m) : addMsg(m);
      if (!mine && isOpen && document.visibilityState === 'visible') markRead();
    }
    if (!mine && !(isOpen && document.visibilityState === 'visible')) {
      unread++; badge(); chime();
      const c = convs.find(x => x.peer === peer);
      if (!isOpen) toast(`💬 ${m.from_name || (c ? c.name : 'Паёми нав')}: ${preview(m).slice(0, 60)}`);
    }
    const c = convs.find(x => x.peer === peer);
    if (c) { Object.assign(c, m, { peer, unread: (c.unread || 0) + (!mine && !(isOpen && document.visibilityState === 'visible') ? 1 : 0) }); convs = [c, ...convs.filter(x => x !== c)]; drawList(); }
    else if (tab === 'chat') loadConvs();
  }
  function onStatus(s) {
    const set = new Set(s.ids);
    if (cur) cur.msgs.forEach(m => { if (set.has(m.id)) { if (s.delivered_at) m.delivered_at = m.delivered_at || s.delivered_at; if (s.read_at) m.read_at = s.read_at; const el = $(`#chm [data-id="${m.id}"] .tk`); if (el) el.outerHTML = tick(m); } });
    convs.forEach(c => { if (set.has(c.id)) { if (s.delivered_at) c.delivered_at = c.delivered_at || s.delivered_at; if (s.read_at) c.read_at = s.read_at; } });
    drawList();
  }
  function onPresence(p) {
    convs.forEach(c => { if (c.peer === p.school) { c.online = p.online; if (p.last_seen) c.last_seen = p.last_seen; } });
    if (cur && cur.peer === p.school) { cur.info.online = p.online; if (p.last_seen) cur.info.last_seen = p.last_seen; headStatus(); }
    drawList();
  }
  function onTyping(t) {
    const c = convs.find(x => x.peer === t.school); if (c) { c.typing = Date.now(); drawList(); setTimeout(drawList, 5200); }
    if (cur && cur.peer === t.school) { cur.typing = Date.now(); headStatus(); setTimeout(headStatus, 5200); }
  }

  /* ---------- Бахши «Чат» ---------- */
  async function view(openPeer) {
    $('#main').innerHTML = `<div class="chat" id="chat">
      <aside class="chl"><div class="chlh"><h2>💬 Чат</h2><small>бо директорони мактабҳо</small></div>
        <div class="chs"><input id="chq" placeholder="🔍 Ҷустуҷӯ: мактаб ё директор" autocomplete="off"></div>
        <div class="chlist" id="chlist"><div class="m-loading"><span></span></div></div></aside>
      <section class="chv" id="chv"><div class="chempty"><span>💬</span><h3>Чати мактабҳо</h3><p>Мактаб ё директорро дар ҷустуҷӯ ёбед ва зер кунед — сӯҳбат кушода мешавад.<br>Матн, сурат, видео ва ҳар гуна файл — бе маҳдудияти ҳаҷм.</p>
        <div class="chlegend"><span><i class="tk s">✓</i> фиристода шуд</span><span><i class="tk d">✓✓</i> расид</span><span><i class="tk r">✓✓</i> хонда шуд</span></div></div></section></div>`;
    fit(); window.onresize = fit;
    $('#chq').oninput = () => { clearTimeout(searchT); searchT = setTimeout(drawList, 200); };
    $('#chlist').onclick = e => { const b = e.target.closest('[data-peer]'); if (b) open(+b.dataset.peer); };
    await loadConvs();
    if (openPeer) open(openPeer); else if (cur) open(cur.peer, true);
  }
  function fit() { const c = $('#chat'); if (!c) { window.onresize = null; return; } c.style.height = Math.max(420, innerHeight - c.getBoundingClientRect().top - 14) + 'px'; }
  async function loadConvs() {
    try { convs = await api('/api/chat/conversations', 'GET', undefined, true); } catch (err) { if ($('#chlist')) $('#chlist').innerHTML = `<p class="empty">${esc(err.message)}</p>`; return; }
    unread = convs.reduce((a, c) => a + (c.unread || 0), 0); badge();
    if (!convs.length && !schoolsAll) { try { schoolsAll = await api('/api/chat/search', 'GET', undefined, true); } catch { schoolsAll = []; } }
    drawList();
  }
  const schoolBtn = s => `<button class="chi" data-peer="${s.id}">${sav(s.name, s.online)}
    <span class="chim"><b>${esc(s.name)}</b><small>${esc([s.director_name, s.city].filter(Boolean).join(' · '))}</small></span></button>`;
  async function drawList() {
    const box = $('#chlist'); if (!box) return;
    const q = ($('#chq')?.value || '').trim();
    if (q) {
      let res; try { res = await api('/api/chat/search?q=' + encodeURIComponent(q), 'GET', undefined, true); } catch (err) { box.innerHTML = `<p class="empty">${esc(err.message)}</p>`; return; }
      if (($('#chq')?.value || '').trim() !== q) return;
      box.innerHTML = res.length ? `<div class="chsec">Мактабҳо · ${res.length}</div>` + res.map(schoolBtn).join('') : '<p class="empty">Мактаб ёфт нашуд.</p>';
      return;
    }
    const now = Date.now();
    box.innerHTML = convs.length ? convs.map(c => { const mine = c.from_school === me.id, typing = c.typing && now - c.typing < 5000;
      return `<button class="chi ${cur && cur.peer === c.peer ? 'on' : ''} ${c.unread ? 'un' : ''}" data-peer="${c.peer}" title="${esc([c.name, c.director_name && 'Директор: ' + c.director_name, c.city].filter(Boolean).join(' · '))}">${sav(c.name, c.online)}
        <span class="chim"><b>${esc(c.name)}</b><small>${typing ? TYPING : (mine ? tick(c) + ' ' : '') + esc(preview(c))}</small></span>
        <span class="chir"><time>${dayLabel(c.created_at) === 'Имрӯз' ? hhmm(c.created_at) : dayLabel(c.created_at)}</time>${c.unread ? `<em>${c.unread}</em>` : ''}</span></button>`; }).join('')
      : `<div class="chstart"><p>Ҳоло сӯҳбат нест. Мактабро интихоб кунед ё дар боло ҷустуҷӯ кунед:</p></div>` + (schoolsAll || []).map(schoolBtn).join('');
  }

  /* ---------- Сӯҳбат ---------- */
  async function open(peer, keep) {
    let info; try { info = await api('/api/chat/peer/' + peer, 'GET', undefined, true); } catch (err) { return toast(err.message); }
    if (!keep || !cur || cur.peer !== peer) { cur = { peer, info, msgs: [], more: false, typing: 0, newBelow: 0 }; freeBlobs(); }
    else cur.info = info;
    $('#chat')?.classList.add('open');
    const v = $('#chv'); if (!v) return;
    v.innerHTML = `<header class="chh"><button type="button" class="chback" aria-label="Бозгашт">‹</button>
        <button type="button" class="chhp" title="Маълумот дар бораи мактаб">${sav(info.name, info.online)}<span class="chhn"><b>${esc(info.name)}</b>${info.director_name ? `<small class="chdr">👤 Директор: ${esc(info.director_name)}</small>` : ''}<small id="chst"></small></span></button>
        <button type="button" class="chinfo" title="Маълумот дар бораи мактаб" aria-label="Маълумот дар бораи мактаб">i</button></header>
      <div class="chm" id="chm"><div class="m-loading"><span></span></div></div><div class="chfd" id="chfd"><span></span></div>
      <button type="button" class="chdown hidden" id="chdown" aria-label="Ба паёмҳои нав">⌄<em class="hidden"></em></button>
      ${info.can_send ? `<div class="chatt hidden" id="chatt"></div><div class="chemo hidden" id="chemo"></div>
      <form class="chin" id="chin" data-free><div class="chbox"><button type="button" class="chemb" id="chemb" aria-label="Смайлик">😊</button>
        <textarea id="cht" rows="1" placeholder="Паём…"></textarea>
        <button type="button" class="chclip" id="chclip" title="Сурат, видео ё файл (ҳаҷм маҳдуд нест)" aria-label="Илова кардани файл">📎</button></div>
        <input type="file" id="chfile" multiple hidden><button class="chsend" aria-label="Фиристодан">➤</button></form>`
      : '<div class="chno">🔒 Ин мактаб ҳоло дастрас нест — паём фиристода намешавад. Таърихи сӯҳбат боқӣ мемонад.</div>'}
      <aside class="chp" id="chp" aria-hidden="true"></aside>`;
    headStatus(); drawList();
    v.querySelector('.chback').onclick = () => { cur = null; closeProfile(); $('#chat').classList.remove('open'); clearInterval(presT); drawList(); };
    v.querySelector('.chhp').onclick = v.querySelector('.chinfo').onclick = openProfile;
    clearInterval(presT); presT = setInterval(async () => { if (!cur || tab !== 'chat') return clearInterval(presT);
      try { const i = await api('/api/chat/peer/' + cur.peer, 'GET', undefined, true); cur.info.online = i.online; cur.info.last_seen = i.last_seen; headStatus(); } catch { } }, 30000);
    try { const d = await api(`/api/chat/peer/${peer}/messages`, 'GET', undefined, true); if (!cur || cur.peer !== peer) return;
      const keepTmp = [...queue].filter(t => t.to_school === peer && isTmp(t) && !t.removed); cur.msgs = [...d.messages, ...keepTmp]; cur.more = d.more; }
    catch (err) { $('#chm').innerHTML = `<p class="empty">${esc(err.message)}</p>`; return; }
    const un = cur.msgs.filter(m => m.from_school === peer && !m.read_at);
    cur.unreadFrom = un.length ? un[0].id : null; cur.unreadN = un.length;
    drawMsgs(true); markRead();
    if (info.can_send) bindComposer();
    const m = $('#chm');
    let fdT = null;
    m.onscroll = () => { const near = m.scrollHeight - m.scrollTop - m.clientHeight < 80; if (cur) cur.stick = near; if (near && cur) { cur.newBelow = 0; fab(false); }
      // санаи гурӯҳи болоӣ дар болои экран (вақте ки чипи худи сана аз экран баромадааст)
      const fd = $('#chfd'); if (!fd) return; let lab = null;
      for (const d of m.querySelectorAll('.cday')) { if (d.offsetTop - m.scrollTop < 4) lab = d; else break; }
      if (lab && m.scrollTop > 30) { fd.firstChild.textContent = lab.textContent; fd.classList.add('on'); clearTimeout(fdT); fdT = setTimeout(() => fd.classList.remove('on'), 1400); }
      else fd.classList.remove('on'); };
    $('#chdown').onclick = () => { m.scrollTo({ top: m.scrollHeight, behavior: 'smooth' }); if (cur) cur.newBelow = 0; fab(false); };
    m.onclick = e => {
      const im = e.target.closest('[data-img]'); if (im) { e.preventDefault(); lightbox(im.dataset.img, im.dataset.fid); return; }
      const r = e.target.closest('[data-retry]'); if (r) { const t = cur.msgs.find(x => x.id === r.dataset.retry); if (t) run(t); return; }
      const x = e.target.closest('[data-cancel]'); if (x) { cancel(x.dataset.cancel); return; }
      if (e.target.closest('.chmore')) older();
    };
  }
  function headStatus() {
    if (!cur) return;
    const typing = cur.typing && Date.now() - cur.typing < 5000, st = cur.info.online ? '<span class="onl">● онлайн</span>' : esc(ago(cur.info.last_seen));
    const el = $('#chst'); if (el) el.innerHTML = typing ? TYPING : st;
    const ps = $('#chpst'); if (ps) ps.innerHTML = st;
    document.querySelectorAll('.chh .sav, .chpa .sav').forEach(a => { const i = a.querySelector('i.on'); if (cur.info.online && !i) a.insertAdjacentHTML('beforeend', '<i class="on"></i>'); if (!cur.info.online && i) i.remove(); });
  }
  function fab(show) {
    const b = $('#chdown'); if (!b) return;
    b.classList.toggle('hidden', !show);
    const n = b.querySelector('em'); n.textContent = cur?.newBelow || ''; n.classList.toggle('hidden', !cur?.newBelow);
  }
  function lightbox(url, fid) {
    const dl = fid ? `<div class="lbxa"><a class="btn ghost sm" href="${fileUrl(fid, true)}" download>⬇ Боргирӣ</a></div>` : '';
    openModal(`<img class="lbx" src="${url}" alt="">${dl}`);
  }

  /* ---------- Профили мактаб: танҳо вилоят, шаҳр/ноҳия ва директор (маълумоти дохилии мактаб нишон дода намешавад) ---------- */
  async function openProfile() {
    const p = $('#chp'); if (!cur || !p) return;
    hideEmoji();
    const i = cur.info, peer = cur.peer;
    const row = (ic, k, v) => v ? `<div><span class="chpi">${ic}</span><span><dt>${k}</dt><dd>${esc(v)}</dd></span></div>` : '';
    p.innerHTML = `<header class="chph"><button type="button" class="chpx" aria-label="Пӯшидан">✕</button><b>Маълумот дар бораи мактаб</b></header>
      <div class="chpb"><div class="chpa">${sav(i.name, i.online, true)}<h3>${esc(i.name)}</h3><p id="chpst"></p></div>
        <dl class="chpd">${row('🏛️', 'Вилоят', regionName(i.region))}${row('📍', 'Шаҳр / ноҳия', i.city)}${row('👤', 'Директор', i.director_name)}</dl>
        ${i.can_send ? '' : '<p class="chpno">🔒 Ин мактаб ҳоло дастрас нест</p>'}
        <div class="chpm" id="chpm"><div class="m-loading"><span></span></div></div></div>
      ${i.can_send ? '<div class="chpf"><button type="button" class="btn full chpgo">💬 Навиштан</button></div>' : ''}`;
    headStatus();
    p.classList.add('on'); p.setAttribute('aria-hidden', 'false');
    p.querySelector('.chpx').onclick = closeProfile;
    p.querySelector('.chpgo')?.addEventListener('click', () => { closeProfile(); $('#cht')?.focus(); });
    p.onclick = e => {
      const im = e.target.closest('[data-img]'); if (im) { e.preventDefault(); lightbox(im.dataset.img, im.dataset.fid); return; }
      const vd = e.target.closest('[data-vid]'); if (vd) { e.preventDefault(); openModal(`<video class="lbx" src="${vd.dataset.vid}" controls autoplay playsinline></video>`); return; }
    };
    let d; try { d = await api(`/api/chat/peer/${peer}/media`, 'GET', undefined, true); } catch (err) { if ($('#chpm')) $('#chpm').innerHTML = `<p class="chpe">${esc(err.message)}</p>`; return; }
    if (!cur || cur.peer !== peer || !$('#chpm')) return;
    const vis = d.items.filter(x => ['img', 'vid'].includes(kind(x.file_type))).slice(0, 60), files = d.items.filter(x => !['img', 'vid'].includes(kind(x.file_type))).slice(0, 60);
    $('#chpm').innerHTML = `<h4>Сурат ва видео <small>${vis.length}</small></h4>` + (vis.length ? `<div class="chpg">${vis.map(x => { const u = fileUrl(x.file_id);
        return kind(x.file_type) === 'img' ? `<a href="${u}" data-img="${u}" data-fid="${x.file_id}"><img src="${u}" alt="" loading="lazy"></a>`
          : `<a href="${u}" data-vid="${u}"><video src="${u}" preload="metadata" muted playsinline></video><i>▶</i></a>`; }).join('')}</div>` : '<p class="chpe">Ҳоло нест</p>')
      + `<h4>Файлҳо <small>${files.length}</small></h4>` + (files.length ? files.map(x => fileCard(x, fileUrl(x.file_id, true), dayLabel(x.created_at))).join('') : '<p class="chpe">Ҳоло нест</p>')
      + (d.total > d.items.length ? `<p class="chpe">… ва боз ${d.total - d.items.length} файли пештара дар сӯҳбат</p>` : '');
  }
  function closeProfile() { const p = $('#chp'); if (p) { p.classList.remove('on'); p.setAttribute('aria-hidden', 'true'); } }
  document.addEventListener('keydown', e => { if (e.key !== 'Escape') return; hideEmoji(); if ($('#chp.on') && $('#modal')?.classList.contains('hidden')) closeProfile(); });

  /* ---------- Ҳубобчаҳо ---------- */
  const fileCard = (m, href, extra) => `<a class="chf" href="${href}" download="${esc(m.file_name || 'файл')}"><span class="chfi">${esc(((m.file_name || '').split('.').pop() || 'файл').slice(0, 4).toUpperCase())}</span>
    <span class="chfn"><b>${esc(m.file_name || 'Файл')}</b><small>${[m.file_size ? size(m.file_size) : '', extra].filter(Boolean).join(' · ')}</small></span><i>⬇</i></a>`;
  const progText = m => !m.started ? `дар навбат · ${size(m.file_size || 0)}` : `${Math.round((m.progress || 0) * 100)}% · ${size(Math.round((m.progress || 0) * (m.file_size || 0)))} / ${size(m.file_size || 0)}`;
  function msgHtml(m, cont) {
    const mine = m.from_school === me.id, hasFile = m.file_id || m.local, k = hasFile ? kind(m.file_type) : '';
    let media = '';
    if (hasFile) {
      const url = m.file_id ? fileUrl(m.file_id) : m.local;
      if (k === 'img') media = `<a class="chimg" href="${url}" data-img="${url}"${m.file_id ? ` data-fid="${m.file_id}"` : ''}><img src="${url}" alt="" loading="lazy"></a>`;
      else if (k === 'vid') media = `<video class="chvid" src="${url}" controls preload="metadata" playsinline></video>`;
      else if (k === 'aud') media = `<audio class="chaud" src="${url}" controls preload="metadata"></audio>`;
      else media = fileCard(m, m.file_id ? fileUrl(m.file_id, true) : url);
    }
    let st = '';
    if (m.failed) st = `<div class="chup"><span class="cherr">⚠ ${esc(m.error || 'Фиристода нашуд')}</span><button type="button" class="chretry" data-retry="${m.id}">↻ Боз фиристодан</button><button type="button" class="chcancel" data-cancel="${m.id}" aria-label="Нест кардан">✕</button></div>`;
    else if (m.pending && hasFile) st = `<div class="chup"><div class="chprog"><i style="width:${Math.round((m.progress || 0) * 100)}%"></i></div><small class="chpct">${progText(m)}</small><button type="button" class="chcancel" data-cancel="${m.id}" aria-label="Бекор кардан">✕</button></div>`;
    // вақт мисли WhatsApp: дар охири сатри охирин (ҷои холӣ .cms), болои сурат ё дар поёни файл
    const lay = !media ? '' : m.body ? ' hasmedia' : k === 'img' && !st ? ' hasmedia ovl' : ' hasmedia padb';
    return `<div class="cmsg ${mine ? 'me' : 'them'}${cont ? ' cont' : ''}${lay}${m.failed ? ' fail' : ''}" data-id="${m.id}">${media}${st}${m.body ? `<p data-raw>${link(m.body)}<span class="cms"></span></p>` : ''}<span class="cmt">${hhmm(m.created_at)}${mine ? tick(m) : ''}</span></div>`;
  }
  function drawMsgs(toBottom) {
    const box = $('#chm'); if (!box || !cur) return;
    let last = '', prev = null, html = cur.more ? '<button type="button" class="btn ghost sm chmore">Паёмҳои пештара</button>' : '';
    if (!cur.msgs.length) html += `<div class="chhello"><span>👋</span><p>Сӯҳбатро бо «${esc(cur.info.name)}» оғоз кунед.</p></div>`;
    cur.msgs.forEach(m => {
      const k = dkey(m.created_at); if (k !== last) { html += `<div class="cday"><span>${dayLabel(m.created_at)}</span></div>`; last = k; prev = null; }
      if (m.id === cur.unreadFrom) { html += `<div class="cunread" id="cunr"><span>${cur.unreadN} паёми нахонда</span></div>`; prev = null; }
      html += msgHtml(m, sameGroup(prev, m)); prev = m;
    });
    box.innerHTML = html; freeBlobs();
    if (toBottom) {
      const u = $('#cunr');
      if (u && u.offsetTop > box.clientHeight * .6) { cur.stick = false; box.scrollTop = u.offsetTop - 70; }
      else { cur.stick = true; box.scrollTop = box.scrollHeight; scrollWhenLoaded(box, box); }
    }
  }
  const scrollWhenLoaded = (box, root) => root.querySelectorAll('img,video').forEach(x => x.addEventListener(x.tagName === 'IMG' ? 'load' : 'loadedmetadata', () => { if (cur && cur.stick !== false) box.scrollTop = box.scrollHeight; }, { once: true }));
  // паёми навро танҳо илова мекунад (бе аз нав кашидани ҳамаи сурату видеоҳо)
  function addMsg(m) {
    if (!cur) return;
    const box = $('#chm');
    const i = cur.msgs.findIndex(x => x.id === m.id);
    if (i >= 0) {   // аллакай ҳаст (масалан, ҷавоби сервер ва ҷараён ҳарду омаданд): танҳо ✓ нав мешавад, сурат аз нав бор намешавад
      const x = cur.msgs[i]; x.delivered_at = x.delivered_at || m.delivered_at; x.read_at = x.read_at || m.read_at;
      const tk = box?.querySelector(`[data-id="${m.id}"] .tk`); if (tk) tk.outerHTML = tick(x); return;
    }
    const firstTmp = cur.msgs.findIndex(isTmp), pos = isTmp(m) || firstTmp < 0 ? cur.msgs.length : firstTmp, prev = cur.msgs[pos - 1], next = cur.msgs[pos];
    cur.msgs.splice(pos, 0, m);
    if (!box || box.querySelector('.m-loading')) return;
    const near = box.scrollHeight - box.scrollTop - box.clientHeight < 140 || m.from_school === me.id;
    box.querySelector('.chhello')?.remove();
    const newDay = !prev || dkey(prev.created_at) !== dkey(m.created_at);
    const html = (newDay ? `<div class="cday"><span>${dayLabel(m.created_at)}</span></div>` : '') + msgHtml(m, !newDay && sameGroup(prev, m));
    const before = next && box.querySelector(`[data-id="${next.id}"]`);
    before ? before.insertAdjacentHTML('beforebegin', html) : box.insertAdjacentHTML('beforeend', html);
    if (near) { cur.stick = true; box.scrollTop = box.scrollHeight; const el = box.querySelector(`[data-id="${m.id}"]`); if (el) scrollWhenLoaded(box, el); }
    else { if (m.from_school !== me.id) cur.newBelow = (cur.newBelow || 0) + 1; fab(true); }
  }
  // ҳубобчаи «🕓» ба паёми сервер табдил меёбад: сурат/видео аз нав бор намешавад, танҳо ✓ ва суроғаҳо иваз мешаванд
  function settle(t, m) {
    const el = $(`#chm [data-id="${t.id}"]`);
    if (cur.msgs.some(x => x.id === m.id)) { cur.msgs = cur.msgs.filter(x => x !== t); el?.remove(); return; }
    Object.keys(t).forEach(k => { if (k !== 'local') delete t[k]; }); Object.assign(t, m);
    cur.msgs.sort((a, b) => (isTmp(a) ? 1 : 0) - (isTmp(b) ? 1 : 0) || String(a.id).localeCompare(String(b.id), undefined, { numeric: true }));
    if (!el) return;
    el.dataset.id = m.id; el.classList.remove('fail'); el.querySelector('.chup')?.remove();
    if (el.classList.contains('padb') && !m.body && kind(m.file_type) === 'img') { el.classList.remove('padb'); el.classList.add('ovl'); }
    const tk = el.querySelector('.tk'); if (tk) tk.outerHTML = tick(m);
    const im = el.querySelector('[data-img]'); if (im) { im.dataset.img = fileUrl(m.file_id); im.dataset.fid = m.file_id; im.href = fileUrl(m.file_id); }
    const fl = el.querySelector('a.chf'); if (fl) fl.href = fileUrl(m.file_id, true);
  }
  function redraw(t) { const el = $(`#chm [data-id="${t.id}"]`); if (el) el.outerHTML = msgHtml(t, el.classList.contains('cont')); }
  function freeBlobs() {   // blob-ҳое, ки дигар дар экран нестанд, озод мешаванд
    const used = new Set([...queue, ...(cur?.msgs || [])].filter(m => isTmp(m) && m.local).map(m => m.local));
    blobs = blobs.filter(u => used.has(u) || (URL.revokeObjectURL(u), false));
  }
  async function older() {
    if (!cur) return;
    const first = cur.msgs.find(m => !isTmp(m)); if (!first) return;
    const box = $('#chm'), h = box.scrollHeight;
    try { const d = await api(`/api/chat/peer/${cur.peer}/messages?before=${first.id}`, 'GET', undefined, true); cur.msgs = [...d.messages, ...cur.msgs]; cur.more = d.more; }
    catch (err) { return toast(err.message); }
    cur.stick = false; drawMsgs(false); box.scrollTop = box.scrollHeight - h;
  }
  async function markRead() {
    if (!cur || document.visibilityState !== 'visible' || tab !== 'chat') return;
    if (!cur.msgs.some(m => m.from_school === cur.peer && !m.read_at)) return;
    try { const r = await api(`/api/chat/peer/${cur.peer}/read`, 'POST', undefined, true); cur.msgs.forEach(m => { if (m.from_school === cur.peer) m.read_at = m.read_at || new Date().toISOString(); });
      const c = convs.find(x => x.peer === cur.peer); if (c) { unread = Math.max(0, unread - (c.unread || 0)); c.unread = 0; } else if (r.n) unread = Math.max(0, unread - r.n);
      badge(); drawList(); } catch { }
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') markRead(); });

  /* ---------- Навиштан ---------- */
  function bindComposer() {
    const t = $('#cht'), f = $('#chin'), peer = cur.peer;
    const grow = () => { t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 140) + 'px'; };
    t.value = drafts.get(peer) || ''; grow();
    t.oninput = () => { grow(); drafts.set(peer, t.value);
      if (Date.now() - typingSent > 3000 && t.value.trim()) { typingSent = Date.now(); api(`/api/chat/peer/${peer}/typing`, 'POST', undefined, true).catch(() => { }); } };
    t.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !matchMedia('(pointer: coarse)').matches) { e.preventDefault(); sendNow(); } };
    $('#chclip').onclick = () => $('#chfile').click();
    $('#chfile').onchange = e => { const fl = [...e.target.files]; e.target.value = ''; if (fl.length) attach(fl); };
    $('#chemb').onclick = e => { e.stopPropagation(); toggleEmoji(); };
    f.onsubmit = e => { e.preventDefault(); sendNow(); };
    // кашидан ва партофтани файл ба сӯҳбат
    const v = $('#chv'); v.ondragover = e => { e.preventDefault(); v.classList.add('drop'); }; v.ondragleave = e => { if (!v.contains(e.relatedTarget)) v.classList.remove('drop'); };
    v.ondrop = e => { e.preventDefault(); v.classList.remove('drop'); const fl = [...(e.dataTransfer?.files || [])]; if (fl.length) attach(fl); };
    t.onpaste = e => { const fl = [...(e.clipboardData?.files || [])]; if (fl.length) { e.preventDefault(); attach(fl); } };
    atts.forEach(a => URL.revokeObjectURL(a.url)); atts = []; drawAtt();
    setTimeout(() => { if (!matchMedia('(pointer: coarse)').matches) t.focus(); }, 50);
  }
  function toggleEmoji() {
    const p = $('#chemo'); if (!p) return;
    if (!p.classList.contains('hidden')) return hideEmoji();
    if (!p.innerHTML) { p.innerHTML = EMO.map(e => `<button type="button">${e}</button>`).join('');
      p.onclick = e => { const b = e.target.closest('button'); if (!b) return; const t = $('#cht'); t.focus(); t.setRangeText(b.textContent, t.selectionStart, t.selectionEnd, 'end'); t.dispatchEvent(new Event('input')); }; }
    p.classList.remove('hidden');
  }
  function hideEmoji() { $('#chemo')?.classList.add('hidden'); }
  document.addEventListener('click', e => { if (!e.target.closest('#chemo, #chemb')) hideEmoji(); });

  // файлҳо пеш аз фиристодан: ҳаҷм маҳдуд нест; сурати хеле калон (аз 2 МБ) барои суръат каме хурд карда мешавад
  async function attach(list) {
    for (const file of list) {
      let blob = file;
      if (/^image\/(jpeg|webp)$/.test(file.type) && file.size > 2 * 1048576) {
        try { const d = await compress(file, 2560, .88), [h, b64] = d.split(','), bin = atob(b64), u8 = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
          const c = new Blob([u8], { type: /:(.*?);/.exec(h)[1] }); if (c.size < file.size) blob = c; } catch { }
      }
      atts.push({ file, blob, url: URL.createObjectURL(blob) });
    }
    drawAtt(); $('#cht')?.focus();
  }
  function drawAtt() {
    const box = $('#chatt'); if (!box) return;
    if (!atts.length) { box.classList.add('hidden'); box.innerHTML = ''; return; }
    box.innerHTML = atts.map((a, i) => { const k = kind(a.file.type);
      return `<div class="chat1">${k === 'img' ? `<img src="${a.url}" alt="">` : k === 'vid' ? `<video src="${a.url}" muted playsinline></video>` : `<span class="chfi">${esc((a.file.name.split('.').pop() || '').slice(0, 4).toUpperCase() || 'ФАЙЛ')}</span>`}
        <span class="chfn"><b>${esc(a.file.name)}</b><small>${size((hd ? a.file : a.blob).size)}</small></span><button type="button" class="chx" data-x="${i}" aria-label="Бекор кардан">✕</button></div>`; }).join('')
      + `<div class="chatth">${atts.some(a => a.blob !== a.file) ? `<label class="chk chhd"><input type="checkbox" id="chhd"${hd ? ' checked' : ''}> Сифати аслӣ (сурат хурд карда нашавад)</label>` : ''}
        <small>${atts.length > 1 ? atts.length + ' файл · ' : ''}шарҳро дар поён нависед (ихтиёрӣ) · ҳаҷм маҳдуд нест</small></div>`;
    box.classList.remove('hidden');
    const h = $('#chhd'); if (h) h.onchange = () => { hd = h.checked; drawAtt(); };
    box.querySelectorAll('[data-x]').forEach(b => b.onclick = () => { const a = atts.splice(+b.dataset.x, 1)[0]; if (a) URL.revokeObjectURL(a.url); drawAtt(); });
  }

  /* ---------- Фиристодан ---------- */
  function mkTemp(peer, body, a) {
    const n = ++tmp, t = { id: 'tmp' + n, cid: cidBase + n, from_school: me.id, to_school: peer, body: body || null, created_at: new Date().toISOString(), pending: true };
    if (a) { Object.assign(t, { local: a.url, blob: a.blob, file_name: a.file.name, file_type: a.file.type || 'application/octet-stream', file_size: a.blob.size, progress: 0, ctl: {} }); blobs.push(a.url); }
    queue.add(t); return t;
  }
  async function sendNow() {
    if (!cur) return;
    const t = $('#cht'), peer = cur.peer, files = atts.map(a => hd ? { ...a, blob: a.file } : a); let body = t.value.trim();
    if (!body && !files.length) return;
    atts = []; hd = false; drawAtt(); hideEmoji(); t.value = ''; t.style.height = 'auto'; drafts.delete(peer);
    if (body.length > TEXT_MAX) {   // матни хеле дароз ҳамчун файли .txt фиристода мешавад — ҳеҷ чиз гум намешавад
      const file = new File([body], 'Паём.txt', { type: 'text/plain' }); files.unshift({ file, blob: file, url: URL.createObjectURL(file) }); body = '';
    }
    const jobs = files.length ? files.map((a, i) => mkTemp(peer, i === 0 ? body : null, a)) : [mkTemp(peer, body)];
    jobs.forEach(addMsg);
    for (const j of jobs) await run(j);   // паи ҳам — тартиби паёмҳо нигоҳ дошта мешавад
  }
  async function run(t) {
    const peer = t.to_school;
    if (t.failed) { Object.assign(t, { pending: true, failed: false, error: null }); if (t.ctl) t.ctl.cancelled = false; redraw(t); }
    try {
      const m = t.blob ? await uploadFile(t) : await api(`/api/chat/peer/${peer}/send`, 'POST', { body: t.body, cid: t.cid }, true);
      queue.delete(t);
      if (t.removed) return;
      if (cur && cur.peer === peer) { if (!cur.msgs.includes(t)) addMsg(m); else if (t.pending || t.failed) settle(t, m); }
      const c = convs.find(x => x.peer === peer);
      if (c) { Object.assign(c, m, { peer }); convs = [c, ...convs.filter(x => x !== c)]; drawList(); } else loadConvs();
    } catch (err) {
      if (t.removed || t.ctl?.cancelled) return;
      Object.assign(t, { pending: false, failed: true, error: err.message, progress: 0 });
      if (cur && cur.peer === peer && cur.msgs.includes(t)) redraw(t); else toast(err.message);
    }
  }
  function cancel(id) {
    if (!cur) return;
    const t = cur.msgs.find(x => x.id === id); if (!t) return;
    t.removed = true; queue.delete(t); if (t.ctl) { t.ctl.cancelled = true; try { t.ctl.x?.abort(); } catch { } }
    if (t.up && !DEMO) api(`/api/chat/upload/${t.up.id}/cancel`, 'POST', undefined, true).catch(() => { });   // ҷойи қисмҳои фиристодашуда озод мешавад
    cur.msgs = cur.msgs.filter(x => x !== t); $(`#chm [data-id="${id}"]`)?.remove(); freeBlobs();
  }
  function prog(t, p) {
    t.progress = Math.max(0, Math.min(1, p));
    const el = $(`#chm [data-id="${t.id}"]`); if (!el) return;
    const b = el.querySelector('.chprog i'); if (b) b.style.width = Math.round(t.progress * 100) + '%';
    const x = el.querySelector('.chpct'); if (x) x.textContent = progText(t);
  }
  function xhr(method, url, blob, onp, ctl) {
    return new Promise((res, rej) => {
      const x = new XMLHttpRequest(); ctl.x = x; x.open(method, url); x.setRequestHeader('Content-Type', 'application/octet-stream');
      x.upload.onprogress = e => { if (e.lengthComputable) onp(e.loaded / e.total); };
      x.onload = () => { let d = {}; try { d = JSON.parse(x.responseText); } catch { }
        if (x.status === 401) api('/api/me').catch(() => { });
        x.status >= 200 && x.status < 300 ? res(d) : rej(Object.assign(new Error(d.error || 'Файл фиристода нашуд'), { status: x.status })); };
      x.onerror = () => rej(new Error('Пайваст ба сервер нест. Интернетро санҷед.'));
      x.onabort = () => rej(Object.assign(new Error('Бекор карда шуд'), { cancelled: true }));
      x.send(blob);
    });
  }
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const retryable = e => !e.cancelled && (!e.status || e.status >= 500);
  // файли то 4 МБ — бо як дархост; калонтар — қисм-қисм (ҳар қисм то 6 бор такрор мешавад, «↻ Боз» аз ҳамон ҷо давом медиҳад)
  async function uploadFile(t) {
    const peer = t.to_school, total = t.blob.size, onp = p => prog(t, p);
    t.started = true; prog(t, t.progress || 0);
    const qs = `name=${encodeURIComponent(t.file_name)}&type=${encodeURIComponent(t.file_type)}&cid=${t.cid}`;
    if (window.MOCK_UPLOAD) return window.MOCK_UPLOAD(`/api/chat/peer/${peer}/file?${qs}${t.body ? '&caption=' + encodeURIComponent(t.body) : ''}`, t.blob, onp, t.ctl);
    if (total <= CHUNK && (t.body || '').length <= 1500)
      return xhr('POST', `/api/chat/peer/${peer}/file?${qs}${t.body ? '&caption=' + encodeURIComponent(t.body) : ''}`, t.blob, onp, t.ctl);
    t.up = t.up || await api(`/api/chat/peer/${peer}/upload`, 'POST', { name: t.file_name, type: t.file_type, size: total }, true);
    t.sent = t.sent || new Set();
    const { id, chunk, parts } = t.up, partSize = n => Math.min(chunk, total - n * chunk);
    for (let n = 0; n < parts; n++) {
      if (t.sent.has(n)) continue;
      const part = t.blob.slice(n * chunk, n * chunk + partSize(n));
      for (let a = 1; ; a++) {
        if (t.ctl.cancelled) throw Object.assign(new Error('Бекор карда шуд'), { cancelled: true });
        const base = [...t.sent].reduce((s, k) => s + partSize(k), 0);
        try { await xhr('PUT', `/api/chat/upload/${id}/${n}`, part, p => onp((base + p * part.size) / total), t.ctl); break; }
        catch (e) { if (!retryable(e) || a >= 6) throw e; await wait(1200 * a); }
      }
      t.sent.add(n);
    }
    for (let a = 1; ; a++) {
      try { return await api(`/api/chat/upload/${id}/finish`, 'POST', { caption: t.body, cid: t.cid }, true); }
      catch (e) { if (!retryable(e) || a >= 4) throw e; await wait(1500 * a); }
    }
  }

  // бо тугмаи «💬 Чат» дар корти мактаб
  function openWith(peer) { go('chat', peer); }
  function leave() { clearInterval(presT); window.onresize = null; }
  return { start, stop, view, openWith, leave, refreshUnread };
})();
