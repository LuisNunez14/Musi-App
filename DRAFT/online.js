/* Buscar: encuentra la canción (foto, artista, disco), su letra y un enlace a YouTube. No pide clave ni cuenta.
   Fuentes: Apple Music (menos en iPhone), Deezer, MusicBrainz y LRCLIB, en ese orden hasta que una responda. La letra sale de LRCLIB (lyrics.js).
   Debajo, "Mis enlaces": páginas que añade el usuario. Se guardan en su equipo. */
'use strict';

const FN = { q: '', done: '', seq: 0, state: 'idle', items: [], song: null }; // idle | loading | done | error
const webURL = u => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch { return ''; } };
const songName = s => (s.artist ? s.artist + ' ' : '') + s.title;
const ytLink = s => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(songName(s));

/* ---------- Fuentes ---------- */
async function getJSON(url){
  const c = new AbortController(), to = setTimeout(() => c.abort(), 9000);
  try { const r = await fetch(url, {signal: c.signal, credentials: 'omit'}); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); }
  finally { clearTimeout(to); }
}
// Deezer solo responde a páginas web en forma de script. Se carga en un marco aislado, sin acceso a la app ni a la música guardada.
function getSandboxed(url){
  return new Promise((res, rej) => {
    const f = document.createElement('iframe'); f.setAttribute('sandbox', 'allow-scripts'); f.style.display = 'none';
    const end = (fn, v) => { clearTimeout(to); removeEventListener('message', got); f.remove(); fn(v); };
    const got = e => { if (e.source !== f.contentWindow || !e.data) return; e.data.ok ? end(res, e.data.ok) : end(rej, new Error('bloqueado')); };
    const to = setTimeout(() => end(rej, new Error('sin respuesta')), 8000);
    addEventListener('message', got);
    f.srcdoc = `<script>function cb(d){parent.postMessage({ok:d},'*')}<\/script><script src="${esc(url)}" onerror="parent.postMessage({bad:1},'*')"><\/script>`;
    document.body.appendChild(f);
  });
}
const PAGE = 50;
// n = cuántos resultados saltar, para "Ver más resultados"
async function findApple(q, n = 0){
  const url = 'https://itunes.apple.com/search?media=music&entity=song&limit=' + Math.min(200, n + PAGE) + '&term=' + encodeURIComponent(q);
  const j = await getJSON(url);
  return (j.results || []).slice(n).filter(x => x.trackName).map(x => {
    const art = webURL(x.artworkUrl100);
    return {id: 'a' + x.trackId, title: x.trackName, artist: x.artistName || '', album: x.collectionName || '', year: (x.releaseDate || '').slice(0, 4), genre: x.primaryGenreName || '',
      duration: (x.trackTimeMillis || 0) / 1000, thumb: art, cover: art.replace(/\/100x100bb\./, '/600x600bb.'), big: art.replace(/\/100x100bb\./, '/1200x1200bb.'), page: webURL(x.trackViewUrl), preview: webURL(x.previewUrl), src: 'Apple Music'};
  });
}
const dzSong = x => {
  const al = x.album || {}, ar = x.artist || {}, small = webURL(al.cover_medium);
  return {id: 'd' + x.id, title: String(x.title), artist: String(ar.name || ''), artistId: ar.id, album: String(al.title || ''), albumId: al.id, year: '', genre: '', duration: +x.duration || 0, thumb: small, cover: webURL(al.cover_xl) || small, page: webURL(x.link), preview: webURL(x.preview), src: 'Deezer'};
};
async function findDeezer(q, n = 0){
  const j = await getSandboxed('https://api.deezer.com/search?limit=' + PAGE + '&index=' + n + '&output=jsonp&callback=cb&q=' + encodeURIComponent(q));
  if (j.error) throw new Error(j.error.message || 'error');
  return (Array.isArray(j.data) ? j.data : []).filter(x => x && x.title).map(dzSong);
}
async function findMB(q, n = 0){
  const words = q.replace(/[^\p{L}\p{N}\s]/gu, ' ').trim(); if (!words) return [];
  const url = 'https://musicbrainz.org/ws/2/recording?fmt=json&limit=' + PAGE + '&offset=' + n + '&query=' + encodeURIComponent(words);
  const j = await getJSON(url).catch(() => new Promise(r => setTimeout(r, 1300)).then(() => getJSON(url))); // a veces está ocupado: un segundo intento
  return (j.recordings || []).map(x => {
    const r = (x.releases || [])[0], art = r ? 'https://coverartarchive.org/release/' + encodeURIComponent(r.id) + '/front-' : '';
    return {id: 'm' + x.id, title: x.title, artist: (x['artist-credit'] || []).map(a => a.name + (a.joinphrase || '')).join(''), album: r ? r.title : '', year: (x['first-release-date'] || '').slice(0, 4), genre: '',
      duration: (x.length || 0) / 1000, thumb: art && art + '250', cover: art && art + '500', big: art && art + '1200', page: ''};
  });
}
async function findLrc(q, n = 0){ if (n) return []; // último recurso: el catálogo de letras (sin foto)
  const seen = new Set();
  return (await lrclibSearch({title: q})).filter(x => { const k = normName(x.trackName + '|' + x.artistName); return x.trackName && !seen.has(k) && seen.add(k); })
    .map(x => ({id: 'l' + x.id, title: x.trackName, artist: x.artistName || '', album: x.albumName || '', year: '', genre: '', duration: x.duration || 0, thumb: '', cover: '', page: ''}));
}
// En iPhone, Apple no responde a las páginas web (manda a la app Música), así que ahí se empieza por Deezer
const onIPhone = /iPhone|iPod/.test(navigator.userAgent);
const SOURCES = [...(onIPhone ? [] : [['Apple', findApple]]), ['Deezer', findDeezer], ['MusicBrainz', findMB], ['LRCLIB', findLrc]];
// Al escribir, los resultados cambian solos poco después de la última letra; al borrar, se quitan
function typeSearch(v){
  const old = FN.q.trim(); FN.q = v; const q = v.trim(); if (q === old) return;
  clearTimeout(FN.wait); FN.wait = 0; FN.seq++; FN.items = []; FN.scroll = 0; FN.state = q.length > 1 ? 'loading' : 'idle'; drawOnline();
  if (q.length > 1) FN.wait = setTimeout(findSongs, 550);
}
async function findSongs(){
  clearTimeout(FN.wait); FN.wait = 0;
  const q = FN.q.trim(); if (!q) return;
  const seq = ++FN.seq; FN.song = FN.artist = null; FN.from = [];
  if (!navigator.onLine) return drawOnline();
  FN.items = []; FN.more = false; FN.state = 'loading'; FN.done = q; drawOnline();
  let list = null; FN.why = [];
  for (const [name, find] of SOURCES) {
    try { const l = await find(q); if (seq !== FN.seq) return; list = l; if (l.length) { FN.find = find; FN.skip = PAGE; FN.more = l.length >= PAGE * .8 && find !== findLrc; break; } }
    catch (e) { console.warn(name, e); if (seq !== FN.seq) return; FN.why.push(name + ': ' + (e.name === 'AbortError' ? 'sin respuesta' : e.message)); }
  }
  FN.items = uniqSongs(list || []); FN.state = list ? 'done' : 'error'; drawOnline();
  if (list && list.length && list.length < 8) fewSongs(q, seq);
}
// La misma canción sale en varios discos y recopilaciones: queda la primera
function uniqSongs(l, had = []){
  const seen = had.slice(), same = (a, b) => nn(a.title) === nn(b.title) && nn(a.artist) === nn(b.artist) && (!a.duration || !b.duration || Math.abs(a.duration - b.duration) < 4);
  return l.filter(x => !seen.some(y => same(x, y)) && seen.push(x));
}
// Con pocos resultados, se añaden los de las otras fuentes al final
async function fewSongs(q, seq){
  const words = nn(q).split(' ').filter(w => w.length > 2);
  for (const [name, find] of SOURCES) {
    if (find === FN.find || find === findLrc || FN.items.length >= 8) continue;
    try { const l = await find(q); if (seq !== FN.seq) return; FN.items.push(...uniqSongs(l.filter(x => { const t = nn(x.title + ' ' + x.artist); return words.every(w => t.includes(w)); }), FN.items)); if (!FN.song && !FN.artist) drawOnline(); }
    catch (e) { console.warn(name, e); }
  }
}
// Trae los siguientes del mismo sitio. Se repiten algunos entre páginas, así que solo se añaden los nuevos
async function moreSongs(){
  const b = $('#fnMore'), seq = FN.seq; if (!b || b.disabled) return; b.disabled = true; b.textContent = 'Buscando…';
  let l = null; try { l = await FN.find(FN.done, FN.skip); } catch (e) { console.warn('más', e); }
  if (seq !== FN.seq) return;
  if (!l) { toast('No se pudieron traer más. Inténtalo otra vez'); return drawOnline(); }
  const had = new Set(FN.items.map(x => x.id)), add = uniqSongs(l.filter(x => !had.has(x.id)), FN.items); FN.items.push(...add); FN.skip += PAGE; FN.more = (add.length > 0 || l.length >= PAGE * .8) && !(FN.find === findApple && FN.skip >= 200);
  if (!add.length && !FN.more) toast('No hay más resultados');
  drawOnline();
}
async function songLyrics(s){
  s.ly = 'loading'; drawOnline();
  try {
    let l = await lrclibSearch({title: cleanQuery(s).title, artist: s.artist});
    if (!l.length) { // búsqueda más amplia, pero solo vale si es la misma canción
      const k = normName(cleanQuery(s).title);
      l = (await lrclibSearch({title: songName(s)})).filter(x => { const n = normName(x.trackName); return n && k && (n.includes(k) || k.includes(n)); });
    }
    const b = pickBest(l, s);
    s.ly = !b ? 'none' : b.instrumental ? 'instrumental' : {text: b.plainLyrics || parseLRC(b.syncedLyrics).map(x => x.text).join('\n'), name: b.trackName + ' · ' + b.artistName};
    if (s.ly.text === '') s.ly = 'none';
  } catch (e) { console.warn('letra', e); s.ly = 'error'; }
  if (FN.song === s) drawOnline();
}

