/* Mi Música — reproductor offline (PWA). Todo se guarda en el teléfono (IndexedDB). */
'use strict';

/* ---------- Iconos SVG ---------- */
const I = {
  library:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4v16M9 4v16"/><path d="m14 4.6 5.6 14.9"/></svg>',
  music:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M9 18.5a3 3 0 1 1-2-2.83V5.5l12-2.5v13a3 3 0 1 1-2-2.83V7.3l-8 1.7v9.5z"/></svg>',
  list:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h10M4 18h7"/><circle cx="18" cy="17" r="2.5" fill="currentColor" stroke="none"/><path d="M20.5 17V10"/></svg>',
  gear:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  play:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5z"/></svg>',
  pause:'<svg viewBox="0 0 24 24" fill="currentColor"><rect x="5.5" y="4" width="4.5" height="16" rx="1.2"/><rect x="14" y="4" width="4.5" height="16" rx="1.2"/></svg>',
  next:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 6.2v11.6a.8.8 0 0 0 1.2.7L13 12.7a.8.8 0 0 0 0-1.4L4.2 5.5a.8.8 0 0 0-1.2.7zm10 0v11.6a.8.8 0 0 0 1.2.7l8.8-5.8a.8.8 0 0 0 0-1.4l-8.8-5.8a.8.8 0 0 0-1.2.7z"/></svg>',
  prev:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M21 6.2v11.6a.8.8 0 0 1-1.2.7L11 12.7a.8.8 0 0 1 0-1.4l8.8-5.8a.8.8 0 0 1 1.2.7zm-10 0v11.6a.8.8 0 0 1-1.2.7L1 12.7a.8.8 0 0 1 0-1.4l8.8-5.8a.8.8 0 0 1 1.2.7z"/></svg>',
  shuffle:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/></svg>',
  repeat:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/></svg>',
  repeat1:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/><path d="M11 10h1v4" stroke-width="2"/></svg>',
  more:'<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
  plus:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  search:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  trash:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
  edit:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
  queue:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h12M4 12h12M4 18h8M18 15l4 3-4 3z"/></svg>',
  queueNext:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h8M15 10l5 4-5 4z"/></svg>',
  back:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>',
  upload:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/></svg>',
  folder:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 6.5A2.5 2.5 0 0 1 5.5 4h4.1a2 2 0 0 1 1.5.7L12.5 6.3h6A2.5 2.5 0 0 1 21 8.8v8.7a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z"/></svg>',
  refresh:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.6-6.4L21 8"/><path d="M21 3v5h-5"/></svg>',
  check:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5 9-10"/></svg>',
  chev:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg>',
  phone:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="2" y="4" width="13" height="10" rx="1.5"/><path d="M5 18h7"/><rect x="16" y="8" width="6" height="12" rx="1.5"/></svg>',
  clock:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/></svg>',
  sec30:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="1.8"/><text x="12" y="15.4" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor" font-family="-apple-system,system-ui,sans-serif">30</text></svg>',
  gauge:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4.5 18.5a9 9 0 1 1 15 0M12 14l4-5"/><circle cx="12" cy="14" r="1.3"/></svg>',
  image:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/></svg>',
};
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = t => { if (!isFinite(t) || t < 0) t = 0; t = Math.floor(t); return Math.floor(t/60) + ':' + String(t%60).padStart(2,'0'); };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,8);

/* ---------- Base de datos (IndexedDB) ---------- */
const DB = {
  db:null,
  open(){
    return new Promise((res, rej) => {
      const r = indexedDB.open('mimusica', 3);
      r.onupgradeneeded = () => {
        const d = r.result;
        for (const n of ['tracks','audio','playlists','folders','kv'])
          if (!d.objectStoreNames.contains(n)) d.createObjectStore(n, {keyPath:'id'});
      };
      r.onsuccess = () => { this.db = r.result; res(); };
      r.onerror = () => rej(r.error);
    });
  },
  tx(store, mode, fn){
    return new Promise((res, rej) => {
      const t = this.db.transaction(store, mode);
      const s = t.objectStore(store);
      const out = fn(s);
      t.oncomplete = () => res(out && 'result' in out ? out.result : undefined);
      t.onerror = () => rej(t.error);
      t.onabort = () => rej(t.error);
    });
  },
  all(store){ return this.tx(store, 'readonly', s => s.getAll()); },
  async get(store, id){
    const rec = await this.tx(store, 'readonly', s => s.get(id));
    // Canciones guardadas en pedazos: se unen (los pedazos están en disco, no en memoria)
    if (store === 'audio' && rec && rec.parts) {
      const parts = [];
      for (let i = 0; i < rec.parts; i++) parts.push((await this.tx('audio', 'readonly', s => s.get(id + '#' + i))).blob);
      return {id, blob: new Blob(parts, {type: rec.type || ''})};
    }
    return rec;
  },
  put(store, v){ return this.tx(store, 'readwrite', s => s.put(v)); },
  async del(store, id){
    if (store === 'audio') { const rec = await this.tx('audio', 'readonly', s => s.get(id)).catch(() => null); if (rec && rec.parts) for (let i = 0; i < rec.parts; i++) await this.tx('audio', 'readwrite', s => s.delete(id + '#' + i)); }
    return this.tx(store, 'readwrite', s => s.delete(id));
  },
};
// Guardar una canción. Primero el archivo tal cual; si el iPhone falla (pasa al subir muchas a la vez),
// se copia en pedazos de 4 MB para no llenar la memoria.
async function saveAudio(id, file){
  try { await DB.put('audio', {id, blob: file}); return; } catch (e) { if (e && e.name === 'QuotaExceededError') throw e; console.warn('guardado directo falló, en pedazos', e); }
  const CH = 4 * 1024 * 1024, n = Math.max(1, Math.ceil(file.size / CH));
  for (let i = 0; i < n; i++) {
    const ab = await file.slice(i * CH, Math.min(file.size, (i + 1) * CH)).arrayBuffer();
    await DB.put('audio', {id: id + '#' + i, blob: new Blob([ab], {type: file.type})});
  }
  await DB.put('audio', {id, parts: n, type: file.type});
}

/* ---------- Estado ---------- */
const S = {
  tracks:[], remote:[], playlists:[], folders:[],
  tab:'library', openPl:null, openFolder:null, query:'',
  sort: localStorage.getItem('sort') || 'az', // az | artist | recent
  selectMode:false, selected:new Set(),
  queue:[], qi:-1, contextIds:[],
  shuffle: localStorage.getItem('shuffle') === '1',
  repeat: localStorage.getItem('repeat') || 'off', // off | all | one
  sleepAt:0, sleepTimer:null, sleepEndOfTrack:false,
};
const coverURLs = new Map();
function coverURL(t){
  if (!t || !t.cover) return null;
  if (!coverURLs.has(t.id)) coverURLs.set(t.id, URL.createObjectURL(t.cover));
  return coverURLs.get(t.id);
}
function artHTML(t, cls='art'){
  const u = coverURL(t);
  return u ? `<div class="${cls}" style="background-image:url('${u}')"></div>` : `<div class="${cls}">${I.music}</div>`;
}
const byId = id => S.tracks.find(t => t.id === id) || S.remote.find(t => t.id === id);

/* ---------- Lector de etiquetas ID3 (título, artista, portada) ---------- */
async function readTags(file){
  const out = {};
  try {
    const head = new Uint8Array(await file.slice(0, 10).arrayBuffer());
    if (head[0] !== 0x49 || head[1] !== 0x44 || head[2] !== 0x33) return out; // "ID3"
    const ver = head[3];
    const size = (head[6]<<21)|(head[7]<<14)|(head[8]<<7)|head[9];
    const buf = new Uint8Array(await file.slice(10, 10 + Math.min(size, 8*1024*1024)).arrayBuffer());
    const dec = (b, enc) => {
      try {
        if (enc === 0) return new TextDecoder('latin1').decode(b);
        if (enc === 1) return new TextDecoder(b[0] === 0xFE && b[1] === 0xFF ? 'utf-16be' : 'utf-16le').decode(b);
        if (enc === 2) return new TextDecoder('utf-16be').decode(b);
        return new TextDecoder('utf-8').decode(b);
      } catch { return ''; }
    };
    const clean = s => s.replace(/\u0000/g, ' ').replace(/^\uFEFF/, '').trim();
    let p = 0;
    if (head[5] & 0x40) { // extended header
      const ext = ver === 4 ? ((buf[0]<<21)|(buf[1]<<14)|(buf[2]<<7)|buf[3]) : ((buf[0]<<24)|(buf[1]<<16)|(buf[2]<<8)|buf[3]) + 4;
      p = ext;
    }
    const idLen = ver === 2 ? 3 : 4, hdrLen = ver === 2 ? 6 : 10;
    while (p + hdrLen < buf.length) {
      const id = String.fromCharCode(...buf.slice(p, p+idLen));
      if (!/^[A-Z0-9]+$/.test(id)) break;
      let fs;
      if (ver === 2) fs = (buf[p+3]<<16)|(buf[p+4]<<8)|buf[p+5];
      else if (ver === 4) fs = (buf[p+4]<<21)|(buf[p+5]<<14)|(buf[p+6]<<7)|buf[p+7];
      else fs = ((buf[p+4]<<24)|(buf[p+5]<<16)|(buf[p+6]<<8)|buf[p+7])>>>0;
      const d = buf.subarray(p+hdrLen, p+hdrLen+fs);
      p += hdrLen + fs;
      if (fs <= 0 || !d.length) continue;
      const map = {TIT2:'title',TT2:'title',TPE1:'artist',TP1:'artist',TALB:'album',TAL:'album'};
      if (map[id]) { out[map[id]] = clean(dec(d.subarray(1), d[0])); }
      else if ((id === 'USLT' || id === 'ULT') && !out.lyrics) {
        // Letra dentro del archivo: codificación, idioma (3), descripción, texto
        const enc = d[0]; let i = 4;
        if (enc === 1 || enc === 2) { while (i < d.length - 1 && !(d[i] === 0 && d[i+1] === 0)) i += 2; i += 2; }
        else { while (i < d.length && d[i] !== 0) i++; i++; }
        const txt = dec(d.subarray(i), enc).replace(/\u0000/g, '').replace(/^\uFEFF/, '').trim();
        if (txt) out.lyrics = txt;
      }
      else if ((id === 'APIC' || id === 'PIC') && !out.cover) {
        const enc = d[0]; let i = 1, mime;
        if (id === 'PIC') { mime = 'image/' + String.fromCharCode(...d.subarray(1,4)).toLowerCase().replace('jpg','jpeg'); i = 4; }
        else { const z = d.indexOf(0, i); mime = String.fromCharCode(...d.subarray(i, z)) || 'image/jpeg'; i = z + 1; }
        i++; // tipo de imagen
        if (enc === 1 || enc === 2) { while (i < d.length - 1 && !(d[i] === 0 && d[i+1] === 0)) i += 2; i += 2; }
        else { while (i < d.length && d[i] !== 0) i++; i++; }
        if (!mime.includes('/')) mime = 'image/jpeg';
        out.cover = new Blob([d.slice(i)], {type: mime});
      }
    }
  } catch (e) { console.warn('ID3', e); }
  return out;
}
function getDuration(blob){
  return new Promise(res => {
    const a = new Audio(); const u = URL.createObjectURL(blob);
    const done = v => { URL.revokeObjectURL(u); a.src = ''; res(v); };
    a.preload = 'metadata';
    a.onloadedmetadata = () => done(a.duration);
    a.onerror = () => done(0);
    setTimeout(() => done(0), 6000);
    a.src = u;
  });
}
async function shrinkCover(blob){
  // Reduce portadas grandes para ahorrar memoria
  try {
    const bmp = await createImageBitmap(blob);
    const max = 600;
    if (bmp.width <= max && bmp.height <= max && blob.size < 300000) return blob;
    const sc = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width*sc); c.height = Math.round(bmp.height*sc);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise(r => c.toBlob(b => r(b || blob), 'image/jpeg', .85));
  } catch { return blob; }
}

