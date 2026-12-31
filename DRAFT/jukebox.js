/* Jukebox: la foto de la canción dentro de una rocola antigua.
   Play: se encienden los tubos, suben las burbujas y se mueve la bocina. Pausa: las luces se apagan.
   Se carga antes que vinyl.js, que decide qué estilo se muestra. */
'use strict';

(function build(){
  // Medidas en un lienzo de 320 x 360, igual que los dibujos
  const at = (x, y, w, h) => `left:${x / 3.2}%;top:${y / 3.6}%;width:${w / 3.2}%;height:${h / 3.6}%`;
  const tube = 'M38 308V150A122 122 0 0 1 282 150V308', u = 'M86 279V298Q86 335 123 335H197Q234 335 234 298V279';
  const line = (d, c, w, x = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" ${x}/>`;
  const svg = (cls, body) => `<svg class="${cls}" viewBox="0 0 320 360" aria-hidden="true">${body}</svg>`;
  const band = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2.5" fill="url(#jkM)" stroke="#2a2a30" stroke-width=".8"/><path d="M${x + 1} ${y + h / 3}h${w - 2}M${x + 1} ${y + h * 2 / 3}h${w - 2}" stroke="#3b3b44" stroke-width="1"/>`;
  const foot = x => `<rect x="${x}" y="304" width="38" height="46" rx="4" fill="url(#jkF)" stroke="#2b0f07" stroke-width="1"/><path d="M${x + 9} 312v30M${x + 19} 312v30M${x + 29} 312v30" stroke="#2b0f07" stroke-opacity=".55" stroke-width="1.6"/>`;
  const el = document.createElement('div');
  el.className = 'player-art juke'; el.id = 'juke';
  el.innerHTML = `<div class="jk">
    ${svg('', `<defs>
      <linearGradient id="jkW" x1="0" x2="1"><stop stop-color="#4a1c0d"/><stop offset=".14" stop-color="#8a3d1d"/><stop offset=".5" stop-color="#a04a24"/><stop offset=".86" stop-color="#8a3d1d"/><stop offset="1" stop-color="#4a1c0d"/></linearGradient>
      <linearGradient id="jkF" x1="0" x2="1"><stop stop-color="#5a2110"/><stop offset=".45" stop-color="#9a4522"/><stop offset="1" stop-color="#4a1a0c"/></linearGradient>
      <linearGradient id="jkM" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#f2f2f5"/><stop offset=".45" stop-color="#8f8f9a"/><stop offset=".6" stop-color="#5d5d68"/><stop offset="1" stop-color="#c9c9d2"/></linearGradient>
      <radialGradient id="jkR" cx=".4" cy=".3" r=".8"><stop stop-color="#ff8f86"/><stop offset=".4" stop-color="#d9262f"/><stop offset="1" stop-color="#6d0a14"/></radialGradient>
      <pattern id="jkG" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="#1d120b"/><path d="M0 0H7M0 0V7" stroke="#7a5a2c" stroke-width="1.3"/></pattern></defs>
      <rect x="26" y="344" width="34" height="14" rx="4" fill="#1c1210"/><rect x="260" y="344" width="34" height="14" rx="4" fill="#1c1210"/>
      <path d="M18 344V150A142 142 0 0 1 302 150V344Q302 350 296 350H24Q18 350 18 344Z" fill="url(#jkW)" stroke="#2b0f07" stroke-width="1.5"/>
      ${line('M21 340V150A139 139 0 0 1 299 150V340', '#d98a55', 1, 'stroke-opacity=".45"')}
      ${line(tube, '#2b1008', 25)}${line(tube, '#7a4a1e', 20)}${line(tube, '#b98a55', 5, 'stroke-opacity=".5"')}
      <path d="M57 236V150A103 103 0 0 1 263 150V236Z" fill="#15100e" stroke="url(#jkM)" stroke-width="3"/>
      <path d="M92 274H228V298Q228 329 197 329H123Q92 329 92 298Z" fill="url(#jkG)"/>
      ${line(u, '#2b1008', 15)}${line(u, '#7a4a1e', 11)}${line(u, '#b98a55', 3, 'stroke-opacity=".5"')}`)}
    <div class="jk-photo" id="jkPhoto" style="${at(60, 50, 200, 184)}"></div>
    ${svg('jk-light', line(tube, '#ff8a1f', 20) + line(tube, '#ffc04d', 12) + line(tube, '#fff1c4', 4.5) + line(u, '#ff8a1f', 11) + line(u, '#ffc862', 6.5) + line(u, '#fff4d2', 2.5))}
    ${svg('jk-light jk-tint', line(tube, '#ff3d5e', 19, 'stroke-opacity=".6"') + line(tube, '#ffb0a0', 4.5) + line(u, '#ff3d5e', 10, 'stroke-opacity=".6"'))}
    <div class="jk-bub" style="${at(29, 166, 18, 138)}"><i></i></div><div class="jk-bub" style="${at(273, 166, 18, 138)}"><i></i></div>
    <div class="jk-eq" style="${at(104, 280, 112, 42)}">${'<i></i>'.repeat(9)}</div>
    ${svg('', `${band(22, 142, 33, 24)}${band(265, 142, 33, 24)}${foot(19)}${foot(263)}
      <path d="M160 8L184 18L178 38L160 48L142 38L136 18Z" fill="url(#jkM)" stroke="#2a2a30" stroke-width="1"/><path d="M160 13L178 21L173 35L160 42L147 35L142 21Z" fill="url(#jkR)"/>
      <rect x="57" y="235" width="206" height="38" rx="5" fill="url(#jkM)" stroke="#2a2a30" stroke-width="1"/>
      <rect x="62" y="239" width="196" height="30" rx="2.5" fill="#fbf0d3"/><path d="M62 254.5H258" stroke="#c8323a" stroke-width="1"/>
      <text id="jkT" x="160" y="250.6" text-anchor="middle" font-size="12" font-weight="700" fill="#3a1b10"></text><text id="jkA" x="160" y="265.6" text-anchor="middle" font-size="10" font-weight="500" fill="#6b3a26"></text>`)}
    <div class="jk-dark" style="${at(62, 239, 196, 30)}"></div></div>`;
  $('#playerArt').after(el);
})();

const jkCtx = document.createElement('canvas').getContext('2d');
function jukeArt(t, src){
  $('#jkPhoto').style.backgroundImage = `url('${src}')`;
  const put = (id, txt, font) => { jkCtx.font = font + ' -apple-system, system-ui, sans-serif'; let x = txt; while (x.length > 1 && jkCtx.measureText(x).width > 184) x = x.slice(0, -2) + '…'; $(id).textContent = x; };
  put('#jkT', t.title || '', '700 12px'); put('#jkA', t.artist || '', '500 10px');
}
function jukeSync(){
  const el = $('#juke'), on = !audio.paused;
  el.classList.toggle('lit', on);
  // Las animaciones solo corren cuando se ven, para no gastar batería
  el.classList.toggle('run', on && artStyle() === 'jukebox' && $('#player').classList.contains('open') && !document.hidden);
}
