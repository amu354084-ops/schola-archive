// Хонандагон: рӯйхат, форма, корт, интиқол, хатм, воридот аз Excel ва бозгашт.
/* ---------- Хонандагон ---------- */
const cl = (n, l) => `${n}${l ? '-' + l : ''}`;
const clsOf = r => r.status === 'transferred' ? (r.left_class || r.class_num) : r.status === 'graduated' ? gcOf(r) : gradeNow(r);
const isGrad = r => r.status === 'graduated' || (r.status === 'active' && gradeNow(r) > 11);
function badge(r) {
  if (r.status === 'transferred') return r.to_school_id ? `<span class="b b-out">↗ Аз синфи ${cl(r.left_class || r.class_num, r.left_letter)} ба «${esc(r.to_school_name)}» рафтааст</span>`
    : `<span class="b b-out">↗ Аз синфи ${cl(r.left_class || r.class_num, r.left_letter)} рафт: ${esc(r.to_school_name)}</span>`;
  if (r.status === 'graduated') return `<span class="b b-grad">${gcOf(r) === 9 ? '📗 Синфи 9 · ' : '🎓 '}Хатм ${r.grad_year}${r.dest_name ? ' → ' + esc(r.dest_name) : ''}</span>`;
  const g = gradeNow(r);
  return (g > 11 ? `<span class="b b-grad">🎓 ${g - 11} сол пеш хатм кардааст</span>` : `<span class="b">📘 Синфи ${cl(g, r.class_letter)}</span>`) +
    (r.from_school_name ? `<span class="b b-in">↙ Аз «${esc(r.from_school_name)}»</span>` : '');
}
let photoV = Date.now().toString(36);
const photoSrc = r => `/api/students/${r.id}/photo?v=${photoV}`;
const photo = (r, big) => r.has_photo ? `<img class="ph ${big ? 'big' : ''}" src="${photoSrc(r)}" alt="">` : (r.familiya ? `<div class="ph ini ${big ? 'big' : ''}">${esc((r.familiya[0] || '') + (r.name ? r.name[0] : ''))}</div>` : `<div class="ph none ${big ? 'big' : ''}"></div>`);
const STL = { active: 'Ҳозир мехонад', transferred: 'Рафтааст (архив)', graduated: 'Хатм кардааст (архив)' };

async function viewStudents() {
  const c = await api('/api/counts');
  const P = [['', 'Ҳама', c.ever], ['active', 'Ҳозир мехонанд', c.active], ['transferred', 'Рафтаанд', c.transferred], ['graduated', 'Хатмкардагон', c.graduated]];
  $('#main').innerHTML = `${banner('Хонандагон', 'Хуш омадед, ' + esc(me.name), '<button class="btn ghost sm" id="csv">⬇ CSV</button><button class="btn ghost sm" id="impSt">⬆ Аз Excel</button><button class="btn ghost sm" id="readm">↙ Хонандаи бозгашта</button><button class="btn gold" id="addSt">+ Хонандаи нав</button>')}
  <div class="kpis"><div class="kpi main"><b data-count="${c.active}">${c.active}</b><span>хонандагони ҳозира (ҳисоби пурра)</span></div>
   <div class="kpi"><b data-count="${c.transferred}">${c.transferred}</b><span>ба мактаби дигар рафтаанд</span></div>
   <div class="kpi"><b data-count="${c.graduated}">${c.graduated}</b><span>хатмкардагон</span></div>
   <div class="kpi"><b data-count="${c.ever}">${c.ever}</b><span>ҳамагӣ дар феҳрист · ҳама вақт боқӣ</span></div></div>
  <div class="pills">${P.map(([v, l, n]) => `<button class="pill ${v === filt.status ? 'on' : ''}" data-st="${v}">${l}<b>${n}</b></button>`).join('')}</div>
  <div class="bar"><input id="q" placeholder="Ҷустуҷӯ: ном, фамилия, отчество ё рақами хонанда…" value="${esc(filt.q)}">
   <select id="fc"><option value="">Ҳама синфҳо</option>${Array.from({ length: 11 }, (_, i) => `<option value="${i + 1}" ${filt.cls == i + 1 ? 'selected' : ''}>Синфи ${i + 1}</option>`).join('')}</select>
   <select id="fl"><option value="">Ҳама гурӯҳҳо</option>${LETTERS.map(l => `<option ${filt.letter === l ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
  <div class="cnt" id="cnt"></div><div class="grid" id="list"></div>`;
  $('#addSt').onclick = () => studentForm(); $('#readm').onclick = readmitForm; $('#impSt').onclick = importForm;
  let t, rows = []; $('#q').oninput = e => { filt.q = e.target.value; clearTimeout(t); t = setTimeout(load, 250); };
  $('#fc').onchange = e => { filt.cls = e.target.value; lim = 120; draw(); }; $('#fl').onchange = e => { filt.letter = e.target.value; lim = 120; draw(); };
  document.querySelectorAll('.pill').forEach(b => b.onclick = () => { filt.status = b.dataset.st; viewStudents(); });
  $('#csv').onclick = () => {
    const head = ['Фамилия', 'Ном', 'Отчество', 'Рақам', 'Ҳолат', 'Синф', 'Суроғаи хона', 'Аз мактаб', 'Ба мактаб', 'Соли хатм', 'Дохилшавӣ'];
    // Excel матни бо «= + - @» оғозшавандаро ҳамчун формула иҷро мекунад — пешгирӣ
    const f = v => { let t = String(v ?? ''); if (/^[=+\-@\t\r]/.test(t)) t = "'" + t; return `"${t.replace(/"/g, '""')}"`; };
    const csv = '\ufeff' + [head, ...view().map(r => [r.familiya, r.name, r.otch, r.code, STL[r.eff] || STL[r.status], cl(clsOf(r), r.class_letter), [r.address_street, r.address_district].filter(Boolean).join(', '), r.from_school_name, r.to_school_name, r.grad_year, r.dest_name])].map(x => x.map(f).join(',')).join('\r\n');
    UX.save(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'arxiv-khonandagon.csv').then(ok => { if (ok) toast('Файл боргирӣ шуд ✓'); });
  };
  const view = () => rows.filter(r => (!filt.cls || clsOf(r) == filt.cls) && (!filt.letter || (r.status === 'transferred' ? r.left_letter : r.class_letter) === filt.letter));
  let lim = 120;
  function draw() {
    const all = view(), v = all.slice(0, lim); $('#cnt').textContent = all.length + ' нафар';
    $('#list').innerHTML = (v.length ? v.map(r => `<article class="card tilt ${r.status === 'transferred' ? 'arch' : isGrad(r) ? 'grad' : ''}" data-id="${r.id}">${photo(r)}<div><h3>${esc(r.familiya)} ${esc(r.name)}</h3>
      ${badge(r)}${r.pending ? '<span class="b b-wait">⏳ интиқол дар интизор</span>' : ''}<div class="code">№ ${esc(r.code)}</div></div></article>`).join('')
      : '<p class="empty" style="grid-column:1/-1">Дар ин бахш хонанда нест.</p>') + (all.length > lim ? `<button class="btn ghost more" id="more">Боз нишон додан · ${all.length - lim} нафари дигар</button>` : '');
    if ($('#more')) $('#more').onclick = e => { e.stopPropagation(); lim += 240; draw(); };
  }
  async function load() { rows = await api(`/api/students?q=${encodeURIComponent(filt.q)}&status=${filt.status}`); lim = 120; draw(); }
  $('#list').onclick = e => { const c = e.target.closest('.card'); if (c) detail(c.dataset.id); };
  load();
}