/* ---------- Importar / Actualizar ---------- */
// Une las canciones nuevas con la biblioteca. Las que ya están se saltan.
// Si vienen de una carpeta con subcarpetas, las nuevas se ponen en una carpeta con ese nombre.
const hasText = s => /[\p{L}\p{N}]/u.test(s || '');
const titleFromName = n => String(n || 'Sin título').replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').trim() || 'Sin título';
const normName = s => String(s || '').toLowerCase().replace(/\.[^.]+$/, '').replace(/[_\s]+/g, ' ').trim();
/* Videos: se usa una imagen del video como portada */
const isVideo = b => /^video\//.test(b.type || '') || /\.(mp4|m4v|mov)$/i.test(b.name || '');
function videoFrame(blob){
  return new Promise(res => {
    const v = document.createElement('video'), u = URL.createObjectURL(blob);
    let done = false;
    const fin = r => { if (done) return; done = true; URL.revokeObjectURL(u); v.removeAttribute('src'); v.load(); res(r); };
    v.muted = true; v.playsInline = true; v.preload = 'auto';
    v.onloadedmetadata = () => { try { v.currentTime = Math.min(5, (v.duration || 2) * 0.1); } catch { fin(null); } };
    v.onseeked = () => {
      try {
        if (!v.videoWidth) return fin(null);
        const sc = Math.min(1, 600 / Math.max(v.videoWidth, v.videoHeight));
        const c = document.createElement('canvas'); c.width = Math.round(v.videoWidth * sc); c.height = Math.round(v.videoHeight * sc);
        c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
        c.toBlob(b => fin(b), 'image/jpeg', .85);
      } catch { fin(null); }
    };
    v.onerror = () => fin(null);
    setTimeout(() => fin(null), 8000);
    v.src = u;
  });
}
async function backfillVideoCovers(){
  for (const t of S.tracks.concat(S.remote)) {
    if (t.cover || t.noFrame) continue;
    const rec = await DB.get('audio', t.id).catch(() => null);
    if (!rec || !(isVideo(rec.blob) || /\.(mp4|m4v|mov)$/i.test(t.fname || ''))) continue;
    const c = await videoFrame(rec.blob);
    if (c) t.cover = c; else t.noFrame = true;
    await DB.put('tracks', t);
    if (c) { render(); if (t.id === currentId) updateNowPlaying(); }
  }
}
function libraryKeys(){
  const k = new Set();
  for (const t of S.tracks) {
    if (t.fname) k.add(t.size + '|' + normName(t.fname));
    k.add(t.size + '|' + normName(t.origTitle || t.title));
  }
  return k;
}
async function folderByName(name){
  let f = S.folders.find(x => coll.compare(x.name, name) === 0);
  if (!f) { f = {id:uid(), name, created:Date.now()}; await DB.put('folders', f); S.folders.push(f); }
  return f;
}
async function importFiles(files, opts = {}){
  // Audio y también videos MP4/MOV (se reproduce solo su sonido)
  files = [...files].filter(f => f.type.startsWith('audio/') || /^video\/(mp4|quicktime|x-m4v)$/.test(f.type) || /\.(mp3|m4a|m4b|aac|wav|ogg|flac|mp4|m4v|mov)$/i.test(f.name));
  if (!files.length) return toast('No se encontraron archivos de audio');
  files.sort((a,b) => coll.compare(a.webkitRelativePath || a.name, b.webkitRelativePath || b.name));
  const box = document.createElement('div');
  box.className = 'progress-import';
  box.innerHTML = `<div id="impTxt">${opts.update ? 'Actualizando' : 'Importando'}…</div><div class="b"><div id="impBar"></div></div>`;
  $('#view').prepend(box);
  const keys = libraryKeys(), newIds = [];
  let n = 0, added = 0, skipped = 0, failed = 0; const failedNames = [];
  window.__importing = true; // no recargar la app a mitad de una subida
  let wake = null; try { wake = await navigator.wakeLock?.request('screen'); } catch {}
  for (const f of files) {
    $('#impTxt') && ($('#impTxt').textContent = `${opts.update ? 'Revisando' : 'Importando'} ${n+1} de ${files.length}: ${f.name}`);
    for (let attempt = 0; attempt < 2; attempt++) try {
      if (attempt) await new Promise(r => setTimeout(r, 400));
      if (keys.has(f.size + '|' + normName(f.name))) { skipped++; break; }
      const tags = await readTags(f);
      const title = opts.as ? opts.as.title : hasText(tags.title) ? tags.title : titleFromName(f.name);
      if (!hasText(tags.artist)) tags.artist = '';
      if (opts.as) Object.assign(tags, {title: opts.as.title, artist: opts.as.artist || tags.artist, album: opts.as.album || tags.album, cover: opts.as.cover || tags.cover}); // añadida desde Me gustan
      if (keys.has(f.size + '|' + normName(title))) { skipped++; break; }
      // Huella del archivo: reconoce la misma canción aunque tenga otro nombre (y entre tus equipos)
      const fp = await fingerprint(f).catch(() => '');
      if (fp && S.tracks.some(x => x.fp === fp)) { skipped++; break; }
      // Carpeta según la subcarpeta de origen (ej. "Musica/Reggaeton/cancion.mp3" → "Reggaeton")
      let folderId = opts.folderId || null;
      const parts = (f.webkitRelativePath || '').split('/');
      if (!folderId && parts.length > 2) folderId = (await folderByName(parts[parts.length - 2])).id;
      const id = uid();
      // Guardar el archivo tal cual: no se carga entero en memoria (evita que iOS cierre la app con canciones largas)
      const blob = f;
      const t = {
        id, title, origTitle: title, fname: f.name,
        artist: tags.artist || 'Artista desconocido',
        album: tags.album || '',
        cover: tags.cover ? await shrinkCover(tags.cover) : (isVideo(f) ? await videoFrame(f) : null),
        fp,
        lyrics: tags.lyrics ? (parseLRC(tags.lyrics).length ? {synced:tags.lyrics, src:'archivo', name:'Letra del archivo'} : {plain:tags.lyrics, src:'archivo', name:'Letra del archivo'}) : undefined,
        duration: 0, // se calcula al reproducirla
        added: Date.now(), size: blob.size, folderId,
      };
      await saveAudio(id, blob);
      await DB.put('tracks', t);
      S.tracks.push(t); newIds.push(id);
      keys.add(t.size + '|' + normName(f.name)); keys.add(t.size + '|' + normName(title));
      added++; break;
    } catch (e) {
      console.error(e);
      if (attempt === 1 || (e && e.name === 'QuotaExceededError')) { failed++; failedNames.push(f.name + (e && e.name === 'QuotaExceededError' ? ' (sin espacio)' : '')); break; }
    }
    n++;
    $('#impBar') && ($('#impBar').style.width = (n/files.length*100) + '%');
    if (n % 5 === 0) await new Promise(r => setTimeout(r, 50)); // respiro para que el iPhone no se trabe
  }
  window.__importing = false;
  if (wake) wake.release().catch(() => {});
  if (newIds.length && S.queue.length) { S.queue.push(...newIds); S.contextIds.push(...newIds); saveLast(); prepareNext(); }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
  render();
  const msg = `${added} nueva${added === 1 ? '' : 's'}` + (skipped ? ` · ${skipped} ya estaba${skipped === 1 ? '' : 'n'}` : '') + (failed ? ` · ${failed} con error` : '');
  if (failed) sheet(`<h4>${added} canciones añadidas</h4><div class="sub">${msg}</div><div class="note">No se pudieron añadir:<br>${failedNames.map(esc).join('<br>')}<br><br>Vuelve a elegirlas todas: las que ya están se saltan solas.</div><div class="bar"><button class="btn accent" id="updOk">Listo</button></div>`, s => s.querySelector('#updOk').onclick = closeSheet);
  else if (opts.update) sheet(`<h4>Biblioteca actualizada</h4><div class="sub">${msg}</div><div class="bar"><button class="btn accent" id="updOk">Listo</button></div>`, s => s.querySelector('#updOk').onclick = closeSheet);
  else toast(msg);
}
function updateSheet(){
  const dirOK = 'webkitdirectory' in document.createElement('input');
  sheet(`<h4>Actualizar biblioteca</h4>
    <div class="sub">Elige la carpeta con todas tus canciones. Solo se añaden las nuevas; las que ya tienes se quedan como están. Las subcarpetas se convierten en carpetas de la app.</div>
    ${dirOK ? `<button class="opt" data-u="dir">${I.folder}Elegir una carpeta</button>` : ''}
    <button class="opt" data-u="files">${I.music}Elegir canciones${dirOK ? ' (varias)' : ''}</button>
    <div class="note" style="text-align:center">En iPhone: en Archivos toca "Seleccionar" arriba a la derecha y marca todas las canciones de la carpeta.</div>${likes().length ? `<button class="opt" data-u="likes">${I.refresh}Poner nombres y fotos de Me gustan</button>` : ''}`, s => {
    s.onclick = e => {
      const u = e.target.closest('[data-u]')?.dataset.u; if (!u) return;
      if (u === 'likes') return checkLikes();
      closeSheet();
      $(u === 'dir' ? '#dirInput' : '#updInput').click();
    };
  });
}

/* ---------- Reproductor ---------- */
const audio = $('#audio');
let currentURL = null, currentId = null;

function setQueue(ids, startId){
  S.contextIds = ids.slice(); S.nextRound = null;
  if (S.shuffle) {
    const rest = ids.filter(i => i !== startId);
    shuffleArr(rest);
    S.queue = startId ? [startId, ...rest] : rest;
    S.qi = 0;
  } else {
    S.queue = ids.slice();
    S.qi = Math.max(0, startId ? S.queue.indexOf(startId) : 0);
  }
}
function shuffleArr(a){ for (let i = a.length-1; i > 0; i--) { const j = Math.floor(Math.random()*(i+1)); [a[i],a[j]] = [a[j],a[i]]; } return a; }

async function playIndex(i, autoplay = true){
  if (i < 0 || i >= S.queue.length) return;
  S.qi = i;
  const id = S.queue[i];
  const t = byId(id);
  if (!t) { S.queue.splice(i,1); return playIndex(Math.min(i, S.queue.length-1), autoplay); }
  let url;
  if (pre && pre.id === id) { url = pre.url; pre = null; }   // ya preparada: cambia al instante, sin esperar
  else {
    const rec = await DB.get('audio', id);
    if (!rec) return toast('No se encontró el archivo');
    url = URL.createObjectURL(rec.blob);
  }
  if (currentURL && currentURL !== url) URL.revokeObjectURL(currentURL);
  currentURL = url;
  currentId = id;
  audio.src = currentURL;
  if (autoplay) { try { await audio.play(); } catch (e) { console.warn(e); } }
  saveLast();
  updateNowPlaying();
  highlightPlaying();
  if (S.tab === 'music') openPlayer();
  prepareNext();
  setupMediaSession(); // iOS a veces olvida los botones al cambiar de canción
}
/* Prepara la siguiente canción por adelantado: así, al terminar una canción con la pantalla
   bloqueada o en otra app, iOS cambia a la próxima de inmediato sin que la app se duerma. */
