/* Enlace exacto del video (youtube.com/watch?v=…) de una canción buscada.
   Con la clave gratis de Google del usuario (Ajustes → YouTube) se busca en YouTube. Sin clave, o si falla, sale de catálogos abiertos (TheAudioDB, Wikidata, MusicBrainz).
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
/* ---------- YouTube con la clave del usuario ---------- */
const ytKey = () => (localStorage.getItem('ytKey') || '').trim(); // solo en este equipo: no va en la copia de seguridad ni en el código
const unHTML = x => { const t = document.createElement('textarea'); t.innerHTML = String(x || ''); return t.value; };
// Cuántas de las 100 búsquedas van hoy en este equipo. El día de Google cambia a la medianoche de California
const ytDay = () => new Date().toLocaleDateString('en-CA', {timeZone: 'America/Los_Angeles'});
function ytUsed(){ const [d, n] = (localStorage.getItem('ytUsed') || '').split('|'); return d === ytDay() ? +n || 0 : 0; }
async function ytAPI(path, q, key){
  if (path === 'search') localStorage.setItem('ytUsed', ytDay() + '|' + (ytUsed() + 1));
  const c = new AbortController(), to = setTimeout(() => c.abort(), 9000);
  try {
    const r = await fetch('https://www.googleapis.com/youtube/v3/' + path + '?' + new URLSearchParams({...q, key}), {signal: c.signal, credentials: 'omit', referrerPolicy: 'strict-origin-when-cross-origin'});
    const j = await r.json().catch(() => ({})); if (r.ok) return j;
    const e = j.error || {}, why = [...(e.errors || []), ...(e.details || [])].map(x => x.reason).join(' ');
    throw new Error(/quota|rateLimit|RATE_LIMIT/i.test(why) || r.status === 429 ? 'se acabaron las búsquedas de hoy' : /API_KEY_INVALID|keyInvalid/.test(why) || /API key not valid/i.test(e.message) ? 'la clave no es válida' : /REFERR?ER|ipRefererBlocked/i.test(why) ? 'la clave no permite esta página' : /SERVICE_DISABLED|accessNotConfigured|API_KEY_SERVICE_BLOCKED/.test(why) ? 'falta activar YouTube Data API v3 para la clave' : 'error ' + r.status);
  } catch (e) { throw e.name === 'AbortError' || e instanceof TypeError ? new Error('no respondió') : e; }
  finally { clearTimeout(to); }
}
// Elige el video oficial: canal del artista primero; fuera las versiones que no se pidieron
const OTHER = /\b(lyrics?|letra|cover|karaoke|instrumental|remix|en vivo|live|acustic[ao]|acoustic|slowed|sped up|nightcore|8d|reaccion|reaction|tutorial|piano|guitar|guitarra|1 hora|1 hour|teaser|trailer|behind the scenes|detras de camaras)\b/g;
const SOFT = /^(lyrics?|letra)$/; // la misma grabación, con la letra en pantalla
function rankVideos(items, s){
  const flat = x => nn(x).replace(/ /g, ''), a = flat(mainArtist(s)), t = nn(baseTitle(s)), asked = nn(s.title);
  return items.map((x, i) => {
    const sn = x.snippet || {}, title = nn(unHTML(sn.title)), ch = flat(unHTML(sn.channelTitle)), own = !!a && [a, a + 'vevo', a + 'topic', a + 'oficial', a + 'official', a + 'music', a + 'musica', a + 'tv'].includes(ch);
    if (!VID_ID.test((x.id || {}).videoId || '') || !t || !(' ' + title + ' ').includes(' ' + t + ' ') || !(own || (a && title.replace(/ /g, '').includes(a)))) return null;
    const more = (title.match(OTHER) || []).filter(w => !asked.includes(w)), extra = more.length, missing = (asked.match(OTHER) || []).filter(w => !title.includes(w)).length;
    return {id: x.id.videoId, n: (own ? 40 : 0) + (/\b(official|oficial)\b/.test(title) ? 20 : 0) + (ch.endsWith('topic') ? -15 : 0) - extra * 45 - missing * 20 - i * 2, same: !missing && more.every(w => SOFT.test(w))};
  }).filter(Boolean).sort((x, y) => y.n - x.n);
}
const pickOfficial = (items, s) => rankVideos(items, s).find(x => x.n > -40) || null;
// Cuáles deja ver YouTube fuera de su página: el oficial primero y después otras versiones de la misma grabación. Esta consulta no gasta de las 100 búsquedas.
async function playable(ids){
  try {
    const l = (await ytAPI('videos', {part: 'status,contentDetails', id: ids.join(',')}, ytKey())).items || [];
    return ids.filter(id => l.some(x => x.id === id && (x.status || {}).embeddable !== false && ((x.contentDetails || {}).contentRating || {}).ytRating !== 'ytAgeRestricted'));
  } catch (e) { console.warn('video', e); return ids; }
}
function ytCache(){ try { const c = JSON.parse(localStorage.getItem('ytCache') || '{}'), old = Date.now() - 25 * 864e5; return Object.fromEntries(Object.entries(c).filter(([, v]) => Array.isArray(v) && v[1] > old)); } catch { return {}; } }
async function vidYouTube(s){
  const k = nn(songName(s)), c = ytCache(); if (c[k] && Array.isArray(c[k][2])) { s.plays = c[k][2].filter(x => VID_ID.test(x)); return c[k][0]; }
  const j = await ytAPI('search', {part: 'snippet', type: 'video', maxResults: 15, q: songName({artist: s.artist, title: s.title})}, ytKey());
  const all = rankVideos(j.items || [], s), v = all.find(x => x.n > -40); if (!v) return '';
  s.plays = await playable([...new Set([v, ...all.filter(x => x.same)].map(x => x.id))].slice(0, 6));
  c[k] = [v.id, Date.now(), s.plays]; localStorage.setItem('ytCache', JSON.stringify(Object.fromEntries(Object.entries(c).slice(-300)))); // para no gastar otra búsqueda
  return v.id;
}