/* Формаи иловаи хонанда ва «Тағйир додан» */
let photoData;
// Сурат то 520 пиксел фишурда мешавад (~40 КБ) — барои корти хонанда кофӣ ва дар база ҷойи кам мегирад
function compress(file, max = 520, qlt = .8) {
  return new Promise((res, rej) => {
    const rd = new FileReader(); rd.onerror = rej;
    rd.onload = ev => { const im = new Image(); im.onerror = rej; im.onload = () => {
      let { width: w, height: h } = im; const k = Math.min(1, max / Math.max(w, h)); w = Math.round(w * k); h = Math.round(h * k);
      const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(im, 0, 0, w, h); res(c.toDataURL('image/jpeg', qlt)); };
      im.src = ev.target.result; };
    rd.readAsDataURL(file);
  });
}
function studentForm(d) {
  const s = d?.student || {}, e = d?.enrollments?.find(x => x.id === d.cur_id) || {}, edit = !!d, retro = !!e.retro;
  const encLocked = edit && (!d.mine || e.status === 'transferred');   // маълумоти қабул фиристода намешавад
  photoData = undefined;
  const t = (n, l, v, ph = '', type = 'text') => `<div class="field"><label>${l}</label><input name="${n}" type="${type}" value="${esc(v ?? '')}" placeholder="${ph}"></div>`;
  openModal(`<div class="shead"><h2 class="t">${edit ? 'Тағйир додани маълумот' : 'Хонандаи нав'}</h2><p class="cnt">${edit ? esc(`${s.familiya || ''} ${s.name || ''}`) : 'Майдонҳоро пур кунед ва дар поён «Илова ба феҳрист»-ро пахш кунед'}</p></div>
  <form id="sf"><div class="sgrid"><fieldset><legend>Маълумоти шахсӣ</legend>
   <div class="field"><label>Сурат <span class="hint">(ихтиёрӣ, худкор фишурда мешавад)</span></label><div class="photo-edit"><div id="pv" data-track>${s.id ? photo(s) : '<div class="ph none"></div>'}</div><div><input type="file" id="pf" accept="image/*"><button type="button" class="btn ghost sm" id="prm" style="margin-top:8px">Тоза кардани сурат</button></div></div></div>
   <div class="row r2">${t('name', 'Ном', s.name)}${t('familiya', 'Фамилия', s.familiya)}</div>${t('otch', 'Отчество', s.otch)}
   <div class="field"><label>Санаи таваллуд</label><div class="row r3 dob"><input name="birth_day" type="number" min="1" max="31" placeholder="Рӯз" value="${s.birth_day ?? ''}"><input name="birth_month" type="number" min="1" max="12" placeholder="Моҳ" value="${s.birth_month ?? ''}"><input name="birth_year" type="number" min="1950" max="2030" placeholder="Сол" value="${s.birth_year ?? ''}"></div></div>
   <div class="field"><label>Характеристика</label><textarea name="kharak">${esc(s.kharak)}</textarea></div></fieldset>
  <div class="scol"><fieldset><legend>Волидайн</legend><div class="row r2">${t('father_name', 'Номи падар', s.father_name)}${t('father_phone', 'Телефони падар', s.father_phone, '+992', 'tel')}</div>
   <div class="row r2">${t('mother_name', 'Номи модар', s.mother_name)}${t('mother_phone', 'Телефони модар', s.mother_phone, '+992', 'tel')}</div></fieldset>
  <fieldset><legend>Суроғаи хона</legend>
   <div class="row r2"><div class="field"><label>Вилоят</label><select name="address_region"><option value="">— интихоб кунед —</option>${GEO.map(r => `<option value="${r.key}" ${s.address_region === r.key ? 'selected' : ''}>${r.name}</option>`).join('')}</select></div>
   <div class="field"><label>Шаҳр / ноҳия</label><select name="address_district"><option value="">— аввал вилоят —</option></select></div></div>
   ${t('address_street', 'Деҳа / маҳалла, кӯча, хона, ҳуҷра', s.address_street, 'Масалан: маҳаллаи Навбаҳор, кӯчаи Рӯдакӣ 12, ҳ. 5')}</fieldset>
  ${retro ? '' : `<fieldset ${encLocked ? 'disabled' : ''}><legend>Қабул ба мактаб</legend>${encLocked ? '<p class="cnt" style="margin-top:0">🔒 Хонанда дигар дар мактаби шумо намехонад — маълумоти қабул танҳо барои хонандаи ҳозира иваз мешавад.</p>' : ''}
   <div class="row r2">${t('admitted_date', 'Санаи қабул', e.admitted_date ?? '1 сентябр')}${t('admitted_year', 'Соли қабул', e.admitted_year ?? acYear(), '', 'number')}</div>
   <div class="row r2"><div class="field"><label>Синф (ҳангоми қабул)</label><select name="class_num">${classOpts(e.class_num || 1)}</select></div>
   <div class="field"><label>Гурӯҳ</label><select name="class_letter">${letterOpts(e.class_letter)}</select></div></div>
   <div class="idprev" id="nowCls"></div>
   ${t('from_school_name', 'Аз кадом мактаб омадааст <span class="hint">(агар дар система набошад)</span>', e.from_school_name)}</fieldset>`}</div></div>
  <div class="sbar"><div class="msg" id="sm"></div><button type="button" class="btn ghost" id="sfX">Бекор кардан</button><button class="btn">${edit ? 'Захира кардан' : 'Илова ба феҳрист'}</button></div></form>`, 'sheet');
  $('#sfX').onclick = tryCloseModal;
  const af = $('#sf'), fillAD = sel => { af.address_district.innerHTML = '<option value="">— интихоб кунед —</option>' + (GEO.find(r => r.key === af.address_region.value)?.districts || []).map(x => `<option ${x === sel ? 'selected' : ''}>${esc(x)}</option>`).join(''); };
  af.address_region.onchange = () => fillAD(); fillAD(s.address_district);
  // Ҳозир дар кадом синф аст (агар хонанда синфро такрор карда бошад, «Соли қабул»-ро як сол пеш баред)
  const nowHint = () => { if (!af.admitted_year) return; const y = +af.admitted_year.value, c = +af.class_num.value, g = c + acYear() - y;
    $('#nowCls').innerHTML = !y ? '' : g > 11 ? `🎓 Аз рӯи ин маълумот хонанда ${g - 11 === 1 ? 'соли гузашта' : (g - 11) + ' сол пеш'} мактабро хатм кардааст` : g < 1 ? '⏳ Ба мактаб аз соли таҳсили оянда меояд' : `📘 Ҳозир дар синфи <b>${Math.max(c, g)}</b> ${af.class_letter.value ? '«' + esc(af.class_letter.value) + '»' : ''} мехонад<small class="mut"> · агар синфро такрор карда бошад, «Соли қабул»-ро як сол дертар нависед</small>`; };
  if (af.admitted_year) { ['admitted_year', 'class_num', 'class_letter'].forEach(n => af[n].addEventListener('input', nowHint)); af.class_num.onchange = nowHint; af.class_letter.onchange = nowHint; nowHint(); }
  $('#pf').onchange = async ev => { const f = ev.target.files[0]; if (!f) return;
    if (f.size > 5e6) { say($('#sm'), 'Сурат аз 5 МБ зиёд аст', true); ev.target.value = ''; return; }
    try { photoData = await compress(f); $('#pv').innerHTML = `<img class="ph" src="${photoData}" alt="">`; } catch { say($('#sm'), 'Сурат хонда нашуд', true); } };
  $('#prm').onclick = () => { photoData = ''; $('#pf').value = ''; $('#pv').innerHTML = '<div class="ph none"></div>'; };
  $('#sf').onsubmit = async ev => {
    ev.preventDefault(); const v = fd(ev.target); delete v.undefined;
    try {
      if (edit) {
        const enr = {}; ['admitted_date', 'admitted_year', 'class_num', 'class_letter', 'from_school_name'].forEach(k => { enr[k] = v[k]; delete v[k]; });
        const body = { ...v, enrollment: !encLocked && !retro ? enr : undefined }; if (photoData !== undefined) body.photo = photoData;
        await api('/api/students/' + s.id, 'PUT', body); if (photoData !== undefined) photoV = Date.now().toString(36); closeModal(); detail(s.id); toast('Тағйирот захира шуд ✓');
      } else { if (photoData) v.photo = photoData; const r = await postForce('/api/students', v); if (!r) return; closeModal(); go('students'); toast('Хонанда ба архив илова шуд ✓'); }
    } catch (err) { say($('#sm'), err.message, true); }
  };
}

