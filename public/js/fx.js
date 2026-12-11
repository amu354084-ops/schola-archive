/* Эффектҳо: чанги тиллоӣ, саҳифаҳои парвозкунанда, параллакс, ҳаракати кортҳо, ҳисобкунии рақамҳо */
(() => {
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches, R = document.documentElement;
  addEventListener('pointermove', e => {
    R.style.setProperty('--cx', e.clientX + 'px'); R.style.setProperty('--cy', e.clientY + 'px');
    R.style.setProperty('--mx', (e.clientX / innerWidth - .5).toFixed(3)); R.style.setProperty('--my', (e.clientY / innerHeight - .5).toFixed(3));
    const el = e.target.closest && e.target.closest('.tilt'); if (!el || RM) return;
    const r = el.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
    el.style.transform = `perspective(800px) rotateY(${(px - .5) * 7}deg) rotateX(${(.5 - py) * 7}deg) translateY(-3px)`;
    el.style.setProperty('--gx', px * 100 + '%'); el.style.setProperty('--gy', py * 100 + '%');
  }, { passive: true });
  document.addEventListener('pointerout', e => { const el = e.target.closest && e.target.closest('.tilt'); if (el && !el.contains(e.relatedTarget)) el.style.transform = ''; });

  const cv = document.getElementById('fx');
  if (cv && !RM) {
    const x = cv.getContext('2d'); let W, H; const D = Math.min(devicePixelRatio || 1, 2);
    const res = () => { W = innerWidth; H = innerHeight; cv.width = W * D; cv.height = H * D; cv.style.width = W + 'px'; cv.style.height = H + 'px'; x.setTransform(D, 0, 0, D, 0, 0); };
    res(); addEventListener('resize', res);
    const small = innerWidth < 700;
    const np = init => ({ x: Math.random() * W, y: init ? Math.random() * H : H + 70, w: 24 + Math.random() * 28, h: 32 + Math.random() * 36, rot: Math.random() * 6.28, vr: (Math.random() - .5) * .012, vy: .12 + Math.random() * .32, vx: (Math.random() - .5) * .3, o: .1 + Math.random() * .2, ph: Math.random() * 6 });
    const dust = Array.from({ length: small ? 30 : 70 }, () => ({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.7 + .4, v: Math.random() * .35 + .08, a: Math.random() * 6.28, s: Math.random() * .02 + .005, o: Math.random() * .6 + .25 }));
    const pages = Array.from({ length: small ? 6 : 13 }, () => np(true));
    let cleared = false;
    (function frame(t) {
      // Зарраҳо танҳо дар саҳифаи даромад; дар дохили барнома компютерро бор намекунем
      if (!document.body.classList.contains('land')) { if (!cleared) { x.clearRect(0, 0, W, H); cleared = true; } return setTimeout(() => requestAnimationFrame(frame), 600); }
      cleared = false;
      if (!document.hidden) {
        x.clearRect(0, 0, W, H);
        for (const p of pages) {
          p.y -= p.vy; p.x += p.vx + Math.sin(t / 1800 + p.ph) * .25; p.rot += p.vr; if (p.y < -90) Object.assign(p, np(false));
          x.save(); x.translate(p.x, p.y); x.rotate(p.rot); x.globalAlpha = p.o;
          const g = x.createLinearGradient(0, -p.h / 2, 0, p.h / 2); g.addColorStop(0, '#fff3cf'); g.addColorStop(1, '#c8a14a');
          x.fillStyle = g; x.shadowColor = 'rgba(240,200,110,.8)'; x.shadowBlur = 16; x.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          x.shadowBlur = 0; x.globalAlpha = Math.min(1, p.o * 2); x.fillStyle = '#5b4310';
          for (let i = 0; i < 5; i++) x.fillRect(-p.w / 2 + 4, -p.h / 2 + 6 + i * (p.h - 12) / 5, p.w - 8 - (i % 2) * 8, 1.2);
          x.restore();
        }
        for (const d of dust) {
          d.y -= d.v; d.a += d.s; d.x += Math.sin(d.a) * .25; if (d.y < -5) { d.y = H + 5; d.x = Math.random() * W; }
          x.globalAlpha = d.o * (.6 + .4 * Math.sin(t / 700 + d.a * 5)); x.fillStyle = '#ffe9a8'; x.shadowColor = '#e8c566'; x.shadowBlur = 9;
          x.beginPath(); x.arc(d.x, d.y, d.r, 0, 6.28); x.fill();
        }
        x.globalAlpha = 1; x.shadowBlur = 0;
      }
      requestAnimationFrame(frame);
    })(0);
  }
  window.fx = {
    countUp(root = document) {
      root.querySelectorAll('[data-count]').forEach(el => {
        if (el.dataset.done) return; el.dataset.done = 1;
        const to = +el.dataset.count; if (RM || !to || !el.firstChild) return;
        const t0 = performance.now();
        (function f(t) { const k = Math.min(1, (t - t0) / 1000); el.firstChild.nodeValue = Math.round(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(f); })(t0);
      });
    },
    stagger(sel) { document.querySelectorAll(sel).forEach((el, i) => { if (el.classList.contains('rv')) return; el.classList.add('rv'); el.style.setProperty('--i', Math.min(i, 22)); }); }
  };
})();