// Enlaces que el usuario pegó en la versión 42
function picked(s){ try { const id = JSON.parse(localStorage.getItem('ytPicks') || '{}')[nn(songName(s))]; return VID_ID.test(id || '') ? id : ''; } catch { return ''; } }
const watchURL = id => 'https://www.youtube.com/watch?v=' + id;
// YouTube da una miniatura gris de 120 px cuando el video ya no existe
const videoAlive = id => new Promise(r => { const i = new Image(), to = setTimeout(() => r(true), 4000); i.onload = () => { clearTimeout(to); r(i.naturalWidth !== 120); }; i.onerror = () => { clearTimeout(to); r(true); }; i.src = 'https://i.ytimg.com/vi/' + id + '/mqdefault.jpg'; });
// Busca en YouTube otras versiones de una canción que salió de un catálogo
async function otherVersions(s){
  const had = s.plays || []; s.more = false;
  try { s.plays = null; await vidYouTube(s); } catch (e) { console.warn('versiones', e); }
  s.plays = [...new Set([...had, ...(s.plays || [])])].filter(x => x !== s.vid || !s.blocked);
}
async function songVideo(s){
  s.plays = null; s.pi = 0; s.more = s.blocked = s.redo = false;
  const mine = picked(s); if (mine) { s.vid = mine; return; }
  s.vid = 'loading';
  // Primero los catálogos gratis, para gastar una búsqueda de YouTube solo si no lo tienen. MusicBrainz va al final porque es lento
  let id = '', bad = [], by = '';
  const known = ytKey() && ytCache()[nn(songName(s))];
  const free = [['TheAudioDB', vidAudioDB], ['Wikidata', vidWikidata]], yt = ytKey() ? [['YouTube', vidYouTube]] : [];
  for (const [name, f] of [...(known ? [...yt, ...free] : [...free, ...yt]), ['MusicBrainz', vidMusicBrainz]]) {
    try { id = await f(s); if (id && !await videoAlive(id)) id = ''; } catch (e) { id = ''; bad.push(name === 'YouTube' ? 'YouTube (' + e.message + ')' : name); console.warn('video', name, e); }
    if (id) { by = name; break; }
  }
  if (id && by !== 'YouTube' && ytKey()) { s.more = true; s.plays = await playable([id]); if (!s.plays.length) { s.blocked = true; await otherVersions(s); } } // ese no se puede ver aquí: ahora sí se busca otro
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

/* ---------- Ajustes ---------- */
function ytKeyHTML(){
  const on = !!ytKey();
  return `<div class="group"><h3>YouTube</h3><div class="card"><button class="item" id="ytKeyBtn" style="width:100%"><span class="lbl" style="text-align:left">Clave de Google</span><span style="color:var(--muted)">${on ? 'Puesta' : 'Sin clave'}</span><span class="chev">${I.chev}</span></button></div>
    <p class="note">Sirve para que Buscar encuentre el enlace oficial de cada canción. Es gratis, hasta 100 búsquedas al día, y se queda solo en este equipo.${on ? ` Hoy van <b>${Math.min(100, ytUsed())} de 100</b>. Solo se gasta una cuando los catálogos gratis no tienen la canción.` : ''}</p></div>`;
}
function ytKeySheet(){
  const had = ytKey();
  sheet(`<h4>Clave de Google</h4><div class="note" style="margin:0 0 12px">${had ? 'Ya hay una clave puesta. Pega otra si quieres cambiarla.' : 'Pega aquí la clave que creaste en Google.'}</div>
    <div class="lk-row"><input class="field" id="ykIn" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Clave"><button class="btn" id="ykPaste">Pegar</button></div>
    <div class="note" id="ykMsg" style="margin:0 0 12px;min-height:18px"></div>
    <div class="bar">${had ? '<button class="btn danger" id="ykDel">Quitar</button>' : '<button class="btn" id="ykNo">Cancelar</button>'}<button class="btn accent" id="ykOk">Probar y guardar</button></div>`, el => {
    const q = x => el.querySelector(x), say = m => { if (q('#ykMsg')) q('#ykMsg').textContent = m; };
    if (q('#ykNo')) q('#ykNo').onclick = closeSheet;
    if (q('#ykDel')) q('#ykDel').onclick = () => { localStorage.removeItem('ytKey'); closeSheet(); render(); toast('Clave quitada'); };
    q('#ykPaste').onclick = async () => { const inp = q('#ykIn'); let v = null; try { v = await navigator.clipboard.readText(); } catch {} if (!inp.isConnected) return; if (v && v.trim()) { inp.value = v.trim(); say(''); } else { say('No se pudo leer lo copiado. Mantén el dedo en la casilla y toca Pegar.'); inp.focus(); } };
    q('#ykOk').onclick = async () => {
      const b = q('#ykOk'), k = (q('#ykIn').value.match(/[\w.-]{30,}/) || [''])[0]; if (!k) return say('Eso no parece una clave de Google.');
      b.disabled = true; say('Probando la clave…');
      try { await ytAPI('videos', {part: 'id', id: 'jNQXAC9IVRw'}, k); } catch (e) { b.disabled = false; return say('No funcionó: ' + e.message + '.'); }
      localStorage.setItem('ytKey', k); FN.items.forEach(x => { x.vid = null; }); if (!b.isConnected) return; closeSheet(); render(); toast('Clave guardada');
    };
  });
}
document.addEventListener('click', e => { if (S.tab === 'settings' && e.target.closest('#ytKeyBtn')) ytKeySheet(); });
