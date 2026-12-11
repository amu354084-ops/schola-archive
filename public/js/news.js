// Хабарҳо ва маҷлисҳои мактаб: як намуд барои сайти мактаб, барномаи мактаб ва панели маориф
window.NEWS = (() => {
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const MON = ['январ', 'феврал', 'март', 'апрел', 'май', 'июн', 'июл', 'август', 'сентябр', 'октябр', 'ноябр', 'декабр'];
  const WD = ['Якшанбе', 'Душанбе', 'Сешанбе', 'Чоршанбе', 'Панҷшанбе', 'Ҷумъа', 'Шанбе'];
  // «2026-11-05» → «Панҷшанбе, 5 ноябр 2026»
  const dateLong = s => { const [y, m, d] = String(s).split('-').map(Number); if (!y || !m || !d) return esc(s); return `${WD[new Date(y, m - 1, d).getDay()]}, ${d} ${MON[m - 1]} ${y}`; };
  const dateShort = iso => { const t = new Date(iso); return isNaN(t) ? '' : `${t.getDate()} ${MON[t.getMonth()]} ${t.getFullYear()}`; };
  // матн бехатар нишон дода мешавад; суроғаҳои https://… пайванд мешаванд
  const text = t => esc(t).replace(/https?:\/\/[^\s<]+/g, u => `<a href="${u}" target="_blank" rel="noopener nofollow">${u}</a>`);
  const when = n => `📅 <b>${dateLong(n.event_date)}</b>${n.event_time ? `, соати <b>${esc(n.event_time)}</b>` : ''}${n.place ? `<br>📍 ${esc(n.place)}` : ''}`;
  // o.today — барои «гузашт»; o.admin — тугмаҳои тағйир/пинҳон; o.short — матни дароз кӯтоҳ карда мешавад
  function card(n, o = {}) {
    const meet = n.kind === 'meeting', past = meet && o.today && n.event_date < o.today;
    const body = n.body ? (o.short && n.body.length > 300 ? n.body.slice(0, 300) + '…' : n.body) : '';
    return `<article class="nw ${meet ? 'meet' : ''} ${past ? 'past' : ''} ${n.hidden ? 'hid' : ''}" data-nid="${n.id}">
      <div class="nwh"><span class="nwk">${meet ? (past ? '📅 Маҷлис · гузашт' : '📅 Маҷлис') : '📰 Хабар'}</span><time>${dateShort(n.created_at)}${n.updated_at ? ' · таҳрир шуд' : ''}</time></div>
      <h4 data-raw>${esc(n.title)}</h4>${meet ? `<div class="nww">${when(n)}</div>` : ''}${body ? `<p data-raw>${text(body)}</p>` : ''}
      ${o.admin ? `<div class="nwa">${n.hidden ? '<span class="b b-out">пинҳон — дар сайт нест</span>' : ''}<button type="button" class="btn sm ghost" data-ne="${n.id}">✎ Тағйир</button><button type="button" class="btn sm ghost" data-nh="${n.id}">${n.hidden ? '👁 Боз нишон додан' : '🙈 Пинҳон кардан'}</button></div>` : ''}
    </article>`;
  }
  return { card, dateLong, dateShort, esc };
})();