let pre = null;
function upcomingId(){
  if (S.repeat === 'one') return null;
  if (S.qi + 1 < S.queue.length) return S.queue[S.qi + 1];
  if (S.queue.length > 1) { // la lista vuelve a empezar
    if (!S.shuffle) return S.queue[0];
    if (!S.nextRound) { S.nextRound = shuffleArr(S.contextIds.slice()); if (S.nextRound[0] === currentId && S.nextRound.length > 1) S.nextRound.push(S.nextRound.shift()); }
    return S.nextRound[0];
  }
  const all = sortedTracks().map(t => t.id);
  if (!all.length) return null;
  const cur = all.indexOf(currentId);
  return all[(cur + 1) % all.length];
}
async function prepareNext(){
  const id = upcomingId();
  if (!id || id === currentId) return;
  if (pre && pre.id === id) return;
  const rec = await DB.get('audio', id).catch(() => null);
  if (!rec) return;
  if (pre) URL.revokeObjectURL(pre.url);
  pre = {id, url: URL.createObjectURL(rec.blob)};
}
function saveLast(){
  try { localStorage.setItem('last', JSON.stringify({queue:S.queue, qi:S.qi, ctx:S.contextIds, id:currentId, t:Math.floor(audio.currentTime || 0)})); } catch {}
}
let lastSave = 0;
audio.addEventListener('timeupdate', () => { if (Date.now() - lastSave > 4000) { lastSave = Date.now(); saveLast(); } });
audio.addEventListener('pause', saveLast);
document.addEventListener('visibilitychange', () => { if (document.hidden) saveLast(); });
// La barra de la canción se puede ocultar con su "x". Vuelve al tocar una canción o darle a play, no al pasar sola a la siguiente.
function hideMini(off){ if (off) localStorage.setItem('miniOff', '1'); else localStorage.removeItem('miniOff'); $('#mini').classList.toggle('off', off); }
function playTrack(id, ids){ hideMini(false); setQueue(ids, id); playIndex(S.qi); }
function toggle(){
  if (audio.paused) hideMini(false);
  if (!currentId) { if (S.queue.length) return playIndex(Math.max(0,S.qi)); if (S.tracks.length) return playTrack(S.tracks[0].id, sortedTracks().map(t=>t.id)); return; }
  audio.paused ? audio.play() : audio.pause();
}
function next(fromEnded = false){
  if (!S.queue.length) return;
  if (fromEnded && S.repeat === 'one') { audio.currentTime = 0; audio.play(); return; }
  if (fromEnded && S.sleepEndOfTrack) { S.sleepEndOfTrack = false; updateSleepBtn(); audio.pause(); return; }
  let i = S.qi + 1;
  if (i >= S.queue.length && S.queue.length <= 1) {
    // Una sola canción en la cola: seguir con las demás de la biblioteca
    const all = sortedTracks().map(t => t.id), cur = all.indexOf(currentId);
    if (all.length > 1) { S.queue = all; S.contextIds = all.slice(); return playIndex((cur + 1) % all.length); }
  }
  if (i >= S.queue.length) {
    // Al terminar la última, sigue desde el principio (pasa sola a la próxima)
    if (S.shuffle) { S.queue = S.nextRound || shuffleArr(S.contextIds.slice()); S.nextRound = null; }
    i = 0;
  }
  playIndex(i);
}
function prev(){
  if (audio.currentTime > 3 || S.qi <= 0) { audio.currentTime = 0; return; }
  playIndex(S.qi - 1);
}
audio.addEventListener('ended', () => next(true));
audio.addEventListener('play', syncPlayState);
audio.addEventListener('pause', syncPlayState);
audio.addEventListener('timeupdate', syncTime);
audio.addEventListener('loadedmetadata', () => {
  syncTime();
  const t = byId(currentId);
  if (t && (!t.duration || Math.abs(t.duration - audio.duration) > 1) && isFinite(audio.duration)) { t.duration = audio.duration; DB.put('tracks', t); }
});

function updateNowPlaying(){
  const t = byId(currentId);
  $('#mini').classList.toggle('hidden', !t);
  if (!t) return;
  const u = coverURL(t);
  const artSet = (el) => { el.style.backgroundImage = u ? `url('${u}')` : ''; el.innerHTML = u ? '' : I.music; el.classList.add('art'); };
  artSet($('#miniArt')); artSet($('#playerArt'));
  $('#playerBg').style.backgroundImage = u ? `url('${u}')` : `linear-gradient(135deg, var(--accent), #222)`;
  if (typeof vinylArt === 'function') vinylArt(t);
  if (!u) songArt(t).then(src => { if (currentId !== t.id) return; for (const el of [$('#miniArt'), $('#playerArt')]) { el.style.backgroundImage = `url('${src}')`; el.innerHTML = ''; } $('#playerBg').style.backgroundImage = `url('${src}')`; }).catch(() => {});
  $('#miniTitle').textContent = $('#playerTitle').textContent = t.title;
  $('#miniArtist').textContent = $('#playerArtist').textContent = t.artist;
  if ('mediaSession' in navigator) {
    const appArt = [{src: localStorage.getItem('iconData') || new URL('logo.png', location.href).href, sizes:'512x512', type:'image/png'}];
    const setMeta = art => { if (currentId === t.id) navigator.mediaSession.metadata = new MediaMetadata({title:t.title, artist:t.artist, album:t.album || appName(), artwork:art}); };
    setMeta(displayMode() === 'app' ? appArt : []);
    if (displayMode() !== 'app') songArt(t).then(src => setMeta([{src, sizes:'512x512', type:'image/jpeg'}])).catch(() => setMeta(appArt));
  }
  syncPlayState();
  if (typeof lyricsOnTrack === 'function') lyricsOnTrack();
}
function syncPlayState(){
  const playing = !audio.paused;
  $('#miniPlay').innerHTML = playing ? I.pause : I.play;
  $('#btnPlay').innerHTML = playing ? I.pause : I.play;
  $('#playerArt').classList.toggle('paused', !playing);
  if (typeof vinylSync === 'function') vinylSync();
  if ('mediaSession' in navigator) navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
}
let seeking = false;
function syncTime(){
  const d = audio.duration || 0, c = audio.currentTime || 0;
  const p = d ? c/d*100 : 0;
  $('#miniBar').style.width = p + '%';
  if (!seeking) { $('#seek').value = d ? Math.round(c/d*1000) : 0; $('#seek').style.setProperty('--p', p + '%'); $('#tCur').textContent = fmt(c); }
  $('#tDur').textContent = '-' + fmt(d - c);
  if ('mediaSession' in navigator && navigator.mediaSession.setPositionState && isFinite(d) && d > 0) {
    try { navigator.mediaSession.setPositionState({duration:d, position:Math.min(c,d), playbackRate:audio.playbackRate || 1}); } catch {}
  }
}
function lockMode(){ return localStorage.getItem('lockMode') || 'skip'; } // skip | track
function skip(sec){ const d = audio.duration || 0; audio.currentTime = Math.max(0, Math.min(d ? d - 0.5 : Infinity, (audio.currentTime || 0) + sec)); syncTime(); }
function setupMediaSession(){
  if (!('mediaSession' in navigator)) return;
  const ms = navigator.mediaSession;
  const h = (a, f) => { try { ms.setActionHandler(a, f); } catch {} };
  h('play', () => audio.play());
  h('pause', () => audio.pause());
  h('previoustrack', prev);
  h('nexttrack', () => next());
  h('seekto', e => { if (e.seekTime != null) audio.currentTime = e.seekTime; });
  // iOS muestra en la pantalla de bloqueo o "-10 s / +10 s" o "anterior / siguiente", no ambos. Se elige en Ajustes.
  if (lockMode() === 'skip') { h('seekbackward', () => skip(-10)); h('seekforward', () => skip(10)); }
  else { h('seekbackward', null); h('seekforward', null); }
}
function highlightPlaying(){
  document.querySelectorAll('.track').forEach(el => el.classList.toggle('playing', el.dataset.id === currentId));
}

/* ---------- Interfaz: vistas ---------- */
const coll = new Intl.Collator('es', {sensitivity:'base', numeric:true});
function sortList(list){
  const l = list.slice();
  if (S.sort === 'recent') return l.sort((a,b) => b.added - a.added);
  if (S.sort === 'artist') return l.sort((a,b) => coll.compare(a.artist, b.artist) || coll.compare(a.title, b.title));
  return l.sort((a,b) => coll.compare(a.title, b.title));
}
function sortedTracks(){ return sortList(S.tracks); }
const folderTracks = fid => sortList(S.tracks.filter(t => (t.folderId || null) === fid));
const sortedFolders = () => S.folders.slice().sort((a,b) => coll.compare(a.name, b.name));
function filtered(list){
  const q = S.query.trim().toLowerCase();
  return q ? list.filter(t => (t.title+' '+t.artist+' '+t.album).toLowerCase().includes(q)) : list;
}
function trackRow(t){
  return `<li class="track${t.id === currentId ? ' playing' : ''}" data-id="${t.id}">
    ${artHTML(t)}
    <div class="meta"><div class="txt"><div class="t">${esc(t.title)}</div><div class="a">${esc(t.artist)}</div></div>
    ${S.selectMode ? `<span class="selchk${S.selected.has(t.id) ? ' on' : ''}">${I.check}</span>`
      : `<span class="dur">${t.duration ? fmt(t.duration) : ''}</span><button class="more" data-more="${t.id}" aria-label="Opciones">${I.more}</button>`}</div></li>`;
}
function emptyHTML(){
  return `<div class="empty"><div class="big-ic">${I.music}</div><h2>Tu biblioteca está vacía</h2>
  Sube tus archivos MP3 desde la app Archivos, iCloud Drive o tu computadora. Se guardan en este teléfono y suenan sin internet.
  <br><button id="emptyUpload">Subir música</button><br><button id="updBtn" style="background:var(--bg3)">Subir una carpeta</button></div>`;
}
function installTip(){
  const standalone = window.navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  if (standalone || localStorage.getItem('tipClosed')) return '';
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  return `<div class="install-tip"><button class="x" id="tipX">×</button>
    <b>Instálala en tu pantalla de inicio</b><br>
    ${ios ? 'En Safari toca <b>Compartir</b> (el cuadro con la flecha) → <b>Agregar a pantalla de inicio</b>.' : 'Abre esta página en Safari en tu iPhone y toca Compartir → Agregar a pantalla de inicio.'}
    Antes, cambia el nombre y el ícono en <b>Ajustes</b>. Sube tu música <b>después</b> de instalarla: la app instalada tiene su propio almacenamiento.</div>`;
}

