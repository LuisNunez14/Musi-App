/* Escuchar un pedazo de la canción buscada, sin YouTube. Deezer y Apple Music dan 30 segundos gratis de casi todas. */
'use strict';

const PV = { a: new Audio(), s: null, wait: false, at: '' };
PV.a.preload = 'none';
const samePreview = (x, s) => x.preview && sameTitle(x.title, s) && sameArtist(mainArtist(x), s);
// Si la canción vino sin pedazo, se busca la misma en Deezer
async function findPreview(s){
  if (s.preview || s.pv) return; s.pv = 'loading';
  try { const x = (await findDeezer(songName({artist: mainArtist(s), title: baseTitle(s)}))).find(x => samePreview(x, s)); if (x) { s.preview = x.preview; s.dz = x.id; } s.pv = x ? '' : 'none'; }
  catch (e) { console.warn('pedazo', e); s.pv = ''; }
  if (FN.song === s) drawPreview(s);
}
// El enlace de Deezer vence a los minutos: se pide uno nuevo para la misma canción
async function freshPreview(s){
  const id = String(s.dz || s.id); if (!/^d\d+$/.test(id)) return '';
  const j = await getSandboxed('https://api.deezer.com/track/' + id.slice(1) + '?output=jsonp&callback=cb'); return webURL(j.preview);
}
function previewHTML(s){
  const on = pvOn(s); if (!s.preview) return '';
  return `<button class="fn-ic fn-pv${on ? ' on' : ''}" id="fnPv" aria-label="${on ? 'Parar' : 'Escuchar 30 segundos'}">${on ? I.pause : I.sec30}</button>`;
}
// ▶ sobre la foto, en las listas de Buscar: suenan los 30 segundos ahí mismo y otro toque los para. La completa está en la página de la canción
const pvOn = s => !!PV.s && PV.s.id === s.id;
const playIcon = s => !pvOn(s) ? I.play : PV.wait ? '<b class="pv-wait"></b>' : I.pause;
const playArt = s => `<button class="art-play${pvOn(s) ? ' on' : ''}" data-play="${esc(s.id)}" aria-label="${pvOn(s) ? 'Parar' : 'Escuchar 30 segundos de'} ${esc(s.title)}">${bgArt(s.thumb)}<i>${playIcon(s)}</i></button>`;
function drawPreview(s){
  const b = $('#fnPvBox'); if (b && FN.song && FN.song.id === s.id) { const h = previewHTML(FN.song); if (b.dataset.h !== h) { b.dataset.h = h; b.innerHTML = h; } }
  document.querySelectorAll('[data-play]').forEach(x => { if (x.dataset.play !== String(s.id)) return; const on = pvOn(s); x.classList.toggle('on', on); x.querySelector('i').innerHTML = playIcon(s); x.setAttribute('aria-label', (on ? 'Parar ' : 'Escuchar 30 segundos de ') + s.title); });
}
function stopPreview(){ const s = PV.s; PV.s = null; PV.wait = false; PV.a.pause(); if (s) drawPreview(s); }
// Un instante de silencio: el iPhone deja sonar después lo que se tarda en buscar si algo ya empezó con el toque
const HUSH = 'data:audio/wav;base64,UklGRiUAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQEAAACA';
async function playPreview(s){
  if (pvOn(s)) return stopPreview(); if (!navigator.onLine) return toast('Necesitas internet para escucharla');
  stopPreview(); audio.pause(); if (VD.on && FN.song) drawVideo(FN.song, true);
  PV.s = s; PV.at = screenNow(); PV.wait = true; drawPreview(s);
  const fail = m => { if (PV.s === s) { stopPreview(); toast(m); } };
  if (!s.preview) { // vino sin pedazo: se busca en Deezer
    PV.a.src = HUSH; PV.a.play().catch(() => {}); s.pv = s.pv === 'loading' ? s.pv : ''; await findPreview(s);
    for (let i = 0; s.pv === 'loading' && i < 80; i++) await new Promise(r => setTimeout(r, 100));
    if (PV.s !== s) return; if (!s.preview) return fail(s.pv === 'none' ? 'No hay 30 segundos de esta canción. Ábrela para oírla completa' : 'No se pudo escuchar. Inténtalo otra vez');
  }
  PV.a.src = s.preview;
  try { await PV.a.play(); }
  catch (e) {
    if (PV.s !== s || e.name === 'AbortError') return;
    let u = ''; try { u = await freshPreview(s); } catch {} if (PV.s !== s) return;
    if (!u) return fail('No se pudo escuchar. Inténtalo otra vez');
    s.preview = PV.a.src = u;
    try { await PV.a.play(); } catch { return fail('Toca otra vez para escucharla'); } // el iPhone pide un toque nuevo
  }
  if (PV.s === s) { PV.wait = false; drawPreview(s); }
}
PV.a.addEventListener('ended', () => { if (!PV.wait) stopPreview(); });
PV.a.addEventListener('pause', () => { if (PV.s && !PV.wait && !PV.a.ended) stopPreview(); });
// Se para al cambiar de pantalla o si empieza la música. Si se abre esa misma canción, sigue
PV.a.addEventListener('timeupdate', () => { if (PV.s && !PV.wait && screenNow() !== PV.at && !(S.tab === 'online' && FN.song && FN.song.id === PV.s.id)) stopPreview(); });
audio.addEventListener('play', () => { if (PV.s) stopPreview(); });
document.addEventListener('click', e => {
  if (S.tab !== 'online') return; const b = e.target.closest('[data-play]'), s = b && findSong(b.dataset.play);
  if (s) playPreview(s); else if (FN.song && e.target.closest('#fnPv')) playPreview(FN.song);
});
