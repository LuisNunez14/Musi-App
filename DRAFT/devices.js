/* Dispositivos: escuchar la música de tu otro equipo (teléfono ⇄ computadora).
   Conexión directa entre los dos equipos (WebRTC con PeerJS). Las canciones se descargan
   completas antes de sonar y se guardan en "Escuchadas de otros dispositivos" por 30 días. */
'use strict';

const DEV = {
  peer: null, hostConns: new Map(),      // equipos conectados a este (cuando comparto)
  client: null,                          // equipo al que estoy conectado {code, name, tracks, status, conn}
  pending: new Map(), reqSeq: 0, dl: new Map(),
  browse: false, q: '', peerState: 'off', idRetries: 0,
};
const DEV_PREFIX = 'musiapp-lnz-';
const DEV_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const REMOTE_DAYS = 30;
const DAY = 864e5;

function genCode(){ let c = ''; for (const x of crypto.getRandomValues(new Uint8Array(6))) c += DEV_CHARS[x % DEV_CHARS.length]; return c; }
function devName(){ return localStorage.getItem('devName') || (/iphone/i.test(navigator.userAgent) ? 'iPhone' : /ipad/i.test(navigator.userAgent) ? 'iPad' : /android/i.test(navigator.userAgent) ? 'Teléfono' : 'Computadora'); }
function myCode(){ let c = localStorage.getItem('devCode'); if (!c) { c = genCode(); localStorage.setItem('devCode', c); } return c; }
function isHosting(){ return localStorage.getItem('devHosting') === '1'; }
function savedDevices(){ try { return JSON.parse(localStorage.getItem('devSaved') || '[]'); } catch { return []; } }
function setSavedDevices(l){ localStorage.setItem('devSaved', JSON.stringify(l)); }
function pairLink(){ return location.origin + location.pathname + '#pair=' + myCode(); }
function cleanCode(s){ const m = String(s || '').match(/pair=([A-Za-z0-9]{6})/); return (m ? m[1] : String(s || '')).toUpperCase().replace(/[^A-Z0-9]/g, ''); }
function devRerender(){ if (S.tab === 'devices') render(); }

/* ---------- Huella: reconoce la misma canción en los dos equipos ---------- */
async function fingerprint(blob){
  const n = 65536;
  const a = new Uint8Array(await blob.slice(0, n).arrayBuffer());
  const b = blob.size > n ? new Uint8Array(await blob.slice(Math.max(n, blob.size - n)).arrayBuffer()) : new Uint8Array(0);
  const buf = new Uint8Array(a.length + b.length + 8);
  buf.set(a, 0); buf.set(b, a.length);
  new DataView(buf.buffer).setFloat64(a.length + b.length, blob.size);
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', buf));
  return [...h.slice(0, 12)].map(x => x.toString(16).padStart(2, '0')).join('');
}
const allLocal = () => S.tracks.concat(S.remote);
const findByFp = fp => fp && (S.tracks.find(t => t.fp === fp) || S.remote.find(t => t.fp === fp));
async function backfillFingerprints(){
  for (const t of allLocal()) {
    if (t.fp) continue;
    try { const rec = await DB.get('audio', t.id); if (rec) { t.fp = await fingerprint(rec.blob); await DB.put('tracks', t); } } catch {}
  }
}

/* ---------- Escuchadas de otros dispositivos: se borran a los 30 días ---------- */
async function cleanupRemote(){
  const now = Date.now();
  for (const t of S.remote.slice()) if (t.expires && t.expires < now) await removeRemote(t.id, true);
}
async function removeRemote(id, quiet){
  if (currentId === id) { audio.pause(); audio.removeAttribute('src'); currentId = null; updateNowPlaying(); }
  await DB.del('audio', id); await DB.del('tracks', id);
  S.remote = S.remote.filter(t => t.id !== id);
  const qi = S.queue.indexOf(id); if (qi > -1) { S.queue.splice(qi, 1); if (qi < S.qi) S.qi--; }
  if (!quiet) { devRerender(); toast('Borrada'); }
}
async function keepRemote(id){
  const t = S.remote.find(x => x.id === id); if (!t) return null;
  const dup = t.fp && S.tracks.find(x => x.fp === t.fp);
  if (dup) { await removeRemote(id, true); toast('Ya la tenías en tu biblioteca'); devRerender(); return dup.id; }
  t.remote = false; delete t.expires;
  await DB.put('tracks', t);
  S.remote = S.remote.filter(x => x.id !== id); S.tracks.push(t);
  devRerender(); toast('Guardada en tu biblioteca');
  return t.id;
}