// Barra de abajo: "Música" es el reproductor; está activa mientras esté abierto
function syncTabs(){
  const on = $('#player').classList.contains('open') ? 'music' : S.tab === 'devices' || S.tab === 'history' || S.tab === 'likes' ? 'library' : S.tab === 'free' ? 'online' : S.tab;
  document.querySelectorAll('.tabbar button').forEach(b => b.classList.toggle('active', b.dataset.tab === on));
}
function renderMusic(){ // solo se ve si no hay ninguna canción puesta
  $('#viewTitle').textContent = 'Música';
  $('#view').innerHTML = S.tracks.length
    ? `<div class="empty"><div class="big-ic">${I.music}</div><h2>No hay nada sonando</h2>Elige una canción en tu Biblioteca o empieza con todas.</div>
      <div class="row-actions"><button id="playAll">${I.play}Reproducir todo</button><button id="shuffleAll">${I.shuffle}Aleatorio</button></div>`
    : emptyHTML();
}
// Cada pantalla empieza en una lista nueva. En el iPhone, si se cambia el contenido de la misma mientras todavía se está moviendo,
// puede quedarse en un punto más abajo de lo que hay y verse vacía
let screenKey = '';
const screenNow = () => [S.tab, S.openFolder, S.openPl, S.tab === 'online' ? (FN.song || {}).id || (FN.artist ? 'ar' + FN.artist.id + FN.artist.name : '') : ''].join('|');
function freshView(){
  const k = screenNow(); if (k === screenKey) return false; screenKey = k;
  const old = $('#view'), v = old.cloneNode(false); old.replaceWith(v); return true;
}
function render(){
  freshView();
  document.title = appName();
  const v = $('#view'), acts = $('#topActions');
  syncTabs();
  acts.innerHTML = '';
  if (S.tab === 'library' && S.openFolder) {
    const f = S.folders.find(x => x.id === S.openFolder);
    if (!f) { S.openFolder = null; return render(); }
    const all = folderTracks(f.id), tracks = filtered(all);
    $('#viewTitle').textContent = '';
    acts.innerHTML = `<button id="fMore">${I.more}</button>`;
    v.innerHTML = `<button class="back" id="fBack">${I.back}Biblioteca</button>
      <div class="pl-head">${artHTML(all.find(t => t.cover) || all[0])}<h2>${esc(f.name)}</h2><div class="c">${all.length} canciones · ${fmt(all.reduce((s,t)=>s+(t.duration||0),0))}</div></div>
      ${all.length ? `<label class="search">${I.search}<input id="q" type="search" placeholder="Buscar en esta carpeta" value="${esc(S.query)}">${clearX}</label>${sortRow()}<div class="row-actions"><button id="playAll">${I.play}Reproducir</button><button id="shuffleAll">${I.shuffle}Aleatorio</button></div>` : ''}
      <ul class="list">${tracks.map(trackRow).join('')}</ul>
      ${!all.length ? `<div class="empty">Carpeta vacía.<br>En la Biblioteca toca <b>Seleccionar</b>, marca canciones y toca <b>Mover</b>.<br><button id="fAddSongs">Añadir canciones</button></div>` : ''}`;
  }
  else if (S.tab === 'library') {
    $('#viewTitle').textContent = 'Biblioteca';
    acts.innerHTML = S.tracks.length ? `<button id="updBtn">${I.refresh}Actualizar</button><button class="primary" id="addBtn" aria-label="Subir">${I.plus}</button>`
                                     : `<button class="primary" id="addBtn">${I.plus}Subir</button>`;
    const q = S.query.trim();
    let body = '';
    if (S.tracks.length) {
      body += `<label class="search">${I.search}<input id="q" type="search" placeholder="Buscar canciones o artistas" value="${esc(S.query)}">${clearX}</label>${sortRow()}
        <div class="row-actions"><button id="playAll">${I.play}Reproducir todo</button><button id="shuffleAll">${I.shuffle}Aleatorio</button></div>`;
      if (q) {
        const list = filtered(sortedTracks());
        body += `<ul class="list">${list.map(trackRow).join('')}</ul>${!list.length ? '<div class="empty" style="padding-bottom:20px">No está en tu biblioteca</div>' : ''}<div class="row-actions" style="margin-top:12px"><button id="findOnline">${I.search}Buscar «${esc(q)}» en internet</button></div>`;
      } else {
        const loose = folderTracks(null).concat(S.tracks.filter(t => t.folderId && !S.folders.some(f => f.id === t.folderId)));
        const heardN = S.remote.length, sharing = localStorage.getItem('devHosting') === '1';
        body += `<ul class="list" style="margin-top:4px"><li class="track folder-row" id="openDevices"><div class="art fic">${I.phone}</div><div class="meta"><div class="txt"><div class="t">Dispositivos</div><div class="a">${sharing ? 'Compartiendo tu música · ' : ''}${heardN ? heardN + ' escuchada' + (heardN === 1 ? '' : 's') + ' de otros equipos' : 'Escucha la música de tus otros equipos'}</div></div><span class="chev">${I.chev}</span></div></li>${likesRow()}${historyRow()}</ul>
        <div class="sec-h"><span>Carpetas</span><button id="newFolder">${I.plus}Nueva carpeta</button></div>
          <ul class="list">${sortedFolders().map(f => {
            const c = S.tracks.filter(t => t.folderId === f.id).length;
            return `<li class="track folder-row" data-folder="${f.id}"><div class="art fic">${I.folder}</div><div class="meta"><div class="txt"><div class="t">${esc(f.name)}</div><div class="a">${c} canci${c === 1 ? 'ón' : 'ones'}</div></div><span class="chev">${I.chev}</span></div></li>`;
          }).join('') || '<li class="note" style="padding:0 16px 6px">Aún no tienes carpetas. Crea una o toca <b>Seleccionar</b> para mover canciones.</li>'}</ul>
          <div class="sec-h"><span>Canciones${S.folders.length ? ' sin carpeta' : ''}</span><span class="cnt">${loose.length}</span></div>
          <ul class="list">${sortList(loose).map(trackRow).join('')}</ul>
          <div class="note" style="text-align:center;margin:16px">${S.tracks.length} canciones en total</div>`;
      }
    } else body = emptyHTML() + `<ul class="list"><li class="track folder-row" id="openDevices"><div class="art fic">${I.phone}</div><div class="meta"><div class="txt"><div class="t">Dispositivos</div><div class="a">Escucha la música de tus otros equipos</div></div><span class="chev">${I.chev}</span></div></li>${likesRow()}${historyRow()}</ul>`;
    v.innerHTML = installTip() + body;
  }
  else if (S.tab === 'playlists' && S.openPl) {
    const pl = S.playlists.find(p => p.id === S.openPl);
    if (!pl) { S.openPl = null; return render(); }
    const tracks = pl.trackIds.map(byId).filter(Boolean);
    $('#viewTitle').textContent = '';
    acts.innerHTML = `<button id="plMore">${I.more}</button>`;
    v.innerHTML = `<button class="back" id="plBack">${I.back}Playlists</button>
      <div class="pl-head">${artHTML(tracks.find(t => t.cover) || tracks[0])}<h2>${esc(pl.name)}</h2><div class="c">${tracks.length} canciones · ${fmt(tracks.reduce((s,t)=>s+(t.duration||0),0))}</div></div>
      ${tracks.length ? `<div class="row-actions"><button id="plPlay">${I.play}Reproducir</button><button id="plShuffle">${I.shuffle}Aleatorio</button></div>` : ''}
      <ul class="list" id="plList">${tracks.map(trackRow).join('')}</ul>
      ${!tracks.length ? `<div class="empty">Esta playlist está vacía.<br><button id="plAddSongs">Añadir canciones</button></div>` : `<div class="row-actions" style="margin-top:10px"><button id="plAddSongs">${I.plus}Añadir canciones</button></div>`}`;
  }
  else if (S.tab === 'playlists') {
    $('#viewTitle').textContent = 'Playlists';
    acts.innerHTML = `<button class="primary" id="newPl">${I.plus}Nueva</button>`;
    v.innerHTML = S.playlists.length ? `<div class="pl-grid">${S.playlists.map(p => {
      const tr = p.trackIds.map(byId).filter(Boolean);
      return `<div class="pl-card" data-pl="${p.id}">${artHTML(tr.find(t => t.cover) || tr[0])}<div class="n">${esc(p.name)}</div><div class="c">${tr.length} canciones</div></div>`;
    }).join('')}</div>` : `<div class="empty"><div class="big-ic">${I.list}</div><h2>Sin playlists</h2>Crea una playlist y añade tus canciones favoritas.<br><button id="newPl2">Crear playlist</button></div>`;
  }
  else if (S.tab === 'devices') renderDevices();
  else if (S.tab === 'history') renderHistory();
  else if (S.tab === 'likes') renderLikes();
  else if (S.tab === 'free') renderFree();
  else if (S.tab === 'online') { acts.innerHTML = `<button id="limBtn">${I.gauge}Límites</button>`; renderOnline(); }
  else if (S.tab === 'music') renderMusic();
  else if (S.tab === 'settings') renderSettings();
  renderSelBar();
  highlightPlaying();
}
function sortRow(){
  const o = [['az','A–Z'],['artist','Artista'],['recent','Recientes']];
  return `<div class="chips">${o.map(([k,l]) => `<button class="chip${S.sort===k?' on':''}" data-sort="${k}">${l}</button>`).join('')}<button class="chip sel${S.selectMode?' on':''}" id="selBtn">${S.selectMode ? 'Listo' : 'Seleccionar'}</button></div>`;
}
function selectBtn(){ return `<button id="selBtn">${S.selectMode ? 'Listo' : 'Seleccionar'}</button>`; }
function renderSelBar(){
  let bar = $('#selBar');
  const show = S.selectMode && S.tab !== 'online' && S.tab !== 'music' && S.tab !== 'settings';
  if (!show) { bar && bar.remove(); return; }
  if (!bar) { bar = document.createElement('div'); bar.id = 'selBar'; bar.className = 'selbar'; document.body.appendChild(bar); }
  const n = S.selected.size;
  bar.innerHTML = `<button id="selAll">${n ? n + ' elegida' + (n === 1 ? '' : 's') : 'Elegir todas'}</button>
    <button id="selMove" ${n ? '' : 'disabled'}>${I.folder}Mover</button>
    <button id="selPl" ${n ? '' : 'disabled'}>${I.list}Playlist</button>
    <button id="selDel" class="danger" ${n ? '' : 'disabled'}>${I.trash}</button>`;
}
function exitSelect(){ S.selectMode = false; S.selected.clear(); render(); }
function visibleIds(){
  if (S.tab === 'playlists' && S.openPl) { const pl = S.playlists.find(p => p.id === S.openPl); return pl ? pl.trackIds.filter(byId) : []; }
  if (S.openFolder) return filtered(folderTracks(S.openFolder)).map(t => t.id);
  if (S.query.trim()) return filtered(sortedTracks()).map(t => t.id);
  return sortList(S.tracks.filter(t => !t.folderId || !S.folders.some(f => f.id === t.folderId))).map(t => t.id);
}
function moveToFolderMenu(ids){
  sheet(`<h4>Mover ${ids.length} canci${ids.length === 1 ? 'ón' : 'ones'}</h4>
    <button class="opt" data-new="1">${I.plus}Nueva carpeta</button>
    ${sortedFolders().map(f => `<button class="opt" data-f="${f.id}">${I.folder}${esc(f.name)}</button>`).join('')}
    <button class="opt" data-f="">${I.music}Sin carpeta (Biblioteca)</button>`, s => {
    s.onclick = e => {
      const b = e.target.closest('.opt'); if (!b) return;
      if (b.dataset.new) return askText('Nueva carpeta', '', 'Crear', async name => { const f = await folderByName(name); doMove(f.id || null, name); });
      const f = S.folders.find(x => x.id === b.dataset.f);
      doMove(f ? f.id : null, f ? f.name : 'Biblioteca');
    };
  });
  async function doMove(fid, name){
    for (const id of ids) { const t = byId(id); if (t) { t.folderId = fid; await DB.put('tracks', t); } }
    closeSheet(); S.selectMode = false; S.selected.clear(); render();
    toast(`Movida${ids.length === 1 ? '' : 's'} a ${name}`);
  }
}
function folderMenu(f){
  sheet(`<h4>${esc(f.name)}</h4>
    <button class="opt" data-a="ren">${I.edit}Renombrar carpeta</button>
    <button class="opt danger" data-a="del">${I.trash}Borrar carpeta</button>`, s => {
    s.onclick = e => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'ren') askText('Renombrar carpeta', f.name, 'Guardar', async n => { f.name = n; await DB.put('folders', f); render(); });
      if (a === 'del') confirmSheet('¿Borrar carpeta?', 'Las canciones no se borran: vuelven a la Biblioteca.', 'Borrar carpeta', async () => {
        for (const t of S.tracks) if (t.folderId === f.id) { t.folderId = null; await DB.put('tracks', t); }
        await DB.del('folders', f.id); S.folders = S.folders.filter(x => x.id !== f.id); S.openFolder = null; render();
      });
    };
  });
}

