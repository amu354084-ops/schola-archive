/* Санҷиши браузер (бо ES5 навишта шудааст, то дар браузери кӯҳна ҳам кор кунад).
   Агар браузер хеле кӯҳна бошад ё ҳангоми оғоз хато рӯй диҳад, ба ҷойи саҳифаи холӣ паёми фаҳмо нишон дода мешавад. */
(function () {
  var shown = false, t0 = Date.now();
  function note(title, text, detail) {
    if (shown) return; shown = true;
    function draw() {
      var d = document.createElement('div'); d.id = 'compatNote'; d.setAttribute('role', 'alert');
      d.style.cssText = 'position:fixed;left:0;top:0;right:0;bottom:0;z-index:99999;background:#0b1c38;color:#f0dba0;font:16px/1.6 Arial,sans-serif;text-align:center;padding:12% 24px 24px;overflow:auto';
      var h = document.createElement('div'); h.style.cssText = 'font-size:22px;font-weight:bold;margin-bottom:12px'; h.appendChild(document.createTextNode(title));
      var p = document.createElement('div'); p.style.cssText = 'max-width:520px;margin:0 auto;color:#dfe7f5'; p.appendChild(document.createTextNode(text));
      d.appendChild(h); d.appendChild(p);
      if (detail) { var s = document.createElement('div'); s.style.cssText = 'margin-top:18px;font-size:12px;color:#8fa0bd;word-break:break-word'; s.appendChild(document.createTextNode(detail)); d.appendChild(s); }
      var b = document.createElement('button'); b.type = 'button'; b.appendChild(document.createTextNode('Аз нав кушодан'));
      b.style.cssText = 'margin-top:22px;padding:10px 22px;border-radius:999px;border:1px solid #c8a14a;background:none;color:#f0dba0;font-size:15px;cursor:pointer';
      b.onclick = function () { location.reload(); }; d.appendChild(b);
      (document.body || document.documentElement).appendChild(d);
    }
    if (document.body) draw(); else document.addEventListener('DOMContentLoaded', draw);
  }
  var OLD = 'Браузери шумо кӯҳна аст', OLDT = 'АРХИВ дар ин браузер кор намекунад. Лутфан Google Chrome, Microsoft Edge, Firefox ё Safari-и навро истифода баред (ё браузерро нав кунед).';
  var ok = typeof window.fetch === 'function' && typeof window.Promise === 'function' && typeof Object.fromEntries === 'function' &&
    typeof window.URLSearchParams === 'function' && typeof window.MutationObserver === 'function' && 'noModule' in document.createElement('script');
  if (!ok) { note(OLD, OLDT); return; }
  // Хатои синтаксис (браузер коди навро намефаҳмад) ё хато дар сонияҳои аввали оғоз — саҳифа холӣ намемонад
  window.addEventListener('load', function () { window.__archiveBooted = true; });
  window.addEventListener('error', function (e) {
    if (e && e.target && e.target !== window && !e.message) return;          // бор нашудани сурат ва ғ. — хатои барнома нест
    var m = String(e && e.message || '');
    if (/SyntaxError|Unexpected token|Invalid or unexpected|expected expression|Unexpected identifier/i.test(m)) note(OLD, OLDT, m);
    else if (!window.__archiveBooted && Date.now() - t0 < 8000 && m && !/ResizeObserver|Script error/i.test(m))
      note('Барнома кушода нашуд', 'Ҳангоми оғоз хато рӯй дод. Саҳифаро аз нав кушоед. Агар такрор шавад — онро дар Google Chrome ё Microsoft Edge кушоед.', m);
  }, true);
})();