/* Корти хонанда: таърих, тағйирот, амалҳо */
// QR-код дар корт: бо телефон скан мекунед → корти ҳамин хонанда кушода мешавад.
// Дар код маълумоти шахсӣ нест — танҳо суроға; онро танҳо мактабе мекушояд, ки ворид шудааст ва ба хонанда дастрасӣ дорад.
const qrBox = id => { try { return `<div class="sqr" title="Бо камераи телефон скан кунед">${QR.svg(`${window.SITE_BASE ?? location.origin}/?st=${id}`, 92)}<small>Корти электронӣ</small></div>`; } catch { return ''; } };
async function detail(id) {
  let d; try { d = await api('/api/students/' + id); } catch (err) { return toast(err.message); }
  const s = d.student, E = d.enrollments, cur = E.find(e => e.id === d.cur_id);
  const mi = E.map(e => e.school_id).lastIndexOf(me.id), my = E[mi], prev = E[mi - 1];
  const row = (k, v) => v ? `<dt>${k}</dt><dd>${esc(v)}</dd>` : '';
  const bd = [s.birth_day, s.birth_month, s.birth_year].some(Boolean) ? `${s.birth_day || '?'}.${s.birth_month || '?'}.${s.birth_year || '?'}` : '';
  let rib = '';
  if (my.from_school_name) {
    const lp = prev && prev.status === 'transferred' ? ` — аз синфи <b>${cl(prev.left_class || prev.class_num, prev.left_letter)}</b>, ${esc(prev.left_date || '')}` : '';
    rib += `<div class="ribbon in"><big>↙</big><div>Аз мактаби «<b>${esc(my.from_school_name)}</b>» омадааст${lp}.<small>Ба мактаби мо қабул шуд: ${esc(my.admitted_date || my.admitted_year)}, синфи ${cl(my.class_num, my.class_letter)}. Таърихи мактаби пешин дар поён нигоҳ дошта шудааст.</small></div></div>`;
  }
  if (my.status === 'transferred') rib += `<div class="ribbon out"><big>↗</big><div>${my.to_school_id ? `Аз синфи <b>${cl(my.left_class || my.class_num, my.left_letter)}</b> ба мактаби «<b>${esc(my.to_school_name)}</b>» рафтааст` : `Аз синфи <b>${cl(my.left_class || my.class_num, my.left_letter)}</b> аз мактаб рафт: <b>${esc(my.to_school_name)}</b>`} (${esc(my.left_date)}).<small>Сабаб: ${esc(my.left_reason)}. Маълумоти ӯ дар мактаби шумо ҳамеша боқӣ мемонад; аз шумораи хонандагони ҳозира кам шудааст.</small></div></div>`;
  if (my.status === 'graduated') rib += `<div class="ribbon grad"><big>${gcOf(my) === 9 ? '📗' : '🎓'}</big><div>Соли ${my.grad_year} ${gcOf(my) === 9 ? 'синфи 9-ро ' : ''}хатм кардааст → ${DEST[my.dest_type]}: <b>${esc(my.dest_name)}</b>.<small>Дар архив ва дар омори хатмкунандагон ҳисоб мешавад.</small></div></div>`;
  const tl = E.map(e => `<div class="tl ${e.status === 'transferred' ? 'off' : ''}"><h4>${esc(e.school_name)}</h4>
    <p>Қабул: ${esc(String(e.admitted_date || '').includes(e.admitted_year) ? e.admitted_date : ((e.admitted_date || '') + ' ' + e.admitted_year).trim())} · синфи ${cl(e.class_num, e.class_letter)}</p>
    ${e.from_school_name ? `<p>↙ Аз мактаби: <b>${esc(e.from_school_name)}</b></p>` : ''}
    ${e.status === 'transferred' ? `<p>↗ Рафт: ${esc(e.left_date)} · аз синфи <b>${cl(e.left_class || e.class_num, e.left_letter)}</b> ${e.to_school_id ? `ба «<b>${esc(e.to_school_name)}</b>»` : `→ <b>${esc(e.to_school_name)}</b>`} · сабаб: ${esc(e.left_reason)}</p>` : ''}
    ${e.status === 'graduated' ? `<p>${gcOf(e) === 9 ? '📗 Хатми синфи 9' : '🎓 Хатми синфи 11'}: ${e.grad_year} · ${DEST[e.dest_type]}: <b>${esc(e.dest_name)}</b>${e.dest_note ? ' (' + esc(e.dest_note) + ')' : ''}</p>` : ''}
    ${e.status === 'active' ? `<p>📘 Ҳозир мехонад · синфи ${cl(gradeNow(e), e.class_letter)}</p>` : ''}</div>`).join('');
  const canGrad = d.mine && cur.status !== 'transferred' && (cur.status === 'graduated' || gradeNow(cur) >= 11 || (gradeNow(cur) >= 9 && cur.class_num <= 9));
  openModal(`<div class="onlyprint"><b>Маълумотнома</b> · ${esc(me.name)} · ${new Date().toLocaleDateString('ru-RU')}</div>
  <div class="head">${photo({ ...s }, true)}<div><h2>${esc(s.familiya)} ${esc(s.name)} ${esc(s.otch || '')}</h2><div class="code">№ ${esc(s.code)}</div></div>${qrBox(id)}</div>${rib}
  <div class="acts">${d.mine ? '<button class="btn sm" id="bEdit">✎ Тағйир додан</button>' : ''}
   ${d.mine && cur.status === 'active' && !d.pending ? '<button class="btn sm ghost" id="bTr">↗ Рафтан аз мактаб</button>' : ''}
   ${d.mine && cur.status === 'transferred' && !cur.to_school_id ? '<button class="btn sm ghost" id="bRe">↺ Ба мактаб баргардонидан</button>' : ''}
   ${canGrad ? `<button class="btn sm gold" id="bGr">${cur.status === 'graduated' ? '🎓 Тағйири дохилшавӣ' : gradeNow(cur) >= 11 ? '🎓 Хатм ва дохилшавӣ' : '📗 Хатми синфи 9'}</button>` : ''}
   ${d.mine && cur.status === 'graduated' && !cur.retro ? '<button class="btn sm ghost" id="bUg">↺ Бекор кардани хатм</button>' : ''}
   <button class="btn sm ghost" id="bPr">🖨 Чоп</button>
   ${d.pending ? `<span class="b b-wait">⏳ Дархост ба «${esc(d.pending.to_name)}» фиристода шуд</span> <button class="btn sm red" id="bCan">Бекор кардан</button>` : ''}</div>
  <dl>${row('Таваллуд', bd)}${row('Суроғаи хона', fullAddr(s))}${row('Характеристика', s.kharak)}${row('Падар', [s.father_name, s.father_phone].filter(Boolean).join(', '))}${row('Модар', [s.mother_name, s.mother_phone].filter(Boolean).join(', '))}</dl>
  ${d.redacted ? '<p class="m-lock">🔒 Хонанда дигар дар мактаби шумо намехонад. Суроғаи хона, телефонҳо ва маълумоти баъд аз рафтанаш танҳо ба мактаби ҳозираи ӯ намоён аст.</p>' : ''}
  <div class="sec">Таърихи мактабҳо</div>${tl}
  <div class="sec">Таърихи тағйирот</div>${d.log.map(l => `<div class="log"><b>${esc(l.action)}</b> — ${esc(l.school_name)} <small>${fmt(l.created_at)}</small>${l.details ? `<br><small>${esc(l.details)}</small>` : ''}</div>`).join('')}`);
  if ($('#bEdit')) $('#bEdit').onclick = () => studentForm(d);
  if ($('#bTr')) $('#bTr').onclick = () => transferForm(s);
  if ($('#bRe')) $('#bRe').onclick = async () => {
    if (!await ask('Хонанда ба мактаб баргардонида шавад? (масалан, агар хато сабт шуда бошад ё хонанда баргашта бошад)', 'Баргардонидан')) return;
    try { await api(`/api/students/${id}/restore`, 'POST'); detail(id); toast('Хонанда ба мактаб баргардонида шуд'); } catch (err) { toast(err.message); } };
  if ($('#bGr')) $('#bGr').onclick = () => gradForm(s, cur);
  if ($('#bUg')) $('#bUg').onclick = async () => {
    if (!await ask('Хатм бекор карда шавад? Хонанда боз «ҳозир мехонад» мешавад — масалан, агар баъд аз синфи 9 ба синфи 10 монда бошад ё хатм хато сабт шуда бошад.', 'Бекор кардани хатм')) return;
    try { await api(`/api/students/${id}/ungraduate`, 'POST'); detail(id); toast('Хатм бекор шуд — хонанда боз дар мактаб'); } catch (err) { toast(err.message); } };
  $('#bPr').onclick = () => window.print();
  if ($('#bCan')) $('#bCan').onclick = async () => { try { await api(`/api/transfers/${d.pending.id}/cancel`, 'POST'); detail(id); toast('Дархост бекор шуд'); } catch (err) { toast(err.message); } };
}

