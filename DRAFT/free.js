/* Música gratis: discos que sus artistas dejan descargar (licencia Creative Commons), de la colección "netlabels" de Internet Archive. No pide clave ni cuenta.
   Un toque baja el MP3 y lo deja en la Biblioteca con su nombre, artista y foto. Aquí no salen las canciones de YouTube ni de Deezer: esas no se pueden bajar. */
'use strict';

const FR = { q: '', tag: '', seq: 0, state: 'idle', albums: [], page: 0, more: false, busy: new Map(), a: new Audio(), on: '' }; // idle | loading | done | error
FR.a.preload = 'none';
const IA = 'https://archive.org/', FR_PAGE = 8;
const FR_TAGS = [['Latina', 'latin OR latino OR cumbia OR reggaeton OR salsa OR tropical'], ['Hip hop', '"hip hop" OR "hip-hop" OR rap OR beats'], ['Electrónica', 'electronic OR electronica OR house OR techno'],
  ['Rock', 'rock OR punk OR indie'], ['Pop', 'pop OR synthpop'], ['Tranquila', 'ambient OR chillout OR downtempo OR acoustic'], ['Reggae', 'reggae OR dub'], ['Jazz', 'jazz OR funk OR soul']];
const iaOne = x => String((Array.isArray(x) ? x[0] : x) || '').trim();
const iaPath = (id, name) => encodeURIComponent(id) + '/' + name.split('/').map(encodeURIComponent).join('/');
// Solo licencias Creative Commons: dejan copiar la canción para uso personal
const ccName = u => { let m; try { const x = new URL(u); m = /(^|\.)creativecommons\.org$/.test(x.hostname) && x.pathname.match(/^\/(?:licenses\/([a-z+-]+)|publicdomain\/)/); } catch {} return m ? m[1] ? 'CC ' + m[1].toUpperCase() : 'Dominio público' : ''; };
const iaSecs = v => { const p = String(v || '').split(':').map(Number); return p.some(isNaN) ? 0 : p.reduce((a, b) => a * 60 + b, 0); };

