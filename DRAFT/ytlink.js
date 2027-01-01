/* Enlace exacto del video (youtube.com/watch?v=…) de una canción buscada.
   YouTube solo deja buscar con una clave, así que sale de catálogos abiertos (TheAudioDB, Wikidata, MusicBrainz).
   Si ninguno lo tiene, se dice. Nunca se copia un enlace de búsqueda como si fuera el video. */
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
  const l = ((await getJSON(mb + '?fmt=json&limit=25&query=' + encodeURIComponent(`recording:${q(baseTitle(s))} AND artist:${q(mainArtist(s))}`))).recordings || [])
    .filter(x => sameTitle(baseTitle({title: x.title, artist: ''}), s) && (x['artist-credit'] || []).some(a => sameArtist(a.name, s))).sort((a, b) => !!b.video - !!a.video).slice(0, 3); // primero los videos
  for (const x of l) {
    await rest();
    const r = ((await getJSON(mb + '/' + encodeURIComponent(x.id) + '?fmt=json&inc=url-rels')).relations || []).map(r => videoId((r.url || {}).resource)).find(Boolean);
    if (r) return r;
  }
  return '';
}
// Enlaces que el usuario pegó en la versión 42
function picked(s){ try { const id = JSON.parse(localStorage.getItem('ytPicks') || '{}')[nn(songName(s))]; return VID_ID.test(id || '') ? id : ''; } catch { return ''; } }
const watchURL = id => 'https://www.youtube.com/watch?v=' + id;
// YouTube da una miniatura gris de 120 px cuando el video ya no existe
const videoAlive = id => new Promise(r => { const i = new Image(), to = setTimeout(() => r(true), 4000); i.onload = () => { clearTimeout(to); r(i.naturalWidth !== 120); }; i.onerror = () => { clearTimeout(to); r(true); }; i.src = 'https://i.ytimg.com/vi/' + id + '/mqdefault.jpg'; });
async function songVideo(s){
  const mine = picked(s); if (mine) { s.vid = mine; return; }
  s.vid = 'loading';
  let id = '', bad = [];
  for (const [name, f] of [['TheAudioDB', vidAudioDB], ['Wikidata', vidWikidata], ['MusicBrainz', vidMusicBrainz]]) {
    try { id = await f(s); if (id && !await videoAlive(id)) id = ''; } catch (e) { id = ''; bad.push(name); console.warn('video', name, e); }
    if (id) break;
  }
  s.vid = id || 'none'; s.vidBad = bad; if (FN.song === s) drawOnline();
}

/* ---------- En la página de la canción ---------- */
function ytHTML(s){
  const ok = s.vid && s.vid !== 'loading' && s.vid !== 'none', u = ok ? watchURL(s.vid) : '';
  const info = ok ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(u.replace('https://www.', ''))}</a>`
    : s.vid === 'none' ? `<div class="yt-msg">No encontré el enlace oficial de esta canción.${s.vidBad && s.vidBad.length ? ` No respondió: ${esc(s.vidBad.join(', '))}. <button id="ytRetry">Reintentar</button>` : ''}</div><a href="${esc(ytLink(s))}" target="_blank" rel="noopener">Buscar «${esc(s.title)}» en YouTube</a>`
    : '<div class="yt-msg">Buscando el enlace oficial…</div>';
  return `<div class="k">Enlace de YouTube</div>${info}<div class="row-actions" style="padding:10px 0 0">${ok ? `<button data-copy="${esc(u)}" data-ok="Enlace copiado">Copiar enlace</button>` : '<button disabled style="opacity:.45">Copiar enlace</button>'}<button data-copy="${esc(songName(s))}" data-ok="Nombre copiado">Copiar nombre</button></div>`;
}
document.addEventListener('click', e => { if (S.tab === 'online' && FN.song && e.target.closest('#ytRetry')) { songVideo(FN.song); drawOnline(); } });
