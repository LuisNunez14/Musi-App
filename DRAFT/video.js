/* Video de la canción buscada, para comprobar que es la correcta. Usa el mismo video que "Copiar enlace" (ytlink.js).
   Se ve en el reproductor de YouTube, dentro de la app, y se puede poner en toda la pantalla. */
'use strict';

const VD = { on: false, big: false };
function videoHTML(s){
  const v = s.vid;
  if (!v || v === 'loading') return '<div class="note vd-note">Buscando el video…</div>';
  if (v === 'none') return '<div class="note vd-note">' + (ytOut(s) ? 'No pude buscar el video: se acabaron las búsquedas de hoy.' : 'No encontré el video de esta canción.') + '</div>';
  const l = vidList(s);
  return `<div class="vd-box" id="vdBox">${l.length && s.pi < l.length ? `<button class="vd-play" id="vdPlay" aria-label="Ver el video" style="background-image:url('https://i.ytimg.com/vi/${l[s.pi]}/hqdefault.jpg')"><i>${I.play}</i></button>` : blockedHTML(s)}<button class="vd-x" id="vdX" aria-label="Salir de pantalla completa">✕</button></div>
    <div class="note vd-note" id="vdNote">${noteText(s)}</div><div class="row-actions vd-act"><button id="vdBig">Pantalla completa</button>${l.length > 1 || (s.more && l.length) ? '<button id="vdOther">Otra versión</button>' : ''}</div>`;
}
/* Algunos videos están bloqueados fuera de YouTube. ytlink.js deja en s.plays los que sí se pueden ver aquí; si no lo sabe (sin clave), se intenta con el del enlace. */
const vidList = s => Array.isArray(s.plays) ? s.plays : [s.vid];
const noteText = s => { const v = vidList(s)[s.pi]; return (s.aud || []).includes(v) ? 'Solo audio: se ve la portada o la letra, no el video. Deja esta pantalla abierta mientras suena.' : !v || v === s.vid ? '' : s.pi && vidList(s)[0] === s.vid && !s.blocked ? 'Esta es otra versión de la canción.' : 'El video oficial no se puede ver aquí. Esta es otra versión.'; };
const blockedHTML = s => `<div class="vd-no" id="vdNo"><div>YouTube no deja ver este video aquí. Puede ser el artista o tu Wi-Fi.</div><a href="${watchURL(s.vid)}" target="_blank" rel="noopener">Ver en YouTube</a></div>`;
const vidSrc = id => `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0&enablejsapi=1&origin=${encodeURIComponent(location.origin)}`;
// Cambia de versión en el mismo cuadro, para no salir de pantalla completa
async function nextVideo(s, blocked){
  if (s.more && s.pi >= vidList(s).length - 1) {
    const o = $('#vdOther'); if (o) { o.disabled = true; o.textContent = 'Buscando…'; }
    if (blocked && vidList(s)[s.pi] === s.vid) s.blocked = true;
    const had = vidList(s).length; await otherVersions(s); if (FN.song !== s || !$('#vdBox')) return;
    if (o) { o.disabled = false; o.textContent = 'Otra versión'; }
    if (!blocked && vidList(s).length <= had) { if (o) o.remove(); return toast('No encontré otra versión'); }
    if (blocked && s.blocked) { s.pi = -1; blocked = false; } // otherVersions ya quitó el bloqueado
  }
  const f = $('#vdBox iframe'), l = vidList(s); s.pi = s.pi || 0;
  if (blocked) { if (l[s.pi] === s.vid) s.blocked = true; s.plays = l.filter((_, i) => i !== s.pi); } else s.pi++;
  const n = vidList(s); if (s.pi >= n.length) s.pi = 0;
  if (!n.length) { VD.on = false; return drawVideo(s, true); }
  if (!f) { drawVideo(s, true); return playVideo(); }
  VD.ready = false; f.src = vidSrc(n[s.pi]); $('#vdNote').textContent = noteText(s);
  const o = $('#vdOther'); if (o && n.length < 2) o.remove();
}
// El reproductor de YouTube avisa por mensajes si el video no se puede ver aquí. Se le pide el aviso sin cargar código de YouTube en la app.
const YT_HOST = 'https://www.youtube-nocookie.com';
function hearVideo(f){
  const src = f.src; let n = 0;
  const ask = () => { if (!f.isConnected || f.src !== src || n++ > 20) return clearInterval(t); for (const m of [{event: 'listening', id: 1, channel: 'widget'}, {event: 'command', func: 'addEventListener', args: ['onError'], id: 1, channel: 'widget'}]) f.contentWindow.postMessage(JSON.stringify(m), YT_HOST); };
  const t = setInterval(ask, 250); ask();
}
addEventListener('message', e => {
  const f = $('#vdBox iframe'); if (!f || e.source !== f.contentWindow || e.origin !== YT_HOST || !FN.song) return;
  let d; try { d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch { return; }
  if (!d || !VD.ready) return;
  // Borrado o bloqueado (por el artista, el país o la red). Según la versión del reproductor llega como error o dentro de los datos del video
  const v = (d.info || {}).videoData, no = d.event === 'onError' ? ![2, 5, 153].includes(+d.info) : !!v && (v.isPlayable === false || !!v.errorCode);
  if (!no) return;
  VD.ready = false; FN.song.redo = true; nextVideo(FN.song, true);
});
// Solo se vuelve a dibujar si cambió el video: la página se actualiza cuando llega la letra, y eso no debe cortarlo
function drawVideo(s, force){
  const b = $('#fnVid'); s.pi = s.pi || 0; const k = s.id + '|' + (s.vid || ''); if (!b || (b.dataset.v === k && !force)) return;
  bigVideo(false); VD.on = false; b.dataset.v = k; b.innerHTML = videoHTML(s);
}
function playVideo(){
  const p = $('#vdPlay'), v = p && FN.song && vidList(FN.song)[FN.song.pi]; if (!VID_ID.test(v || '')) return;
  audio.pause(); stopPreview(); VD.on = true; VD.ready = false;
  const f = document.createElement('iframe');
  f.src = vidSrc(v); f.onload = () => { VD.ready = true; hearVideo(f); };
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
  if (t.closest('#vdOther')) return nextVideo(FN.song);
  if (t.closest('#vdBig')) { if ($('#vdNo')) return toast('Este video solo se puede ver en YouTube'); playVideo(); return bigVideo(true); }
  if (t.closest('#vdX')) return bigVideo(false);
});
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && VD.big) bigVideo(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && VD.big) bigVideo(false); });
// Si vuelve a sonar la música, el video se quita para que no suenen a la vez
audio.addEventListener('play', () => { if (VD.on && FN.song) drawVideo(FN.song, true); });