/* ---------- Buscar ---------- */
function iaQuery(q, tag){
  const words = q.replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(w => w && !/^(and|or|not|to)$/i.test(w)), t = FR_TAGS.find(x => x[0] === tag);
  return ['collection:netlabels', 'mediatype:audio', 'licenseurl:http*creativecommons*', t && `subject:(${t[1]})`, words.length && `(${words.join(' AND ')})`].filter(Boolean).join(' AND ') + ' AND NOT access-restricted-item:true';
}
async function iaAlbums(q, tag, page){
  const p = new URLSearchParams({q: iaQuery(q, tag), rows: FR_PAGE, page, output: 'json'}); for (const f of ['identifier', 'title', 'creator', 'licenseurl', 'year']) p.append('fl[]', f); p.append('sort[]', 'downloads desc');
  const r = (await getJSON(IA + 'advancedsearch.php?' + p)).response; if (!r || !Array.isArray(r.docs)) throw new Error('respuesta rara');
  return {more: r.numFound > page * FR_PAGE, albums: r.docs.filter(d => d.identifier && ccName(iaOne(d.licenseurl))).map(d => ({id: String(d.identifier), title: iaOne(d.title).replace(/\s*\[[^\]]*\d[^\]]*\]\s*/g, ' ').trim() || iaOne(d.title) || String(d.identifier), artist: iaOne(d.creator), year: iaOne(d.year), lic: ccName(iaOne(d.licenseurl)), page: IA + 'details/' + encodeURIComponent(d.identifier), thumb: IA + 'services/img/' + encodeURIComponent(d.identifier)}))};
}
// Canciones de un disco. Cada una suele venir en varias calidades: queda la mejor que no pese de más
function iaSongs(al, m){
  const by = new Map(), rank = f => /vbr/i.test(f.format) ? 4 : /320|256|192/.test(f.format) ? 3 : /^mp3$|128/i.test(f.format) ? 2 : 1;
  for (const f of m.files || []) {
    if (!/mp3/i.test(f.format || '') || !/\.mp3$/i.test(f.name || '') || f.private === 'true') continue;
    const k = (f.source === 'derivative' && f.original || f.name).replace(/(_vbr|_64kb|_128kb)?\.[a-z0-9]+$/i, '').toLowerCase(), old = by.get(k);
    if (!old || rank(f) > rank(old)) by.set(k, {...old, ...f}); else by.set(k, {...f, ...old});
  }
  const src = new Map((m.files || []).map(f => [f.name, f])); // el MP3 hecho por el sitio a veces no trae el título: está en el archivo original
  for (const [k, f] of by) { const o = f.original && src.get(f.original); if (o) by.set(k, {...Object.fromEntries(['title', 'artist', 'creator', 'track', 'length'].filter(p => o[p]).map(p => [p, o[p]])), ...f}); }
  const num = f => parseInt(f.track, 10) || 999;
  return [...by.values()].sort((a, b) => num(a) - num(b) || coll.compare(a.name, b.name)).map(f => ({key: al.id + '/' + f.name, file: f.name, title: iaOne(f.title) || titleFromName(f.name.split('/').pop()), artist: iaOne(f.artist || f.creator) || al.artist, duration: iaSecs(f.length), size: +f.size || 0, al}));
}
// La portada del disco. La miniatura del sitio sirve si no hay otra
function iaCover(m){
  const l = (m.files || []).filter(f => /\.(jpe?g|png)$/i.test(f.name || '') && f.private !== 'true' && (+f.size || 0) < 8e6 && !/_thumb\./i.test(f.name) && !/spectrogram/i.test(f.name + f.format) && !/\.(mp3|flac|wav|ogg|aiff?)$/i.test(f.original || '')); // el sitio también guarda dibujos del sonido
  const n = f => (/cover|front|folder|portada|caratula/i.test(f.name) ? 2 : 0) - (/back|inlay|tray|label|contra/i.test(f.name) ? 3 : 0) + (f.source === 'original' ? 1 : 0);
  return [...l.sort((a, b) => n(b) - n(a)).slice(0, 1).map(f => f.name), ...(m.files || []).some(f => f.name === '__ia_thumb.jpg') ? ['__ia_thumb.jpg'] : []];
}
async function freeSearch(more){
  clearTimeout(FR.wait); FR.wait = 0; const q = FR.q.trim(), seq = ++FR.seq;
  if (!q && !FR.tag) { FR.state = 'idle'; FR.albums = []; return drawFree(); }
  if (!more) { FR.albums = []; FR.page = 0; FR.more = false; }
  FR.state = 'loading'; drawFree();
  try {
    const r = await iaAlbums(q, FR.tag, FR.page + 1); if (seq !== FR.seq) return;
    const full = (await Promise.all(r.albums.map(async al => { try { const m = await getJSON(IA + 'metadata/' + encodeURIComponent(al.id)); al.songs = iaSongs(al, m); al.covers = iaCover(m); return al; } catch (e) { console.warn('disco', al.id, e); al.bad = true; return al; } })));
    if (seq !== FR.seq) return;
    if (full.length && full.every(a => a.bad)) throw new Error('discos sin respuesta');
    const had = new Set(FR.albums.map(a => a.id)), w = nn(q).split(' ').filter(x => x.length > 2);
    for (const a of full) if (!a.bad && a.songs.length && !had.has(a.id)) { // primero las que coinciden con lo buscado
      const hit = s => w.length && w.every(x => nn(s.title + ' ' + s.artist).includes(x)); a.songs = [...a.songs.filter(hit), ...a.songs.filter(s => !hit(s))]; FR.albums.push(a);
    }
    FR.page++; FR.more = r.more; FR.state = 'done';
  } catch (e) { console.warn('música gratis', e); if (seq !== FR.seq) return; FR.state = 'error'; }
  drawFree();
}