/* ---------- Actualizar la app (botón en Ajustes) ---------- */
const APP_VERSION = 66; // igual que VERSION en sw.js
async function updateApp(){
  const btn = $('#appUpd'); if (!btn || btn.disabled) return;
  if (!navigator.onLine) return toast('Necesitas internet para actualizar');
  if (window.__importing) return toast('Espera a que terminen de guardarse las canciones');
  btn.disabled = true; btn.textContent = 'Buscando…';
  const done = m => { const b = $('#appUpd'); if (b) { b.disabled = false; b.textContent = 'Actualizar la app'; } toast(m); };
  try {
    const c = new AbortController(), to = setTimeout(() => c.abort(), 12000);
    const res = await fetch('sw.js', {cache:'no-store', signal:c.signal}); if (!res.ok) throw new Error('HTTP ' + res.status);
    const m = /VERSION = 'mimusica-v(\d+)'/.exec(await res.text()); clearTimeout(to);
    if (!m) throw new Error('versión desconocida');
    await applyBranding();
    if (+m[1] === APP_VERSION) return done('Ya tienes la última versión');
    btn.textContent = 'Actualizando…';
    sessionStorage.setItem('swReload', Date.now()); // evita que la página se recargue dos veces
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) { await reg.update().catch(() => {}); for (let i = 0; i < 40 && (reg.installing || reg.waiting); i++) await new Promise(r => setTimeout(r, 200)); }
    saveLast(); localStorage.setItem('justUpdated', '1'); location.reload();
  } catch (e) { console.warn('actualizar', e); done('No se pudo actualizar. Inténtalo luego.'); }
}

