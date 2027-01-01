/* Video de la canción buscada, para comprobar que es la correcta. Usa el mismo video que "Copiar enlace" (ytlink.js).
   Se ve en el reproductor de YouTube, dentro de la app, y se puede poner en toda la pantalla. */
'use strict';

const VD = { on: false, big: false };
function videoHTML(s){
  const v = s.vid;
  if (!v || v === 'loading') return '<div class="note vd-note">Buscando el video…</div>';
  if (v === 'none') return '<div class="note vd-note">No encontré el video de esta canción.</div>';
  return `<div class="vd-box" id="vdBox"><button class="vd-play" id="vdPlay" aria-label="Ver el video" style="background-image:url('https://i.ytimg.com/vi/${v}/hqdefault.jpg')"><i>${I.play}</i></button><button class="vd-x" id="vdX" aria-label="Salir de pantalla completa">✕</button></div>
    <div class="row-actions vd-act"><button id="vdBig">Pantalla completa</button></div>`;
}
// Solo se vuelve a dibujar si cambió el video: la página se actualiza cuando llega la letra, y eso no debe cortarlo
function drawVideo(s, force){
  const b = $('#fnVid'), k = s.id + '|' + (s.vid || ''); if (!b || (b.dataset.v === k && !force)) return;
  bigVideo(false); VD.on = false; b.dataset.v = k; b.innerHTML = videoHTML(s);
}
function playVideo(){
  const v = FN.song && FN.song.vid, p = $('#vdPlay'); if (!p || !VID_ID.test(v || '')) return;
  audio.pause(); VD.on = true;
  const f = document.createElement('iframe');
  f.src = `https://www.youtube-nocookie.com/embed/${v}?autoplay=1&playsinline=1&rel=0`;
  f.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture'; f.allowFullscreen = true; f.referrerPolicy = 'strict-origin-when-cross-origin'; f.title = 'Video de YouTube';
  p.replaceWith(f);
}
// Agranda sin mover el video de sitio: si se moviera, volvería a empezar.
// El iPhone no deja poner una página en pantalla completa, así que ahí lo hace el estilo ".big"
function bigVideo(on){
  const b = $('#vdBox'), was = VD.big; VD.big = on; if (b) b.classList.toggle('big', on);
  if (on && b && b.requestFullscreen) b.requestFullscreen().catch(() => {});
  else if (!on && was && document.fullscreenElement) document.exitFullscreen().catch(() => {});
}
document.addEventListener('click', e => {
  if (S.tab !== 'online' || !FN.song) return;
  const t = e.target;
  if (t.closest('#vdPlay')) return playVideo();
  if (t.closest('#vdBig')) { playVideo(); return bigVideo(true); }
  if (t.closest('#vdX')) return bigVideo(false);
});
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && VD.big) bigVideo(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && VD.big) bigVideo(false); });
// Si vuelve a sonar la música, el video se quita para que no suenen a la vez
audio.addEventListener('play', () => { if (VD.on && FN.song) drawVideo(FN.song, true); });
