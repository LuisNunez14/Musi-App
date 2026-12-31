/* Video de una canción buscada, para comprobar que es la correcta. Se ve en el reproductor de YouTube y se puede agrandar.
   YouTube solo deja buscar con una clave, así que el video sale de catálogos abiertos (TheAudioDB, Wikidata, MusicBrainz).
   Si ninguno lo tiene, el usuario pega el enlace del video y la app lo recuerda. */
'use strict';

const VID_ID = /^[\w-]{11}$/;
function videoId(txt){
  let u; try { const m = String(txt || '').match(/(?:^|[\s"'<(]|https?:\/\/)((?:[\w-]+\.)*(?:youtube(?:-nocookie)?\.com|youtu\.be)\/[^\s"'<>]+)/i); u = new URL('https://' + m[1]); } catch { return ''; }
  const p = u.pathname.split('/').filter(Boolean), id = /youtu\.be$/i.test(u.hostname) ? p[0] : /^(shorts|embed|live|v)$/.test(p[0]) ? p[1] : u.searchParams.get('v');
  return VID_ID.test(id || '') ? id : '';
}

/* ---------- Encontrarlo ---------- */
const mainArtist = s => String(s.artist || '').split(/\s*(?:,|&|;|\/|\bfeat\b\.?|\bft\b\.?|\bcon\b|\bwith\b|\bx\b)\s*/i)[0].trim() || s.artist || '';
const nn = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const baseTitle = s => cleanQuery({title: s.title, artist: s.artist}).title.replace(/\s*[(\[][^)\]]*[)\]]\s*$/, '').trim() || s.title;
const sameTitle = (a, s) => { const k = nn(a); return !!k && (k === nn(s.title) || k === nn(baseTitle(s))); };
const sameArtist = (a, s) => { const k = nn(a), all = ' ' + nn(s.artist) + ' '; return !!k && (k === nn(mainArtist(s)) || all.includes(' ' + k + ' ')); };

async function vidAudioDB(s){
  const j = await getJSON('https://www.theaudiodb.com/api/v1/json/123/searchtrack.php?s=' + encodeURIComponent(mainArtist(s)) + '&t=' + encodeURIComponent(baseTitle(s)));
  const x = (Array.isArray(j.track) ? j.track : []).find(x => videoId(x.strMusicVid) && sameTitle(x.strTrack, s) && sameArtist(x.strArtist, s));
  return x ? videoId(x.strMusicVid) : '';
}
async function vidWikidata(s){
  const api = q => getJSON('https://www.wikidata.org/w/api.php?format=json&origin=*&' + new URLSearchParams(q));
  const f = await api({action: 'query', list: 'search', srlimit: 10, srsearch: `"${baseTitle(s).replace(/"/g, ' ')}" haswbstatement:P1651`});
  const ids = ((f.query || {}).search || []).map(x => x.title).filter(x => /^Q\d+$/.test(x)); if (!ids.length) return '';
  const names = e => [...Object.values(e.labels || {}), ...Object.values(e.aliases || {}).flat()].map(x => x.value);
  const vals = (e, p) => ((e.claims || {})[p] || []).filter(c => c.rank !== 'deprecated').sort((a, b) => (b.rank === 'preferred') - (a.rank === 'preferred')).map(c => ((c.mainsnak || {}).datavalue || {}).value).filter(Boolean);
  const e = (await api({action: 'wbgetentities', ids: ids.join('|'), props: 'labels|aliases|claims'})).entities || {};
  const hit = ids.map(i => e[i]).filter(x => x && names(x).some(n => sameTitle(n, s))).map(x => ({v: vals(x, 'P1651').find(v => VID_ID.test(v)), by: vals(x, 'P175').map(a => a.id).filter(Boolean)})).filter(x => x.v && x.by.length);
  const who = [...new Set(hit.flatMap(x => x.by))].slice(0, 40); if (!who.length) return '';
  const a = (await api({action: 'wbgetentities', ids: who.join('|'), props: 'labels|aliases'})).entities || {};
  const h = hit.find(x => x.by.some(i => a[i] && names(a[i]).some(n => sameArtist(n, s))));
  return h ? h.v : '';
}
async function vidMusicBrainz(s){
  const q = x => '"' + x.replace(/["\\]/g, ' ') + '"', mb = 'https://musicbrainz.org/ws/2/recording', rest = () => new Promise(r => setTimeout(r, 1100)); // pide como mucho una consulta por segundo
  const l = ((await getJSON(mb + '?fmt=json&limit=10&query=' + encodeURIComponent(`recording:${q(baseTitle(s))} AND artist:${q(mainArtist(s))} AND video:true`))).recordings || [])
    .filter(x => sameTitle(baseTitle({title: x.title, artist: ''}), s) && (x['artist-credit'] || []).some(a => sameArtist(a.name, s))).slice(0, 2);
  for (const x of l) {
    await rest();
    const r = ((await getJSON(mb + '/' + encodeURIComponent(x.id) + '?fmt=json&inc=url-rels')).relations || []).map(r => videoId((r.url || {}).resource)).find(Boolean);
    if (r) return r;
  }
  return '';
}
function picks(){ try { const p = JSON.parse(localStorage.getItem('ytPicks') || '{}'); return p && typeof p === 'object' ? p : {}; } catch { return {}; } }
const pickKey = s => nn(songName(s));
function setPick(s, id){ const p = picks(), k = pickKey(s); delete p[k]; if (id) p[k] = id; localStorage.setItem('ytPicks', JSON.stringify(Object.fromEntries(Object.entries(p).slice(-300)))); }
async function songVideo(s){
  const mine = picks()[pickKey(s)]; if (VID_ID.test(mine || '')) { s.vid = {id: mine, mine: true}; return drawVideo(s); }
  s.vid = 'loading'; drawVideo(s);
  let id = '';
  for (const f of [vidAudioDB, vidWikidata, vidMusicBrainz]) {
    try { id = await f(s); } catch (e) { console.warn('video', f.name, e); }
    if (s.vid !== 'loading') return; // mientras tanto pegó uno
    if (id) break;
  }
  s.vid = id ? {id} : 'none'; drawVideo(s);
}

/* ---------- Mostrarlo ---------- */
const VD = { on: false, big: false };
function videoHTML(s){
  const v = s.vid;
  if (!v || v === 'loading') return '<div class="note vd-note">Buscando el video…</div>';
  if (v === 'none') return `<div class="note vd-note">No encontré el video de esta canción. Ábrela en YouTube con el enlace de abajo, toca <b>Compartir → Copiar enlace</b> y vuelve aquí.</div><div class="row-actions vd-act"><button id="vdPaste">Pegar enlace del video</button></div>`;
  return `<div class="vd-box" id="vdBox"><button class="vd-play" id="vdPlay" aria-label="Ver el video" style="background-image:url('https://i.ytimg.com/vi/${v.id}/hqdefault.jpg')"><i>${I.play}</i></button><button class="vd-x" id="vdX" aria-label="Achicar el video">✕</button></div>
    <div class="row-actions vd-act"><button id="vdBig">Agrandar</button><button id="vdPaste">${v.mine ? 'Cambiar video' : 'No es este'}</button></div>`;
}
function drawVideo(s){ const b = $('#fnVid'); if (b && FN.song === s) { VD.on = false; bigVideo(false); b.innerHTML = videoHTML(s); } }
function playVideo(){
  const v = FN.song && FN.song.vid; if (!v || !v.id || VD.on) return;
  audio.pause(); VD.on = true;
  const f = document.createElement('iframe');
  f.src = `https://www.youtube-nocookie.com/embed/${v.id}?autoplay=1&playsinline=1&rel=0`;
  f.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture'; f.allowFullscreen = true; f.referrerPolicy = 'strict-origin-when-cross-origin'; f.title = 'Video de YouTube';
  $('#vdPlay').replaceWith(f);
}
// Agranda sin mover el video de sitio: si se moviera, volvería a empezar
function bigVideo(on){ VD.big = on; const b = $('#vdBox'); if (b) b.classList.toggle('big', on); }
function useVideo(s, id){ setPick(s, id); s.vid = {id, mine: true}; drawVideo(s); toast('Video guardado para esta canción'); }
async function pasteVideo(s){
  let txt = ''; try { txt = await navigator.clipboard.readText(); } catch {}
  const id = videoId(txt); if (id && !(s.vid && s.vid.id === id)) return useVideo(s, id);
  sheet(`<h4>Enlace del video</h4><div class="note" style="margin:0 0 12px">En YouTube, abre el video correcto, toca <b>Compartir → Copiar enlace</b> y pégalo aquí.</div>
    <input class="field" id="vdUrl" type="url" inputmode="url" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="https://youtu.be/…">
    <div class="bar"><button class="btn" id="vdNo">Cancelar</button><button class="btn accent" id="vdOk">Usar este</button></div>`, el => {
    el.querySelector('#vdNo').onclick = closeSheet;
    el.querySelector('#vdOk').onclick = () => { const i = videoId(el.querySelector('#vdUrl').value); if (!i) return toast('Ese no es un enlace de un video de YouTube'); closeSheet(); useVideo(s, i); };
  });
}
document.addEventListener('click', e => {
  if (S.tab !== 'online' || !FN.song) return;
  const t = e.target;
  if (t.closest('#vdPlay')) return playVideo();
  if (t.closest('#vdBig')) { playVideo(); return bigVideo(true); }
  if (t.closest('#vdX')) return bigVideo(false);
  if (t.closest('#vdPaste')) return pasteVideo(FN.song);
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && VD.big) bigVideo(false); });
// Si vuelve a sonar la música, el video se quita para que no suenen a la vez
audio.addEventListener('play', () => { if (VD.on && FN.song) drawVideo(FN.song); });