async function transferForm(s) {
  let schools; try { schools = await api('/api/schools'); } catch (err) { return toast(err.message); }
  let pick = null;
  openModal(`<h2 class="t">Рафтани хонанда: ${esc(s.familiya)} ${esc(s.name)}</h2><p class="cnt">Маълумоти хонанда дар мактаби шумо ҳамеша боқӣ мемонад; танҳо аз шумораи хонандагони ҳозира кам мешавад.</p>
  <div class="pills tmode"><button class="pill on" data-m="in">⇄ Ба мактаби дигар дар система</button><button class="pill" data-m="out">↗ Берун аз система / қатъи таҳсил</button></div>
  <form id="lf" class="hidden"><div class="field"><label>Сабаб</label><select name="kind">
     <option value="abroad">Ба хориҷи кишвар рафт</option><option value="outside">Ба мактабе рафт, ки дар система нест</option><option value="dropout">Таҳсилро қатъ кард</option><option value="other">Сабаби дигар</option></select></div>
   <div class="field" data-w><label>Ба куҷо <span class="hint">(кишвар, шаҳр ё номи мактаб)</span></label><input name="destination" placeholder="Масалан: Россия, ш. Москва, мактаби №1234"></div>
   <div class="row r2"><div class="field"><label>Санаи рафтан</label><input type="date" name="date" value="${todayStr()}" max="${todayStr()}"></div><div class="field"><label>Шарҳ <span class="hint">(ихтиёрӣ)</span></label><input name="note"></div></div>
   <button class="btn full">Сабт кардан</button><div class="msg" id="lm"></div></form>
  <form id="tf"><div class="field"><label>Ба кадом мактаб меравад <span class="hint">· дар система ${schools.length} мактаб сабт шудааст</span></label>
   <div class="picker"><div class="prow"><input id="sq" placeholder="🔍 Ҷустуҷӯ: ном, шаҳр ё директор…" autocomplete="off"><select id="sc"><option value="">Ҳама шаҳру ноҳияҳо</option>${cityOptions(schools)}</select></div>
   <div class="plist" id="pl"></div><div class="picked" id="pk">Мактаб интихоб нашудааст</div></div></div>
  <div class="field"><label>Барои чӣ меравад (сабаб)</label><textarea name="reason" placeholder="Кӯчидан, наздикии мактаб ва ғайра"></textarea></div>
  <button class="btn full">Фиристодани дархост</button><div class="msg" id="tm"></div></form>`);
  const draw = () => {
    const q = $('#sq').value.toLowerCase(), c = $('#sc').value, top = $('#pl').scrollTop;
    const v = schools.filter(x => (!c || x.city === c) && `${x.name} ${x.city || ''} ${x.director_name || ''}`.toLowerCase().includes(q));
    $('#pl').innerHTML = v.length ? v.map(x => `<button type="button" class="pitem ${pick === x.id ? 'on' : ''}" data-id="${x.id}"><span class="sav">${esc(sInit(x.name))}</span><span><b>${esc(x.name)}</b><small>${esc(x.city || '')}${x.director_name ? ' · ' + esc(x.director_name) : ''}</small></span><i>✓</i></button>`).join('') : '<p class="empty">Мактаб ёфт нашуд</p>';
    $('#pl').scrollTop = top;
  };
  draw(); $('#sq').oninput = draw; $('#sc').onchange = draw;
  $('#pl').onclick = e => { const b = e.target.closest('.pitem'); if (!b) return; pick = +b.dataset.id; const x = schools.find(z => z.id === pick);
    $('#pk').innerHTML = `✓ Интихоб шуд: <b>${esc(x.name)}</b>${x.city ? ' · ' + esc(x.city) : ''}`; $('#pk').classList.add('on'); draw(); };
  $$('.tmode .pill').forEach(b => b.onclick = () => { $$('.tmode .pill').forEach(z => z.classList.toggle('on', z === b)); $('#tf').classList.toggle('hidden', b.dataset.m !== 'in'); $('#lf').classList.toggle('hidden', b.dataset.m !== 'out'); });
  $('#lf').kind.onchange = e => $('#lf [data-w]').classList.toggle('hidden', e.target.value === 'dropout');
  $('#lf').onsubmit = async e => { e.preventDefault();
    try { await api(`/api/students/${s.id}/leave`, 'POST', fd(e.target)); detail(s.id); toast('Сабт шуд: хонанда аз мактаб рафт'); }
    catch (err) { say($('#lm'), err.message, true); } };
  $('#tf').onsubmit = async e => { e.preventDefault();
    try { if (!pick) throw new Error('Мактаби мақсадро аз рӯйхат интихоб кунед'); await api(`/api/students/${s.id}/transfer`, 'POST', { to_school_id: pick, reason: e.target.reason.value }); detail(s.id); toast('Дархости интиқол фиристода шуд ✓'); }
    catch (err) { say($('#tm'), err.message, true); } };
}