/* ---------- Ajustes: nombre, ícono y color ---------- */
const ACCENTS = ['#ff4d6d','#ff8a00','#ffd60a','#30d158','#64d2ff','#0a84ff','#bf5af2','#ff375f','#ffffff'];
function appName(){ return localStorage.getItem('appName') || 'Mi Música'; }
// Se dibuja al momento. El espacio usado y la carpeta tardan: se buscan aparte y solo se ponen si Ajustes sigue abierto
const stInfo = {usage: '', folder: ''};
async function settingsInfo(){
  let folder = '', usage = ''; if (canLinkFolder) { try { const h = await appFolder(); folder = h ? h.name : ''; } catch {} }
  try { const e = await navigator.storage.estimate(); usage = `${(e.usage/1048576).toFixed(0)} MB usados`; } catch {}
  const same = folder === stInfo.folder; stInfo.folder = folder; stInfo.usage = usage; if (S.tab !== 'settings') return;
  if (!same) return drawSettings(); const el = $('#stUse'); if (el) { el.textContent = usage; el.parentElement.style.display = usage ? '' : 'none'; }
}
function renderSettings(){ drawSettings(); settingsInfo(); }
function drawSettings(){
  $('#viewTitle').textContent = 'Ajustes';
  const icon = localStorage.getItem('iconData') || 'logo.png';
  const folderName = stInfo.folder;
  const acc = localStorage.getItem('accent') || ACCENTS[0];
  const usage = stInfo.usage;
  const totalMB = S.tracks.reduce((s,t)=>s+(t.size||0),0)/1048576;
  $('#view').innerHTML = `
  <div class="group"><h3>Versión</h3><div class="card">
    <div class="item"><span class="lbl">Versión instalada</span><span class="val">${APP_VERSION}</span></div>
    <button class="item" id="appUpd" style="width:100%;color:var(--accent);font-weight:600;justify-content:center">Actualizar la app</button></div>
    <p class="note">Trae los últimos cambios de la app. Tu música no se toca.</p></div>
  <div class="group"><h3>App en pantalla de inicio</h3>
    <div class="card">
      <div class="icon-edit"><div class="icon-prev" id="iconPrev" style="background-image:url('${icon}')"></div>
        <div class="btns"><button class="btn accent" id="pickIcon">Cambiar ícono</button>${localStorage.getItem('iconData') ? '<button class="btn" id="dlIcon">Descargar como logo.png</button><button class="btn" id="resetIcon">Usar logo.png</button>' : ''}</div></div>
      ${canLinkFolder ? `<div class="item"><span class="lbl">Carpeta de la app<div class="note" style="margin:2px 0 0">${folderName ? 'Tu logo y nombre se guardan ahí' : 'Para guardar tu logo y nombre en los archivos'}</div></span>
        ${folderName ? `<span class="val">${esc(folderName)}</span>` : ''}<button class="btn" id="linkFolder" style="padding:8px 12px">${folderName ? 'Cambiar' : 'Conectar'}</button></div>
        ${folderName ? `<button class="item btn" id="saveLogo" style="width:100%;border-radius:0;justify-content:center;color:var(--accent)">Guardar logo y nombre en la carpeta</button>` : ''}` : ''}
      <div class="item"><span class="lbl">Nombre</span><input type="text" id="nameIn" maxlength="30" value="${esc(appName())}"></div>
    </div>
    ${navigator.standalone === true ? `<p class="note">Aquí solo cambias el logo y el nombre <b>dentro</b> de la app. El iPhone no deja cambiar los de la pantalla de inicio después de agregarla. Para cambiarlos ahí:<br>
      1. Aquí abajo, toca <b>Guardar copia de todo</b> y guárdala en Archivos.<br>
      2. Abre esta página en <b>Safari</b>: <b>${esc(location.host + location.pathname.replace(/index\.html$/, ''))}</b><br>
      3. En Safari, ve a Ajustes y pon ahí el ícono y el nombre. Safari no ve los que pusiste en esta app.<br>
      4. Toca Compartir → <b>Agregar a pantalla de inicio</b>.<br>
      5. Abre la app nueva y toca <b>Restaurar copia</b>. Cuando veas tu música ahí, borra la vieja: al borrarla se borra lo que tenía guardado.`
    : `<p class="note">El nombre y el ícono se aplican al <b>agregar</b> la app a tu pantalla de inicio. Cámbialos aquí primero y luego agrégala. También puedes cambiar el nombre en la pantalla de "Agregar a inicio".<br>Si ya la tienes instalada, guarda antes una copia desde la app instalada (Ajustes → Copia de seguridad): al borrar el ícono viejo se borra su música.<br>Si no eliges un ícono, la app usa el archivo <b>logo.png</b> de su carpeta.`}</p>
  </div>
  <div class="group"><h3>Copia de seguridad</h3><div class="card">
    <button class="item" id="bkBtn" style="width:100%;color:var(--accent);font-weight:600;justify-content:center">Guardar copia de todo</button>
    <button class="item" id="rsBtn" style="width:100%;font-weight:600;justify-content:center">Restaurar copia</button>
    <button class="item" id="dpBtn" style="width:100%;font-weight:600;justify-content:center">Revisar canciones repetidas</button></div>
    <p class="note">Guarda en un solo archivo tus canciones, portadas, letras, playlists, carpetas y ajustes. Ponlo en Archivos → iCloud Drive. Si algún día se borra la app, con <b>Restaurar copia</b> vuelve todo.${localStorage.getItem('lastBackup') ? ' Última copia: ' + new Date(+localStorage.getItem('lastBackup')).toLocaleDateString() + '.' : ''}</p></div>
  <div class="group"><h3>Letras</h3><div class="card"><div class="item"><div class="txt"><div class="t">Letras guardadas sin internet</div><div class="a" id="lyCount">${S.tracks.filter(t => t.lyrics).length} de ${S.tracks.length} canciones</div></div></div>
    <button class="item" id="lyAll" style="width:100%;color:var(--accent);font-weight:600;justify-content:center">Descargar todas las letras</button></div>
    <p class="note">Hazlo una vez con Wi‑Fi. Las letras quedan en tu teléfono y salen aunque no tengas internet. Las canciones nuevas que añadas: vuelve a tocarlo.</p></div>
  <div class="group"><h3>Historial</h3><div class="card"><button class="item" id="openReport" style="width:100%"><span class="lbl" style="text-align:left">Reporte de más escuchadas</span><span class="chev">${I.chev}</span></button></div></div>
  ${ytKeyHTML()}
  <div class="group"><h3>Reproductor</h3><div class="card"><div class="chips" style="padding:12px">
    <button class="chip${artStyle()==='vinyl'?' on':''}" data-art="vinyl">Vinilo girando</button>
    <button class="chip${artStyle()==='jukebox'?' on':''}" data-art="jukebox">Jukebox</button>
    <button class="chip${artStyle()==='cassette'?' on':''}" data-art="cassette">Cassette</button>
    <button class="chip${artStyle()==='image'?' on':''}" data-art="image">Imagen de la canción</button></div></div></div>
  <div class="group"><h3>Display</h3><div class="card"><div class="chips" style="padding:12px">
    <button class="chip${displayMode()==='song'?' on':''}" data-display="song">Imagen de la canción</button>
    <button class="chip${displayMode()==='app'?' on':''}" data-display="app">Logo de la app</button></div>
    <div class="item"><div class="txt"><div class="a" style="white-space:normal">Lo que se ve en la pantalla de bloqueo y en notificaciones. Cambia con cada canción. Si una canción no tiene portada, se crea una con su nombre. Para ponerle tu propia imagen: ⋯ → Cambiar portada.</div></div></div></div></div>
  <div class="group"><h3>Pantalla de bloqueo</h3><div class="card"><div class="chips" style="padding:12px">
    <button class="chip${lockMode()==='skip'?' on':''}" data-lock="skip">−10 s / +10 s</button>
    <button class="chip${lockMode()==='track'?' on':''}" data-lock="track">Anterior / Siguiente</button></div></div>
    <p class="note">iOS solo deja mostrar uno de los dos pares de botones. Dentro de la app tienes ambos.</p></div>
  <div class="group"><h3>Color</h3><div class="card"><div class="swatches">${ACCENTS.map(c => `<button class="swatch${c===acc?' on':''}" data-acc="${c}" style="background:${c}"></button>`).join('')}</div></div></div>
  <div class="group"><h3>Almacenamiento</h3><div class="card">
    <div class="item"><span class="lbl">Canciones</span><span class="val">${S.tracks.length} · ${totalMB.toFixed(0)} MB</span></div>
    <div class="item"${usage ? '' : ' style="display:none"'}><span class="lbl">Espacio</span><span class="val" id="stUse">${usage}</span></div>
    <button class="item btn danger" id="wipe" style="width:100%;border-radius:0;justify-content:center">Borrar toda la música</button>
  </div>
  <p class="note">Toda tu música vive solo en este teléfono, dentro de la app. No necesita internet ni cuenta. Funciona con la pantalla bloqueada y mientras usas otras apps; controla la reproducción desde la pantalla de bloqueo o el Centro de control.</p></div>`;
  $('#nameIn').addEventListener('change', e => { const n = e.target.value.trim() || 'Mi Música'; localStorage.setItem('appName', n); applyBranding(); toast('Nombre guardado'); saveLogoToFolder(true); });
}
function applyAccent(){
  const c = localStorage.getItem('accent') || ACCENTS[0];
  document.documentElement.style.setProperty('--accent', c);
}
async function applyBranding(){
  const name = appName();
  const icon = localStorage.getItem('iconData');
  document.title = name;
  document.querySelector('meta[name="apple-mobile-web-app-title"]').content = name;
  document.querySelector('link[rel="apple-touch-icon"]').href = icon || 'logo.png';
  document.querySelector('link[rel="icon"]').href = icon || 'logo.png';
  $('#brandLogo').src = icon || 'logo.png';
  // Manifest personalizado: el service worker lo sirve en manifest.webmanifest
  try {
    const cache = await caches.open('mimusica-custom');
    const base = await (await fetch('manifest.webmanifest?orig=1', {cache:'no-store'})).json().catch(() => ({}));
    const m = Object.assign(base, {id:'./', name, short_name:name});
    if (icon) {
      const png = await (await fetch(icon)).blob();
      await cache.put('custom-icon.png', new Response(png, {headers:{'Content-Type':'image/png'}}));
      // Edge/Chrome descargan el ícono sin pasar por el service worker: va incrustado en el manifest
      m.icons = [{src:icon, sizes:'512x512', type:'image/png', purpose:'any'}, {src:icon, sizes:'192x192', type:'image/png', purpose:'any'}];
    } else await cache.delete('custom-icon.png');
    await cache.put('manifest.webmanifest', new Response(JSON.stringify(m), {headers:{'Content-Type':'application/manifest+json'}}));
    const link = document.querySelector('link[rel="manifest"]');
    link.href = 'manifest.webmanifest?v=' + Date.now();
  } catch (e) { console.warn('branding', e); }
}
/* Carpeta de la app en la computadora (Chrome/Edge): el logo se guarda ahí como logo.png */
const canLinkFolder = 'showDirectoryPicker' in window;
async function appFolder(){ const r = await DB.get('kv', 'appFolder'); return r && r.handle; }
async function linkAppFolder(){
  try {
    const handle = await showDirectoryPicker({id:'musi-app', mode:'readwrite'});
    await DB.put('kv', {id:'appFolder', handle});
    toast('Carpeta conectada: ' + handle.name);
    if (localStorage.getItem('iconData')) await saveLogoToFolder(true);
    render();
  } catch (e) { if (e.name !== 'AbortError') toast('No se pudo conectar la carpeta'); }
}
async function saveLogoToFolder(ask){
  const handle = await appFolder().catch(() => null);
  const data = localStorage.getItem('iconData');
  if (!handle) return false;
  try {
    let perm = await handle.queryPermission({mode:'readwrite'});
    if (perm !== 'granted' && ask) perm = await handle.requestPermission({mode:'readwrite'});
    if (perm !== 'granted') { toast('Toca "Guardar logo y nombre en la carpeta" para dar permiso'); return false; }
    if (data) {
      const blob = await (await fetch(data)).blob();
      const fh = await handle.getFileHandle('logo.png', {create:true});
      const w = await fh.createWritable(); await w.write(blob); await w.close();
    }
    // El nombre también queda guardado en los archivos de la app (pestaña del navegador y pantalla de inicio)
    const name = appName();
    const edit = async (file, fn) => {
      try {
        const fh = await handle.getFileHandle(file);
        const txt = await (await fh.getFile()).text();
        const out = fn(txt);
        if (out !== txt) { const w = await fh.createWritable(); await w.write(out); await w.close(); }
      } catch (e) { console.warn(file, e); }
    };
    const h = esc(name);
    await edit('index.html', t => t.replace(/<title>[^<]*<\/title>/, `<title>${h}</title>`)
      .replace(/(<meta name="apple-mobile-web-app-title" content=")[^"]*(")/, `$1${h}$2`));
    await edit('manifest.webmanifest', t => { try { const m = JSON.parse(t); m.name = m.short_name = name; return JSON.stringify(m, null, 2); } catch { return t; } });
    toast((data ? 'Logo y nombre guardados' : 'Nombre guardado') + ' en ' + handle.name);
    return true;
  } catch (e) { console.error(e); toast('No se pudo guardar el logo en la carpeta'); return false; }
}
async function setIconFromFile(file){
  try {
    const bmp = await createImageBitmap(file);
    const c = document.createElement('canvas'); c.width = c.height = 512;
    const x = c.getContext('2d');
    const s = Math.min(bmp.width, bmp.height);
    x.drawImage(bmp, (bmp.width - s)/2, (bmp.height - s)/2, s, s, 0, 0, 512, 512); // recorte cuadrado centrado
    localStorage.setItem('iconData', c.toDataURL('image/png'));
    await applyBranding();
    render(); toast('Ícono actualizado');
    saveLogoToFolder(true);
  } catch (e) { console.error(e); toast('No se pudo leer la imagen'); }
}

/* ---------- Hojas (menús) ---------- */
function sheet(html, onReady){
  $('#sheet').innerHTML = html;
  $('#sheetWrap').classList.remove('hidden');
  onReady && onReady($('#sheet'));
}
function closeSheet(){ $('#sheetWrap').classList.add('hidden'); $('#sheet').innerHTML = ''; }
$('#sheetWrap').addEventListener('click', e => { if (e.target.id === 'sheetWrap') closeSheet(); });

function askText(title, value, okLabel, cb){
  sheet(`<h4>${esc(title)}</h4><input class="field" id="askIn" value="${esc(value || '')}" maxlength="80">
    <div class="bar"><button class="btn" id="askNo">Cancelar</button><button class="btn accent" id="askOk">${esc(okLabel)}</button></div>`, s => {
    const inp = s.querySelector('#askIn'); setTimeout(() => inp.focus(), 50);
    s.querySelector('#askNo').onclick = closeSheet;
    const ok = () => { const v = inp.value.trim(); if (!v) return; closeSheet(); cb(v); };
    s.querySelector('#askOk').onclick = ok;
    inp.onkeydown = e => { if (e.key === 'Enter') ok(); };
  });
}
function confirmSheet(title, sub, okLabel, cb){
  sheet(`<h4>${esc(title)}</h4>${sub ? `<div class="sub">${esc(sub)}</div>` : ''}
    <div class="bar"><button class="btn" id="cNo">Cancelar</button><button class="btn danger" id="cOk" style="background:var(--bg3)">${esc(okLabel)}</button></div>`, s => {
    s.querySelector('#cNo').onclick = closeSheet;
    s.querySelector('#cOk').onclick = () => { closeSheet(); cb(); };
  });
}
function trackMenu(id){
  const t = byId(id); if (!t) return;
  const inPl = S.tab === 'playlists' && S.openPl;
  sheet(`<h4>${esc(t.title)}</h4><div class="sub">${esc(t.artist)}</div>
    <button class="opt" data-a="next">${I.queueNext}Reproducir a continuación</button>
    <button class="opt" data-a="queue">${I.queue}Añadir a la cola</button>
    <button class="opt" data-a="pl">${I.plus}Añadir a playlist</button>
    <button class="opt" data-a="folder">${I.folder}Mover a carpeta</button>
    <button class="opt" data-a="edit">${I.edit}Editar título y artista</button>
    <button class="opt" data-a="cover">${I.image}Cambiar portada</button>
    ${inPl ? `<button class="opt danger" data-a="unpl">${I.trash}Quitar de esta playlist</button>` : ''}
    <button class="opt danger" data-a="del">${I.trash}Borrar del teléfono</button>`, s => {
    s.onclick = e => {
      const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
      if (a === 'next' || a === 'queue') {
        if (!S.queue.length) { closeSheet(); return playTrack(id, [id]); }
        S.queue.splice(a === 'next' ? S.qi + 1 : S.queue.length, 0, id);
        closeSheet(); toast(a === 'next' ? 'Sonará a continuación' : 'Añadida a la cola');
      }
      if (a === 'pl') addToPlaylistMenu([id]);
      if (a === 'folder') moveToFolderMenu([id]);
      if (a === 'edit') editTrack(t);
      if (a === 'cover') pickCover(t);
      if (a === 'unpl') { const pl = S.playlists.find(p => p.id === S.openPl); pl.trackIds = pl.trackIds.filter(x => x !== id); DB.put('playlists', pl); closeSheet(); render(); }
      if (a === 'del') confirmSheet('¿Borrar canción?', t.title, 'Borrar', () => deleteTrack(id));
    };
  });
}
function editTrack(t){
  sheet(`<h4>Editar canción</h4>
    <input class="field" id="eT" value="${esc(t.title)}" placeholder="Título">
    <input class="field" id="eA" value="${esc(t.artist)}" placeholder="Artista">
    <input class="field" id="eL" value="${esc(t.album)}" placeholder="Álbum">
    <div class="bar"><button class="btn" id="eNo">Cancelar</button><button class="btn accent" id="eOk">Guardar</button></div>`, s => {
    s.querySelector('#eNo').onclick = closeSheet;
    s.querySelector('#eOk').onclick = async () => {
      t.title = s.querySelector('#eT').value.trim() || t.title;
      t.artist = s.querySelector('#eA').value.trim() || 'Artista desconocido';
      t.album = s.querySelector('#eL').value.trim();
      await DB.put('tracks', t); closeSheet(); render(); if (t.id === currentId) updateNowPlaying();
    };
  });
}
// Imagen de la canción para la pantalla de bloqueo (iPhone no muestra enlaces blob:, así que va como data:)
// Estilo del reproductor y cuál sigue al tocar el botón (vinyl.js, jukebox.js, cassette.js)
const ART_NEXT = { vinyl: 'jukebox', jukebox: 'cassette', cassette: 'image', image: 'vinyl' };
const artStyle = () => { const v = localStorage.getItem('artStyle'); return ART_NEXT[v] ? v : 'vinyl'; };
function displayMode(){ return localStorage.getItem('displayMode') || 'song'; }
const songArtCache = new Map();
async function songArt(t){
  const key = t.id + ':' + (t.cover ? t.cover.size : 'gen') + ':' + t.title;
  if (songArtCache.has(key)) return songArtCache.get(key);
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
  if (t.cover) {
    const img = await createImageBitmap(t.cover);
    const s = Math.min(img.width, img.height);
    g.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 512, 512);
  } else {
    // Sin portada: una imagen propia para cada canción (colores según el título)
    let h = 0; for (const ch of t.title + '|' + t.artist) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const h1 = h % 360, h2 = (h1 + 40 + (h >> 9) % 80) % 360;
    const gr = g.createLinearGradient(0, 0, 512, 512);
    gr.addColorStop(0, `hsl(${h1} 70% 52%)`); gr.addColorStop(1, `hsl(${h2} 65% 30%)`);
    g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
    g.globalAlpha = .14; g.fillStyle = '#fff';
    g.beginPath(); g.arc(420, 90, 170, 0, 7); g.fill(); g.beginPath(); g.arc(60, 470, 120, 0, 7); g.fill();
    g.globalAlpha = 1; g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
    const words = t.title.replace(/\s+/g, ' ').trim().split(' '); const lines = []; let line = '';
    g.font = '700 54px -apple-system, system-ui, sans-serif';
    for (const w of words) { const test = line ? line + ' ' + w : w; if (g.measureText(test).width > 440 && line) { lines.push(line); line = w; } else line = test; if (lines.length === 4) break; }
    if (lines.length < 4 && line) lines.push(line);
    lines.slice(0, 4).forEach((l, i) => g.fillText(l.length > 18 ? l.slice(0, 17) + '…' : l, 36, 300 + i * 62 - (lines.length - 1) * 31));
    g.globalAlpha = .75; g.font = '500 30px -apple-system, system-ui, sans-serif';
    g.fillText((t.artist || '').slice(0, 26), 36, 470);
  }
  const url = c.toDataURL('image/jpeg', .85);
  songArtCache.clear(); songArtCache.set(key, url);
  return url;
}
function pickCover(t){
  closeSheet();
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
  inp.onchange = async () => {
    if (!inp.files[0]) return;
    t.cover = await shrinkCover(inp.files[0]);
    if (coverURLs.has(t.id)) { URL.revokeObjectURL(coverURLs.get(t.id)); coverURLs.delete(t.id); }
    await DB.put('tracks', t); render(); if (t.id === currentId) updateNowPlaying();
  };
  inp.click();
}
async function deleteTrack(id, quiet){
  await DB.del('audio', id); await DB.del('tracks', id);
  S.tracks = S.tracks.filter(t => t.id !== id);
  for (const p of S.playlists) if (p.trackIds.includes(id)) { p.trackIds = p.trackIds.filter(x => x !== id); await DB.put('playlists', p); }
  const qi = S.queue.indexOf(id);
  if (qi > -1) { S.queue.splice(qi, 1); if (qi < S.qi) S.qi--; }
  if (currentId === id) { audio.pause(); audio.removeAttribute('src'); currentId = null; updateNowPlaying(); }
  if (!quiet) { render(); toast('Canción borrada'); }
}
function addToPlaylistMenu(ids){
  sheet(`<h4>Añadir a playlist</h4>
    <button class="opt" data-new="1">${I.plus}Nueva playlist</button>
    ${S.playlists.map(p => `<button class="opt" data-p="${p.id}">${I.list}${esc(p.name)}</button>`).join('')}`, s => {
    s.onclick = async e => {
      const b = e.target.closest('.opt'); if (!b) return;
      if (b.dataset.new) return askText('Nueva playlist', '', 'Crear', async name => { const p = await createPlaylist(name); addIds(p, ids); });
      addIds(S.playlists.find(p => p.id === b.dataset.p), ids);
    };
  });
  async function addIds(p, ids){
    const before = p.trackIds.length;
    for (const id of ids) if (!p.trackIds.includes(id)) p.trackIds.push(id);
    await DB.put('playlists', p); closeSheet(); render();
    toast(p.trackIds.length > before ? `Añadida a ${p.name}` : 'Ya estaba en la playlist');
  }
}
async function createPlaylist(name){
  const p = {id:uid(), name, trackIds:[], created:Date.now()};
  await DB.put('playlists', p); S.playlists.push(p); return p;
}
function pickSongsForPlaylist(pl){
  const chosen = new Set();
  sheet(`<h4>Añadir a "${esc(pl.name)}"</h4>
    <ul class="list">${sortedTracks().filter(t => !pl.trackIds.includes(t.id)).map(t => `<li class="track" data-pick="${t.id}">${artHTML(t)}<div class="meta"><div class="txt"><div class="t">${esc(t.title)}</div><div class="a">${esc(t.artist)}</div></div><span class="chk" style="font-size:22px;color:var(--accent)">○</span></div></li>`).join('') || '<div class="empty">Ya están todas tus canciones.</div>'}</ul>
    <div class="bar" style="position:sticky;bottom:0;background:var(--bg2);padding-top:8px"><button class="btn" id="pkNo">Cancelar</button><button class="btn accent" id="pkOk">Añadir</button></div>`, s => {
    s.querySelectorAll('[data-pick]').forEach(li => li.onclick = () => {
      const id = li.dataset.pick;
      chosen.has(id) ? chosen.delete(id) : chosen.add(id);
      li.querySelector('.chk').textContent = chosen.has(id) ? '●' : '○';
    });
    s.querySelector('#pkNo').onclick = closeSheet;
    s.querySelector('#pkOk').onclick = async () => { pl.trackIds.push(...chosen); await DB.put('playlists', pl); closeSheet(); render(); };
  });
}
function playlistMenu(pl){
  sheet(`<h4>${esc(pl.name)}</h4>
    <button class="opt" data-a="ren">${I.edit}Renombrar</button>
    <button class="opt danger" data-a="del">${I.trash}Borrar playlist</button>`, s => {
    s.onclick = e => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'ren') askText('Renombrar playlist', pl.name, 'Guardar', async n => { pl.name = n; await DB.put('playlists', pl); render(); });
      if (a === 'del') confirmSheet('¿Borrar playlist?', 'Las canciones se quedan en tu biblioteca.', 'Borrar', async () => {
        await DB.del('playlists', pl.id); S.playlists = S.playlists.filter(p => p.id !== pl.id); S.openPl = null; render();
      });
    };
  });
}
function queueSheet(){
  const items = S.queue.slice(S.qi).map(byId).filter(Boolean);
  sheet(`<h4>A continuación</h4><ul class="list">${items.map((t, k) => `<li class="track${k===0?' playing':''}" data-qi="${S.qi + k}">${artHTML(t)}<div class="meta"><div class="txt"><div class="t">${esc(t.title)}</div><div class="a">${esc(t.artist)}</div></div></div></li>`).join('')}</ul>`, s => {
    s.querySelectorAll('[data-qi]').forEach(li => li.onclick = () => { playIndex(+li.dataset.qi); closeSheet(); });
  });
}
function sleepSheet(){
  const opts = [[15,'15 minutos'],[30,'30 minutos'],[45,'45 minutos'],[60,'1 hora'],['end','Al terminar la canción'],[0,'Apagar temporizador']];
  sheet(`<h4>Temporizador</h4>${S.sleepAt ? `<div class="sub">Se detiene a las ${new Date(S.sleepAt).toLocaleTimeString([], {hour:'numeric', minute:'2-digit'})}</div>` : ''}
    ${opts.map(([v,l]) => `<button class="opt" data-v="${v}">${l}</button>`).join('')}`, s => {
    s.onclick = e => {
      const b = e.target.closest('[data-v]'); if (!b) return;
      clearTimeout(S.sleepTimer); S.sleepAt = 0; S.sleepEndOfTrack = false;
      if (b.dataset.v === 'end') S.sleepEndOfTrack = true;
      else if (+b.dataset.v) { const ms = +b.dataset.v*60000; S.sleepAt = Date.now() + ms; S.sleepTimer = setTimeout(() => { audio.pause(); S.sleepAt = 0; updateSleepBtn(); }, ms); }
      updateSleepBtn(); closeSheet();
    };
  });
}
function updateSleepBtn(){ $('#btnSleep').classList.toggle('on', !!(S.sleepAt || S.sleepEndOfTrack)); }
// Respaldo del temporizador por si iOS congela el setTimeout en segundo plano
audio.addEventListener('timeupdate', () => { if (S.sleepAt && Date.now() >= S.sleepAt) { audio.pause(); S.sleepAt = 0; updateSleepBtn(); } });

