/* Cassette compacto: la foto de la canción asoma detrás, como la portada de la cajita.
   Play: giran los carretes. Pausa: se detienen. La cinta pasa del carrete izquierdo al derecho según va la canción.
   Se carga antes que vinyl.js, que decide qué estilo se muestra. */
'use strict';

const CS = { spin: [] };
(function build(){
  // Medidas en un lienzo de 340 x 390; el cassette (340 x 216, proporción real) empieza en y = 174
  const at = (x, y, w, h) => `left:${x / 3.4}%;top:${y / 3.9}%;width:${w / 3.4}%;height:${h / 3.9}%`;
  const svg = (cls, body) => `<svg class="${cls}" viewBox="0 0 340 390" aria-hidden="true">${body}</svg>`;
  const screw = (x, y) => `<circle cx="${x}" cy="${y}" r="5.2" fill="url(#csS)" stroke="#5b5c70" stroke-width=".8"/><path d="M${x - 3} ${y - 3}l6 6M${x + 3} ${y - 3}l-6 6" stroke="#55566a" stroke-width="1.3"/>`;
  const hole = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#24242d" stroke="#6d6e82" stroke-width="1"/>`;
  const teeth = [0, 60, 120, 180, 240, 300].map(d => `<rect x="18.4" y="8" width="3.2" height="6.5" rx="1" fill="#f4f4f8" transform="rotate(${d} 20 20)"/>`).join('');
  const hub = x => `<svg class="cs-hub" style="${at(x - 20, 263, 40, 40)}" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18.5" fill="#f4f4f8" stroke="#8b8c9e" stroke-width="1"/><circle cx="20" cy="20" r="12.5" fill="#30303b"/>${teeth}<circle cx="20" cy="4.6" r="1.5" fill="#a5a6b6"/></svg>`;
  const el = document.createElement('div');
  el.className = 'player-art cass'; el.id = 'cass';
  el.innerHTML = `<div class="cs">
    <div class="cs-photo" id="csPhoto" style="${at(58, 0, 224, 224)}"></div>
    ${svg('cs-shell', `<defs>
      <linearGradient id="csB" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#cfd0de"/><stop offset=".5" stop-color="#aeb0c2"/><stop offset="1" stop-color="#8c8ea2"/></linearGradient>
      <radialGradient id="csS"><stop stop-color="#e4e5ee"/><stop offset="1" stop-color="#8e90a3"/></radialGradient>
      <linearGradient id="csL" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#eceef6"/><stop offset="1" stop-color="#d3d5e2"/></linearGradient>
      <linearGradient id="csW" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff" stop-opacity=".34"/><stop offset=".42" stop-color="#fff" stop-opacity=".06"/><stop offset=".43" stop-color="#fff" stop-opacity="0"/></linearGradient>
      <clipPath id="csC"><rect x="42" y="72" width="256" height="74" rx="14"/></clipPath></defs>
      <g transform="translate(0 174)"><rect x="1" y="1" width="338" height="214" rx="13" fill="url(#csB)" stroke="#4d4e61" stroke-width="2"/><rect x="4" y="4" width="332" height="208" rx="10" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="1.2"/>
      ${screw(13, 13)}${screw(327, 13)}${screw(13, 202)}${screw(327, 202)}
      <rect x="24" y="14" width="292" height="142" rx="8" fill="url(#csL)" stroke="#77788c" stroke-width="1"/>
      <rect x="32" y="21" width="27" height="42" rx="3" fill="#3c3d4d"/><text x="45.5" y="50" text-anchor="middle" font-size="22" font-weight="800" fill="#f4f4f8">A</text>
      <rect x="64" y="21" width="244" height="42" rx="3" fill="#fffefa"/><path d="M70 42.5H302M70 60H302" stroke="#b9bccd" stroke-width=".9"/>
      <text id="csT" x="72" y="38.5" font-size="16" font-weight="700" fill="#23243a"></text><text id="csA" x="72" y="56.5" font-size="13" fill="#4a4c68"></text>
      <g clip-path="url(#csC)"><rect x="42" y="72" width="256" height="74" fill="#b3b5c8"/><circle id="csP1" cx="108" cy="109" r="52" fill="#33211c"/><circle id="csP2" cx="232" cy="109" r="22" fill="#33211c"/></g>
      <rect x="42" y="72" width="256" height="74" rx="14" fill="none" stroke="#5a5b70" stroke-width="1.6"/>
      <path d="M58 214L70 168H270L282 214" fill="#a0a2b5" stroke="#6a6b80" stroke-width="1.2"/>${hole(94, 199, 5.5)}${hole(246, 199, 5.5)}${hole(134, 203, 3.6)}${hole(206, 203, 3.6)}${screw(170, 184)}</g>`)}
    ${hub(108)}${hub(232)}
    ${svg('', '<g transform="translate(0 174)"><rect x="42" y="72" width="256" height="74" rx="14" fill="url(#csW)"/></g>')}</div>`;
  $('#playerArt').after(el);
  if (el.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    // Hacia la izquierda, como un cassette de verdad
    CS.spin = [...el.querySelectorAll('.cs-hub')].map(h => { const a = h.animate([{transform: 'rotate(0deg)'}, {transform: 'rotate(-360deg)'}], {duration: 3000, iterations: Infinity}); a.pause(); return a; });
  }
})();

const csCtx = document.createElement('canvas').getContext('2d'), CS_FONT = `'Bradley Hand', Noteworthy, 'Segoe Print', 'Comic Sans MS', cursive`;
function cassArt(t, src){
  $('#csPhoto').style.backgroundImage = `url('${src}')`;
  const put = (id, txt, w, size) => { csCtx.font = `${w} ${size}px ${CS_FONT}`; let x = txt; while (x.length > 1 && csCtx.measureText(x).width > 226) x = x.slice(0, -2) + '…'; $(id).textContent = x; };
  put('#csT', t.title || '', 700, 16); put('#csA', t.artist || '', 400, 13);
}
// La cinta se reparte entre los dos carretes; el que tiene menos cinta gira más rápido
function cassTape(){
  const d = audio.duration, k = isFinite(d) && d > 0 ? Math.min(1, audio.currentTime / d) : 0;
  const r = f => Math.sqrt(22 * 22 + f * (52 * 52 - 22 * 22)), rs = [r(1 - k), r(k)];
  ['#csP1', '#csP2'].forEach((id, i) => $(id).setAttribute('r', rs[i].toFixed(2)));
  CS.spin.forEach((a, i) => { a.playbackRate = 34 / rs[i]; });
}
function cassSync(){
  cassTape();
  // Solo gira cuando se ve, para no gastar batería
  const run = !audio.paused && artStyle() === 'cassette' && $('#player').classList.contains('open') && !document.hidden;
  CS.spin.forEach(a => { if (run !== (a.playState === 'running')) run ? a.play() : a.pause(); });
}
audio.addEventListener('timeupdate', () => { if (artStyle() === 'cassette') cassTape(); });
audio.addEventListener('seeked', cassTape);
