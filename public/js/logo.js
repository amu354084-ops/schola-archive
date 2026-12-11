const LOGO=`<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="lg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f6f8"/><stop offset="1" stop-color="#9aa5b1"/></linearGradient></defs>
<circle cx="60" cy="60" r="56" fill="#0d2c55" stroke="url(#lg)" stroke-width="5"/><circle cx="60" cy="60" r="48" fill="none" stroke="#c8a14a" stroke-width="1"/>
<g fill="#e8edf3"><circle cx="60" cy="34" r="15"/><circle cx="46" cy="42" r="10"/><circle cx="74" cy="42" r="10"/><circle cx="52" cy="30" r="9"/><circle cx="68" cy="30" r="9"/>
<path d="M56 48h8v20h-8z"/><path d="M60 62c-6 4-14 5-20 4l2-4c6 1 12 0 18-3z" opacity=".85"/></g>
<path d="M28 74c12-3 24-1 32 5 8-6 20-8 32-5v12c-12-3-24-1-32 5-8-6-20-8-32-5z" fill="url(#lg)" stroke="#0d2c55" stroke-width="1"/>
<text x="60" y="100" text-anchor="middle" font-family="Cinzel,serif" font-weight="700" font-size="9" fill="#e8cf8e" letter-spacing="1">SCHOLA</text>
<text x="60" y="108" text-anchor="middle" font-family="Cinzel,serif" font-size="6" fill="#c3cad2" letter-spacing="1.5">ARCHIVE</text></svg>`;
document.querySelectorAll('.logo').forEach(e=>e.innerHTML=LOGO);
