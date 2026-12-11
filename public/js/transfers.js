// Интиқолҳо: дархостҳои воридотӣ ва содиротӣ.
/* ---------- Интиқолҳо ---------- */
const ST = { pending: 'дар интизор', accepted: 'қабул шуд', rejected: 'рад шуд', cancelled: 'бекор шуд' };
async function viewTransfers() {
  const d = await api('/api/transfers');
  $('#main').innerHTML = `${banner('Интиқолҳо', 'Қабули хонандагон аз мактабҳои дигар ва дархостҳои фиристодашуда')}<h3 class="sec">Дархостҳои воридшаванда</h3>
  ${d.incoming.length ? d.incoming.map(t => `<div class="panel" data-id="${t.id}"><div class="trow"><div><b>${esc(t.familiya)} ${esc(t.name)}</b> <span class="code">№ ${esc(t.code)}</span><br>
   <small>Аз мактаби: <b>${esc(t.from_name)}</b> · сабаб: ${esc(t.reason)}</small></div></div>
   <div class="row r3" style="margin-top:12px;align-items:end"><div class="field" style="margin:0"><label>Ба синфи</label><select class="cn">${classOpts(Math.min(11, gradeNow(t)))}</select></div>
   <div class="field" style="margin:0"><label>Гурӯҳ</label><select class="cl">${letterOpts('')}</select></div>
   <div style="display:flex;gap:6px"><button class="btn sm" data-a="accept">Қабул кардан</button><button class="btn sm red" data-a="reject">Рад</button></div></div></div>`).join('') : '<p class="empty">Дархости нав нест.</p>'}
  <h3 class="sec" style="margin-top:28px">Дархостҳои фиристодашуда</h3>
  ${d.outgoing.length ? d.outgoing.map(t => `<div class="panel"><b>${esc(t.familiya)} ${esc(t.name)}</b> → ${esc(t.to_name)} <span class="b ${t.status === 'accepted' ? 'b-grad' : t.status === 'pending' ? 'b-wait' : 'b-out'}">${ST[t.status]}</span> <small>${fmt(t.created_at)}</small></div>`).join('') : '<p class="empty">Холӣ</p>'}`;
  $('#main').onclick = async e => {
    const b = e.target.closest('[data-a]'); if (!b) return; const p = b.closest('.panel');
    try { await api(`/api/transfers/${p.dataset.id}/${b.dataset.a}`, 'POST', { class_num: p.querySelector('.cn').value, class_letter: p.querySelector('.cl').value }); go('transfers'); toast(b.dataset.a === 'accept' ? 'Хонанда қабул шуд ✓' : 'Дархост рад шуд'); }
    catch (err) { toast(err.message); }
  };
}