/* ---------- Conexión ---------- */
function ensurePeer(){
  if (!window.Peer) return Promise.reject(new Error('nolib'));
  if (DEV.peer && !DEV.peer.destroyed) {
    if (DEV.peer.open) return Promise.resolve(DEV.peer);
    if (DEV.peer.disconnected) try { DEV.peer.reconnect(); } catch {}
    return DEV.peerReady || Promise.resolve(DEV.peer);
  }
  DEV.peerState = 'connecting';
  DEV.peerReady = new Promise((res, rej) => {
    let extra = {}; try { extra = JSON.parse(localStorage.getItem('peerServer') || '{}'); } catch {} // solo para pruebas
    const p = new Peer(DEV_PREFIX + myCode(), Object.assign({debug: 0}, extra));
    DEV.peer = p;
    let settled = false;
    p.on('open', () => { DEV.peerState = 'on'; DEV.idRetries = 0; settled = true; res(p); devRerender(); });
    p.on('connection', onIncoming);
    p.on('disconnected', () => { DEV.peerState = 'connecting'; setTimeout(() => { if (DEV.peer === p && !p.destroyed && p.disconnected) try { p.reconnect(); } catch {} }, 2500); });
    p.on('error', e => {
      console.warn('peer', e.type, e);
      if (e.type === 'unavailable-id') {
        // El código sigue "ocupado" un momento tras recargar: reintentar antes de cambiarlo
        p.destroy(); DEV.peer = null;
        if (++DEV.idRetries > 4) { localStorage.setItem('devCode', genCode()); DEV.idRetries = 0; }
        setTimeout(() => ensurePeer().then(v => { if (!settled) { settled = true; res(v); } }, err => { if (!settled) { settled = true; rej(err); } }), 3000);
        return;
      }
      if (e.type === 'peer-unavailable') { clientFail('No se encontró ese dispositivo. Abre la app allá y activa "Compartir mi música".'); return; }
      if (!settled) { settled = true; DEV.peerState = 'off'; rej(e); devRerender(); }
    });
  });
  return DEV.peerReady;
}