/* ---------- Guardar la imagen ---------- */
const touchUI = () => matchMedia('(pointer: coarse)').matches;
// Se baja al abrir la canción: el iPhone solo muestra el menú de compartir justo después del toque
function songImage(s){
  if (!s.img) s.img = (async () => {
    for (const u of [...new Set([s.big, s.cover])].filter(Boolean)) {
      const c = new AbortController(), to = setTimeout(() => c.abort(), 12000);
      try {
        const r = await fetch(u, {credentials: 'omit', cache: 'no-store', signal: c.signal}), b = r.ok && await r.blob();
        if (b && /^image\//.test(b.type) && b.size) return new File([b], (songName(s).replace(/[\\/:*?"<>|\s]+/g, ' ').trim().slice(0, 80) || 'imagen') + '.' + (b.type === 'image/png' ? 'png' : 'jpg'), {type: b.type});
      } catch (e) { console.warn('imagen', e); } finally { clearTimeout(to); }
    }
    s.img = null; return null; // se podrá volver a intentar
  })();
  return s.img;
}
async function saveSongImage(s){
  const slow = setTimeout(() => toast('Bajando la imagen…'), 400), f = await songImage(s); clearTimeout(slow);
  if (f && !touchUI()) { // computadora: descarga normal
    const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    return toast('Imagen descargada');
  }
  if (await shareImage(f) || FN.song !== s || S.tab !== 'online') return;
  // Si el sitio no deja bajarla o el iPhone no abre el menú: se muestra para guardarla con el dedo
  const src = f ? URL.createObjectURL(f) : s.cover;
  sheet(`<h4>Guardar imagen</h4><div class="note" id="imNote" style="margin:0 0 12px">Mantén el dedo sobre la imagen y toca <b>Guardar en Fotos</b>.</div><img class="fn-save" src="${esc(src)}" alt="${esc(songName(s))}">
    <div class="bar"><button class="btn" id="imNo">Cerrar</button>${f ? '<button class="btn accent" id="imOk">Guardar</button>' : ''}</div>`, el => {
    el.querySelector('img').onerror = ev => { ev.target.remove(); el.querySelector('#imNote').textContent = 'No se pudo cargar la imagen de esta canción.'; };
    el.querySelector('#imNo').onclick = closeSheet;
    const ok = el.querySelector('#imOk'); if (ok) ok.onclick = async () => { if (await shareImage(f)) closeSheet(); };
  });
}
// Abre el menú del teléfono, donde sale "Guardar imagen". Va solo el archivo: con texto, esa opción puede no salir.
async function shareImage(f){
  try { if (!f || !navigator.canShare || !navigator.canShare({files: [f]})) return false; await navigator.share({files: [f]}); return true; }
  catch (e) { return e.name === 'AbortError'; } // lo cerró el usuario
}

/* ---------- Mis enlaces ---------- */
const LINK_KINDS = {mp3: 'Música MP3', foto: 'Foto de la canción'};
function myLinks(){ try { const l = JSON.parse(localStorage.getItem('myLinks') || '[]'); return Array.isArray(l) ? l.filter(x => x && webURL(x.url)) : []; } catch { return []; } }
function setMyLinks(l){ localStorage.setItem('myLinks', JSON.stringify(l)); drawOnline(); }
function linksHTML(){
  const l = myLinks();
  const group = k => { const g = l.filter(x => (x.kind === 'foto' ? 'foto' : 'mp3') === k); return g.length ? `<div class="lk-kind">${LINK_KINDS[k]}</div><ul class="list">${g.map(x => `<li class="track"><a class="lk" href="${esc(webURL(x.url))}" target="_blank" rel="noopener noreferrer"><div class="art fic">${k === 'foto' ? I.image : I.music}</div></a>
    <div class="meta"><a class="txt lk" href="${esc(webURL(x.url))}" target="_blank" rel="noopener noreferrer"><div class="t">${esc(x.name)}</div><div class="a">${esc(new URL(x.url).hostname.replace(/^www\./, ''))}</div></a><button class="more" data-lkedit="${esc(x.id)}" aria-label="Editar enlace">${I.more}</button></div></li>`).join('')}</ul>` : ''; };
  return `<div class="sec-h" style="margin-top:14px"><span>Mis enlaces</span><button id="lkAdd">${I.plus}Añadir</button></div>` +
    (l.length ? group('mp3') + group('foto') : '<div class="note" style="margin:4px 16px">Añade aquí las páginas que usas para la música en MP3 y para la foto de la canción.</div>');
}
// Saca el enlace de lo que se pegó: muchas apps copian "Título https://…" junto
function linkFrom(txt){
  const t = String(txt || '').replace(/[\u200b-\u200f\u2060\ufeff]/g, '').trim(), m = t.match(/https?:\/\/[^\s"'<>]+/i);
  const raw = m ? m[0] : t.split(/\s+/).find(w => /^(?:[\p{L}\p{N}-]+\.)+\p{L}{2,}(?:[/:?#]\S*)?$/iu.test(w.replace(/[.,;)]+$/, '')));
  const u = raw ? webURL((m ? '' : 'https://') + raw.replace(/[.,;]+$/, '')) : '';
  return u && new URL(u).hostname.includes('.') ? u : '';
}
// Lee lo copiado. En iPhone sale un globito "Pegar" que hay que tocar. Safari a veces copia el enlace sin texto normal.
async function readCopied(){
  const c = navigator.clipboard; if (!c) return null;
  if (c.read) try {
    let txt = '';
    for (const it of await c.read()) for (const k of ['text/uri-list', 'text/plain', 'text/html']) if (it.types.includes(k)) {
      let v = await (await it.getType(k)).text(); if (k === 'text/html') { const a = new DOMParser().parseFromString(v, 'text/html').querySelector('a[href]'); v = a ? a.getAttribute('href') : ''; }
      if (linkFrom(v)) return v; txt = txt || v;
    }
    return txt;
  } catch (e) { if (e.name === 'NotAllowedError') return null; }
  try { return await c.readText(); } catch { return null; }
}
function linkSheet(id){
  const l = myLinks(), x = l.find(y => y.id === id) || {name: '', url: '', kind: 'mp3'};
  let kind = x.kind === 'foto' ? 'foto' : 'mp3';
  sheet(`<h4>${x.id ? 'Editar enlace' : 'Añadir enlace'}</h4>
    <div class="lk-row"><input class="field" id="lkUrl" type="text" inputmode="url" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" value="${esc(x.url)}" placeholder="Enlace de la página"><button class="btn" id="lkPaste">Pegar</button></div>
    <input class="field" id="lkName" maxlength="60" value="${esc(x.name)}" placeholder="Nombre (opcional)">
    <div class="chips" style="padding:2px 0 14px">${Object.entries(LINK_KINDS).map(([k, n]) => `<button class="chip${k === kind ? ' on' : ''}" data-kind="${k}" style="background-color:${k === kind ? '' : 'var(--bg3)'}">${n}</button>`).join('')}</div>
    <div class="bar">${x.id ? '<button class="btn danger" id="lkDel">Borrar</button>' : '<button class="btn" id="lkNo">Cancelar</button>'}<button class="btn accent" id="lkOk">Guardar</button></div>`, s => {
    s.querySelectorAll('[data-kind]').forEach(b => b.onclick = () => { kind = b.dataset.kind; s.querySelectorAll('[data-kind]').forEach(c => { c.classList.toggle('on', c === b); c.style.backgroundColor = c === b ? '' : 'var(--bg3)'; }); });
    const no = s.querySelector('#lkNo'), del = s.querySelector('#lkDel');
    if (no) no.onclick = closeSheet;
    if (del) del.onclick = () => { closeSheet(); setMyLinks(l.filter(y => y.id !== x.id)); toast('Enlace borrado'); };
    s.querySelector('#lkPaste').onclick = async () => {
      const inp = s.querySelector('#lkUrl'), txt = await readCopied(); if (!inp.isConnected) return;
      const u = linkFrom(txt); if (u) { inp.value = u; return; }
      toast(txt === null ? 'No se pudo leer lo copiado. Mantén el dedo en la casilla y toca Pegar' : 'Lo que copiaste no tiene un enlace');
      if (txt === null) inp.focus();
    };
    s.querySelector('#lkOk').onclick = () => {
      const u = linkFrom(s.querySelector('#lkUrl').value); if (!u) return toast('Ese enlace no es válido');
      const y = {id: x.id || uid(), name: s.querySelector('#lkName').value.trim() || new URL(u).hostname.replace(/^www\./, ''), url: u, kind};
      closeSheet(); setMyLinks(x.id ? l.map(z => z.id === x.id ? y : z) : l.concat(y)); toast('Enlace guardado');
    };
  });
}

/* ---------- Pantalla ---------- */
function openOnline(q){
  S.tab = 'online'; S.query = ''; S.openFolder = null; S.selectMode = false; S.selected.clear();
  FN.q = q; render(); $('#view').scrollTop = 0; findSongs();
}
function renderOnline(){
  $('#viewTitle').textContent = 'Buscar';
  $('#view').innerHTML = `<form class="search" id="fnForm" action="#">${I.search}<input id="fnQ" type="search" enterkeyhint="search" autocomplete="off" placeholder="Canción o artista" value="${esc(FN.q)}">${clearX}</form><div id="fnRes"></div>`;
  $('#fnForm').onsubmit = e => { e.preventDefault(); $('#fnQ').blur(); FN.q = $('#fnQ').value; if (!(FN.state === 'loading' && !FN.wait && FN.done === FN.q.trim())) findSongs(); };
  $('#fnQ').oninput = e => typeSearch(e.target.value);
  drawOnline();
}
const bgArt = (u, cls = 'art') => u ? `<div class="${cls}" style="background-image:url('${esc(u.replace(/['"()\\\s]/g, encodeURIComponent))}')"></div>` : `<div class="${cls}">${I.music}</div>`;
// Si algo falla al dibujar, se dice y se puede volver: nunca la pantalla vacía
function drawOnline(){
  try { paintOnline(); } catch (e) {
    console.error('buscar', e); const el = $('#fnRes'); if (!el) return; el.dataset.cur = '';
    el.innerHTML = `<div class="empty" style="padding:36px 30px 20px"><h2>No se pudo mostrar</h2>Vuelve a Buscar e inténtalo otra vez.<br><button id="fnHome">Volver a Buscar</button><div class="note" style="margin-top:16px">${esc(e.message)}</div></div>`;
  }
}
function paintOnline(){
  if (S.tab === 'online' && $('#fnRes') && freshView()) return renderOnline();
  const el = $('#fnRes'); if (S.tab !== 'online' || !el) return;
  $('#fnForm').classList.toggle('hidden', !!(FN.song || FN.artist));
  const msg = (h, p, btn = '') => `<div class="empty" style="padding:36px 30px 20px"><h2>${h}</h2>${p}${btn}</div>`;
  if (FN.song) { // por partes, para no cortar el video
    const s = FN.song; if (!$('#fnVid') || el.dataset.cur !== s.id) { el.dataset.cur = s.id; el.innerHTML = songHTML(s); }
    drawFull(s); drawPreview(s); drawVideo(s); $('#fnYt').innerHTML = ytHTML(s); $('#fnLyr').innerHTML = s.lyOpen ? lyrHTML(s) : ''; $('#fnLyBtn').classList.toggle('open', !!s.lyOpen); $('#fnLyBtn').setAttribute('aria-expanded', !!s.lyOpen); drawTags(s); drawRecs(s); $('#fnLinks').innerHTML = linksHTML(); return;
  }
  el.dataset.cur = '';
  if (FN.artist) { el.innerHTML = artistHTML(FN.artist); return; }
  let h;
  if (!navigator.onLine) h = msg('Sin internet', 'Este buscador necesita conexión. La música de tu biblioteca sigue sonando sin internet.');
  else if (FN.state === 'loading') h = '<div class="empty">Buscando…</div>';
  else if (FN.state === 'error') h = msg('No se pudo buscar', 'Revisa tu internet e inténtalo de nuevo.', `<br><button id="fnRetry">Reintentar</button><div class="note" style="margin-top:16px">${esc(FN.why.join(' · '))}</div>`);
  else if (FN.state === 'idle') h = msg('Busca una canción', 'Verás su foto, artista, letra, video y su enlace de YouTube.') + freeEntry() + exploreHTML();
  else h = (FN.items.length ? `<ul class="list">${FN.items.map(songLi).join('')}</ul>${FN.more ? '<div class="fn-more"><button id="fnMore">Ver más resultados</button></div>' : ''}`
    : msg('Sin resultados', 'Prueba con menos palabras, o búscala en YouTube.', `<br><a class="ytgo" href="${esc(ytLink({title: FN.done}))}" target="_blank" rel="noopener">Buscar en YouTube</a>`));
  el.innerHTML = h + (navigator.onLine && FN.state === 'done' ? freeEntry() : '') + linksHTML();
}
function lyrHTML(s){
  const ly = s.ly;
  return !ly || ly === 'loading' ? '<div class="note">Buscando la letra…</div>' : ly === 'none' ? '<div class="note">No se encontró la letra de esta canción.</div>' : ly === 'instrumental' ? '<div class="note">Es instrumental, no tiene letra.</div>'
    : ly === 'error' ? '<div class="note">No se pudo cargar la letra. <button id="fnLy" style="color:var(--accent);font-weight:600">Reintentar</button></div>' : `<div class="fn-ly">${esc(ly.text)}</div><div class="note">${esc(ly.name)} · LRCLIB</div>`;
}
function songHTML(s){
  return `<button class="back" id="fnBack">${I.back}${(FN.from || []).length ? 'Volver' : 'Resultados'}</button>
    <div class="pl-head fn-head">${bgArt(s.cover)}<h2>${esc(s.title)}</h2><div class="fn-artist">${esc(s.artist)}</div><div class="c">${esc([s.album, s.year, s.genre, s.duration ? fmt(s.duration) : ''].filter(Boolean).join(' · '))}</div>
      ${s.page ? `<a class="fn-apple" href="${esc(s.page)}" target="_blank" rel="noopener">Ver en ${esc(s.src)}</a>` : ''}
      <div class="fn-acts">${likeBtn(s, true)}<div id="fnFullBox"></div><div id="fnPvBox"></div>${s.cover ? `<button class="fn-ic" id="fnImg" aria-label="Guardar imagen en Fotos">${I.image}</button>` : ''}</div></div>
    <div class="fn-yt"><div class="k">Video</div><div id="fnVid"></div><div id="fnYt"></div></div>
    <button class="fn-lyb" id="fnLyBtn" aria-controls="fnLyr"><span>Letra</span>${I.chev}</button><div style="padding:0 16px" id="fnLyr"></div><div id="fnTags"></div><div id="fnRec"></div><div id="fnLinks"></div>`;
}
// La canción de la lista que se está viendo
function findSong(id){ const c = FN.song, rc = c && c.recs; return [...(c ? [c] : []), ...(rc ? [...rc.own || [], ...rc.like || []] : c ? [] : FN.artist ? FN.artist.songs : FN.items)].find(x => String(x.id) === id); }
function showSong(s){
  FN.artist = null; FN.song = s; if (!s.vid || s.vid === 'none' || s.redo) songVideo(s); // redo: estaba bloqueado, quizá por el Wi-Fi de ese momento
  $('#view').scrollTop = 0; drawOnline();
  if (s.cover) songImage(s);
  findPreview(s); songRecs(s); songGenre(s);
  if (!s.ly || s.ly === 'error') songLyrics(s);
}
// Guarda dónde estaba, para que el botón de arriba vuelva ahí
function goFrom(){
  const y = $('#view').scrollTop; FN.from = (FN.song || FN.artist) ? [...FN.from || [], {s: FN.song, a: FN.artist, y}].slice(-20) : []; if (!FN.from.length) FN.scroll = y;
}
async function copyText(txt){
  try { await navigator.clipboard.writeText(txt); return true; } catch {}
  const a = document.createElement('textarea'); a.value = txt; a.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(a); a.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch {} a.remove(); return ok;
}

document.addEventListener('click', async e => {
  const t = e.target;
  if (t.closest('#findOnline')) return openOnline(S.query.trim());
  if (S.tab !== 'online' || t.closest('[data-like], [data-play]')) return;
  if (t.closest('#fnHome')) { Object.assign(FN, {song: null, artist: null, from: []}); render(); return; }
  if (t.closest('#fnBack')) { // vuelve a la canción o al artista de antes
    const b = (FN.from || []).pop(); if (b && b.likes) { FN.song = FN.artist = null; S.tab = 'likes'; render(); $('#view').scrollTop = b.y; return; }
    FN.song = b && b.s || null; FN.artist = b && b.a || null; drawOnline(); $('#view').scrollTop = b ? b.y : FN.scroll || 0; return;
  }
  if (t.closest('#fnLyBtn')) { const s = FN.song; s.lyOpen = !s.lyOpen; drawOnline(); return; }
  if (t.closest('#fnRetry')) return findSongs();
  if (t.closest('#fnMore')) return moreSongs();
  if (t.closest('#fnLy')) return songLyrics(FN.song);
  if (t.closest('#fnImg')) return saveSongImage(FN.song);
  if (t.closest('#lkAdd')) return linkSheet();
  const ed = t.closest('[data-lkedit]'); if (ed) return linkSheet(ed.dataset.lkedit);
  const cp = t.closest('[data-copy]'); if (cp) return toast(await copyText(cp.dataset.copy) ? cp.dataset.ok : 'No se pudo copiar');
  const r = t.closest('[data-song]'); if (r) {
    const s = findSong(r.dataset.song); if (!s) return; goFrom(); showSong(s);
  }
});
addEventListener('offline', drawOnline);
addEventListener('online', drawOnline);