/* ---------- Bajar ---------- */
const freeTrack = s => S.tracks.find(t => t.free && t.free.key === s.key);
async function iaFile(id, name, type, step){
  let err; for (const dir of ['cors/', 'download/']) { // "cors" es la ruta del sitio para páginas web
    const c = new AbortController(); let to; const alive = () => { clearTimeout(to); to = setTimeout(() => c.abort(), 30000); }; alive(); // se corta si pasan 30 s sin avanzar
    try {
      const r = await fetch(IA + dir + iaPath(id, name), {credentials: 'omit', signal: c.signal}); if (!r.ok) throw new Error('HTTP ' + r.status);
      if (/^(text\/html|application\/json)/.test(r.headers.get('content-type') || '')) throw new Error('no es el archivo');
      const total = +r.headers.get('content-length') || 0, parts = []; let n = 0;
      if (r.body && r.body.getReader) { const rd = r.body.getReader(); for (;;) { const {done, value} = await rd.read(); if (done) break; parts.push(value); n += value.length; alive(); if (step) step(n, total); } } else { const b = await r.blob(); parts.push(b); n = b.size; }
      if (!n || (total && n < total && !r.headers.get('content-encoding'))) throw new Error('llegó incompleto');
      return new File(parts, name.split('/').pop(), {type});
    } catch (e) { err = e; console.warn(dir, name, e); } finally { clearTimeout(to); }
  }
  throw err;
}
async function freeCover(al){
  for (const n of al.covers || []) try { return await iaFile(al.id, n, /png$/i.test(n) ? 'image/png' : 'image/jpeg'); } catch {}
  return null;
}
async function freeGet(s){
  if (FR.busy.has(s.key) || freeTrack(s)) return;
  if (!navigator.onLine) return toast('Necesitas internet para descargarla');
  FR.busy.set(s.key, 0); drawFreeBtn(s); let f, img;
  try {
    [f, img] = await Promise.all([iaFile(s.al.id, s.file, 'audio/mpeg', (n, t) => { const p = Math.min(99, Math.floor(n / (t || s.size || n * 2) * 100)); if (p !== FR.busy.get(s.key)) { FR.busy.set(s.key, p); drawFreeBtn(s); } }), freeCover(s.al)]);
    // importFiles usa una sola barra: las descargas se guardan de una en una
    const job = FR.saving = (FR.saving || Promise.resolve()).catch(() => {}).then(() => freeSave(s, f, img)); await job;
  } catch (e) {
    console.warn('descargar', e); FR.busy.delete(s.key); drawFreeBtn(s);
    return sheet(`<h4>No se pudo descargar</h4><div class="sub">${esc(s.title)}</div><div class="note">Revisa tu internet e inténtalo otra vez. También puedes bajarla desde su página y añadirla con «Añadir canciones» en Biblioteca.</div><a class="opt" href="${esc(s.al.page)}" target="_blank" rel="noopener noreferrer">${I.music}Abrir su página</a><div class="bar"><button class="btn" id="frNo">Cerrar</button></div>`, el => { el.querySelector('#frNo').onclick = closeSheet; });
  }
  FR.busy.delete(s.key); drawFreeBtn(s);
}
async function freeSave(s, f, img){
  const before = new Set(S.tracks.map(t => t.id)), fp = await fingerprint(f).catch(() => '');
  await importFiles([f], {as: {title: s.title, artist: s.artist, album: s.al.title, cover: img}});
  const t = S.tracks.find(t => !before.has(t.id) && (!fp || t.fp === fp)) || S.tracks.find(t => fp && t.fp === fp); if (!t) { toast('No se pudo guardar'); return; }
  t.free = {key: s.key, lic: s.al.lic, page: s.al.page}; await DB.put('tracks', t);
  toast(before.has(t.id) ? 'Ya estaba en tu biblioteca' : 'Descargada. Ya suena sin internet');
}

/* ---------- Oírla antes ---------- */
function freeStop(){ const k = FR.on; FR.on = ''; FR.a.pause(); if (k) drawFreePlay(); }
async function freePlay(s){
  const t = freeTrack(s); if (t) { freeStop(); return playTrack(t.id, [t.id]); }
  if (FR.on === s.key) return freeStop();
  audio.pause(); stopPreview(); FR.on = s.key; FR.a.src = IA + 'download/' + iaPath(s.al.id, s.file); drawFreePlay();
  try { await FR.a.play(); } catch (e) { if (FR.on === s.key && e.name !== 'AbortError') { freeStop(); toast('No se pudo escuchar. Inténtalo otra vez'); } }
}
FR.a.addEventListener('ended', freeStop);
audio.addEventListener('play', () => { if (FR.on) freeStop(); });

