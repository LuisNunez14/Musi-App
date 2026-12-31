/* Vinilo: en vez de la imagen cuadrada, un disco que gira con la foto de la canción en el centro.
   Play: el brazo baja al disco y empieza a girar. Pausa: el disco se frena y el brazo se aparta. */
'use strict';

const VN = { spin: null, raf: 0, wait: 0, run: false };
const vinylOn = () => localStorage.getItem('artStyle') !== 'image';
const ARM = { rest: -9, start: 8.5, end: 28.5 }; // grados: apartado, borde del disco, junto a la etiqueta

(function build(){
  const el = document.createElement('div');
  el.className = 'player-art vinyl'; el.id = 'vinyl';
  el.innerHTML = `<div class="vn-disc" id="vnDisc"><div class="vn-label" id="vnLabel"></div><i></i></div><div class="vn-shine"></div>
    <svg class="vn-base" viewBox="0 0 100 100" aria-hidden="true"><circle cx="88" cy="16" r="9" fill="#232329"/><circle cx="88" cy="16" r="8.4" fill="none" stroke="#4a4a54" stroke-width=".7"/></svg>
    <svg class="vn-arm" id="vnArm" viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="vnM" x1="0" x2="1"><stop stop-color="#8d8d98"/><stop offset=".45" stop-color="#f4f4f7"/><stop offset="1" stop-color="#84848f"/></linearGradient></defs>
      <rect x="85.2" y="3.5" width="5.6" height="7" rx="1.4" fill="#3a3a43" stroke="#5c5c68" stroke-width=".4"/>
      <path d="M88 9V50Q88 54 87 57L86.6 59" fill="none" stroke="#8d8d98" stroke-width="2" stroke-linecap="round"/><path d="M87.8 9V50Q87.8 54 86.8 57L86.4 59" fill="none" stroke="#f1f1f5" stroke-width=".8" stroke-linecap="round"/>
      <circle cx="88" cy="16" r="4.6" fill="url(#vnM)"/><circle cx="88" cy="16" r="1.7" fill="#33333b"/>
      <g transform="rotate(9 86.4 59)"><rect x="84.2" y="58" width="4.6" height="8.4" rx="1" fill="#2b2b32" stroke="#6b6b77" stroke-width=".4"/><rect x="85.9" y="65.6" width="1.2" height="1.8" rx=".5" fill="#ff4d6d"/></g></svg>`;
  $('#playerArt').after(el);
  const b = document.createElement('button');
  b.className = 'sleepmode artmode'; b.id = 'btnArt';
  $('#btnSleepMode').after(b);
  b.onclick = e => { e.stopPropagation(); setArtStyle(vinylOn() ? 'image' : 'vinyl'); };
  const disc = $('#vnDisc');
  if (disc.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    VN.spin = disc.animate([{transform: 'rotate(0deg)'}, {transform: 'rotate(360deg)'}], {duration: 3600, iterations: Infinity}); VN.spin.pause();
  }
})();

function setArtStyle(v){ localStorage.setItem('artStyle', v); applyArtStyle(); if (S.tab === 'settings') render(); }
function applyArtStyle(){
  const on = vinylOn();
  $('#player').classList.toggle('vinyl-on', on);
  $('#btnArt').innerHTML = on ? I.image + '<span>Imagen</span>' : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/></svg><span>Vinilo</span>';
  $('#btnArt').setAttribute('aria-label', on ? 'Mostrar la imagen' : 'Mostrar el vinilo');
  vinylSync();
}
function vinylArt(src){ $('#vnLabel').style.backgroundImage = src ? `url('${src}')` : ''; }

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
  vinylArm();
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