/* Cuando este equipo comparte */
function onIncoming(conn){
  conn.on('open', () => {
    if (!isHosting()) { conn.send({type: 'denied'}); setTimeout(() => conn.close(), 800); }
  });
  conn.on('data', d => hostHandle(conn, d));
  conn.on('close', () => { if (DEV.hostConns.delete(conn.peer)) devRerender(); });
}
function libraryPayload(){
  return sortedTracks().map(t => ({id: t.id, title: t.title, artist: t.artist, album: t.album || '', duration: t.duration || 0, size: t.size || 0, fp: t.fp || ''}));
}
async function hostHandle(conn, d){
  if (!d || typeof d !== 'object' || !isHosting()) return;
  if (d.type === 'hello') {
    DEV.hostConns.set(conn.peer, {conn, name: String(d.name || 'Dispositivo').slice(0, 40)});
    conn.send({type: 'library', name: devName(), tracks: libraryPayload()});
    toast('Conectado: ' + String(d.name || 'Dispositivo').slice(0, 40));
    devRerender();
  } else if (d.type === 'get') sendSong(conn, d);
  else if (d.type === 'refresh') conn.send({type: 'library', name: devName(), tracks: libraryPayload()});
}
async function sendSong(conn, d){
  const t = S.tracks.find(x => x.id === d.id);
  const rec = t && await DB.get('audio', t.id);
  if (!rec) return conn.send({type: 'err', req: d.req, msg: 'No encontrada'});
  const blob = rec.blob, CH = 64 * 1024, n = Math.max(1, Math.ceil(blob.size / CH));
  const cover = t.cover ? await t.cover.arrayBuffer() : null;
  conn.send({type: 'meta', req: d.req, size: blob.size, n, mime: blob.type || 'audio/mpeg', cover, coverType: (t.cover && t.cover.type) || ''});
  for (let i = 0; i < n; i++) {
    if (!conn.open) return;
    const data = await blob.slice(i * CH, (i + 1) * CH).arrayBuffer();
    while (conn.open && conn.dataChannel && conn.dataChannel.bufferedAmount > 1024 * 1024) await new Promise(r => setTimeout(r, 25));
    conn.send({type: 'chunk', req: d.req, i, data});
  }
}
function stopHosting(){
  localStorage.setItem('devHosting', '0');
  for (const {conn} of DEV.hostConns.values()) try { conn.close(); } catch {}
  DEV.hostConns.clear(); devRerender();
}
async function startHosting(){
  localStorage.setItem('devHosting', '1');
  devRerender();
  try { await ensurePeer(); } catch { toast('Sin conexión. Revisa tu internet.'); }
  devRerender();
}
async function newCode(){
  stopHosting();
  if (DEV.peer) { try { DEV.peer.destroy(); } catch {} DEV.peer = null; }
  localStorage.setItem('devCode', genCode());
  await startHosting();
  toast('Código nuevo. Los equipos conectados antes tendrán que usarlo.');
}

/* Cuando este equipo escucha la música de otro */
async function connectTo(code, name){
  code = cleanCode(code);
  if (code.length !== 6) return toast('El código tiene 6 letras o números');
  if (code === myCode()) return toast('Ese es el código de este mismo dispositivo');
  if (DEV.client && DEV.client.conn) try { DEV.client.conn.close(); } catch {}
  const prev = savedDevices().find(x => x.code === code);
  DEV.client = {code, name: name || (prev && prev.name) || 'Dispositivo', tracks: null, status: 'Conectando…', conn: null};
  DEV.browse = true; DEV.q = '';
  S.tab = 'devices'; render();
  try { await ensurePeer(); } catch { return clientFail('No se pudo conectar. Revisa tu internet.'); }
  const conn = DEV.peer.connect(DEV_PREFIX + code, {reliable: true, serialization: 'binary'});
  DEV.client.conn = conn;
  const to = setTimeout(() => { if (DEV.client && DEV.client.conn === conn && !DEV.client.tracks) clientFail('No responde. Abre la app en el otro dispositivo y activa "Compartir mi música".'); }, 25000);
  conn.on('open', () => conn.send({type: 'hello', name: devName()}));
  conn.on('data', d => clientHandle(conn, d, to));
  conn.on('close', () => {
    if (DEV.client && DEV.client.conn === conn) { DEV.client.status = 'Desconectado'; DEV.client.conn = null; devRerender(); }
    for (const [req, p] of DEV.pending) if (p.conn === conn) { DEV.pending.delete(req); p.rej(new Error('closed')); }
  });
}
function clientHandle(conn, d, to){
  if (!d || typeof d !== 'object' || !DEV.client || DEV.client.conn !== conn) return;
  if (d.type === 'denied') { clearTimeout(to); return clientFail('Ese dispositivo no está compartiendo ahora. Activa "Compartir mi música" allá.'); }
  if (d.type === 'library') {
    clearTimeout(to);
    DEV.client.name = String(d.name || 'Dispositivo').slice(0, 40);
    DEV.client.tracks = Array.isArray(d.tracks) ? d.tracks : [];
    DEV.client.status = 'Conectado';
    const list = savedDevices().filter(x => x.code !== DEV.client.code);
    list.unshift({code: DEV.client.code, name: DEV.client.name, at: Date.now()});
    setSavedDevices(list);
    devRerender();
    return;
  }
  if (d.type === 'meta' || d.type === 'chunk' || d.type === 'err') onSongData(d);
}
function clientFail(msg){
  if (DEV.client) { DEV.client.status = msg; DEV.client.failed = true; }
  toast(msg.split('.')[0]);
  devRerender();
}
function logoutDevice(code){
  setSavedDevices(savedDevices().filter(x => x.code !== code));
  if (DEV.client && DEV.client.code === code) { if (DEV.client.conn) try { DEV.client.conn.close(); } catch {} DEV.client = null; DEV.browse = false; }
  devRerender(); toast('Sesión cerrada');
}