const DEST9 = { college: 'Коллеҷ / литсейи касбӣ', other: 'Дигар (кор, хориҷа…)' };
const gcOf = r => r.grad_class === 9 ? 9 : 11;
const gradLabel = r => r.status === 'graduated' && gcOf(r) === 9 ? 'Синфи 9' : 'Синфи 11';
const destFields = (c = {}, gc = 11) => { const tp = c.dest_type || (gc === 9 ? 'college' : 'university');
  return `<div class="field"><label>Ба куҷо дохил шудааст</label><div class="radios" data-dest>${Object.entries(gc === 9 ? DEST9 : DEST).map(([k, l]) => `<label><input type="radio" name="dest_type" value="${k}" ${k === tp ? 'checked' : ''}> ${l}</label>`).join('')}</div></div>
  <div class="field"><label>Номи ҷой</label><input name="dest_name" list="dl" value="${esc(c.dest_name || '')}" autocomplete="off"><datalist id="dl"></datalist></div>
  <div class="field"><label>Факултет / ихтисос <span class="hint">(ихтиёрӣ)</span></label><input name="dest_note" value="${esc(c.dest_note || '')}"></div>`; };
const bindDest = form => { const fill = () => { const t = form.elements.dest_type.value; $('#dl').innerHTML = DLIST[t].map(u => `<option value="${esc(u)}">`).join('');
  form.elements.dest_name.placeholder = { university: 'Аз рӯйхат интихоб кунед ё нависед', college: 'Масалан: Коллеҷи тиббӣ', other: 'Масалан: Хизмати ҳарбӣ' }[t]; };
  form.querySelectorAll('[name=dest_type]').forEach(r => r.onchange = fill); fill(); };
