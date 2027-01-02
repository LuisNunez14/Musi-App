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
const unHTML = x => { if (!String(x || '').includes('&')) return String(x || ''); const t = document.createElement('textarea'); t.innerHTML = String(x || ''); return t.value; };
// Cuántas de las 100 búsquedas van hoy en este equipo. El día de Google cambia a la medianoche de California
const ytDay = () => new Date().toLocaleDateString('en-CA', {timeZone: 'America/Los_Angeles'});
function ytUsed(){ const [d, n] = (localStorage.getItem('ytUsed') || '').split('|'); return d === ytDay() ? +n || 0 : 0; }
function ytCheap(){ const [d, n] = (localStorage.getItem('ytCheap') || '').split('|'); return d === ytDay() ? +n || 0 : 0; } // las del canal del artista: 10,000 al día
// A qué hora de aquí vuelven las búsquedas
function ytBack(){ const d = ytDay(), t = new Date(); t.setMinutes(0, 0, 0); for (let i = 0; i < 26; i++) { t.setHours(t.getHours() + 1); if (t.toLocaleDateString('en-CA', {timeZone: 'America/Los_Angeles'}) !== d) break; } return t.toLocaleTimeString('es-PR', {hour: 'numeric', minute: '2-digit'}); }
async function ytAPI(path, q, key){
  if (path === 'search') localStorage.setItem('ytUsed', ytDay() + '|' + (ytUsed() + 1)); else localStorage.setItem('ytCheap', ytDay() + '|' + (ytCheap() + 1));
  if ($('#limBox')) setTimeout(drawLimits);
  const c = new AbortController(), to = setTimeout(() => c.abort(), 9000);
  try {
    const r = await fetch('https://www.googleapis.com/youtube/v3/' + path + '?' + new URLSearchParams({...q, key}), {signal: c.signal, credentials: 'omit', referrerPolicy: 'strict-origin-when-cross-origin'});
    const j = await r.json().catch(() => ({})); if (r.ok) return j;
    const e = j.error || {}, why = [...(e.errors || []), ...(e.details || [])].map(x => x.reason).join(' ');
    const all = JSON.stringify(e), slow = /per ?minute/i.test(all) && !/per ?day/i.test(all); // dos límites distintos: por minuto y por día
    if (slow) throw new Error('demasiadas búsquedas seguidas, espera un minuto');
    if (path === 'search' && /quota|rateLimit|RATE_LIMIT/i.test(why)) localStorage.setItem('ytUsed', ytDay() + '|100'); // otro equipo con la misma clave también gasta
    throw new Error(/quota|rateLimit|RATE_LIMIT/i.test(why) || r.status === 429 ? (path === 'search' ? 'se acabaron las búsquedas de hoy' : 'se acabaron las consultas de hoy') : /API_KEY_INVALID|keyInvalid/.test(why) || /API key not valid/i.test(e.message) ? 'la clave no es válida' : /REFERR?ER|ipRefererBlocked/i.test(why) ? 'la clave no permite esta página' : /SERVICE_DISABLED|accessNotConfigured|API_KEY_SERVICE_BLOCKED/.test(why) ? 'falta activar YouTube Data API v3 para la clave' : 'error ' + r.status);
  } catch (e) { throw e.name === 'AbortError' || e instanceof TypeError ? new Error('no respondió') : e; }
  finally { clearTimeout(to); }
}
// Elige el video oficial: canal del artista primero; fuera las versiones que no se pidieron
const OTHER = /\b(lyrics?|letra|cover|karaoke|instrumental|remix|en vivo|live|acustic[ao]|acoustic|slowed|sped up|nightcore|8d|reaccion|reaction|tutorial|piano|guitar|guitarra|1 hora|1 hour|teaser|trailer|behind the scenes|detras de camaras)\b/g;
const SOFT = /^(lyrics?|letra)$/; // la misma grabación, con la letra en pantalla
const flat = x => nn(x).replace(/ /g, '');
const ownChannel = (name, s) => { const a = flat(mainArtist(s)); return !!a && [a, a + 'vevo', a + 'topic', a + 'oficial', a + 'official', a + 'music', a + 'musica', a + 'tv'].includes(flat(name)); };
// "Dont" y "Don't", "P.D." y "PD", "Andrea (Piano y Violín)" y "Andrea Piano Violín", "- Radio Edit" cuentan como el mismo título
const plainTitle = s => nn(baseTitle(s).replace(/\s+-\s+(?:radio edit|single version|album version|(?:\d{4} )?remaster(?:ed)?(?: \d{4})?|remastered version).*$/i, ''));
function hasTitle(title, t){ // palabras seguidas, o las mismas letras empezando y terminando en una palabra
  if ((' ' + title + ' ').includes(' ' + t + ' ')) return true;
  const w = title.split(' '), g = t.replace(/ /g, ''); if (g.length < 2) return false;
  for (let i = 0; i < w.length; i++) for (let j = i, x = ''; j < w.length && x.length < g.length; j++) { x += w[j]; if (x === g) return true; }
  const join = x => x.split(' ').filter(y => !/^(y|and|e|de|the|el|la)$/.test(y)).join(' '), jt = join(t); return jt.includes(' ') && (' ' + join(title) + ' ').includes(' ' + jt + ' ');
}
// order: en una búsqueda los primeros valen más. En un canal da igual el lugar: solo es la fecha
function rankVideos(items, s, order = 2){
  const a = flat(mainArtist(s)), t = plainTitle(s), asked = nn(s.title);
  return items.map((x, i) => {
    const sn = x.snippet || {}, title = nn(unHTML(sn.title)), ch = flat(unHTML(sn.channelTitle)), own = ownChannel(unHTML(sn.channelTitle), s);
    if (!VID_ID.test((x.id || {}).videoId || '') || !t || !hasTitle(title, t) || !(own || (a && title.replace(/ /g, '').includes(a)))) return null;
    const more = (title.match(OTHER) || []).filter(w => !asked.includes(w)), extra = more.length, missing = (asked.match(OTHER) || []).filter(w => !title.includes(w)).length;
    return {id: x.id.videoId, n: (own ? 40 : 0) + (/\b(official|oficial)\b/.test(title) ? 20 : 0) + (ch.endsWith('topic') ? -15 : 0) - extra * 45 - missing * 20 - i * order, same: !missing && more.every(w => SOFT.test(w))};
  }).filter(Boolean).sort((x, y) => y.n - x.n);
}
// Si ninguno cumple del todo, el más parecido: casi todas las palabras del título y el artista. Se avisa en la pantalla (s.near)
function nearVideos(items, s){
  const words = x => nn(x).split(' ').filter(Boolean), T = words(plainTitle(s)), a = flat(mainArtist(s)), A = words(mainArtist(s)).filter(x => x.length > 2), asked = nn(s.title);
  return items.map((x, i) => {
    const sn = x.snippet || {}, title = nn(unHTML(sn.title)), ch = nn(unHTML(sn.channelTitle)), all = (title + ' ' + ch).replace(/ /g, ''), W = new Set(title.split(' '));
    const hit = T.filter(w => W.has(w)).length / (T.length || 1), by = (a && all.includes(a)) || A.some(w => (' ' + title + ' ' + ch + ' ').includes(' ' + w + ' '));
    if (!VID_ID.test((x.id || {}).videoId || '') || hit < .6 || (!by && (hit < 1 || T.length < 3)) || (title.match(OTHER) || []).some(w => !asked.includes(w) && !SOFT.test(w))) return null;
    return {id: x.id.videoId, n: hit * 60 + (by ? 30 : 0) - i * 2, same: true};
  }).filter(Boolean).sort((x, y) => y.n - x.n);
}
function chooseVideo(items, s){
  const all = rankVideos(items, s), v = all.find(x => x.n > -40); if (v) return {v, all, near: !v.same}; // en vivo, remix… sin haberlo pedido
  const soft = all.filter(x => x.same), near = soft.length ? soft : nearVideos(items, s); return {v: near[0] || null, all: near, near: true}; // un video con la letra vale más que nada
}
// Cuáles deja ver YouTube fuera de su página: el oficial primero y después otras versiones de la misma grabación. Esta consulta no gasta de las 100 búsquedas.
const DUR = new Map(), secs = x => { const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(x || ''); return m ? (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0) : 0; };
async function playable(ids){
  try {
    const l = (await ytAPI('videos', {part: 'status,contentDetails', id: ids.join(',')}, ytKey())).items || []; l.forEach(x => DUR.set(x.id, secs((x.contentDetails || {}).duration)));
    return ids.filter(id => l.some(x => x.id === id && (x.status || {}).embeddable !== false && ((x.contentDetails || {}).contentRating || {}).ytRating !== 'ytAgeRestricted'));
  } catch (e) { console.warn('video', e); return ids; }
}
function ytCache(){ try { const c = JSON.parse(localStorage.getItem('ytCache') || '{}'), old = Date.now() - 25 * 864e5; return Object.fromEntries(Object.entries(c).filter(([, v]) => Array.isArray(v) && v[1] > old)); } catch { return {}; } }
// Busca y guarda también los primeros resultados (s.found), para que el usuario pueda escoger otro si Musi se equivoca
async function vidYouTube(s){
  const k = nn(songName(s)), c = ytCache();
  if (c[k] && Array.isArray(c[k][4])) { s.plays = c[k][2].filter(x => VID_ID.test(x)); s.near = !!c[k][3]; s.found = c[k][4]; if (!c[k][0]) s.plays = null; return c[k][0]; }
  const j = await ytAPI('search', {part: 'snippet', type: 'video', maxResults: 25, q: songName({artist: s.artist, title: s.title}).replace(/[|"]|(^|\s)-+/g, ' ')}, ytKey()); // para YouTube, "-palabra" es quitarla
  learnChans(j.items, s);
  const items = (j.items || []).filter(x => VID_ID.test((x.id || {}).videoId || '')), {v, all, near} = chooseVideo(items, s);
  s.found = items.slice(0, 10).map(x => [x.id.videoId, unHTML((x.snippet || {}).title), unHTML((x.snippet || {}).channelTitle)]);
  if (v) { s.near = !!near; s.plays = await playable([...new Set([v, ...all.filter(x => x.same)].map(x => x.id))].slice(0, 6)); }
  c[k] = [v ? v.id : '', Date.now(), v ? s.plays : [], near ? 1 : 0, s.found]; localStorage.setItem('ytCache', JSON.stringify(Object.fromEntries(Object.entries(c).slice(-300)))); // para no gastar otra búsqueda
  return v ? v.id : '';
}

// Antes de gastar una de las 100 búsquedas: mirar los videos del canal del artista. Va en otra cuenta de Google, de 10,000 consultas al día.
// El canal sale de Wikidata, que dice cuál es el de cada artista, o de que se llame como el artista.
const CHAN = new Map(), CHOF = new Map();
const UC = /^UC[\w-]{22}$/, isTopic = t => /\btopic$/i.test(nn(t));
// Canales ya conocidos de cada artista: [id, 1 si es el canal "- Topic", que solo tiene audio con la portada]. Con uno basta para todas sus canciones
function chanBook(){ try { return JSON.parse(localStorage.getItem('ytChan') || '{}') || {}; } catch { return {}; } }
function keepChans(k, l){
  if (!k || !l.length) return; const b = chanBook(), m = new Map([...(b[k] || []), ...l].map(x => [x[0], x])); delete b[k]; b[k] = [...m.values()].slice(0, 6);
  try { localStorage.setItem('ytChan', JSON.stringify(Object.fromEntries(Object.entries(b).slice(-400)))); } catch {}
}
// Cada búsqueda que sí se hizo enseña los canales del artista
const learnChans = (items, s) => keepChans(nn(mainArtist(s)), (items || []).map(x => x.snippet || {}).filter(x => UC.test(x.channelId || '') && ownChannel(unHTML(x.channelTitle), s)).map(x => [x.channelId, isTopic(unHTML(x.channelTitle)) ? 1 : 0]));
// Wikidata: primero por el número del artista en Deezer, que no se confunde con otro del mismo nombre
async function wikiChannels(s){
  const name = mainArtist(s), api = q => getJSON('https://www.wikidata.org/w/api.php?format=json&origin=*&' + new URLSearchParams(q));
  const find = async q => (((await api({action: 'query', list: 'search', srlimit: 10, srsearch: q})).query || {}).search || []).map(x => x.title).filter(x => /^Q\d+$/.test(x));
  const sure = +s.artistId ? await find('haswbstatement:P2722=' + +s.artistId) : [], ids = sure.length ? sure : await find(`"${name.replace(/"/g, ' ')}" haswbstatement:P2397`); if (!ids.length) return [];
  const e = (await api({action: 'wbgetentities', ids: ids.join('|'), props: 'labels|aliases|claims'})).entities || {};
  return ids.map(i => e[i]).filter(x => x && (sure.length || [...Object.values(x.labels || {}), ...Object.values(x.aliases || {}).flat()].some(n => nn(n.value) === nn(name))))
    .flatMap(x => ((x.claims || {}).P2397 || []).filter(c => c.rank !== 'deprecated').map(c => ((c.mainsnak || {}).datavalue || {}).value)).filter(x => UC.test(x)).slice(0, 4);
}
// MusicBrainz guarda los enlaces de cada artista, también el de YouTube Music, que suele ser el canal "- Topic". Pide como mucho una consulta por segundo
async function mbChannels(s){
  const mb = p => getJSON('https://musicbrainz.org/ws/2/' + p + '&fmt=json'), rest = () => new Promise(r => setTimeout(r, 1100)), name = mainArtist(s); let id = '';
  if (+s.artistId) { try { id = (((await mb('url?inc=artist-rels&resource=' + encodeURIComponent('https://www.deezer.com/artist/' + +s.artistId))).relations || []).find(x => x.artist) || {artist: {}}).artist.id || ''; } catch (e) { console.warn('mb', e); } await rest(); }
  if (!id) { const l = ((await mb('artist?limit=5&query=' + encodeURIComponent('artist:"' + name.replace(/["\\]/g, ' ') + '"'))).artists || []).filter(x => nn(x.name) === nn(name)); if (l.length !== 1) return []; id = l[0].id; await rest(); } // con varios del mismo nombre no se adivina
  const u = ((await mb('artist/' + encodeURIComponent(id) + '?inc=url-rels')).relations || []).map(x => { try { return new URL((x.url || {}).resource); } catch { return null; } }).filter(x => x && /(^|\.)youtube\.com$/.test(x.hostname));
  const ids = u.map(x => (x.pathname.match(/^\/channel\/(UC[\w-]{22})/) || [])[1]).filter(Boolean), at = [...new Set(u.map(x => (x.pathname.match(/^\/(@[\w.-]+)/) || [])[1]).filter(Boolean))].slice(0, 2);
  for (const h of at) ids.push(...((await ytAPI('channels', {part: 'id', forHandle: h}, ytKey())).items || []).map(c => c.id));
  return ids.filter(x => UC.test(x || ''));
}
// slow: también MusicBrainz, que tarda unos segundos. Si algo falla, no se recuerda y se prueba otra vez con la próxima canción
async function channelIds(s, slow){
  const name = mainArtist(s), k = nn(name), a = flat(name), ck = (slow ? 'mb ' : '') + k; if (!k) return []; if (CHOF.has(ck)) return chanBook()[k] || [];
  const by = q => ytAPI('channels', {part: 'snippet', ...q}, ytKey()).then(j => (j.items || []).filter(c => typeof c.id === 'string' && ownChannel(unHTML((c.snippet || {}).title), s)).map(c => c.id));
  const r = await Promise.allSettled(slow ? [mbChannels(s)] : [wikiChannels(s).catch(e => { console.warn('wikidata', e); return []; }), ...(/^[a-z0-9]{2,}$/.test(a) ? [by({forHandle: '@' + a}), by({forUsername: a + 'VEVO'}), by({forHandle: '@' + a + 'oficial'}), by({forHandle: '@' + a + 'vevo'})] : [])]);
  const bad = r.find(x => x.status === 'rejected'); if (bad && !slow) s.chanBad = bad.reason.message;
  const known = new Set((chanBook()[k] || []).map(x => x[0])), l = [...new Set(r.flatMap(x => x.value || []))].filter(x => UC.test(x) && !known.has(x)).slice(0, 5);
  if (l.length) { // el nombre dice si es el canal de solo audio
    let t = []; try { t = (await ytAPI('channels', {part: 'snippet', id: l.join(',')}, ytKey())).items || []; } catch (e) { console.warn('canales', e); }
    keepChans(k, l.map(id => [id, t.some(c => c.id === id && isTopic(unHTML((c.snippet || {}).title))) ? 1 : 0]));
  }
  if (!bad) CHOF.set(ck, 1);
  return chanBook()[k] || [];
}
const chanItems = ([ch, topic], s, pos = 0) => ((CHAN.get(ch) || {}).items || []).slice(pos).map(x => ({id: {videoId: x[0]}, snippet: {title: x[1], channelTitle: mainArtist(s) + (topic ? ' - Topic' : '')}}));
// Lee 50 videos más de un canal. Da false si no hay más
async function chanPage(ch){
  if (!CHAN.has(ch)) CHAN.set(ch, {items: [], page: '', n: 0}); const c = CHAN.get(ch); if (c.n >= 20 || (c.n && !c.page)) return false;
  const was = c.n, j = await ytAPI('playlistItems', {part: 'snippet', maxResults: 50, playlistId: 'UU' + ch.slice(2), ...(c.page ? {pageToken: c.page} : {})}, ytKey());
  if (c.n === was) { c.items.push(...(j.items || []).map(x => [((x.snippet || {}).resourceId || {}).videoId, (x.snippet || {}).title])); c.page = j.nextPageToken || ''; c.n++; } // otra lectura a la vez pudo traer la misma página
  return true;
}
// Con quién más canta: el video de un dúo muchas veces está solo en el canal del otro. Deezer lo dice en la ficha de la canción
async function coArtists(s){
  if (s.co) return s.co; const l = [], id = /^d\d+$/.test(s.id || '') ? s.id.slice(1) : +s.dz || '', main = nn(mainArtist(s));
  if (id) try { l.push(...((await getSandboxed('https://api.deezer.com/track/' + id + '?output=jsonp&callback=cb')).contributors || []).map(x => [String(x.name || ''), x.id])); } catch (e) { console.warn('ficha', e); }
  const feat = (String(s.title).match(/(?:\b(?:feat|ft)\b\.?|[(\[](?:con|with|junto a))\s+([^)\]]+)/i) || [])[1] || '';
  if (l.length < 2) l.push(...[...String(s.artist || '').split(/\s*(?:,|&|;|\/|\bfeat\b\.?|\bft\b\.?)\s*/i).slice(1), ...feat.split(/\s*(?:,|&|\by\b)\s*/i)].map(x => [x, 0]));
  const seen = new Set([main]), out = l.filter(([n]) => { const k = nn(n); return k && !seen.has(k) && seen.add(k); }).slice(0, 3).map(([artist, artistId]) => ({...s, artist, artistId}));
  return s.co = out;
}
// Las listas que el artista tiene en su canal traen también videos de otros canales, y cada uno dice de quién es
const LISTS = new Map();
async function chanLists(ch){
  if (LISTS.has(ch)) return LISTS.get(ch);
  const l = ((await ytAPI('playlists', {part: 'id', channelId: ch, maxResults: 25}, ytKey())).items || []).map(x => x.id).filter(x => typeof x === 'string');
  const r = await Promise.allSettled(l.map(id => ytAPI('playlistItems', {part: 'snippet', maxResults: 50, playlistId: id}, ytKey()))), m = new Map();
  for (const x of r.flatMap(x => (x.value || {}).items || [])) { const n = x.snippet || {}, v = (n.resourceId || {}).videoId; if (v && n.videoOwnerChannelTitle) m.set(v, {id: {videoId: v}, snippet: {title: n.title, channelTitle: n.videoOwnerChannelTitle, channelId: n.videoOwnerChannelId}}); }
  const out = [...m.values()]; if (!r.some(x => x.status === 'rejected')) LISTS.set(ch, out); return out;
}
// Va de lo rápido a lo lento y para cuando aparece: canales del artista, los de quien canta con él, MusicBrainz y las listas.
// look recibe de dónde leer: {q: la canción vista desde ese artista, items(), more()}; da null si no está
async function inChannels(s, look, all = new Map()){
  const who = [s], tried = new Set(), chans = new Map();
  const go = async slow => {
    const l = []; for (const q of slow ? who : []) l.push([q, await channelIds(q, true).catch(() => [])]); // MusicBrainz pide ir de uno en uno
    if (!slow) l.push(...await Promise.all(who.map(async q => [q, await channelIds(q).catch(() => [])])));
    const src = l.flatMap(([q, cs]) => cs.map(c => ({q, c}))).filter(({c}) => !tried.has(c[0]) && tried.add(c[0])).sort((a, b) => b.c[1] - a.c[1])
      .map(({q, c}) => { chans.set(c[0], c); const items = (pos = 0) => chanItems(c, q, pos); all.set(c[0], items); return {q, items, more: () => chanPage(c[0])}; });
    return src.length ? look(src) : null;
  };
  let r = await go(); if (r) return r;
  const co = await coArtists(s); if (co.length) { who.push(...co); if (r = await go()) return r; }
  if (r = await go(true)) return r;
  const items = (await Promise.all([...chans.values()].filter(c => !c[1]).slice(0, 3).map(c => chanLists(c[0]).catch(e => { console.warn('listas', e); return []; })))).flat(); if (!items.length) return null;
  all.set('listas', () => items); who.forEach(q => learnChans(items, q));
  return await look(who.map(q => ({q, items: (pos = 0) => items.slice(pos), more: async () => false}))) || go();
}
const rest0 = () => new Promise(r => setTimeout(r)); // deja que la pantalla se dibuje
// En el canal del otro artista puede haber otra canción del mismo nombre: tiene que nombrar al artista o durar lo mismo
const sureSong = (id, {q, items}, s) => q === s || (s.duration && DUR.get(id) && Math.abs(DUR.get(id) - s.duration) < 20) || items().some(x => x.id.videoId === id && flat(unHTML(x.snippet.title)).includes(flat(mainArtist(s))));
// Da {id, plays} o null. Lee de 50 en 50, del más nuevo al más viejo, y para cuando aparece la canción
async function vidChannel(s){
  const k = nn(songName(s)), old = ytCache()[k]; if (old && old[5] && old[0]) return {id: old[0], plays: old[2]};
  const long = id => { const d = DUR.get(id); return !s.duration || !d || (d > s.duration - 45 && d < s.duration + 150); }; // ni adelantos ni programas largos que mencionan la canción
  const one = async src => {
    let pos = 0; const seen = new Set(), good = id => long(id) && sureSong(id, src, s);
    for (;;) {
      const from = src.items(pos); pos += from.length; // solo lo nuevo: releer todo cada vez trababa la pantalla
      const all = rankVideos(from, src.q, .01).filter(x => x.same && x.n > -40 && !seen.has(x.id));
      for (let i = 0; i < all.length; i += 6) { const a = all.slice(i, i + 6); a.forEach(x => seen.add(x.id)); const ok = await playable(a.map(x => x.id)), l = a.filter(x => good(x.id)); if (l.length) return {id: l[0].id, n: l[0].n, plays: ok.filter(good)}; }
      if (!await src.more()) return null;
    }
  };
  s.chanBad = ''; s.chanWhy = ''; const seenAll = new Map();
  const l = await inChannels(s, async src => (await Promise.all(src.map(x => one(x).catch(e => { console.warn('canal', e); s.chanBad = e.message; return null; })))).filter(Boolean).sort((a, b) => (b.plays.length > 0) - (a.plays.length > 0) || b.n - a.n)[0] || null, seenAll);
  if (!l) { // se enseña en la pantalla, para saber qué falló, y lo que se parezca queda para escoger a mano
    await rest0(); const rows = [...new Map([...seenAll.values()].flatMap(f => f()).map(x => [x.id.videoId, x])).values()], t = plainTitle(s), like = rows.filter(x => VID_ID.test(x.id.videoId || '') && hasTitle(nn(unHTML(x.snippet.title)), t)).slice(0, 10);
    const names = [mainArtist(s), ...(s.co || []).map(x => x.artist)].join(' y ');
    s.chanWhy = s.chanBad ? `YouTube no dejó ver el canal del artista: ${s.chanBad}.` : !rows.length ? `No encontré el canal de ${names}.` : `Revisé ${rows.length} videos de ${names}${seenAll.has('listas') ? ', también sus listas,' : ''} y ${like.length ? 'solo vi otras versiones.' : 'no estaba.'}`;
    if (like.length && !s.found) s.found = like.map(x => [x.id.videoId, unHTML(x.snippet.title), unHTML(x.snippet.channelTitle)]);
    return null;
  }
  const c = ytCache(); if (!(c[k] && Array.isArray(c[k][4]))) { c[k] = [l.id, Date.now(), l.plays, 0, null, 1]; localStorage.setItem('ytCache', JSON.stringify(Object.fromEntries(Object.entries(c).slice(-300)))); }
  return l;
}

// Enlaces que el usuario pegó en la versión 42
function picked(s){ try { const id = JSON.parse(localStorage.getItem('ytPicks') || '{}')[nn(songName(s))]; return VID_ID.test(id || '') ? id : ''; } catch { return ''; } }
const watchURL = id => 'https://www.youtube.com/watch?v=' + id;
// YouTube da una miniatura gris de 120 px cuando el video ya no existe
const videoAlive = id => new Promise(r => { const i = new Image(), to = setTimeout(() => r(true), 4000); i.onload = () => { clearTimeout(to); r(i.naturalWidth !== 120); }; i.onerror = () => { clearTimeout(to); r(true); }; i.src = 'https://i.ytimg.com/vi/' + id + '/mqdefault.jpg'; });
// Busca en YouTube otras versiones de una canción que salió de un catálogo
async function otherVersions(s){
  const had = s.plays || []; s.more = false; const near = s.near;
  const c = ytKey() && await vidChannel(s).catch(() => null), fresh = c ? c.plays.filter(x => x !== s.vid && !had.includes(x)) : []; if (fresh.length) { s.plays = [...had.filter(x => x !== s.vid || !s.blocked), ...fresh]; s.more = true; return; } // sin gastar búsquedas
  try { s.plays = null; await vidYouTube(s); } catch (e) { console.warn('versiones', e); }
  s.near = near; // el enlace sigue siendo el mismo
  s.plays = [...new Set([...had, ...(s.plays || [])])].filter(x => x !== s.vid || !s.blocked);
}
async function songVideo(s){
  s.plays = null; s.pi = 0; s.more = s.blocked = s.redo = s.near = false; s.found = null;
  const mine = picked(s), old = ytCache()[nn(songName(s))]; if (mine) { s.vid = mine; s.found = old && old[4] || null; return; }
  s.vid = 'loading';
  // Primero los catálogos gratis, para gastar una búsqueda de YouTube solo si no lo tienen. MusicBrainz va al final porque es lento
  let id = '', bad = [], by = '';
  // Con clave, los dos a la vez y como mucho 3 segundos y medio: si están lentos, YouTube contesta antes
  const both = s => { const a = vidAudioDB(s).catch(() => ''), w = vidWikidata(s).catch(() => ''); return Promise.race([a.then(x => x || w), new Promise(r => setTimeout(() => r(''), 3500))]); };
  const chan = ytKey() && !(old && old[0] && Array.isArray(old[4])) ? vidChannel(s).catch(e => { console.warn('canal', e); return null; }) : null; // a la vez que los catálogos
  const free = ytKey() ? [['Catálogos', both]] : [['TheAudioDB', vidAudioDB], ['Wikidata', vidWikidata]], yt = ytKey() ? [['Canal', async s => { const c = await Promise.race([chan, new Promise(r => setTimeout(r, 12000))]); if (!c) return ''; s.near = false; s.plays = c.plays; s.more = true; return c.id; }], ['YouTube', vidYouTube], ['Canal', async s => { const c = await chan; if (!c) return ''; s.near = false; s.plays = c.plays; s.more = true; return c.id; }]] : [];
  for (const [name, f] of [...(old ? [...yt, ...free] : [...free, ...yt]), ['MusicBrainz', vidMusicBrainz]]) {
    try { id = await f(s); if (id && !await videoAlive(id)) id = ''; } catch (e) { id = ''; bad.push(name === 'YouTube' ? 'YouTube (' + e.message + ')' : name); console.warn('video', name, e); }
    if (id) { by = name; break; }
  }
  if (by === 'Canal' && !s.plays.length) { s.blocked = true; await otherVersions(s); }
  else if (id && by !== 'YouTube' && by !== 'Canal' && ytKey()) { s.more = true; s.plays = await playable([id]); if (!s.plays.length) { s.blocked = true; await otherVersions(s); } } // ese no se puede ver aquí: ahora sí se busca otro
  s.vid = id || 'none'; s.vidBad = bad; if (FN.song === s) drawOnline();
}

/* ---------- En la página de la canción ---------- */
const ytOut = s => s.vid === 'none' && (s.vidBad || []).some(x => /se acabaron/.test(x));
function ytHTML(s){
  const ok = s.vid && s.vid !== 'loading' && s.vid !== 'none', u = ok ? watchURL(s.vid) : '';
  const info = ok ? `${s.near ? '<div class="yt-msg">No vi uno que diga ser el oficial. Este es el más parecido: compruébalo con el video.</div>' : ''}<a href="${esc(u)}" target="_blank" rel="noopener">${esc(u.replace('https://www.', ''))}</a>`
    : s.vid === 'none' ? `<div class="yt-msg">No encontré el enlace oficial de esta canción.${ytKey() ? '' : ' <b>En este equipo no está tu clave de Google</b>, así que solo busqué en catálogos gratis, que tienen pocas canciones. <button id="ytKeyGo">Poner la clave</button>'}${ytOut(s) ? ` Se acabaron las búsquedas de hoy (Google da 100 al día). Vuelven a las ${esc(ytBack())} ${esc(s.chanWhy || '')} <button id="ytRetry">Reintentar</button>` : s.vidBad && s.vidBad.length ? ` No respondió: ${esc(s.vidBad.join(', '))}. <button id="ytRetry">Reintentar</button>` : ''}</div><a href="${esc(ytLink(s))}" target="_blank" rel="noopener">Buscar «${esc(s.title)}» en YouTube</a>`
    : '<div class="yt-msg">Buscando el enlace oficial…</div>';
  return `<div class="k">Enlace de YouTube</div>${info}<div class="row-actions" style="padding:10px 0 0">${ok ? `<button data-copy="${esc(u)}" data-ok="Enlace copiado">Copiar enlace</button>` : '<button disabled style="opacity:.45">Copiar enlace</button>'}<button data-copy="${esc(songName(s))}" data-ok="Nombre copiado">Copiar nombre</button></div>${foundHTML(s)}`;
}
/* Escoger a mano entre lo que salió en YouTube. Se recuerda para esa canción. */
function foundHTML(s){
  if (!ytKey() || !s.vid || s.vid === 'loading' || (ytOut(s) && !(s.found || []).length)) return '';
  const l = s.found || [], open = s.fOpen || (s.vid === 'none' && l.length);
  if (!open) return s.vid === 'none' && s.found ? '' : `<button class="yt-pick" id="ytPick">${s.fOpen === false ? 'Buscando…' : '¿No es este? Escoger otro video'}</button>`;
  return `<div class="yt-msg" style="margin:12px 0 4px">${l.length ? 'Esto salió en YouTube. Toca el correcto:' : 'YouTube no dio otros videos.'}</div>${l.map(([id, t, c]) => `<button class="yt-opt${id === s.vid ? ' on' : ''}" data-pick="${esc(id)}"><i style="background-image:url('https://i.ytimg.com/vi/${esc(id)}/mqdefault.jpg')"></i><span><b>${esc(t)}</b>${esc(c)}</span></button>`).join('')}`;
}
async function openFound(s){
  if (!s.found) { // salió de un catálogo: hace falta buscar en YouTube
    const {vid, plays, near, more} = s; s.fOpen = false; drawOnline();
    try { await vidYouTube(s); } catch (e) { toast('YouTube: ' + e.message); }
    Object.assign(s, {vid, plays, near, more}); s.fOpen = undefined; if (!s.found) return FN.song === s && drawOnline();
  }
  s.fOpen = true; if (FN.song === s) drawOnline();
}
function pickVideo(s, id){
  if (!VID_ID.test(id)) return; let p = {}; try { p = JSON.parse(localStorage.getItem('ytPicks') || '{}') || {}; } catch {}
  const k = nn(songName(s)); delete p[k]; p[k] = id; localStorage.setItem('ytPicks', JSON.stringify(Object.fromEntries(Object.entries(p).slice(-500))));
  Object.assign(s, {vid: id, plays: null, pi: 0, near: false, more: false, blocked: false, fOpen: undefined}); drawOnline(); toast('Listo, Musi recordará este video');
}
document.addEventListener('click', e => {
  if (S.tab !== 'online' || !FN.song) return; const t = e.target, b = t.closest('[data-pick]');
  if (t.closest('#ytRetry')) { songVideo(FN.song); drawOnline(); }
  else if (t.closest('#ytPick')) { if (FN.song.fOpen !== false) openFound(FN.song); }
  else if (b) pickVideo(FN.song, b.dataset.pick);
});

/* ---------- Límites del día ---------- */
function limitsHTML(){
  const n = Math.min(100, ytUsed()), c = Math.min(10000, ytCheap()), num = x => x.toLocaleString('en-US');
  const bar = (name, v, max, txt) => { const p = v / max; return `<div class="lim"><div class="lim-t"><b>${name}</b><span>${num(v)} de ${num(max)}</span></div><div class="lim-b" role="progressbar" aria-label="${name}" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${v}"><i class="${p >= .9 ? 'hi' : p >= .7 ? 'mid' : ''}" style="width:${v ? Math.max(2, p * 100) : 0}%"></i></div><div class="lim-n">${txt}</div></div>`; };
  return bar('Búsquedas en YouTube', n, 100, n >= 100 ? `Se acabaron por hoy. Vuelven a las <b>${esc(ytBack())}</b>` : `Te quedan <b>${100 - n}</b>. Se reinician a las <b>${esc(ytBack())}</b>`)
    + bar('Consultas al canal del artista', c, 10000, 'Musi las usa primero, para gastar menos búsquedas.')
    + '<p class="note">Solo cuenta lo que se usa en este equipo. El límite es de tu clave, así que lo que gastes en otro equipo también se resta. Ver la lista de resultados no gasta nada.</p>';
}
function drawLimits(){ const b = $('#limBox'); if (b) b.innerHTML = limitsHTML(); }
function limitsSheet(){
  const on = !!ytKey();
  sheet(`<h4>Límites de hoy</h4>${on ? `<div id="limBox">${limitsHTML()}</div>` : '<div class="note" style="margin:0 4px 14px">En este equipo no está tu clave de Google, así que Musi no gasta búsquedas de YouTube.</div>'}<div class="bar" style="margin-top:14px"><button class="btn" id="limOk">Cerrar</button></div>`, el => { el.querySelector('#limOk').onclick = closeSheet; });
}
document.addEventListener('click', e => { if (e.target.closest('#limBtn, #limSet')) limitsSheet(); });

/* ---------- Ajustes ---------- */
function ytKeyHTML(){
  const on = !!ytKey();
  return `<div class="group"><h3>YouTube</h3><div class="card"><button class="item" id="ytKeyBtn" style="width:100%"><span class="lbl" style="text-align:left">Clave de Google</span><span style="color:var(--muted)">${on ? 'Puesta' : 'Sin clave'}</span><span class="chev">${I.chev}</span></button>${on ? `<button class="item" id="limSet" style="width:100%"><span class="lbl" style="text-align:left">Límites de hoy</span><span style="color:var(--muted)">${Math.min(100, ytUsed())} de 100</span><span class="chev">${I.chev}</span></button>` : ''}</div>
    <p class="note">Sirve para que Buscar encuentre el enlace oficial de cada canción. Es gratis, hasta 100 búsquedas al día, y se queda solo en este equipo.${on ? ' Solo se gasta una cuando la canción no está en los catálogos gratis ni en el canal del artista.' : ''}</p></div>`;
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
      localStorage.setItem('ytKey', k); FN.items.forEach(x => { x.vid = null; }); if (!b.isConnected) return; closeSheet(); const s = S.tab === 'online' && FN.song; if (s) songVideo(s); render(); toast('Clave guardada');
    };
  });
}
document.addEventListener('click', e => { if ((S.tab === 'settings' && e.target.closest('#ytKeyBtn')) || e.target.closest('#ytKeyGo')) ytKeySheet(); });