/* ---------- Descargar y escuchar ---------- */
const dlKey = rt => DEV.client.code + '|' + rt.id;
function localFor(rt){
  return findByFp(rt.fp) || allLocal().find(t => t.remoteId === rt.id && t.fromCode === (DEV.client && DEV.client.code));
}
function download(rt){
  const have = localFor(rt);
  if (have) return Promise.resolve(have.id);
  const key = dlKey(rt);
  if (DEV.dl.has(key)) return DEV.dl.get(key);
  const c = DEV.client;
  if (!c || !c.conn || !c.conn.open) return Promise.reject(new Error('Sin conexión'));
  const req = ++DEV.reqSeq;
  const pr = new Promise((res, rej) => {
    DEV.pending.set(req, {res, rej, rt, parts: [], got: 0, n: 0, conn: c.conn, from: {code: c.code, name: c.name}, key});
    c.conn.send({type: 'get', id: rt.id, req});
  }).finally(() => DEV.dl.delete(key));
  DEV.dl.set(key, pr);
  return pr;
}
async function onSongData(d){
  const p = DEV.pending.get(d.req); if (!p) return;
  if (d.type === 'err') { DEV.pending.delete(d.req); return p.rej(new Error(d.msg)); }
  if (d.type === 'meta') { p.n = d.n; p.mime = d.mime || 'audio/mpeg'; p.cover = d.cover ? new Blob([d.cover], {type: d.coverType || 'image/jpeg'}) : null; return; }
  if (p.parts[d.i] === undefined) { p.parts[d.i] = d.data; p.got++; }
  const pct = p.n ? Math.floor(p.got / p.n * 100) : 0;
  const el = document.querySelector(`[data-prog="${CSS.escape(p.rt.id)}"]`);
  if (el) el.textContent = pct + '%';
  if (!p.n || p.got < p.n) return;
  DEV.pending.delete(d.req);
  try {
    const blob = new Blob(p.parts, {type: p.mime});
    const rt = p.rt, id = uid();
    const t = {
      id, title: rt.title || 'Canción', artist: rt.artist || 'Artista desconocido', album: rt.album || '',
      duration: rt.duration || 0, cover: p.cover, added: Date.now(), size: blob.size, folderId: null,
      fp: rt.fp || await fingerprint(blob), remote: true, remoteId: rt.id, fromCode: p.from.code, fromName: p.from.name,
      expires: Date.now() + REMOTE_DAYS * DAY,
    };
    await DB.put('audio', {id, blob}); await DB.put('tracks', t);
    S.remote.push(t);
    p.res(id);
    devRerender();
  } catch (e) { p.rej(e); }
}
async function playRemote(rid){
  const list = devVisibleRemote();
  const idx = list.findIndex(x => x.id === rid);
  if (idx < 0) return;
  let lid;
  try {
    if (!localFor(list[idx])) toast('Descargando…');
    lid = await download(list[idx]);
  } catch { return toast('No se pudo descargar. ¿Sigue abierta la app allá?'); }
  S.contextIds = [lid]; S.queue = [lid]; S.qi = 0; S.nextRound = null;
  await playIndex(0);
  prefetchAfter(idx, list);
}
// Descarga por adelantado las 2 siguientes para que pasen solas, aunque la pantalla esté bloqueada
async function prefetchAfter(idx, list){
  for (let k = 1; k <= 2; k++) {
    const rt = list[idx + k]; if (!rt) break;
    try {
      const lid = await download(rt);
      if (!S.queue.includes(lid)) { S.queue.push(lid); S.contextIds.push(lid); prepareNext(); }
    } catch { break; }
  }
}
function devVisibleRemote(){
  const l = (DEV.client && DEV.client.tracks) || [];
  const q = DEV.q.trim().toLowerCase();
  return q ? l.filter(t => (t.title + ' ' + t.artist + ' ' + t.album).toLowerCase().includes(q)) : l;
}
async function remoteToPlaylist(rid){
  const rt = ((DEV.client && DEV.client.tracks) || []).find(x => x.id === rid); if (!rt) return;
  let lid;
  try { toast('Descargando…'); lid = await download(rt); } catch { return toast('No se pudo descargar'); }
  const t = byId(lid);
  if (t && t.remote) lid = await keepRemote(lid);
  addToPlaylistMenu([lid]);
}
async function remoteKeep(rid){
  const rt = ((DEV.client && DEV.client.tracks) || []).find(x => x.id === rid); if (!rt) return;
  const have = localFor(rt);
  if (have && !have.remote) return toast('Ya la tienes en tu biblioteca');
  try { toast('Descargando…'); const lid = await download(rt); await keepRemote(lid); } catch { toast('No se pudo descargar'); }
}