function toast(msg){
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2200);
}

/* ---------- Eventos ---------- */
document.querySelectorAll('[data-icon]').forEach(el => el.innerHTML = I[el.dataset.icon]);
$('#miniNext').innerHTML = I.next; $('#btnNext').innerHTML = I.next; $('#btnPrev').innerHTML = I.prev;
$('#btnShuffle').innerHTML = I.shuffle;
function syncModes(){
  $('#btnShuffle').classList.toggle('on', S.shuffle);
  $('#btnRepeat').innerHTML = S.repeat === 'one' ? I.repeat1 : I.repeat;
  $('#btnRepeat').classList.toggle('on', S.repeat !== 'off');
}
document.querySelector('.tabbar').addEventListener('click', e => {
  const b = e.target.closest('[data-tab]'); if (!b) return;
  const wasOpen = $('#player').classList.contains('open');
  if (b.dataset.tab === 'music' && currentId) return wasOpen ? closePlayer() : openPlayer();
  if (b.dataset.tab === 'online' && S.tab === 'online' && !wasOpen) { FN.song = FN.artist = null; FN.from = []; } // tocar Buscar otra vez vuelve a los resultados
  if (wasOpen) closePlayer();
  else if (S.tab === b.dataset.tab) { S.openPl = null; S.openFolder = null; }
  S.selectMode = false; S.selected.clear(); S.query = '';
  S.tab = b.dataset.tab; screenKey = ''; render(); // empieza arriba
});
$('#fileInput').addEventListener('change', e => { importFiles(e.target.files, {folderId: S.openFolder}); e.target.value = ''; });
$('#dirInput').addEventListener('change', e => { importFiles(e.target.files, {update:true}); e.target.value = ''; });
$('#updInput').addEventListener('change', e => { importFiles(e.target.files, {update:true}); e.target.value = ''; });
$('#iconInput').addEventListener('change', e => { if (e.target.files[0]) setIconFromFile(e.target.files[0]); e.target.value = ''; });