// Интихоби «хатми синфи 9 / синфи 11» дар форма: соли хатм ва навъҳои дохилшавӣ мувофиқ иваз мешаванд
const gcPick = (gc, allow11 = true, allow9 = true) => `<div class="field"><label>Кадом хатм</label><div class="pills gcpick">
  <button type="button" class="pill ${gc === 11 ? 'on' : ''}" data-gc="11" ${allow11 ? '' : 'disabled title="Хонанда ҳанӯз ба синфи 11 нарасидааст"'}>🎓 Хатми синфи 11</button>
  <button type="button" class="pill ${gc === 9 ? 'on' : ''}" data-gc="9" ${allow9 ? '' : 'disabled title="Хонанда ба мактаби шумо баъд аз синфи 9 омадааст"'}>📗 Хатми синфи 9</button></div><input type="hidden" name="grad_class" value="${gc}"></div>`;
function bindGc(form, yearFor) {
  form.querySelectorAll('[data-gc]').forEach(b => b.onclick = () => {
    if (b.disabled) return; const gc = +b.dataset.gc; form.elements.grad_class.value = gc;
    form.querySelectorAll('[data-gc]').forEach(z => z.classList.toggle('on', z === b));
    if (yearFor) form.elements.grad_year.value = yearFor(gc);
    const box = form.querySelector('[data-dest]'); const cur = form.elements.dest_type.value;
    box.innerHTML = Object.entries(gc === 9 ? DEST9 : DEST).map(([k, l]) => `<label><input type="radio" name="dest_type" value="${k}" ${k === (gc === 9 && cur === 'university' ? 'college' : cur) ? 'checked' : ''}> ${l}</label>`).join('');
    bindDest(form);
  });
}

