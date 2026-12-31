/* Vinilo: en vez de la imagen cuadrada, un disco que gira con la foto de la canción en el centro.
   Play: el brazo baja al disco y empieza a girar. Pausa: el disco se frena y el brazo se aparta. */
'use strict';

const VN = { spin: null, raf: 0, wait: 0, run: false };
const vinylOn = () => artStyle() === 'vinyl';
const ARM = { rest: -11, start: 1, end: 18.5 }; // grados: apartado, borde del disco, junto a la etiqueta

(function build(){
  const el = document.createElement('div');
  el.className = 'player-art vinyl'; el.id = 'vinyl';
  el.innerHTML = `<div class="vn-disc" id="vnDisc"><div class="vn-label" id="vnLabel"></div><i></i></div><div class="vn-shine"></div>
    <svg class="vn-base" viewBox="0 0 100 100" aria-hidden="true"><circle cx="92" cy="9" r="8" fill="#232329"/><circle cx="92" cy="9" r="7.4" fill="none" stroke="#4a4a54" stroke-width=".7"/></svg>
    <svg class="vn-arm" id="vnArm" viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="vnM" x1="0" x2="1"><stop stop-color="#8d8d98"/><stop offset=".45" stop-color="#f4f4f7"/><stop offset="1" stop-color="#84848f"/></linearGradient></defs><g transform="translate(92 9) scale(.94) translate(-88 -16)">
      <rect x="85.2" y="3.5" width="5.6" height="7" rx="1.4" fill="#3a3a43" stroke="#5c5c68" stroke-width=".4"/>
      <path d="M88 9V50Q88 54 87 57L86.6 59" fill="none" stroke="#8d8d98" stroke-width="2" stroke-linecap="round"/><path d="M87.8 9V50Q87.8 54 86.8 57L86.4 59" fill="none" stroke="#f1f1f5" stroke-width=".8" stroke-linecap="round"/>
      <circle cx="88" cy="16" r="4.6" fill="url(#vnM)"/><circle cx="88" cy="16" r="1.7" fill="#33333b"/>
      <g transform="rotate(9 86.4 59)"><rect x="84.2" y="58" width="4.6" height="8.4" rx="1" fill="#2b2b32" stroke="#6b6b77" stroke-width=".4"/><rect x="85.9" y="65.6" width="1.2" height="1.8" rx=".5" fill="#ff4d6d"/></g></g></svg>`;
  $('#playerArt').after(el);
  const b = document.createElement('button');
  b.className = 'sleepmode artmode'; b.id = 'btnArt';
  $('#btnSleepMode').after(b);
  b.onclick = e => { e.stopPropagation(); setArtStyle(ART_NEXT[artStyle()]); };
  const disc = $('#vnDisc');
  if (disc.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    VN.spin = disc.animate([{transform: 'rotate(0deg)'}, {transform: 'rotate(360deg)'}], {duration: 3600, iterations: Infinity}); VN.spin.pause();
  }
})();

