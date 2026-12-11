// АРХИВ — ёрдамчиҳои умумии интерфейс барои ҳамаи саҳифаҳо (барномаи мактаб ва панели маориф):
//   👁 нишон/пинҳон кардани парол · огоҳии Caps Lock · нишондиҳандаи қувваи пароли нав ·
//   пайванди label ↔ майдон (барои хонандаи экран) · Esc тирезаро мепӯшад · махфият ва ҳифзи маълумот.
window.UX = (() => {
  /* ---------- 👁 Парол ---------- */
  document.addEventListener('click', e => {
    const b = e.target.closest('.eye'); if (!b) return;
    const i = b.parentElement.querySelector('input'); if (!i) return;
    const show = i.type === 'password'; i.type = show ? 'text' : 'password';
    b.classList.toggle('on', show); b.setAttribute('aria-pressed', show);
    b.setAttribute('aria-label', show ? 'Паролро пинҳон кардан' : 'Паролро нишон додан'); b.title = b.getAttribute('aria-label');
    i.focus({ preventScroll: true });
  });

  /* ---------- ⇪ Caps Lock ---------- */
  const caps = e => {
    const i = e.target; if (!(i instanceof HTMLInputElement) || !i.closest('.pwrap') || typeof e.getModifierState !== 'function') return;
    const on = e.getModifierState('CapsLock'), w = i.closest('.field')?.querySelector('.capsw');
    if (on && !w) i.closest('.pwrap').insertAdjacentHTML('afterend', '<small class="capsw" role="status">⇪ Caps Lock фаъол аст — ҳарфҳо калон навишта мешаванд</small>');
    if (!on && w) w.remove();
  };
  document.addEventListener('keydown', caps); document.addEventListener('keyup', caps);
  document.addEventListener('focusout', e => { if (e.target.closest?.('.pwrap')) e.target.closest('.field')?.querySelector('.capsw')?.remove(); });

  /* ---------- Қувваи пароли нав ---------- */
  // Ҳамон қоида, ки сервер дорад: на камтар аз 8 аломат ва на аз рӯйхати паролҳои маъмул
  const COMMON = ['12345678', '123456789', '1234567890', '87654321', '11111111', '00000000', '12341234', '11223344', '123123123', '147258369',
    'password', 'password1', 'password123', 'qwertyui', 'qwerty123', 'qwertyuiop', '1q2w3e4r', '1qaz2wsx', 'asdfghjk', 'iloveyou', 'abc12345', 'abcd1234',
    'zxcvbnm1', 'parol123', 'parol1234', 'maktab123', 'maktab1234', 'admin123', 'admin1234', 'welcome1', 'tajikistan'];
  const score = v => {
    if (!v) return -1; if (v.length < 8 || COMMON.includes(v.toLowerCase()) || /^(.)\1+$/.test(v) || '012345678901234567890'.includes(v) || '987654321098765432109'.includes(v)) return 0;
    let s = 1; if (v.length >= 12) s++; if (/[a-zа-яӣқғӯҳҷ]/.test(v) && /[A-ZА-ЯӢҚҒӮҲҶ]/.test(v)) s++; if (/\d/.test(v) && /\D/.test(v)) s++; if (/[^\p{L}\d]/u.test(v)) s++;
    return Math.min(3, s);
  };
  const LBL = ['Хеле заиф — ин парол қабул намешавад', 'Миёна', 'Хуб', 'Қавӣ'];
  document.addEventListener('input', e => {
    const i = e.target; if (!(i instanceof HTMLInputElement) || i.autocomplete !== 'new-password' || i.name === 'new2') return;
    const f = i.closest('.field'); if (!f) return;
    let m = f.querySelector('.pwm'); if (!m) { (i.closest('.pwrap') || i).insertAdjacentHTML('afterend', '<div class="pwm" aria-live="polite"><i></i><small></small></div>'); m = f.querySelector('.pwm'); }
    const s = score(i.value); m.dataset.s = s; m.querySelector('small').textContent = s < 0 ? '' : LBL[s];
  });

  /* ---------- Дастрасӣ: label ↔ майдон, тиреза, Esc ---------- */
  let uid = 0;
  const a11y = root => {
    root.querySelectorAll('.field > label:not([for])').forEach(l => {
      const c = l.parentElement.querySelector('input:not([type=hidden]), select, textarea'); if (!c) return;
      if (!c.id) c.id = 'f' + (++uid); l.htmlFor = c.id;
    });
    root.querySelectorAll('.modal > .box:not([role])').forEach(b => { b.setAttribute('role', 'dialog'); b.setAttribute('aria-modal', 'true'); });
    root.querySelectorAll('.toast:not([role])').forEach(t => { t.setAttribute('role', 'status'); t.setAttribute('aria-live', 'polite'); });
  };
  let t = null; new MutationObserver(() => { clearTimeout(t); t = setTimeout(() => a11y(document), 60); }).observe(document.documentElement, { childList: true, subtree: true });
  a11y(document);
  document.addEventListener('keydown', e => {   // пас аз дигар коркардҳо (масалан, профили чат) — то бо як Esc ду чиз пӯшида нашавад
    if (e.key !== 'Escape') return;
    const m = [...document.querySelectorAll('.modal:not(.hidden)')].pop(); if (!m || m.dataset.lock) return;
    setTimeout(() => m.querySelector('.x:not(.hidden)')?.click(), 0);
  });

  /* ---------- Пароли заиф (ҳамон қоидаҳои сервер) ---------- */
  const weak = (pw, login) => { const l = String(pw || '').toLowerCase();
    if (COMMON.includes(l) || /^(.)\1+$/.test(l) || '012345678901234567890'.includes(l) || '987654321098765432109'.includes(l)) return 'Ин парол хеле маъмул аст ва зуд тахмин мешавад — пароли дигар интихоб кунед';
    if (login && String(login).length >= 3 && l.includes(String(login).toLowerCase())) return 'Парол набояд логинро дар бар гирад';
    return null; };
  const PIN_COMMON = ['123123', '112233', '100400', '159753', '147258', '258369', '753951', '789456', '102030', '121314', '696969', '202020', '101010', '520520', '131313', '199119', '200020'];
  const weakPin = p => /^(\d)\1+$/.test(p) || '01234567890'.includes(p) || '09876543210'.includes(p) || /^(\d\d)\1\1$/.test(p) || /^(\d{3})\1$/.test(p)
    || /^(\d)\1(\d)\2(\d)\3$/.test(p) || PIN_COMMON.includes(p);

  /* ---------- Майдони рамзи 6-рақама (мисли барномаҳои бонкӣ) ---------- */
  // Як майдони воқеӣ (клавиатураи рақамӣ дар телефон, гузоштан аз хотира, Backspace) ва 6 катакчаи намоён.
  // Вақте рақами охирин навишта шуд, onDone(рамз) худкор даъват мешавад — тугма пахш кардан лозим нест.
  function pin(host, { len = 6, label = 'Рамзи амниятӣ', onDone } = {}) {
    host.classList.add('pinx');
    host.innerHTML = `<div class="pinw"><input class="pinin" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="${len}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" aria-label="${label} — ${len} рақам">
      <div class="pinsl" aria-hidden="true">${'<i></i>'.repeat(len)}</div></div>
      <button type="button" class="pineye" aria-pressed="false" aria-label="Рақамҳоро нишон додан" title="Рақамҳоро нишон додан"></button>`;
    const inp = host.querySelector('.pinin'), cells = [...host.querySelectorAll('.pinsl i')], eye = host.querySelector('.pineye');
    let show = false, timer = null;
    const paint = () => { const v = inp.value, f = document.activeElement === inp;
      cells.forEach((c, i) => { c.textContent = i < v.length ? (show ? v[i] : '') : ''; c.classList.toggle('f', i < v.length); c.classList.toggle('dot', i < v.length && !show);
        c.classList.toggle('cur', f && !inp.disabled && i === v.length); }); };
    const end = () => { try { inp.setSelectionRange(inp.value.length, inp.value.length); } catch { } };
    inp.addEventListener('input', () => {
      const v = inp.value.replace(/\D/g, '').slice(0, len); if (v !== inp.value) inp.value = v;
      host.classList.remove('err'); end(); paint(); clearTimeout(timer);
      if (v.length === len && onDone) timer = setTimeout(() => { if (inp.value === v) onDone(v); }, 160);
    });
    inp.addEventListener('keydown', e => { if (['ArrowLeft', 'ArrowRight', 'Home', 'End', 'ArrowUp', 'ArrowDown'].includes(e.key)) e.preventDefault(); });
    ['focus', 'blur', 'click', 'select'].forEach(t => inp.addEventListener(t, () => { if (t !== 'blur') end(); paint(); }));
    eye.onclick = () => { show = !show; eye.classList.toggle('on', show); eye.setAttribute('aria-pressed', show);
      eye.setAttribute('aria-label', show ? 'Рақамҳоро пинҳон кардан' : 'Рақамҳоро нишон додан'); eye.title = eye.getAttribute('aria-label'); paint(); inp.focus(); };
    paint();
    return {
      el: host, input: inp,
      get value() { return inp.value; },
      focus() { setTimeout(() => { inp.focus({ preventScroll: true }); end(); paint(); }, 30); },
      clear() { clearTimeout(timer); inp.value = ''; paint(); },
      busy(b) { inp.disabled = !!b; host.classList.toggle('busy', !!b); if (!b) this.focus(); else paint(); },
      error() { clearTimeout(timer); inp.disabled = false; host.classList.remove('busy', 'err'); void host.offsetWidth; host.classList.add('err'); inp.value = ''; paint();
        try { navigator.vibrate?.(90); } catch { } this.focus(); },
      ok() { host.classList.remove('busy', 'err'); host.classList.add('ok'); inp.disabled = true; paint(); },
      lock(b) { clearTimeout(timer); inp.value = ''; inp.disabled = !!b; host.classList.remove('busy', 'err'); host.classList.toggle('pinlock', !!b); paint(); if (!b) this.focus(); },
    };
  }

  /* ---------- Тирезаҳои қадам ба қадам: рамзи амниятӣ (барои мактаб ва панели маориф) ---------- */
  const put = (el, t, err) => { if (!el) return; el.textContent = t; el.classList.toggle('err', !!err); };
  const leftMsg = err => err.left ? `${err.message}. ${err.left === 1 ? 'Охирин кӯшиш монд!' : `Боз ${err.left} кӯшиш монд.`}` : err.message;
  const swHead = (ic, t, sub, step = 0, total = 1) => `<div class="swh"><span class="swic" aria-hidden="true">${ic}</span>${total > 1 ? `<div class="swdots" aria-label="Қадами ${step + 1} аз ${total}">${Array.from({ length: total }, (_, i) => `<i class="${i < step ? 'd' : i === step ? 'on' : ''}"></i>`).join('')}</div>` : ''}<h2 class="t">${t}</h2><p>${sub}</p></div>`;
  const swFoot = (back, forgot, out) => `<div class="swf">${back ? '<button type="button" class="swback" id="swBack">← Бозгашт</button>' : out ? '<button type="button" class="swback" id="swOut">⎋ Баромадан</button>' : '<span></span>'}${forgot ? '<button type="button" class="swlink" id="swForgot">Рамзро фаромӯш кардед?</button>' : ''}</div>`;
  const swPw = n => `<div class="field"><label>Пароли ҳозира</label><div class="pwrap"><input type="password" name="${n}" autocomplete="current-password"><button type="button" class="eye" aria-label="Паролро нишон додан">👁</button></div></div>`;
  function swDone(box, title, sub, onClose) {
    box.innerHTML = `<div class="swok"><div class="swcheck"><svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24"/><path d="M15 27l7 7 15-16"/></svg></div>
      <h2 class="t">${title}</h2><p>${sub}</p><button type="button" class="btn gold" id="swDone">Тайёр</button></div>`;
    const b = box.querySelector('#swDone'); b.onclick = onClose; setTimeout(() => b.focus(), 30);
  }
  // 5 кӯшиши нодуруст → 15 дақиқа: вақти боқимонда дар худи тиреза кам мешавад
  function swLock(m, err, disable) {
    let left = Math.max(1, err.retry || 900); disable(true);
    const tick = () => {
      if (!document.contains(m)) return clearInterval(iv);
      if (left <= 0) { clearInterval(iv); put(m, 'Акнун боз кӯшиш карда метавонед.'); disable(false); return; }
      put(m, `🔒 Аз ҳад зиёд кӯшиши нодуруст. Пас аз ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} боз кӯшиш кунед.`, true); left--;
    };
    const iv = setInterval(tick, 1000); tick();
  }
  // Гузоштан: рамз → такрор → (агар парол маълум набошад) пароли ҳозира. Иваз кардан: рамзи ҳозира → рамзи нав → такрор.
  // o = { box, has, api(url, method, body), base: '/api/school' | '/api/m', password?, forced?, onOut?, intro?, forgot, onDone(title), onStale? }
  function pinFlow(o) {
    const box = o.box, has = !!o.has, st = { old: '', pin: '', pw: o.password || '' };
    let steps = has ? ['old', 'new', 'rep'] : st.pw ? ['new', 'rep'] : ['new', 'rep', 'pw'];
    const T = { old: ['🔐', 'Рамзи ҳозира', 'Рамзи 6-рақамаи ҳозираро ворид кунед'],
      new: ['✨', has ? 'Рамзи нав' : 'Рамзи амниятӣ', o.intro || '6 рақам интихоб кунед, ки худатон дар ёд доред, вале дигарон тахмин карда наметавонанд'],
      rep: ['🔁', 'Боз як бор', 'Ҳамон 6 рақамро такрор кунед'],
      pw: ['🔑', 'Тасдиқ бо парол', 'Охирин қадам: пароли ҳозираи худро нависед'] };
    const $b = q => box.querySelector(q);
    const go = (k, msg) => {
      const i = steps.indexOf(k), [ic, t, sub] = T[k];
      box.innerHTML = swHead(ic, t, sub, i, steps.length)
        + (k === 'pw' ? `<form id="swf" novalidate>${swPw('password')}<button class="btn gold full">Гузоштани рамз</button></form>` : '<div class="swpin" id="swp"></div>')
        + '<div class="msg" id="swm" role="alert"></div>' + swFoot(i > 0, k === 'old', o.forced && i === 0);
      const m = $b('#swm'); if (msg) put(m, msg, true);
      if ($b('#swBack')) $b('#swBack').onclick = () => go(steps[i - 1]);
      if ($b('#swOut')) $b('#swOut').onclick = () => o.onOut && o.onOut();
      if ($b('#swForgot')) $b('#swForgot').onclick = () => put(m, o.forgot);
      if (k === 'pw') {
        const f = $b('#swf'); setTimeout(() => f.password.focus(), 60);
        f.onsubmit = e => { e.preventDefault(); if (!f.password.value) { put(m, 'Пароли ҳозираро нависед', true); return f.password.focus(); } submit({ password: f.password.value }); };
        return;
      }
      const P = pin($b('#swp'), { label: t, onDone: async v => {
        if (k === 'old') { P.busy(true); try { await o.api(o.base + '/pin/check', 'POST', { pin: v }); st.old = v; go('new'); } catch (err) { fail(err, P); } return; }
        if (k === 'new') {
          if (weakPin(v)) { P.error(); return put(m, 'Ин рамз хеле осон аст (123456, 111111, 121212 ва ғ.) — рамзи дигар интихоб кунед', true); }
          if (has && v === st.old) { P.error(); return put(m, 'Рамзи нав бояд аз рамзи ҳозира фарқ кунад', true); }
          st.pin = v; return go('rep');
        }
        if (v !== st.pin) { st.pin = ''; return go('new', 'Рамзҳо мувофиқ нестанд — аз нав ворид кунед'); }
        if (has) { P.busy(true); return submit({ old_pin: st.old }, P); }
        if (st.pw) { P.busy(true); return submit({ password: st.pw }, P); }
        go('pw');
      } });
      P.focus();
    };
    const fail = (err, P) => {
      const m = $b('#swm'), f = $b('#swf');
      if (err.field === 'locked') return swLock(m, err, d => { if (P && document.contains(P.el)) P.lock(d); if (f) [...f.elements].forEach(x => x.disabled = d); });
      if (err.field === 'new_pin') return go('new', err.message);
      if (err.field === 'pin_required' && !has) return o.onStale ? o.onStale() : go('new', err.message);   // рамз аллакай ҳаст
      if (err.field === 'pin' || err.field === 'pin_required') { if (P && document.contains(P.el)) { P.error(); return put(m, leftMsg(err), true); } return go('old', leftMsg(err)); }
      if (err.field === 'password') {
        if (f) { put(m, leftMsg(err), true); f.password.value = ''; f.password.focus(); return; }
        st.pw = ''; steps = ['new', 'rep', 'pw']; return go('pw', leftMsg(err));   // пароли худкор дигар дуруст нест — аз корбар мепурсем
      }
      put(m, err.message, true); if (P) P.error();
    };
    async function submit(extra, P) {
      const btn = $b('#swf button.btn'); if (btn) btn.disabled = true;
      try { await o.api(o.base + '/pin', 'PUT', { pin: st.pin, ...extra }); st.pw = ''; if (P) P.ok(); o.onDone(has ? 'Рамзи амниятӣ иваз шуд' : 'Рамзи амниятӣ гузошта шуд'); }
      catch (err) { if (btn) btn.disabled = false; fail(err, P); }
    }
    go(steps[0]);
  }
  /* ---------- Боргирии файл ба компютер ---------- */
  // Дар браузер ва дар сервер — пайванди муқаррарӣ. Дар тирезаи муҳофизатшуда (масалан, намоиш дар дохили Claude) боргирӣ
  // танҳо бо иҷозати «downloads» мумкин аст: браузер аввал мепурсад, баъд нигоҳ медорад. Ҳеҷ гоҳ саҳифаро тарк намекунем.
  const framed = (() => { try { return window.self !== window.top; } catch { return true; } })();
  // Дар дохили барномаи Claude (тиреза ё намоиши файл) боргирии оддӣ манъ аст ё саҳифаро «мепартояд»
  const hosted = framed || /(^|\.)claudeusercontent\.com$/i.test(location.hostname);
  const dlCap = window.claude && typeof window.claude.use === 'function' ? Promise.resolve(window.claude.use('downloads')).catch(() => null) : Promise.resolve(null);
  let capOn = false; dlCap.then(d => { capOn = !!d; });
  const say = t => { const root = document.querySelector('#mroot');
    if (root && !root.classList.contains('hidden') && window.MAORIF?._?.toast) MAORIF._.toast(t); else if (typeof window.toast === 'function') window.toast(t); };
  async function save(blob, name) {
    const d = await Promise.race([dlCap, new Promise(r => setTimeout(() => r(null), 4000))]);   // агар тиреза ҷавоб надиҳад — 4 сония, на бештар
    if (d) {
      try { await d.save({ filename: name, data: blob }); return true; }
      catch (e) { const c = e && e.code;
        if (c === 'declined') return false;
        if (c === 'rejected_extension' || c === 'extension_not_enabled') { say('Ин навъи файлро дар ин тиреза боргирӣ кардан мумкин нест — файлро дар браузер кушоед'); return false; }
        if (c === 'rate_limited') { say('Лутфан каме сабр кунед ва боз кӯшиш кунед'); return false; }
        if (!['unavailable', 'not_granted', 'capability_disabled', 'capability_removed'].includes(c)) { say('Файл боргирӣ нашуд'); return false; } }
    }
    if (hosted) { say('Дар ин тиреза боргирӣ манъ аст — файли намоишро дар браузер (Chrome ё Edge) кушоед'); return false; }
    const a = document.createElement('a'), u = URL.createObjectURL(blob); a.setAttribute('href', u); a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 10000);
    return true;
  }
  // Дар тирезаи Claude чоп метавонад манъ бошад — корбарро огоҳ мекунем (дар браузер ва сервер чоп муқаррарӣ кор мекунад)
  if (hosted) { const np = window.print.bind(window); window.print = () => { say('Агар тирезаи чоп кушода нашавад, файли намоишро дар браузер (Chrome ё Edge) кушоед'); try { np(); } catch { } }; }
  // Пайвандҳои файл дар худи саҳифа (масалан, файлҳои чат дар намоиш) низ аз ҳамин роҳ мегузаранд
  document.addEventListener('click', e => {
    const a = e.target.closest('a[download]'); if (!a) return;
    const href = a.getAttribute('href') || a.dataset.href || ''; if (!/^(blob:|data:)/.test(href)) return;
    if (a.hasAttribute('href') && !capOn && !hosted) return;   // браузери оддӣ худаш боргирӣ мекунад
    e.preventDefault(); e.stopPropagation();
    fetch(href).then(r => r.blob()).then(b => save(b, a.getAttribute('download') || 'file')).then(ok => { if (ok) say('Файл боргирӣ шуд ✓'); }).catch(() => say('Файл боргирӣ нашуд'));
  }, true);

  /* ---------- Махфият ва ҳифзи маълумот ---------- */
  const PRIVACY = `<h2 class="t">🔒 Махфият ва ҳифзи маълумот</h2>
   <div class="priv">
    <h4>Чӣ нигоҳ дошта мешавад</h4>
    <p>Маълумоти мактаб (ном, ҷой, директор, тамос); маълумоти хонандагон, ки мактаб ворид мекунад — ному насаб, санаи таваллуд,
     синф, суроға, волидайн ва телефонҳо, сурат, таърихи таҳсил ва ҷойи дохилшавӣ; паёмҳо ва файлҳои чати мактабҳо; журнали амалҳои кормандони маориф.</p>
    <h4>Кӣ мебинад</h4>
    <ul><li><b>Мактаб</b> — танҳо хонандагони худро. Мактабҳо шумораи хонандагони ҳамдигарро намебинанд.</li>
     <li><b>Мактаби пешина</b> — таърихи хонандаро то рӯзи рафтан, бе суроға ва телефонҳои нав.</li>
     <li><b>Шӯъба, раёсат ва вазорат</b> — танҳо дар доираи худ ва танҳо барои дидан; ҳар нигоҳ, ҷустуҷӯ ва боргирӣ бо ном, вақт ва IP дар журнал сабт мешавад.</li>
     <li><b>Сайти мактаб</b> — танҳо маълумоти мактаб ва хабарҳо; маълумоти хонандагон дар он нест.</li>
     <li><b>Чат</b> — паём ва файлро танҳо ду мактаби сӯҳбаткунанда мебинанд.</li></ul>
    <h4>Ҳифз</h4>
    <ul><li>Пайвасти рамзгузоришуда (HTTPS); паролҳо ва рамзи амниятӣ танҳо дар шакли рамзгузоришуда (bcrypt) нигоҳ дошта мешаванд — ҳеҷ кас, ҳатто маъмур, онҳоро намебинад.</li>
     <li>5 кӯшиши нодуруст → 15 дақиқа баста. Пас аз иваз кардани парол сессияҳои кӯҳна баста мешаванд.</li>
     <li>Маълумот нест карда намешавад (архив); ҳар тағйир дар таърих мемонад. Нусхаи эҳтиётии ҳаррӯза.</li></ul>
    <h4>Масъулияти корбар</h4>
    <ul><li>Маълумоти хонандагонро танҳо барои кори мактаб ва бо огоҳии волидайн ворид кунед.</li>
     <li>Логин, парол ва рамзи амниятиро ба касе надиҳед; дар компютери умумӣ ҳатман «Баромадан»-ро пахш кунед.</li>
     <li>Агар маълумот хато бошад, мактаб онро бо «✎ Тағйир додан» ислоҳ мекунад — шакли пешина дар таърих мемонад.</li></ul>
   </div>`;
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-privacy]'); if (!a) return; e.preventDefault();
    const root = document.querySelector('#mroot'), inPanel = root && !root.classList.contains('hidden');
    if (inPanel && window.MAORIF?._?.openModal) MAORIF._.openModal(PRIVACY);
    else if (typeof window.openModal === 'function') window.openModal(PRIVACY);
  });
  return { score, save, weak, weakPin, pin, pinFlow, sw: { head: swHead, foot: swFoot, pw: swPw, done: swDone, lock: swLock, leftMsg, put } };
})();