function gradForm(s, cur, after) {
  const grade = gradeNow(cur), allow11 = cur.retro || grade >= 11 || (cur.status === 'graduated' && gcOf(cur) === 11), allow9 = cur.retro || cur.class_num <= 9;
  const gc = cur.status === 'graduated' ? gcOf(cur) : allow11 ? 11 : 9;
  const yearFor = g => cur.status === 'graduated' && g === gcOf(cur) ? cur.grad_year : cur.admitted_year + (g - cur.class_num) + 1;
  after = after || (() => { detail(s.id); toast('Маълумоти хатм захира шуд 🎓'); });
  openModal(`<h2 class="t">Хатм ва дохилшавӣ</h2><p class="cnt">${esc(s.familiya)} ${esc(s.name)} — ${gc === 9 ? 'пас аз синфи 9 ба куҷо рафт: коллеҷ, литсейи касбӣ ё ҷойи дигар? Агар ба синфи 10 гузарад, инро сабт накунед.' : 'ба куҷо дохил шуд: донишгоҳ, коллеҷ ё ҷойи дигар?'}</p>
  <form id="gf">${gcPick(gc, allow11, allow9)}<div class="field"><label>Соли хатм</label><input name="grad_year" type="number" value="${yearFor(gc)}"></div>${destFields(cur.status === 'graduated' ? cur : {}, gc)}
  <button class="btn full">Захира кардан</button><div class="msg" id="gm"></div></form>`);
  bindDest($('#gf')); bindGc($('#gf'), yearFor);
  $('#gf').onsubmit = async e => { e.preventDefault(); try { await api(`/api/students/${s.id}/graduate`, 'POST', fd(e.target)); after(); } catch (err) { say($('#gm'), err.message, true); } };
}

function gradNewForm() {
  openModal(`<h2 class="t">Хатмкунандаи пештара</h2><p class="cnt">Барои касе, ки солҳои пеш мактабро хатм кардааст ва ҷойи дохилшавиаш ҳоло дар феҳрист нест.</p>
  <form id="gnf"><fieldset><legend>Шахс</legend><div class="row r2">${fld('familiya', 'Фамилия')}${fld('name', 'Ном')}</div>${fld('otch', 'Отчество')}
   <div class="field"><label>Санаи таваллуд <span class="hint">(ихтиёрӣ; барои пешгирии такрор)</span></label><div class="row r3 dob"><input name="birth_day" type="number" min="1" max="31" placeholder="Рӯз"><input name="birth_month" type="number" min="1" max="12" placeholder="Моҳ"><input name="birth_year" type="number" min="1950" max="2030" placeholder="Сол"></div></div></fieldset>
  <fieldset><legend>Хатм ва дохилшавӣ</legend>${gcPick(11)}${fld('grad_year', 'Соли хатм', acYear(), '', 'number')}${destFields({}, 11)}</fieldset>
  <button class="btn full">Захира кардан</button><div class="msg" id="gnm"></div></form>`);
  bindDest($('#gnf')); bindGc($('#gnf'));
  $('#gnf').onsubmit = async e => { e.preventDefault(); try { const r = await postForce('/api/graduates', fd(e.target)); if (!r) return; closeModal(); toast('Хатмкунанда ба феҳрист илова шуд 🎓'); viewGrads(); } catch (err) { say($('#gnm'), err.message, true); } };
}

