// Мактабҳо: ҳамаи мактабҳои сабтшуда (бе шумораи хонандагон).
/* ---------- Мактабҳо (ҳамаи сабтшудаҳо) ---------- */
async function viewSchools() {
  const all = await api('/api/schools?all=1');
  $('#main').innerHTML = `${banner('Мактабҳо', `Дар АРХИВ ${all.length} мактаб сабт шудааст`)}
  <div class="bar"><input id="sq" placeholder="🔍 Ҷустуҷӯ: ном, шаҳр ё директор…"><select id="sc"><option value="">Ҳама шаҳру ноҳияҳо</option>${cityOptions(all)}</select></div>
  <div class="cnt" id="cn"></div><div class="grid" id="sg"></div>`;
  const draw = () => {
    const q = $('#sq').value.toLowerCase(), c = $('#sc').value, v = all.filter(x => (!c || x.city === c) && `${x.name} ${x.city || ''} ${x.director_name || ''}`.toLowerCase().includes(q));
    $('#cn').textContent = v.length + ' мактаб';
    $('#sg').innerHTML = v.map(x => `<article class="scard tilt ${x.mine ? 'me' : ''}"><div class="top2"><span class="sav">${esc(sInit(x.name))}</span><div><h3>${esc(x.name)}</h3><small>${esc(x.city || '—')}${x.region ? ', ' + esc(regionName(x.region).replace(/^(Вилояти|Шаҳри) /, '')) : ''}${x.director_name ? ' · ' + esc(x.director_name) : ''}</small></div></div>
      <div class="meta"><span>${x.mine ? `👥 ${x.active_count} хонанда` : '📍 ' + esc(x.city || '')}</span>${x.mine ? '<span class="b b-in">Мактаби шумо</span>' : `<span class="scacts"><button type="button" class="btn sm ghost" data-chat="${x.id}">💬 Чат</button>${window.NO_SITE ? '' : `<a href="/s/${esc(x.slug)}" target="_blank">Сайт ↗</a>`}</span>`}</div></article>`).join('') || '<p class="empty" style="grid-column:1/-1">Мактаб ёфт нашуд</p>';
  };
  draw(); $('#sq').oninput = draw; $('#sc').onchange = draw;
  $('#sg').onclick = e => { const b = e.target.closest('[data-chat]'); if (b) CHAT.openWith(+b.dataset.chat); };
}
