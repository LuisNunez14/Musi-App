/* Escuchar un pedazo de la canción buscada, sin YouTube. Deezer y Apple Music dan 30 segundos gratis de casi todas. */
'use strict';

const PV = { a: new Audio(), s: null };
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
  const on = PV.s === s && !PV.a.paused; if (!s.preview) return '';
  return `<button class="fn-ic fn-pv${on ? ' on' : ''}" id="fnPv" aria-label="${on ? 'Parar' : 'Escuchar 30 segundos'}">${on ? I.pause : I.sec30}</button>`;
}
function drawPreview(s){ const b = $('#fnPvBox'), h = previewHTML(s); if (b && b.dataset.h !== h) { b.dataset.h = h; b.innerHTML = h; } }
function stopPreview(){ const s = PV.s; PV.s = null; PV.a.pause(); if (s && FN.song === s) drawPreview(s); }
async function playPreview(s){
  if (PV.s === s && !PV.a.paused) return stopPreview();
  audio.pause(); if (VD.on) drawVideo(s, true);
  PV.s = s; PV.a.src = s.preview;
  try { await PV.a.play(); }
  catch (e) {
    if (PV.s !== s || e.name === 'AbortError') return;
    let u = ''; try { u = await freshPreview(s); } catch {} if (PV.s !== s) return;
    if (!u) { PV.s = null; return toast('No se pudo escuchar. Inténtalo otra vez'); }
    s.preview = PV.a.src = u;
    try { await PV.a.play(); } catch { if (PV.s === s) { PV.s = null; toast('Toca otra vez para escucharla'); } } // el iPhone pide un toque nuevo
  }
  if (FN.song === s) drawPreview(s);
}
PV.a.addEventListener('ended', stopPreview);
PV.a.addEventListener('pause', () => { if (PV.s && FN.song === PV.s) drawPreview(PV.s); });
// Se para al salir de la canción o si empieza la música
PV.a.addEventListener('timeupdate', () => { if (PV.s && (FN.song !== PV.s || S.tab !== 'online')) stopPreview(); });
audio.addEventListener('play', () => { if (PV.s) stopPreview(); });
document.addEventListener('click', e => { if (S.tab === 'online' && FN.song && e.target.closest('#fnPv')) playPreview(FN.song); });