function setArtStyle(v){ localStorage.setItem('artStyle', v); applyArtStyle(); if (S.tab === 'settings') render(); }
function applyArtStyle(){
  const st = artStyle(), nx = ART_NEXT[st];
  $('#player').classList.toggle('vinyl-on', st === 'vinyl');
  $('#player').classList.toggle('juke-on', st === 'jukebox');
  $('#player').classList.toggle('cass-on', st === 'cassette');
  const ic = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">${d}</svg>`;
  // El botón muestra el estilo que sigue
  $('#btnArt').innerHTML = {image: I.image + '<span>Imagen</span>', vinyl: ic('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/>') + '<span>Vinilo</span>',
    jukebox: ic('<path d="M5 21V10a7 7 0 0 1 14 0v11Z"/><path d="M9 13v-3a3 3 0 0 1 6 0v3ZM9 17h6"/>') + '<span>Jukebox</span>',
    cassette: ic('<rect x="2.5" y="5" width="19" height="14" rx="2"/><circle cx="8" cy="11" r="2"/><circle cx="16" cy="11" r="2"/><path d="M7 19l1.5-3h7l1.5 3"/>') + '<span>Cassette</span>'}[nx];
  $('#btnArt').setAttribute('aria-label', {image: 'Mostrar la imagen', vinyl: 'Mostrar el vinilo', jukebox: 'Mostrar el jukebox', cassette: 'Mostrar el cassette'}[nx]);
  vinylSync();
}
// La foto de la canción va en el centro. Si no tiene, una etiqueta con su nombre, como en los discos de verdad.
function vinylArt(t){ const u = coverURL(t) || labelArt(t); $('#vnLabel').style.backgroundImage = `url('${u}')`; jukeArt(t, u); cassArt(t, u); }
let labelMemo = ['', ''];
function labelArt(t){
  const key = t.id + t.title + t.artist; if (labelMemo[0] === key) return labelMemo[1];
  const c = document.createElement('canvas'); c.width = c.height = 400; const g = c.getContext('2d');
  let h = 0; for (const ch of t.title + '|' + t.artist) h = (h * 31 + ch.charCodeAt(0)) >>> 0; // mismos colores que su imagen cuadrada
  const h1 = h % 360, h2 = (h1 + 40 + (h >> 9) % 80) % 360, gr = g.createLinearGradient(0, 0, 400, 400);
  gr.addColorStop(0, `hsl(${h1} 70% 52%)`); gr.addColorStop(1, `hsl(${h2} 65% 30%)`); g.fillStyle = gr; g.fillRect(0, 0, 400, 400);
  g.fillStyle = '#fff'; g.textAlign = 'center';
  const fit = (txt, y, size, w, weight) => { g.font = `${weight} ${size}px -apple-system, system-ui, sans-serif`; let x = txt; while (x.length > 1 && g.measureText(x).width > w) x = x.slice(0, -2) + '…'; g.fillText(x, 200, y); };
  g.font = '700 38px -apple-system, system-ui, sans-serif';
  const lines = ['']; for (const w of t.title.trim().split(/\s+/)) { const k = lines.length - 1, n = (lines[k] + ' ' + w).trim(); if (lines[k] && g.measureText(n).width > 290) lines.push(w); else lines[k] = n; }
  if (lines.length > 2) lines.splice(1, lines.length, lines.slice(1).join(' '));
  lines.forEach((l, i) => fit(l, (lines.length > 1 ? 108 : 135) + i * 44, 38, 290, 700));
  g.globalAlpha = .8; fit(t.artist || '', 268, 28, 300, 500);
  labelMemo = [key, c.toDataURL('image/jpeg', .9)]; return labelMemo[1];
}

// Arranca o frena poco a poco, como un tocadiscos
function ramp(to, ms){
  cancelAnimationFrame(VN.raf); const a = VN.spin; if (!a) return;
  if (document.hidden) { a.updatePlaybackRate(1); to ? a.play() : a.pause(); return; }
  const from = a.playState === 'running' ? a.playbackRate : 0, t0 = performance.now();
  if (to && a.playState !== 'running') { a.playbackRate = 0.01; a.play(); }
  const step = now => {
    const k = Math.min(1, Math.max(0, (now - t0) / ms)), r = from + (to - from) * k;
    if (k >= 1 && !to) return a.pause();
    a.playbackRate = Math.max(0.01, r);
    if (k < 1) VN.raf = requestAnimationFrame(step);
  };
  VN.raf = requestAnimationFrame(step);
}
function vinylArm(){
  const d = audio.duration, k = isFinite(d) && d > 0 ? Math.min(1, audio.currentTime / d) : 0;
  const deg = audio.paused ? ARM.rest : ARM.start + (ARM.end - ARM.start) * k;
  $('#vnArm').style.transform = `rotate(${deg.toFixed(2)}deg)`;
}
function vinylSync(){
  vinylArm(); jukeSync(); cassSync();
  // Solo gira cuando se ve, para no gastar batería
  const run = !audio.paused && vinylOn() && $('#player').classList.contains('open') && !document.hidden;
  if (run === VN.run) return;
  VN.run = run; clearTimeout(VN.wait);
  if (run) VN.wait = setTimeout(() => ramp(1, 700), 450); // primero se pega el brazo
  else ramp(0, 600);
}
audio.addEventListener('timeupdate', () => { if (VN.run) vinylArm(); });
audio.addEventListener('seeked', vinylArm);
document.addEventListener('visibilitychange', vinylSync);
new MutationObserver(vinylSync).observe($('#player'), {attributes: true, attributeFilter: ['class']});
applyArtStyle();
if (currentId && byId(currentId)) vinylArt(byId(currentId)); // si la canción cargó antes que este archivo
