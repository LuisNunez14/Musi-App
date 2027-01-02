/* "Escuchar completa": la canción entera de una búsqueda.
   Si el MP3 ya está en la Biblioteca, suena ese. Si no, la versión de solo audio de YouTube (los canales "- Topic" ponen la portada quieta en vez de video).
   Las reglas de YouTube piden que su reproductor se vea mientras suena: no se esconde ni se saca el audio aparte. */
'use strict';

const FULL = { busy: null };
const mineTrack = s => likeFinder()(likes().find(x => recKey(x) === recKey(s)) || s);
function audCache(){ try { const c = JSON.parse(localStorage.getItem('ytAud') || '{}'), old = Date.now() - 25 * 864e5; return Object.fromEntries(Object.entries(c).filter(([, v]) => Array.isArray(v) && v[1] > old)); } catch { return {}; } }
function keepAud(s, ids){ const c = audCache(), k = nn(songName(s)); delete c[k]; c[k] = [ids, Date.now()]; try { localStorage.setItem('ytAud', JSON.stringify(Object.fromEntries(Object.entries(c).slice(-300)))); } catch {} }
// v63 encuentra más: lo que antes quedó como "no hay audio" se vuelve a mirar una vez
try { if (localStorage.getItem('ytAudV') !== '63') { localStorage.setItem('ytAud', JSON.stringify(Object.fromEntries(Object.entries(audCache()).filter(([, v]) => v[0].length)))); localStorage.setItem('ytAudV', '63'); } } catch {}
// Primero la del canal "- Topic" (solo la portada), luego "Official Audio", luego la que enseña la letra
function audioIds(items, s){
  const asked = nn(s.title), t = plainTitle(s);
  return items.map((x, i) => {
    const sn = x.snippet || {}, ch = nn(unHTML(sn.channelTitle)), title = nn(unHTML(sn.title)), topic = ch.endsWith(' topic') && ownChannel(unHTML(sn.channelTitle), s);
    const by = ownChannel(unHTML(sn.channelTitle), s) || flat(title).includes(flat(mainArtist(s))), other = (title.match(OTHER) || []).some(w => !asked.includes(w) && !SOFT.test(w));
    const n = topic ? 3 : /\b(audio|audio oficial|official audio)\b/.test(title) ? 2 : /\b(lyrics?|letra|visualizer)\b/.test(title) ? 1 : 0;
    return VID_ID.test((x.id || {}).videoId || '') && n && by && !other && hasTitle(title, t) ? {id: x.id.videoId, n: n * 100 - i} : null;
  }).filter(Boolean).sort((a, b) => b.n - a.n).map(x => x.id);
}
async function sameLength(ids, s){
  ids = ids.slice(0, 6); const near = id => { const d = DUR.get(id); return !s.duration || !d || Math.abs(d - s.duration) < 40; };
  return ids.length ? (await playable(ids)).filter(near) : [];
}
async function audioChannel(s){
  const one = async src => {
    let pos = 0;
    for (;;) {
      const from = src.items(pos); pos += from.length; const ids = audioIds(from, src.q);
      for (let i = 0; i < ids.length; i += 6) { const ok = (await sameLength(ids.slice(i, i + 6), s)).filter(x => sureSong(x, src, s)); if (ok.length) return ok; }
      if (!await src.more()) return [];
    }
  };
  return await inChannels(s, async src => { const l = [...new Set((await Promise.all(src.map(x => one(x).catch(() => [])))).flat())].slice(0, 6); return l.length ? l : null; }) || [];
}
async function findAudio(s){
  const k = nn(songName(s)), c = audCache()[k]; if (c) return c[0];
  const rows = (s.found || []).map(([id, title, channelTitle]) => ({id: {videoId: id}, snippet: {title, channelTitle}})); // lo que ya salió al buscar el video no gasta otra búsqueda
  let ids = await sameLength(audioIds(rows.filter(x => /topic$/i.test(x.snippet.channelTitle)), s), s);
  if (!ids.length) ids = await audioChannel(s).catch(e => { console.warn('audio del canal', e); return []; }); // no gasta de las 100 búsquedas
  if (ids.length) { keepAud(s, ids); return ids; }
  while (s.vid === 'loading' && FN.song === s) await new Promise(r => setTimeout(r, 150));
  // Una búsqueda enseña el canal de audio del artista y sirve para todas sus canciones. Si ya se conoce, o no quedan búsquedas, se usa el video que haya
  if (VID_ID.test(s.vid || '') && vidList(s).length && (ytUsed() >= 100 || (chanBook()[nn(mainArtist(s))] || []).some(x => x[1]))) return [];
  const j = await ytAPI('search', {part: 'snippet', type: 'video', maxResults: 25, q: (mainArtist(s) + ' ' + baseTitle(s) + ' topic audio').replace(/[|"]|(^|\s)-+/g, ' ')}, ytKey());
  learnChans(j.items, s); ids = await sameLength(audioIds(j.items || [], s), s);
  keepAud(s, ids); return ids;
}
function fullHTML(s){
  const t = mineTrack(s); if (!t && !ytKey()) return '';
  const busy = FULL.busy === s; return `<button class="fn-ic go${t ? ' own' : ''}${busy ? ' busy' : ''}" id="fnFull"${busy ? ' disabled' : ''} aria-label="${busy ? 'Buscando la canción' : t ? 'Escuchar completa desde tu biblioteca' : 'Escuchar completa'}">${I.play}</button>`;
}
function drawFull(s){ const b = $('#fnFullBox'); if (!b || FN.song !== s) return; const h = fullHTML(s); if (b.dataset.h !== h) { b.dataset.h = h; b.innerHTML = h; } }
async function playFull(s){
  const t = mineTrack(s); if (t) { stopPreview(); if (VD.on) drawVideo(s, true); return playTrack(t.id, [t.id]); }
  if (FULL.busy) return; if (!navigator.onLine) return toast('Sin internet solo suenan las que tienen MP3');
  FULL.busy = s; drawFull(s); let ids = [], err = '';
  try { ids = await findAudio(s); } catch (e) { console.warn('completa', e); err = e.message; }
  while (s.vid === 'loading' && FN.song === s) await new Promise(r => setTimeout(r, 150)); // que la búsqueda del video no lo cambie a mitad
  FULL.busy = null; drawFull(s); if (FN.song !== s || S.tab !== 'online') return;
  const l = vidList(s).filter(x => VID_ID.test(x || ''));
  if (!ids.length) {
    if (!l.length) return toast(/se acabaron/.test(err) ? 'Se acabaron las búsquedas de hoy. Vuelven a las ' + ytBack() : err ? 'YouTube: ' + err : 'No encontré la canción completa');
    toast(/se acabaron/.test(err) ? 'Se acabaron las búsquedas de hoy: suena con el video' : 'No encontré la versión de solo audio: suena con el video');
  } else {
    s.aud = ids; if (s.vid === 'none') { s.vid = ids[0]; s.near = true; }
    s.plays = [...ids, ...l.filter(x => !ids.includes(x))]; s.pi = 0;
  }
  drawOnline(); drawVideo(s, true); playVideo(); const b = $('#vdBox'); if (b) { const v = $('#view'), r = b.getBoundingClientRect(), o = v.getBoundingClientRect(); v.scrollTo({top: Math.max(0, v.scrollTop + r.top - o.top - (o.height - r.height) / 2), behavior: 'smooth'}); } // mueve solo la lista, no la página entera
}
// ▶ sobre la foto, en las listas de Buscar: abre la canción y la pone de una vez
const playArt = s => ytKey() ? `<button class="art-play" data-play="${esc(s.id)}" aria-label="Escuchar ${esc(s.title)}">${bgArt(s.thumb)}<i>${I.play}</i></button>` : bgArt(s.thumb);
document.addEventListener('click', e => {
  if (S.tab !== 'online') return; const b = e.target.closest('[data-play]');
  if (b) { const s = findSong(b.dataset.play); if (!s) return; goFrom(); showSong(s); playFull(s); }
  else if (FN.song && e.target.closest('#fnFull')) playFull(FN.song);
});