/* Воридоти рӯйхати хонандагон аз Excel / CSV */
function importForm() {
  let list = null, last = null;
  openModal(`<h2 class="t">⬆ Воридот аз Excel</h2>
  <p class="cnt">Рӯйхати хонандагони мактабро якбора ворид кунед. Хонандае, ки аллакай дар мактаби шумо ҳаст, дубора илова намешавад.</p>
  <ol class="imp-steps"><li>${window.NO_DL ? 'Намунаи Excel (дар версияи пурра): сутунҳо — Фамилия, Ном, Отчество, санаи таваллуд, Синф, Гурӯҳ, волидайн, суроға.' : '<a href="#" id="impTpl">⬇ Намунаи Excel-ро боргиред</a> ва онро пур кунед (ё файли худро бо ҳамин сарлавҳаҳо).'}</li>
   <li>Дар сутуни «Синф» синферо нависед, ки хонанда <b>ҳозир</b> дар он мехонад (масалан 5 ё 5А).</li><li>Файлро (.xlsx ё .csv) интихоб кунед, натиҷаро санҷед ва «Ворид кардан»-ро зер кунед.</li></ol>
  <div class="field"><label>Файл</label><input type="file" id="impF" accept=".xlsx,.csv,.txt,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"></div>
  <label class="chk"><input type="checkbox" id="impO"> Хонандагоне, ки ҳамномашон бо ҳамин соли таваллуд дар мактаби дигар ҳаст, низ илова шаванд</label>
  <div id="impR"></div><div class="msg" id="impM"></div>`);
  if ($('#impTpl')) $('#impTpl').onclick = e => { e.preventDefault(); download('/api/students/template.xlsx', 'Намунаи рӯйхати хонандагон.xlsx'); };
  const ST = { ok: ['✔', 'ворид мешавад', ''], warn: ['✔', 'ворид мешавад', 'b-wait'], skip: ['⏭', 'гузаронда мешавад', 'b-in'], other: ['⚠', 'гузаронда мешавад', 'b-wait'], error: ['✘', 'хато', 'b-out'] };
  const check = async () => {
    if (!list) return; say($('#impM'), '');
    $('#impR').innerHTML = '<div class="m-loading"><span></span></div>';
    try { last = await api('/api/students/import', 'POST', { rows: list, dry: true, include_others: $('#impO').checked }); }
    catch (err) { $('#impR').innerHTML = ''; return say($('#impM'), err.message, true); }
    const byLine = new Map(list.map(o => [o.line, o])), s = last.sum;
    const probs = last.rows.filter(r => r.st !== 'ok' || byLine.get(r.line)?._warn);
    $('#impR').innerHTML = `<div class="imp-sum"><span class="ok">✔ <b>${s.add}</b> ворид мешаванд</span>${s.skip ? `<span>⏭ <b>${s.skip}</b> аллакай ҳаст / такрор</span>` : ''}${s.other ? `<span class="wn">⚠ <b>${s.other}</b> дар мактаби дигар</span>` : ''}${s.error ? `<span class="er">✘ <b>${s.error}</b> хато</span>` : ''}</div>
      ${probs.length ? `<div class="imp-tbl"><table class="st"><tr><th>Сатр</th><th>Хонанда</th><th>Ҳолат</th></tr>${probs.slice(0, 300).map(r => { const o = byLine.get(r.line) || {}, [ic, l, c] = ST[r.st];
        return `<tr><td>${r.line}</td><td>${esc(o.familiya || '')} ${esc(o.name || '')}${o.class_num ? ` <small>· ${esc(o.class_num)}${esc(o.class_letter || '')}</small>` : ''}</td><td><span class="b ${c}">${ic} ${l}</span> <small>${esc([r.msg, o._warn].filter(Boolean).join('; '))}</small></td></tr>`; }).join('')}</table>${probs.length > 300 ? `<p class="cnt">… ва боз ${probs.length - 300} сатр</p>` : ''}</div>` : ''}
      ${s.add ? `<button class="btn gold full" id="impGo">⬆ Ворид кардани ${s.add} хонанда</button>` : '<p class="cnt">Ягон хонандаи нав барои воридот нест.</p>'}`;
    if ($('#impGo')) $('#impGo').onclick = async () => {
      try { const r = await api('/api/students/import', 'POST', { rows: list, dry: false, include_others: $('#impO').checked });
        closeModal(); toast(`${r.added} хонанда ба архив ворид шуд ✓`); if (tab === 'students') viewStudents(); }
      catch (err) { say($('#impM'), err.message, true); }
    };
  };
  $('#impF').onchange = async e => {
    const f = e.target.files[0]; list = null; $('#impR').innerHTML = ''; if (!f) return;
    try { list = SHEET.students(await SHEET.read(f)); } catch (err) { return say($('#impM'), err.message, true); }
    if (list.length > 3000) { const n = list.length; list = null; return say($('#impM'), `Дар файл ${n} хонанда аст — дар як бор то 3000 ворид кунед (файлро ба ду қисм тақсим кунед).`, true); }
    check();
  };
  $('#impO').onchange = check;
}

/* Хонандаи бозгашта: пештар дар система буд (ба хориҷа рафта буд, баъд аз синфи 9 рафта буд ва ғ.) */
function readmitForm() {
  openModal(`<h2 class="t">Хонандаи бозгашта</h2><p class="cnt">Агар хонанда пештар дар ягон мактаби система хонда бошад (масалан, ба хориҷа рафта буд ё баъд аз синфи 9 рафта буд) — ӯро бо рақамаш қабул кунед. Таърихи пурраи ӯ нигоҳ дошта мешавад ва ду сабт пайдо намешавад. Рақам (№) дар маълумотномаи хонанда навишта шудааст.</p>
  <form id="rmf"><div class="row r2">${fld('code', 'Рақами хонанда (№)', '', 'Масалан: 4F2A91C0')}${fld('familiya', 'Фамилия')}</div>
   <div class="row r2"><div class="field"><label>Ба синфи</label><select name="class_num">${classOpts(1)}</select></div><div class="field"><label>Гурӯҳ</label><select name="class_letter">${letterOpts('')}</select></div></div>
   <button class="btn full">Қабул кардан</button><div class="msg" id="rmm"></div></form>`);
  $('#rmf').code.oninput = e => { e.target.value = e.target.value.toUpperCase().replace(/[^0-9A-F]/g, '').slice(0, 8); };
  $('#rmf').onsubmit = async e => { e.preventDefault();
    try { const r = await api('/api/students/readmit', 'POST', fd(e.target)); toast('Хонанда қабул шуд ✓'); detail(r.id); if (tab === 'students') viewStudents(); }
    catch (err) { say($('#rmm'), err.message, true); } };
}
