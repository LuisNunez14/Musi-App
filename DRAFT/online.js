/* Buscar en internet: música que sus autores comparten gratis (Audius e Internet Archive).
   Se escucha en línea sin guardarla; si el autor permite descargarla, se puede guardar en la biblioteca. */
'use strict';

const ON = {
  q: '', seq: 0, timer: null, state: 'idle', // idle | loading | done | error
  songs: [], albums: [], album: null, albumState: '', failed: [], tracks: new Map(), saving: new Map(),
};
const AUDIUS = 'https://api.audius.co/v1', APPQ = 'app_name=reproductor-web', IA = 'https://archive.org';

async function getJSON(url){
  const c = new AbortController(), to = setTimeout(() => c.abort(), 15000);
  try { const r = await fetch(url, {signal: c.signal}); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); }
  finally { clearTimeout(to); }
}
const httpsURL = u => /^https:\/\/[^'"()\\\s]+$/.test(u || '') ? u : null;
const onTrack = t => { const o = Object.assign({online: true, album: '', added: 0, size: 0, cover: null}, t); ON.tracks.set(o.id, o); return o; };
const savedFrom = id => S.tracks.find(t => t.srcId === id);

/* ---------- Fuentes ---------- */
async function searchAudius(q){
  const j = await getJSON(`${AUDIUS}/tracks/search?query=${encodeURIComponent(q)}&${APPQ}`);
  return (j.data || []).filter(t => t.is_streamable !== false && !t.is_stream_gated && !t.is_delete && !(t.access && t.access.stream === false)).map(t => {
    const id = encodeURIComponent(t.id);
    return onTrack({
      id: 'audius:' + t.id, title: t.title || 'Sin título', artist: (t.user && t.user.name) || 'Artista desconocido', duration: t.duration || 0,
      coverUrl: httpsURL(t.artwork && (t.artwork['480x480'] || t.artwork['150x150'])),
      url: `${AUDIUS}/tracks/${id}/stream?${APPQ}`,
      saveUrls: t.is_downloadable && !t.is_download_gated && !(t.access && t.access.download === false) ? [`${AUDIUS}/tracks/${id}/download?${APPQ}`] : null,
      page: t.permalink ? 'https://audius.co' + t.permalink : '', from: 'Audius',
    });
  });
}
async function searchArchive(q){
  // Solo discos con licencia abierta declarada o de sellos "netlabels", sin audiolibros ni podcasts
  const words = q.replace(/[^\p{L}\p{N}\s]/gu, ' ').trim().split(/\s+/).filter(Boolean).map(w => `"${w}"`).join(' AND ');
  if (!words) return [];
  const query = `(title:(${words}) OR creator:(${words})) AND mediatype:audio AND (collection:netlabels OR licenseurl:http*) AND NOT collection:librivoxaudio AND NOT collection:podcasts`;
  const j = await getJSON(`${IA}/advancedsearch.php?q=${encodeURIComponent(query)}&fl[]=identifier&fl[]=title&fl[]=creator&fl[]=year&sort[]=${encodeURIComponent('downloads desc')}&rows=20&page=1&output=json`);
  return ((j.response && j.response.docs) || []).map(d => ({
    id: d.identifier, title: String(d.title || d.identifier), artist: [].concat(d.creator || 'Internet Archive').join(', '), year: d.year || '',
    coverUrl: `${IA}/services/img/${encodeURIComponent(d.identifier)}`,
  }));
}
const secs = l => { const p = String(l || '').split(':').map(Number); return p.some(isNaN) ? 0 : p.reduce((a, b) => a * 60 + b, 0); };
const lowQ = f => /_\d+kb\.mp3$/i.test(f.name) ? 1 : 0;
async function archiveSongs(al){
  const j = await getJSON(`${IA}/metadata/${encodeURIComponent(al.id)}`);
  const seen = new Set(), out = [];
  const files = (j.files || []).filter(f => /\.mp3$/i.test(f.name) && f.private !== 'true')
    .sort((a, b) => coll.compare(a.track || '', b.track || '') || lowQ(a) - lowQ(b) || coll.compare(a.name, b.name)); // primero la versión de mejor calidad
  for (const f of files) {
    const key = f.name.replace(/(_\d+kb|_vbr)?\.mp3$/i, '').toLowerCase(); if (seen.has(key)) continue; seen.add(key);
    const path = encodeURIComponent(al.id) + '/' + f.name.split('/').map(encodeURIComponent).join('/');
    out.push(onTrack({
      id: 'ia:' + al.id + '/' + f.name, title: f.title || titleFromName(f.name.split('/').pop()), artist: f.artist || f.creator || al.artist, album: al.title,
      duration: secs(f.length), coverUrl: al.coverUrl, url: `${IA}/download/${path}`,
      saveUrls: [`${IA}/download/${path}`, `${IA}/cors/${path}`], page: `${IA}/details/${encodeURIComponent(al.id)}`, from: 'Internet Archive',
    }));
  }
  return out;
}

/* ---------- Búsqueda ---------- */
async function onlineSearch(q){
  clearTimeout(ON.timer);
  ON.q = q; q = q.trim();
  const seq = ++ON.seq;
  ON.songs = []; ON.albums = []; ON.failed = []; ON.album = null;
  // Olvidar resultados viejos, menos los que están en la cola
  for (const id of ON.tracks.keys()) if (!S.queue.includes(id) && !S.contextIds.includes(id) && id !== currentId && !ON.saving.has(id)) ON.tracks.delete(id);
  if (q.length < 2) { ON.state = 'idle'; return drawOnline(); }
  if (!navigator.onLine) return drawOnline();
  ON.state = 'loading'; drawOnline();
  const run = (name, p, put) => p.then(r => { if (seq === ON.seq) { put(r); drawOnline(); } }, e => { console.warn(name, e); if (seq === ON.seq) ON.failed.push(name); });
  await Promise.all([run('Audius', searchAudius(q), r => ON.songs = r), run('Internet Archive', searchArchive(q), r => ON.albums = r)]);
  if (seq !== ON.seq) return;
  ON.state = ON.failed.length === 2 ? 'error' : 'done'; drawOnline();
}
async function openAlbum(id){
  const al = ON.albums.find(a => a.id === id); if (!al) return;
  ON.album = al; $('#view').scrollTop = 0;
  if (al.songs) return drawOnline();
  ON.albumState = 'loading'; drawOnline();
  try { al.songs = await archiveSongs(al); if (ON.album === al) ON.albumState = ''; } catch (e) { console.warn(e); if (ON.album === al) ON.albumState = 'error'; }
  if (ON.album === al) drawOnline();
}

/* ---------- Pantalla ---------- */
function openOnline(q){ S.tab = 'online'; S.query = ''; S.openFolder = null; S.selectMode = false; S.selected.clear(); ON.album = null; if (q != null) ON.q = q; render(); $('#view').scrollTop = 0; if (q) onlineSearch(q); else setTimeout(() => $('#onQ') && $('#onQ').focus(), 50); }
function renderOnline(){
  $('#viewTitle').textContent = 'En internet';
  $('#view').innerHTML = `<button class="back" id="onBack">${I.back}<span></span></button>
    <form class="search" id="onForm" action="#">${I.search}<input id="onQ" type="search" enterkeyhint="search" autocomplete="off" placeholder="Buscar música en internet" value="${esc(ON.q)}"></form>
    <div id="onRes"></div>`;
  $('#onForm').onsubmit = e => { e.preventDefault(); $('#onQ').blur(); onlineSearch($('#onQ').value); };
  $('#onQ').oninput = e => { const v = e.target.value; ON.q = v; clearTimeout(ON.timer); ON.timer = setTimeout(() => onlineSearch(v), 600); };
  drawOnline();
}
function onRow(t){
  const busy = ON.saving.has(t.id), tag = savedFrom(t.id) ? ' · ✓ En tu biblioteca' : busy ? ` · <span data-onprog="${esc(t.id)}">Guardando…</span>` : t.saveUrls ? '' : ' · solo en línea';
  return `<li class="track${t.id === currentId ? ' playing' : ''}" data-id="${esc(t.id)}">${artHTML(t)}
    <div class="meta"><div class="txt"><div class="t">${esc(t.title)}</div><div class="a">${esc(t.artist)}${tag}</div></div>
    <span class="dur">${t.duration ? fmt(t.duration) : ''}</span><button class="more" data-more="${esc(t.id)}" aria-label="Opciones">${I.more}</button></div></li>`;
}
function drawOnline(){
  const el = $('#onRes'); if (S.tab !== 'online' || !el) return;
  $('#onBack span').textContent = ON.album ? 'Resultados' : 'Biblioteca';
  $('#onForm').classList.toggle('hidden', !!ON.album);
  const msg = (h, p, btn = '') => `<div class="empty"><h2>${h}</h2>${p}${btn}</div>`;
  const retry = '<br><button id="onRetry">Reintentar</button>';
  if (!navigator.onLine) { el.innerHTML = msg('Sin internet', 'Este buscador necesita conexión. La música de tu biblioteca sigue sonando sin internet.'); return; }
  if (ON.album) {
    const al = ON.album;
    el.innerHTML = `<div class="pl-head">${artHTML(al)}<h2>${esc(al.title)}</h2><div class="c">${esc(al.artist)}${al.year ? ' · ' + esc(al.year) : ''}</div></div>` +
      (al.songs ? (al.songs.length ? `<ul class="list">${al.songs.map(onRow).join('')}</ul>` : msg('Sin canciones', 'Este disco no tiene archivos MP3.'))
        : ON.albumState === 'error' ? msg('No se pudo abrir', 'Internet Archive no respondió.', retry) : '<div class="empty">Cargando…</div>');
    return;
  }
  const q = ON.q.trim();
  const yt = q ? `<div class="note" style="text-align:center;margin:18px 16px">¿No está la que buscas? Las canciones de artistas famosos casi nunca están aquí.<br><a href="https://www.youtube.com/results?search_query=${encodeURIComponent(q)}" target="_blank" rel="noopener" style="color:var(--accent);font-weight:600">Buscarla en YouTube</a></div>` : '';
  if (ON.state === 'idle') { el.innerHTML = msg('Música gratis en internet', 'Busca por canción, artista o género. Son canciones que sus autores comparten gratis: tócalas para escucharlas y, si el autor lo permite, guárdalas con ⋯.'); return; }
  if (ON.state === 'error') { el.innerHTML = msg('No se pudo buscar', 'Revisa tu internet e inténtalo de nuevo.', retry); return; }
  let h = '';
  if (ON.songs.length) h += `<div class="sec-h"><span>Canciones</span><span class="cnt">Audius</span></div><ul class="list">${ON.songs.map(onRow).join('')}</ul>`;
  if (ON.albums.length) h += `<div class="sec-h"><span>Discos</span><span class="cnt">Internet Archive</span></div><ul class="list">${ON.albums.map(a => `<li class="track" data-onalbum="${esc(a.id)}">${artHTML(a)}<div class="meta"><div class="txt"><div class="t">${esc(a.title)}</div><div class="a">${esc(a.artist)}${a.year ? ' · ' + esc(a.year) : ''}</div></div><span class="chev">${I.chev}</span></div></li>`).join('')}</ul>`;
  if (ON.state === 'loading') h += '<div class="empty" style="padding:30px">Buscando…</div>';
  else { if (!h) h = msg('Sin resultados', 'Prueba con menos palabras.'); if (ON.failed.length) h += `<div class="note" style="text-align:center">${ON.failed.join(' y ')} no respondió.</div>`; h += yt; }
  el.innerHTML = h;
}

/* ---------- Guardar en la biblioteca ---------- */
async function fetchBlob(url, onPct){
  const r = await fetch(url); if (!r.ok) throw new Error('HTTP ' + r.status);
  const total = +r.headers.get('content-length') || 0, type = (r.headers.get('content-type') || '').split(';')[0];
  if (/^(text|application\/json)/.test(type)) throw new Error('No es audio');
  if (!r.body || !r.body.getReader) return r.blob();
  const rd = r.body.getReader(), parts = []; let got = 0;
  for (;;) { const {done, value} = await rd.read(); if (done) break; parts.push(value); got += value.length; if (total) onPct(Math.min(99, Math.floor(got / total * 100))); }
  if (!got) throw new Error('Archivo vacío');
  return new Blob(parts, {type: /^(audio|video)\//.test(type) ? type : 'audio/mpeg'});
}
function saveOnline(id){
  const have = savedFrom(id); if (have) { toast('Ya la tienes en tu biblioteca'); return Promise.resolve(have.id); }
  if (ON.saving.has(id)) return ON.saving.get(id);
  const o = ON.tracks.get(id); if (!o) return Promise.resolve(null);
  if (!o.saveUrls) { toast('El autor solo permite escucharla en línea'); return Promise.resolve(null); }
  const p = (async () => {
    window.__importing = true;
    try {
      let blob = null, err;
      const pct = n => document.querySelectorAll(`[data-onprog="${CSS.escape(id)}"]`).forEach(e => e.textContent = `Guardando ${n}%`);
      for (const u of o.saveUrls) try { blob = await fetchBlob(u, pct); break; } catch (e) { err = e; }
      if (!blob) throw err;
      const fp = await fingerprint(blob), dup = S.tracks.find(t => t.fp === fp);
      if (dup) { dup.srcId = id; await DB.put('tracks', dup); toast('Ya la tenías en tu biblioteca'); return dup.id; }
      let cover = null;
      if (o.coverUrl) try { const c = await fetchBlob(o.coverUrl, () => {}); cover = await shrinkCover(new Blob([c], {type: 'image/jpeg'})); } catch {}
      if (!cover) { const tg = await readTags(blob); if (tg.cover) cover = await shrinkCover(tg.cover); }
      const t = {id: uid(), title: o.title, origTitle: o.title, artist: o.artist, album: o.album, cover, fp, duration: o.duration, added: Date.now(), size: blob.size, folderId: null, srcId: id, srcPage: o.page};
      await saveAudio(t.id, blob); await DB.put('tracks', t); S.tracks.push(t);
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
      toast('Guardada: ya suena sin internet');
      return t.id;
    } catch (e) {
      console.warn('guardar', e);
      if (e && e.name === 'QuotaExceededError') toast('No hay espacio en el teléfono');
      else sheet(`<h4>No se pudo guardar</h4><div class="sub">${esc(o.title)}</div><div class="note" style="text-align:center">Puedes descargarla desde su página y luego subirla con +.</div>
        <div class="bar"><button class="btn" id="onNo">Cerrar</button><a class="btn accent" style="flex:1;text-decoration:none" href="${esc(o.page)}" target="_blank" rel="noopener">Abrir su página</a></div>`, s => s.querySelector('#onNo').onclick = closeSheet);
      return null;
    } finally { ON.saving.delete(id); window.__importing = ON.saving.size > 0; if (S.tab === 'online') drawOnline(); else render(); }
  })();
  ON.saving.set(id, p); drawOnline();
  return p;
}
function onlineMenu(id){
  const t = ON.tracks.get(id); if (!t) return;
  const have = savedFrom(id);
  sheet(`<h4>${esc(t.title)}</h4><div class="sub">${esc(t.artist)} · ${esc(t.from)}</div>
    <button class="opt" data-a="play">${I.play}Escuchar</button>
    <button class="opt" data-a="next">${I.queueNext}Reproducir a continuación</button>
    ${have ? '' : t.saveUrls ? `<button class="opt" data-a="save">${I.plus}Guardar en mi biblioteca</button>` : ''}
    ${have || t.saveUrls ? `<button class="opt" data-a="pl">${I.list}Añadir a playlist</button>` : '<div class="note" style="text-align:center">El autor solo permite escucharla en línea.</div>'}
    ${t.page ? `<a class="opt" style="color:inherit;text-decoration:none" href="${esc(t.page)}" target="_blank" rel="noopener">${I.chev}Ver su página</a>` : ''}`, s => {
    s.onclick = e => {
      const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return; closeSheet();
      if (a === 'play') playTrack(id, onlineIds(id));
      if (a === 'next') { if (!S.queue.length) return playTrack(id, [id]); S.queue.splice(S.qi + 1, 0, id); prepareNext(); toast('Sonará a continuación'); }
      if (a === 'save') saveOnline(id);
      if (a === 'pl') addToPlaylistMenu([id]);
    };
  });
}
function onlineIds(id){ const l = ((ON.album && ON.album.songs) || ON.songs).map(t => t.id); return l.includes(id) ? l : [id]; }

document.addEventListener('click', e => {
  const t = e.target;
  if (t.closest('#openOnline')) return openOnline();
  if (t.closest('#findOnline')) return openOnline(S.query.trim());
  if (S.tab !== 'online') return;
  if (t.closest('#onBack')) { if (ON.album) { ON.album = null; return drawOnline(); } S.tab = 'library'; return render(); }
  if (t.closest('#onRetry')) return ON.album ? openAlbum(ON.album.id) : onlineSearch(ON.q);
  const al = t.closest('[data-onalbum]'); if (al) return openAlbum(al.dataset.onalbum);
});
addEventListener('offline', drawOnline);
addEventListener('online', () => { if (S.tab === 'online' && ON.q.trim() && !ON.songs.length && !ON.albums.length) onlineSearch(ON.q); else drawOnline(); });
// Si una canción en línea falla (sin señal, borrada…), avisar
audio.addEventListener('error', () => {
  const t = byId(currentId); if (!t || !t.online) return;
  toast(navigator.onLine ? 'No se pudo reproducir esta canción' : 'Sin internet: esta canción solo suena en línea');
});