document.addEventListener('click', e => {
  const t = e.target;
  const more = t.closest('[data-more]');
  if (more) { e.stopPropagation(); return trackMenu(more.dataset.more); }
  if (t.closest('#addBtn') || t.closest('#emptyUpload')) return $('#fileInput').click();
  if (t.closest('#updBtn')) return updateSheet();
  if (t.closest('#openDevices')) { S.tab = 'devices'; render(); $('#view').scrollTop = 0; return; }
  if (t.closest('#selBtn')) { S.selectMode = !S.selectMode; S.selected.clear(); return render(); }
  if (t.closest('#selAll')) { const ids = visibleIds(); if (S.selected.size) S.selected.clear(); else ids.forEach(i => S.selected.add(i)); return render(); }
  if (t.closest('#selMove')) return S.selected.size && moveToFolderMenu([...S.selected]);
  if (t.closest('#selPl')) return S.selected.size && addToPlaylistMenu([...S.selected]);
  if (t.closest('#selDel')) { const ids = [...S.selected]; if (!ids.length) return; return confirmSheet(`¿Borrar ${ids.length} canci${ids.length === 1 ? 'ón' : 'ones'} del teléfono?`, '', 'Borrar', async () => { for (const id of ids) await deleteTrack(id, true); exitSelect(); toast('Borradas'); }); }
  const chip = t.closest('[data-sort]'); if (chip) { S.sort = chip.dataset.sort; localStorage.setItem('sort', S.sort); return render(); }
  if (t.closest('#newFolder')) return askText('Nueva carpeta', '', 'Crear', async n => { await folderByName(n); render(); });
  const fr = t.closest('[data-folder]'); if (fr && !S.selectMode) { S.openFolder = fr.dataset.folder; S.query = ''; render(); $('#view').scrollTop = 0; return; }
  if (t.closest('#fBack')) { S.openFolder = null; S.query = ''; S.selectMode = false; S.selected.clear(); return render(); }
  if (t.closest('#fMore')) { const f = S.folders.find(x => x.id === S.openFolder); return f && folderMenu(f); }
  if (t.closest('#fAddSongs')) { S.openFolder = null; S.selectMode = true; S.selected.clear(); render(); return toast('Marca canciones y toca Mover'); }
  if (t.closest('#tipX')) { localStorage.setItem('tipClosed', '1'); return render(); }
  if (t.closest('#playAll')) { const l = S.openFolder ? filtered(folderTracks(S.openFolder)) : filtered(sortedTracks()); if (l.length) { S.shuffle = false; saveModes(); playTrack(l[0].id, l.map(x=>x.id)); } return; }
  if (t.closest('#shuffleAll')) { const l = S.openFolder ? filtered(folderTracks(S.openFolder)) : filtered(sortedTracks()); if (l.length) { S.shuffle = true; saveModes(); setQueue(l.map(x=>x.id), null); playIndex(0); } return; }
  if (t.closest('#newPl') || t.closest('#newPl2')) return askText('Nueva playlist', '', 'Crear', async n => { await createPlaylist(n); render(); });
  const card = t.closest('[data-pl]'); if (card) { S.openPl = card.dataset.pl; render(); $('#view').scrollTop = 0; return; }
  if (t.closest('#plBack')) { S.openPl = null; return render(); }
  const pl = S.playlists.find(p => p.id === S.openPl);
  if (pl) {
    const ids = pl.trackIds.filter(byId);
    if (t.closest('#plPlay')) { S.shuffle = false; saveModes(); return playTrack(ids[0], ids); }
    if (t.closest('#plShuffle')) { S.shuffle = true; saveModes(); setQueue(ids, null); return playIndex(0); }
    if (t.closest('#plAddSongs')) return pickSongsForPlaylist(pl);
    if (t.closest('#plMore')) return playlistMenu(pl);
  }
  if (t.closest('#appUpd')) return updateApp();
  if (t.closest('#pickIcon')) return $('#iconInput').click();
  if (t.closest('#bkBtn')) return backupSheet();
  if (t.closest('#rsBtn')) return restorePick();
  if (t.closest('#dpBtn')) return dupesSheet();
  if (t.closest('#lyAll')) return typeof downloadAllLyrics === 'function' && downloadAllLyrics();
  const ar = t.closest('[data-art]'); if (ar) return setArtStyle(ar.dataset.art);
  const dm = t.closest('[data-display]'); if (dm) { localStorage.setItem('displayMode', dm.dataset.display); updateNowPlaying(); render(); return toast('Display actualizado'); }
  const lk = t.closest('[data-lock]'); if (lk) { localStorage.setItem('lockMode', lk.dataset.lock); setupMediaSession(); render(); return toast('Pantalla de bloqueo actualizada'); }
  if (t.closest('#linkFolder')) return linkAppFolder();
  if (t.closest('#saveLogo')) return saveLogoToFolder(true);
  if (t.closest('#dlIcon')) { const a = document.createElement('a'); a.href = localStorage.getItem('iconData'); a.download = 'logo.png'; document.body.appendChild(a); a.click(); a.remove(); return toast('Guarda logo.png en la carpeta de la app'); }
  if (t.closest('#resetIcon')) { localStorage.removeItem('iconData'); applyBranding(); render(); return toast('Usando logo.png'); }
  const sw = t.closest('[data-acc]'); if (sw) { localStorage.setItem('accent', sw.dataset.acc); applyAccent(); return render(); }
  if (t.closest('#wipe')) return confirmSheet('¿Borrar toda la música?', 'Se borran todas las canciones y playlists de este teléfono.', 'Borrar todo', async () => {
    audio.pause(); audio.removeAttribute('src'); currentId = null;
    for (const s of ['tracks','audio','playlists','folders']) await DB.tx(s, 'readwrite', st => st.clear());
    S.tracks = []; S.remote = []; S.playlists = []; S.folders = []; S.queue = []; S.qi = -1; updateNowPlaying(); render(); toast('Todo borrado');
  });
  const row = t.closest('#view .track[data-id]');
  if (row) {
    const id = row.dataset.id;
    if (S.selectMode) { S.selected.has(id) ? S.selected.delete(id) : S.selected.add(id); row.querySelector('.selchk')?.classList.toggle('on', S.selected.has(id)); return renderSelBar(); }
    if (id === currentId) { hideMini(false); return openPlayer(); }
    return playTrack(id, visibleIds());
  }
});
// La "x" de los buscadores (styles.css la esconde cuando no hay texto)
const clearX = '<button type="button" class="s-x" aria-label="Borrar la búsqueda">✕</button>';
document.addEventListener('click', e => {
  const x = e.target.closest('.s-x'); if (!x) return;
  e.preventDefault(); const i = x.parentNode.querySelector('input'); i.value = ''; i.focus(); i.dispatchEvent(new Event('input', {bubbles: true}));
});
document.addEventListener('input', e => {
  if (e.target.id === 'q') {
    S.query = e.target.value;
    const pos = e.target.selectionStart;
    render();
    const q = $('#q'); if (q) { q.focus(); try { q.setSelectionRange(pos, pos); } catch {} }
  }
});
function saveModes(){ localStorage.setItem('shuffle', S.shuffle ? '1' : '0'); localStorage.setItem('repeat', S.repeat); syncModes(); }

$('#miniPlay').onclick = e => { e.stopPropagation(); toggle(); };
$('#miniNext').onclick = e => { e.stopPropagation(); next(); };
$('#miniHide').onclick = e => { e.stopPropagation(); hideMini(true); };
$('#miniUp').innerHTML = I.chev; $('#miniUp').onclick = () => hideMini(false);
{ let y = null; $('#mini').addEventListener('touchstart', e => { y = e.touches[0].clientY; }, {passive: true}); $('#mini').addEventListener('touchend', e => { if (y !== null && e.changedTouches[0].clientY - y > 28) hideMini(true); y = null; }, {passive: true}); } // también deslizándola hacia abajo
$('#mini').classList.toggle('off', !!localStorage.getItem('miniOff'));
$('#miniOpen').onclick = openPlayer; $('#miniArt').onclick = openPlayer;
$('#btnPlay').onclick = toggle; $('#btnNext').onclick = () => next(); $('#btnPrev').onclick = prev;
$('#btnShuffle').onclick = () => {
  S.shuffle = !S.shuffle; saveModes();
  if (S.contextIds.length && currentId) {
    if (S.shuffle) { const rest = shuffleArr(S.contextIds.filter(i => i !== currentId)); S.queue = [currentId, ...rest]; S.qi = 0; }
    else { S.queue = S.contextIds.slice(); S.qi = Math.max(0, S.queue.indexOf(currentId)); }
  }
  toast(S.shuffle ? 'Aleatorio activado' : 'Aleatorio desactivado');
};
$('#btnRepeat').onclick = () => { S.repeat = {off:'all', all:'one', one:'off'}[S.repeat]; saveModes(); toast({off:'Repetir desactivado', all:'Repetir todo', one:'Repetir una'}[S.repeat]); };
$('#btnQueue').onclick = queueSheet;
$('#btnBack10').onclick = () => skip(-10);
$('#btnFwd10').onclick = () => skip(10);
$('#btnSleep').onclick = sleepSheet;
$('#btnAddPl').onclick = () => currentId && addToPlaylistMenu([currentId]);
$('#playerClose').onclick = closePlayer;
const seek = $('#seek');
seek.addEventListener('input', () => { seeking = true; const d = audio.duration || 0; $('#tCur').textContent = fmt(seek.value/1000*d); seek.style.setProperty('--p', seek.value/10 + '%'); });
seek.addEventListener('change', () => { const d = audio.duration || 0; if (d) audio.currentTime = seek.value/1000*d; seeking = false; });

function applySleepMode(){ const on = localStorage.getItem('sleepMode') === '1'; $('#player').classList.toggle('sleep', on); document.documentElement.classList.toggle('sleepon', on && $('#player').classList.contains('open')); $('#btnSleepMode').classList.toggle('on', on); document.querySelector('meta[name=theme-color]')?.setAttribute('content', on && $('#player').classList.contains('open') ? '#000000' : '#111114'); }
$('#btnSleepMode').onclick = e => { e.stopPropagation(); localStorage.setItem('sleepMode', localStorage.getItem('sleepMode') === '1' ? '0' : '1'); applySleepMode(); toast(localStorage.getItem('sleepMode') === '1' ? 'Modo dormir activado' : 'Modo dormir apagado'); };
function openPlayer(){ if (currentId) { $('#player').classList.add('open'); applySleepMode(); syncTabs(); } }
function closePlayer(){ $('#player').classList.remove('open'); applySleepMode(); if (S.tab === 'music') { S.tab = 'library'; render(); } else syncTabs(); }
// Deslizar hacia abajo para cerrar el reproductor
(() => {
  let y0 = null; const p = $('#player');
  p.addEventListener('touchstart', e => { if (e.target.closest('.seek')) return; y0 = e.touches[0].clientY; }, {passive:true});
  p.addEventListener('touchmove', e => { if (y0 == null) return; const dy = e.touches[0].clientY - y0; if (dy > 0) { p.style.transition = 'none'; p.style.transform = `translateY(${dy}px)`; } }, {passive:true});
  p.addEventListener('touchend', e => { if (y0 == null) return; const dy = e.changedTouches[0].clientY - y0; p.style.transition = ''; p.style.transform = ''; if (dy > 120) closePlayer(); y0 = null; });
})();

/* ---------- Inicio ---------- */
(async function init(){
  applyAccent(); syncModes(); setupMediaSession();
  if (document.readyState === 'loading') await new Promise(r => document.addEventListener('DOMContentLoaded', r, {once:true})); // los demás archivos .js ya cargaron
  if ('serviceWorker' in navigator) {
    try { await navigator.serviceWorker.register('sw.js'); } catch (e) { console.warn('SW', e); }
  }
  await DB.open();
  const allT = await DB.all('tracks');
  S.tracks = allT.filter(t => !t.remote); S.remote = allT.filter(t => t.remote);
  for (const t of allT) if (!hasText(t.title)) { t.title = titleFromName(t.fname); DB.put('tracks', t); }
  S.playlists = (await DB.all('playlists')).sort((a,b) => a.created - b.created);
  S.folders = await DB.all('folders');
  try {
    const last = JSON.parse(localStorage.getItem('last') || 'null');
    if (last && last.queue) {
      S.queue = last.queue.filter(byId); S.contextIds = (last.ctx || last.queue).filter(byId);
      const cur = last.queue[last.qi];
      S.qi = Math.max(0, S.queue.indexOf(cur));
      if (S.queue.length) {
        const resumeAt = last.id === S.queue[S.qi] ? (last.t || 0) : 0;
        await playIndex(S.qi, false);
        if (resumeAt > 0) audio.addEventListener('loadedmetadata', () => { try { audio.currentTime = resumeAt; syncTime(); } catch {} }, {once:true});
      }
    }
  } catch {}
  render();
  if (localStorage.getItem('justUpdated')) { localStorage.removeItem('justUpdated'); toast('App actualizada: versión ' + APP_VERSION); }
  applyBranding();
  if (typeof devicesInit === 'function') devicesInit();
  historyInit();
  setTimeout(backfillVideoCovers, 2000);
})();