/* ---------- Pantalla ---------- */
const FR_DOWN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/></svg>';
const freeById = k => { for (const a of FR.albums) for (const s of a.songs) if (s.key === k) return s; };
const freeBtn = s => { const p = FR.busy.get(s.key), ok = freeTrack(s); return `<button class="fr-get${ok ? ' ok' : ''}" data-frget="${esc(s.key)}"${ok || p != null ? ' disabled' : ''} aria-label="${ok ? 'En tu biblioteca' : 'Descargar ' + esc(s.title)}">${ok ? I.check : p != null ? p + '%' : FR_DOWN}</button>`; };
function drawFreeBtn(s){ document.querySelectorAll('[data-frget]').forEach(b => { if (b.dataset.frget === s.key) b.outerHTML = freeBtn(s); }); }
const freeArt = s => `<button class="art-play" data-frplay="${esc(s.key)}" aria-label="${FR.on === s.key ? 'Parar' : 'Escuchar'} ${esc(s.title)}">${bgArt(s.al.thumb)}<i>${FR.on === s.key ? I.pause : I.play}</i></button>`;
function drawFreePlay(){ document.querySelectorAll('[data-frplay]').forEach(b => { const s = freeById(b.dataset.frplay); if (s) b.outerHTML = freeArt(s); }); }
const freeEntry = () => `<button class="opt fr-go" id="frOpen">${FR_DOWN}<span>Música gratis para descargar<small>De artistas que la regalan. Un toque y queda en tu biblioteca</small></span></button>`;
function openFree(q){ S.tab = 'free'; S.query = ''; S.selectMode = false; S.selected.clear(); if (q != null && q.trim() && q.trim() !== FR.q.trim()) { FR.q = q; FR.tag = ''; render(); freeSearch(); } else render(); $('#view').scrollTop = 0; }
function renderFree(){
  $('#viewTitle').textContent = 'Música gratis'; $('#topActions').innerHTML = '';
  $('#view').innerHTML = `<button class="back" id="frBack">${I.back}Buscar</button>
    <form class="search" id="frForm" action="#">${I.search}<input id="frQ" type="search" enterkeyhint="search" autocomplete="off" placeholder="Artista, disco o estilo" value="${esc(FR.q)}">${clearX}</form>
    <div class="chips" id="frTags"></div><div id="frRes"></div>`;
  $('#frForm').onsubmit = e => { e.preventDefault(); $('#frQ').blur(); FR.q = $('#frQ').value; freeSearch(); };
  $('#frQ').oninput = e => { FR.q = e.target.value; clearTimeout(FR.wait); FR.wait = setTimeout(freeSearch, 700); };
  drawFree();
}
function albumHTML(a){
  const l = a.open ? a.songs : a.songs.slice(0, 4), n = a.songs.length;
  return `<div class="fr-al"><div class="fr-h"><b>${esc(a.title)}</b><a href="${esc(a.page)}" target="_blank" rel="noopener noreferrer">${esc([a.artist, a.year, a.lic].filter(Boolean).join(' · '))}</a></div><ul class="list">${l.map(s => `<li class="track">${freeArt(s)}<div class="meta"><div class="txt"><div class="t">${esc(s.title)}</div><div class="a">${esc((s.artist || 'Artista desconocido') + (s.size > 2e7 ? ' · ' + Math.round(s.size / 1e6) + ' MB' : ''))}</div></div><span class="dur">${s.duration ? fmt(s.duration) : ''}</span>${freeBtn(s)}</div></li>`).join('')}</ul>${n > l.length ? `<button class="fr-all" data-frall="${esc(a.id)}">Ver las ${n} canciones</button>` : ''}</div>`;
}
function drawFree(){
  const el = $('#frRes'); if (S.tab !== 'free' || !el) return;
  $('#frTags').innerHTML = FR_TAGS.map(([n]) => `<button class="chip${n === FR.tag ? ' on' : ''}" data-frtag="${esc(n)}">${esc(n)}</button>`).join('');
  const msg = (h, p, b = '') => `<div class="empty" style="padding:36px 30px 20px"><h2>${h}</h2>${p}${b}</div>`, wait = FR.state === 'loading', bad = FR.state === 'error';
  if (!navigator.onLine) { el.innerHTML = msg('Sin internet', 'Lo que ya descargaste suena desde tu biblioteca.'); return; }
  el.innerHTML = FR.albums.map(albumHTML).join('')
    + (wait ? '<div class="empty" style="padding:28px">Buscando…</div>' : bad ? msg('No se pudo buscar', 'Internet Archive no respondió.', '<br><button id="frRetry">Reintentar</button>')
    : FR.state === 'idle' ? msg('Música que puedes descargar', 'Son discos de artistas independientes que permiten bajarlos gratis. Los éxitos de YouTube y Deezer no están aquí.')
    : !FR.albums.length && !FR.more ? msg('Sin resultados', 'Aquí casi todo es de artistas independientes. Prueba con un estilo de arriba.')
    : FR.more ? '<div class="fn-more"><button id="frMore">Ver más discos</button></div>' : '');
}
document.addEventListener('click', e => {
  const q = s => e.target.closest(s);
  if (q('#frOpen')) return openFree(FN.state === 'idle' ? null : FN.q);
  if (S.tab !== 'free') return;
  if (q('#frBack')) { freeStop(); S.tab = 'online'; render(); $('#view').scrollTop = 0; return; }
  if (q('#frRetry') || q('#frMore')) return freeSearch(FR.page > 0);
  const t = q('[data-frtag]'); if (t) { FR.tag = FR.tag === t.dataset.frtag ? '' : t.dataset.frtag; return freeSearch(); }
  const a = q('[data-frall]'); if (a) { const x = FR.albums.find(y => y.id === a.dataset.frall); if (x) { x.open = true; drawFree(); } return; }
  const g = q('[data-frget]'), p = q('[data-frplay]'), s = (g || p) && freeById(g ? g.dataset.frget : p.dataset.frplay); if (s) g ? freeGet(s) : freePlay(s);
});
document.querySelector('.tabbar').addEventListener('click', () => { if (S.tab !== 'free') freeStop(); });
addEventListener('online', drawFree); addEventListener('offline', drawFree);
