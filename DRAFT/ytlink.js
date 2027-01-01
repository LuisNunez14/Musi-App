/* Enlace exacto del video (youtube.com/watch?v=…) de una canción buscada.
   YouTube solo deja buscar con una clave, así que sale de catálogos abiertos (TheAudioDB, Wikidata, MusicBrainz).
   Si ninguno lo tiene, el usuario pega el enlace y la app lo recuerda. Nunca se copia un enlace de búsqueda como si fuera el video. */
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
const watchURL = id => 'https://www.youtube.com/watch?v=' + id;
// YouTube da una miniatura gris de 120 px cuando el video ya no existe
const videoAlive = id => new Promise(r => { const i = new Image(), to = setTimeout(() => r(true), 4000); i.onload = () => { clearTimeout(to); r(i.naturalWidth !== 120); }; i.onerror = () => { clearTimeout(to); r(true); }; i.src = 'https://i.ytimg.com/vi/' + id + '/mqdefault.jpg'; });
async function songVideo(s){
  const mine = picks()[pickKey(s)]; if (VID_ID.test(mine || '')) { s.vid = mine; return; }
  s.vid = 'loading';
  let id = '';
  for (const f of [vidAudioDB, vidWikidata, vidMusicBrainz]) {
    try { id = await f(s); if (id && !await videoAlive(id)) id = ''; } catch (e) { id = ''; console.warn('video', f.name, e); }
    if (s.vid !== 'loading') return; // mientras tanto pegó uno
    if (id) break;
  }
  s.vid = id || 'none'; if (FN.song === s) drawOnline();
}

/* ---------- En la página de la canción ---------- */
function ytHTML(s){
  const find = `<a class="yt-find" href="${esc(ytLink(s))}" target="_blank" rel="noopener">`, name = `<button data-copy="${esc(songName(s))}" data-ok="Nombre copiado">Copiar nombre</button>`, row = x => `<div class="row-actions" style="padding:10px 0 0">${x}</div>`;
  if (!s.vid || s.vid === 'loading') return `<div class="k">Enlace de YouTube</div><div class="yt-msg">Buscando el video exacto…</div>${row('<button disabled style="opacity:.45">Copiar enlace</button>' + name)}`;
  if (s.vid === 'none') return `<div class="k">Enlace de YouTube</div><div class="yt-msg">No encontré el video exacto, así que no hay enlace para copiar.</div>${find}Buscar «${esc(s.title)}» en YouTube</a>
    <div class="yt-msg">Si lo encuentras ahí, toca <b>Compartir → Copiar enlace</b> y pégalo aquí. La app lo recordará.</div>${row('<button id="ytPaste">Pegar enlace</button>' + name)}`;
  const u = watchURL(s.vid);
  return `<div class="k">Enlace de YouTube</div><a href="${esc(u)}" target="_blank" rel="noopener">${esc(u.replace('https://www.', ''))}</a>${row(`<button data-copy="${esc(u)}" data-ok="Enlace copiado">Copiar enlace</button>${name}`)}
    <div class="yt-alt">¿No es este? ${find}Buscar otro</a> · <button id="ytPaste">Pegar enlace</button></div>`;
}
function useVideo(s, id){ setPick(s, id); s.vid = id; if (FN.song === s) drawOnline(); toast('Enlace guardado para esta canción'); }
async function pasteVideo(s){
  const id = videoId(await readCopied()); if (id && id !== s.vid) return useVideo(s, id);
  if (FN.song !== s || S.tab !== 'online') return;
  sheet(`<h4>Enlace del video</h4><div class="note" style="margin:0 0 12px">En YouTube, abre el video correcto, toca <b>Compartir → Copiar enlace</b> y pégalo aquí.</div>
    <input class="field" id="ytUrl" type="text" inputmode="url" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Enlace de YouTube">
    <div class="bar"><button class="btn" id="ytNo">Cancelar</button><button class="btn accent" id="ytOk">Guardar</button></div>`, el => {
    el.querySelector('#ytNo').onclick = closeSheet;
    el.querySelector('#ytOk').onclick = () => { const i = videoId(el.querySelector('#ytUrl').value); if (!i) return toast('Ese no es el enlace de un video de YouTube'); closeSheet(); useVideo(s, i); };
  });
}
document.addEventListener('click', e => { if (S.tab === 'online' && FN.song && e.target.closest('#ytPaste')) pasteVideo(FN.song); });