/* ---------- Escanear QR (cámara) ---------- */
function loadScript(src){ return new Promise((res, rej) => { if (document.querySelector(`script[src="${src}"]`) && window.jsQR) return res(); const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }
async function scanQR(){
  sheet(`<h4>Escanear código QR</h4><div class="sub">Apunta al código que muestra el otro dispositivo en Dispositivos.</div>
    <div class="scanbox"><video id="scanVid" playsinline muted></video></div>
    <div class="bar"><button class="btn" id="scanNo">Cancelar</button></div>`, s => { s.querySelector('#scanNo').onclick = stop; });
  let stream = null, live = true;
  function stop(){ live = false; if (stream) stream.getTracks().forEach(t => t.stop()); closeSheet(); }
  try {
    await loadScript('lib/jsQR.js');
    stream = await navigator.mediaDevices.getUserMedia({video: {facingMode: 'environment'}, audio: false});
  } catch { stop(); return toast('No se pudo usar la cámara. Escribe el código.'); }
  const v = document.getElementById('scanVid'); if (!v) return stop();
  v.srcObject = stream; await v.play().catch(() => {});
  const c = document.createElement('canvas'), x = c.getContext('2d', {willReadFrequently: true});
  const tick = () => {
    if (!live || !document.getElementById('scanVid')) { if (stream) stream.getTracks().forEach(t => t.stop()); return; }
    if (v.videoWidth) {
      c.width = 480; c.height = Math.round(480 * v.videoHeight / v.videoWidth);
      x.drawImage(v, 0, 0, c.width, c.height);
      const r = window.jsQR(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
      if (r && r.data) { const code = cleanCode(r.data); if (code.length === 6) { stop(); return connectTo(code); } }
    }
    requestAnimationFrame(tick);
  };
  tick();
}
function qrSVG(text){
  try { const q = qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({cellSize: 5, margin: 3, scalable: true}); } catch { return ''; }
}

/* ---------- Pantalla Dispositivos ---------- */
function daysLeft(t){ return Math.max(0, Math.ceil(((t.expires || 0) - Date.now()) / DAY)); }
function renderDevices(){
  $('#viewTitle').textContent = 'Dispositivos';
  $('#topActions').innerHTML = '';
  const v = $('#view');
  const backHTML = `<button class="back" id="devHome">${I.back}Biblioteca</button>`;
  if (!window.Peer) { v.innerHTML = backHTML + `<div class="empty">Para conectar dispositivos, abre la app una vez con internet.</div>`; return; }
  if (DEV.browse && DEV.client) return renderRemoteLib(v);
  const hosting = isHosting(), code = myCode();
  const online = DEV.peerState === 'on';
  const conns = [...DEV.hostConns.values()];
  const saved = savedDevices();
  const heard = S.remote.slice().sort((a, b) => b.added - a.added);
  v.innerHTML = backHTML + `
  <div class="group"><h3>Este dispositivo</h3><div class="card">
    <div class="item"><span class="lbl">Nombre</span><input type="text" id="devNameIn" maxlength="30" value="${esc(devName())}"></div>
    <div class="item"><span class="lbl">Compartir mi música<div class="note" style="margin:2px 0 0">Otros equipos tuyos pueden escuchar tus canciones</div></span>
      <button class="switch${hosting ? ' on' : ''}" id="hostToggle" role="switch" aria-checked="${hosting}" aria-label="Compartir mi música"><span></span></button></div>
    ${hosting ? `<div class="pair">
      <div class="qr">${qrSVG(pairLink())}</div>
      <div class="pair-txt"><div class="note" style="margin:0">Código</div><div class="code">${code.slice(0,3)} ${code.slice(3)}</div>
        <div class="note" style="margin:4px 0 0">${online ? '● Listo para conectar' : 'Conectando…'}</div>
        <div class="note" style="margin:6px 0 0">En el otro equipo: Dispositivos → escanea este QR o escribe el código.</div></div></div>
      ${conns.map(c => `<div class="item"><span class="lbl">Dispositivo ${esc(c.name)}<div class="note" style="margin:2px 0 0">Escuchando tu música</div></span><button class="btn" data-kick="${esc(c.conn.peer)}" style="padding:8px 12px">Desconectar</button></div>`).join('')}
      <button class="item btn" id="newCode" style="width:100%;border-radius:0;justify-content:center;color:var(--muted)">Cambiar código</button>` : ''}
  </div>
  ${hosting ? `<p class="note">Deja la app abierta en este equipo mientras el otro escucha. En el iPhone, si bloqueas la pantalla o cambias de app, se deja de compartir.</p>` : ''}</div>

  <div class="group"><h3>Escuchar otro dispositivo</h3><div class="card">
    <div class="item"><input type="text" id="codeIn" placeholder="Código de 6 letras" maxlength="8" autocapitalize="characters" autocomplete="off" style="text-align:left;text-transform:uppercase">
      <button class="btn accent" id="codeGo" style="padding:8px 14px">Conectar</button></div>
    <button class="item btn" id="scanBtn" style="width:100%;border-radius:0;justify-content:center;color:var(--accent)">Escanear código QR</button>
    ${saved.map(d => `<div class="item"><span class="lbl">Dispositivo ${esc(d.name)}<div class="note" style="margin:2px 0 0">${DEV.client && DEV.client.code === d.code ? esc(DEV.client.status) : 'Código ' + esc(d.code)}</div></span>
      <button class="btn accent" data-open="${esc(d.code)}" style="padding:8px 12px">Abrir</button><button class="btn" data-logout="${esc(d.code)}" style="padding:8px 12px">Cerrar sesión</button></div>`).join('')}
  </div></div>

  <div class="group"><h3>Escuchadas de otros dispositivos</h3>
    ${heard.length ? `<div class="card"><ul class="list">${heard.map(t => `<li class="track heard" data-heard="${t.id}">${artHTML(t)}
      <div class="meta"><div class="txt"><div class="t">${esc(t.title)}</div><div class="a">${esc(t.artist)} · de ${esc(t.fromName || 'otro equipo')} · se borra en ${daysLeft(t)} día${daysLeft(t) === 1 ? '' : 's'}</div></div>
      <button class="more" data-hmenu="${t.id}" aria-label="Opciones">${I.more}</button></div></li>`).join('')}</ul></div>` : ''}
    <p class="note">${heard.length ? 'Se borran solas a los 30 días. Toca ⋯ → Guardar para quedártela.' : 'Aquí aparecen las canciones que escuches de otro dispositivo. Se borran solas a los 30 días si no las guardas.'}</p></div>`;
  const ni = $('#devNameIn');
  ni && ni.addEventListener('change', () => {
    localStorage.setItem('devName', ni.value.trim().slice(0, 30) || devName());
    toast('Nombre guardado');
    for (const {conn} of DEV.hostConns.values()) try { conn.send({type: 'library', name: devName(), tracks: libraryPayload()}); } catch {}
  });
  const ci = $('#codeIn');
  ci && ci.addEventListener('keydown', e => { if (e.key === 'Enter') connectTo(ci.value); });
}
function renderRemoteLib(v){
  const c = DEV.client;
  const list = devVisibleRemote();
  const rows = list.map(rt => {
    const have = localFor(rt), busy = DEV.dl.has(c.code + '|' + rt.id);
    const tag = have ? (have.remote ? 'Descargada' : '✓ Ya la tienes') : busy ? '<span data-prog="' + esc(rt.id) + '">0%</span>' : '';
    return `<li class="track" data-rplay="${esc(rt.id)}">
      <div class="art">${I.music}</div>
      <div class="meta"><div class="txt"><div class="t">${esc(rt.title)}</div><div class="a">${esc(rt.artist)}${tag ? ' · ' + tag : ''}</div></div>
      <span class="dur">${rt.duration ? fmt(rt.duration) : ''}</span>
      <button class="more" data-rmenu="${esc(rt.id)}" aria-label="Opciones">${I.more}</button></div></li>`;
  }).join('');
  v.innerHTML = `<button class="back" id="devBack">${I.back}Dispositivos</button>
    <div class="pl-head"><div class="art fic" style="width:120px;height:120px;border-radius:24px">${I.phone}</div>
      <h2>Dispositivo ${esc(c.name)}</h2><div class="c">${esc(c.status)}${c.tracks ? ' · ' + c.tracks.length + ' canciones' : ''}</div></div>
    ${c.tracks ? `<label class="search">${I.search}<input id="rq" type="search" placeholder="Buscar en ${esc(c.name)}" value="${esc(DEV.q)}">${clearX}</label>
      <ul class="list">${rows}</ul>${!list.length ? '<div class="empty">Sin canciones</div>' : ''}
      <p class="note" style="margin:12px 16px">Cada canción se descarga completa antes de sonar y se guarda 30 días en "Escuchadas de otros dispositivos".</p>`
      : c.failed ? `<div class="empty">${esc(c.status)}<br><button id="devRetry">Reintentar</button></div>` : `<div class="empty">Conectando…</div>`}
    <div class="row-actions" style="margin-top:8px"><button id="devLogout" style="color:#ff5a5a">Cerrar sesión de este dispositivo</button></div>`;
  const rq = $('#rq');
  rq && rq.addEventListener('input', () => { DEV.q = rq.value; const pos = rq.selectionStart; render(); const n = $('#rq'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch {} } });
}
function heardMenu(id){
  const t = S.remote.find(x => x.id === id); if (!t) return;
  sheet(`<h4>${esc(t.title)}</h4><div class="sub">De ${esc(t.fromName || 'otro equipo')} · se borra en ${daysLeft(t)} días</div>
    <button class="opt" data-a="keep">${I.plus}Guardar en mi biblioteca</button>
    <button class="opt" data-a="pl">${I.list}Añadir a una playlist</button>
    <button class="opt danger" data-a="del">${I.trash}Borrar ahora</button>`, s => {
    s.onclick = async e => {
      const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
      closeSheet();
      if (a === 'keep') keepRemote(id);
      if (a === 'pl') { const lid = await keepRemote(id); if (lid) addToPlaylistMenu([lid]); }
      if (a === 'del') removeRemote(id);
    };
  });
}
function remoteMenu(rid){
  const rt = ((DEV.client && DEV.client.tracks) || []).find(x => x.id === rid); if (!rt) return;
  const have = localFor(rt);
  sheet(`<h4>${esc(rt.title)}</h4><div class="sub">${esc(rt.artist)} · en ${esc(DEV.client.name)}</div>
    <button class="opt" data-a="play">${I.play}Escuchar</button>
    ${have && !have.remote ? '' : `<button class="opt" data-a="keep">${I.plus}Guardar en mi biblioteca</button>`}
    <button class="opt" data-a="pl">${I.list}Añadir a una playlist de este dispositivo</button>`, s => {
    s.onclick = e => {
      const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
      closeSheet();
      if (a === 'play') playRemote(rid);
      if (a === 'keep') remoteKeep(rid);
      if (a === 'pl') remoteToPlaylist(rid);
    };
  });
}

document.addEventListener('click', e => {
  if (S.tab !== 'devices') return;
  const t = e.target;
  if (t.closest('#hostToggle')) return isHosting() ? stopHosting() : startHosting();
  if (t.closest('#newCode')) return confirmSheet('¿Cambiar el código?', 'Los equipos que ya estaban conectados tendrán que usar el código nuevo.', 'Cambiar', newCode);
  const kick = t.closest('[data-kick]'); if (kick) { const c = DEV.hostConns.get(kick.dataset.kick); if (c) try { c.conn.close(); } catch {} DEV.hostConns.delete(kick.dataset.kick); return devRerender(); }
  if (t.closest('#codeGo')) return connectTo($('#codeIn').value);
  if (t.closest('#scanBtn')) return scanQR();
  const op = t.closest('[data-open]'); if (op) {
    if (DEV.client && DEV.client.code === op.dataset.open && DEV.client.conn && DEV.client.conn.open) { DEV.browse = true; return render(); }
    const d = savedDevices().find(x => x.code === op.dataset.open); return connectTo(op.dataset.open, d && d.name);
  }
  const lo = t.closest('[data-logout]'); if (lo) return logoutDevice(lo.dataset.logout);
  if (t.closest('#devBack')) { DEV.browse = false; return render(); }
  if (t.closest('#devHome')) { S.tab = 'library'; return render(); }
  if (t.closest('#devRetry')) return connectTo(DEV.client.code, DEV.client.name);
  if (t.closest('#devLogout')) return DEV.client && logoutDevice(DEV.client.code);
  const rm = t.closest('[data-rmenu]'); if (rm) { e.stopPropagation(); return remoteMenu(rm.dataset.rmenu); }
  const hm = t.closest('[data-hmenu]'); if (hm) { e.stopPropagation(); return heardMenu(hm.dataset.hmenu); }
  const rp = t.closest('[data-rplay]'); if (rp) return playRemote(rp.dataset.rplay);
  const hr = t.closest('[data-heard]'); if (hr) {
    const ids = S.remote.slice().sort((a, b) => b.added - a.added).map(x => x.id);
    if (hr.dataset.heard === currentId) return openPlayer();
    return playTrack(hr.dataset.heard, ids);
  }
});

/* Al empezar una canción de otro dispositivo, preparar las siguientes */
function devicesInit(){
  audio.addEventListener('playing', () => {
    const t = byId(currentId);
    if (!t || !t.remote || !DEV.client || !DEV.client.tracks || t.fromCode !== DEV.client.code) return;
    const list = DEV.client.tracks, idx = list.findIndex(x => x.id === t.remoteId);
    if (idx > -1) prefetchAfter(idx, list);
  });
  cleanupRemote().then(() => { if (S.tab === 'devices') render(); });
  setTimeout(backfillFingerprints, 3000);
  if (isHosting()) ensurePeer().catch(() => {});
  const m = location.hash.match(/pair=([A-Za-z0-9]{6})/);
  if (m) { history.replaceState(null, '', location.pathname); setTimeout(() => connectTo(m[1]), 300); }
}
