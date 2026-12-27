/* ---------- Letra en tiempo real ----------
   1) Letra dentro del archivo (ID3 USLT/SYLT) o la que pegues tú.
   2) Si no hay, se busca en LRCLIB (gratis, sin cuenta) y se guarda en el teléfono: después funciona sin internet. */
const LY = { kara: localStorage.getItem('karaoke') === '1', raf: 0, on:false, lines:[], plain:'', idx:-1, userScroll:0, loading:false, forId:null };
const LRCLIB = 'https://lrclib.net/api/';

function parseLRC(txt){
  const out = [];
  for (const raw of String(txt || '').split(/\r?\n/)) {
    const times = [...raw.matchAll(/\[(\d+):(\d+(?:[.:]\d+)?)\]/g)];
    if (!times.length) continue;
    const text = raw.replace(/\[[^\]]*\]/g, '').trim();
    for (const m of times) out.push({t: +m[1] * 60 + parseFloat(m[2].replace(':', '.')), text});
  }
  return out.sort((a, b) => a.t - b.t);
}
// Limpia títulos de YouTube: "Artista - Canción (Official Video) [HD]" → artista y canción
function cleanQuery(t){
  let title = String(t.title || '').replace(/\.(mp3|m4a|mp4|wav)$/i, '');
  title = title.replace(/[\[(【][^\])】]*(official|video|lyric|letra|audio|visuali[sz]er|hd|4k|remaster|mv|live|en vivo|oficial)[^\])】]*[\])】]/gi, '');
  title = title.replace(/\b(official (music )?video|video oficial|lyrics?|letra|audio oficial|hd|4k)\b/gi, '').replace(/\s{2,}/g, ' ').trim();
  let artist = /desconocido/i.test(t.artist || '') ? '' : (t.artist || '');
  const dash = title.match(/^(.+?)\s+[-–—]\s+(.+)$/);
  if (dash && (!artist || dash[1].toLowerCase().includes(artist.toLowerCase()))) { artist = artist || dash[1].trim(); title = dash[2].trim(); }
  title = title.replace(/\s+(ft\.?|feat\.?)\s.+$/i, '').trim();
  return {title, artist};
}
async function lrclibSearch(q){
  const p = new URLSearchParams();
  if (q.artist) { p.set('track_name', q.title); p.set('artist_name', q.artist); } else p.set('q', q.title);
  const r = await fetch(LRCLIB + 'search?' + p, {headers: {'Accept': 'application/json'}});
  if (!r.ok) throw new Error('lrclib ' + r.status);
  return r.json();
}
function pickBest(list, t){
  if (!list || !list.length) return null;
  const d = t.duration || 0;
  const score = x => (x.syncedLyrics ? 0 : 50) + (x.instrumental ? 80 : 0) + (d ? Math.min(60, Math.abs((x.duration || 0) - d)) : 0);
  return list.slice().sort((a, b) => score(a) - score(b))[0];
}
async function saveLyrics(t, lyr){
  t.lyrics = lyr; await DB.put('tracks', t);
  if (t.id === currentId) showLyrics(t);
}
async function findLyrics(t, force){
  if (t.lyrics && !force) return t.lyrics;
  if (!navigator.onLine) return null;
  const q = cleanQuery(t);
  let list = await lrclibSearch(q);
  if (!list.length && q.artist) list = await lrclibSearch({title: q.artist + ' ' + q.title}).catch(() => []);
  if (!list.length) list = await lrclibSearch({title: q.title}).catch(() => []);
  const b = pickBest(list, t);
  if (!b) { t.lyrics = null; await DB.put('tracks', t); return null; }
  const lyr = b.instrumental ? {instrumental:true, src:'lrclib', name:b.trackName + ' · ' + b.artistName}
    : {synced: b.syncedLyrics || '', plain: b.plainLyrics || '', src:'lrclib', name: b.trackName + ' · ' + b.artistName};
  t.lyrics = lyr; await DB.put('tracks', t);
  return lyr;
}

/* --- Vista dentro del reproductor --- */
function lyricsBox(){
  let box = $('#lyricsBox');
  if (!box) {
    box = document.createElement('div'); box.id = 'lyricsBox'; box.className = 'lyrics';
    $('#playerArt').after(box);
    box.addEventListener('scroll', () => { LY.userScroll = Date.now(); }, {passive:true});
    box.addEventListener('click', e => {
      const ln = e.target.closest('[data-t]'); if (ln) { audio.currentTime = +ln.dataset.t; LY.userScroll = 0; return; }
      const a = e.target.closest('[data-ly]')?.dataset.ly;
      const t = byId(currentId); if (!a || !t) return;
      if (a === 'search') lyricsSearchSheet(t);
      if (a === 'paste') lyricsPasteSheet(t);
      if (a === 'retry') loadLyricsFor(t, true);
    });
  }
  return box;
}
function karaBar(){
  let bar = $('#karaBar');
  if (!bar) {
    bar = document.createElement('div'); bar.id = 'karaBar'; bar.className = 'kara-bar';
    bar.innerHTML = `<button class="pill" id="btnKara">🎤 Karaoke</button><button class="pill" id="btnNoVox">Quitar voz</button>`;
    bar.querySelector('#btnNoVox').onclick = toggleNoVocals;
    lyricsBox().before(bar);
    bar.querySelector('#btnKara').onclick = () => {
      if (!LY.lines.length) return toast('Karaoke necesita una letra en tiempo real. Toca "Buscar otra" abajo.');
      LY.kara = !LY.kara; localStorage.setItem('karaoke', LY.kara ? '1' : '0');
      const t = byId(currentId); if (t) showLyrics(t); toast(LY.kara ? 'Modo karaoke' : 'Karaoke apagado');
    };
  }
  bar.querySelector('#btnKara').classList.toggle('on', LY.kara && LY.lines.length > 0);
  bar.querySelector('#btnNoVox').classList.toggle('on', !!VX.on);
  return bar;
}
/* Quitar voz: la voz casi siempre está grabada igual en los dos lados (izquierdo y derecho).
   Restando un lado del otro, la voz se cancela y queda la música. Los bajos se dejan intactos.
   No funciona con canciones en mono ni con voces con mucho eco. */
const VX = { on:false, ctx:null };
function toggleNoVocals(){
  if (VX.on) {
    // Para volver al sonido normal (y que siga sonando con la pantalla apagada) la app se recarga donde ibas
    saveLast(); toast('Volviendo al sonido normal…'); setTimeout(() => location.reload(), 400); return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return toast('Este equipo no permite quitar la voz');
  if (!confirm('Quitar voz baja la voz de muchas canciones (no de todas).\n\nMientras esté prendido, usa la app con la pantalla encendida. Al apagarlo, la app se recarga y vuelve a la normalidad.')) return;
  try {
    const ctx = VX.ctx = new AC();
    const src = ctx.createMediaElementSource(audio);
    const split = ctx.createChannelSplitter(2), merge = ctx.createChannelMerger(2);
    const gL = ctx.createGain(), gR = ctx.createGain(); gL.gain.value = 1; gR.gain.value = -1;
    const diff = ctx.createGain();
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 140;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 140;
    const boost = ctx.createGain(); boost.gain.value = 1.4;
    src.connect(split); split.connect(gL, 0); split.connect(gR, 1); gL.connect(diff); gR.connect(diff);
    diff.connect(hp); hp.connect(boost); boost.connect(merge, 0, 0); boost.connect(merge, 0, 1);
    src.connect(lp); lp.connect(merge, 0, 0); lp.connect(merge, 0, 1);
    merge.connect(ctx.destination);
    ctx.resume(); VX.on = true; karaBar(); toast('Voz quitada');
  } catch (e) { console.error(e); toast('No se pudo quitar la voz'); }
}
function toggleLyrics(force){
  LY.on = force ?? !LY.on;
  $('#player').classList.toggle('lyrics-on', LY.on);
  karaBar();
  $('#btnLyrics').classList.toggle('on', LY.on);
  localStorage.setItem('lyricsOn', LY.on ? '1' : '0');
  if (LY.on) { localStorage.setItem('lyricsUsed', '1'); const t = byId(currentId); if (t) loadLyricsFor(t); }
}
async function loadLyricsFor(t, force){
  const box = lyricsBox();
  LY.forId = t.id;
  if (t.lyrics && !force) return showLyrics(t);
  box.innerHTML = `<div class="ly-msg">Buscando la letra…</div>`;
  try {
    const lyr = await findLyrics(t, force);
    if (LY.forId !== t.id) return;
    if (lyr) return showLyrics(t);
    box.innerHTML = `<div class="ly-msg">${navigator.onLine ? 'No encontré la letra de esta canción.' : 'Sin internet. La letra se busca una vez y luego queda guardada.'}</div>${lyActions(t, true)}`;
  } catch (e) {
    box.innerHTML = `<div class="ly-msg">No se pudo buscar la letra ahora.</div>${lyActions(t, true)}`;
  }
}
function lyActions(t, retry){
  return `<div class="ly-actions">${retry ? '<button class="pill" data-ly="retry">Reintentar</button>' : ''}<button class="pill" data-ly="search">Buscar otra</button><button class="pill" data-ly="paste">Pegar letra</button></div>`;
}
function showLyrics(t){
  const box = lyricsBox(); const L = t.lyrics || {};
  LY.lines = parseLRC(L.synced); LY.plain = L.plain || ''; LY.idx = -1;
  if (L.instrumental) box.innerHTML = `<div class="ly-msg">🎹 Instrumental: esta canción no tiene letra.</div>${lyActions(t)}`;
  else if (LY.lines.length) box.innerHTML = `<div class="ly-pad"></div>` + LY.lines.map((l, i) => `<p class="ly" data-i="${i}" data-t="${l.t}">${l.text ? l.text.split(/\s+/).map(w => `<span class="w" data-n="${w.length}">${esc(w)}</span>`).join(' ') : '♪'}</p>`).join('') + `<div class="ly-src">${esc(L.name || '')}</div>${lyActions(t)}<div class="ly-pad"></div>`;
  else if (LY.plain) box.innerHTML = `<div class="ly-note">Esta letra no tiene tiempos, así que no se mueve sola.</div><div class="ly-plain">${esc(LY.plain).replace(/\n/g, '<br>')}</div><div class="ly-src">${esc(L.name || '')}</div>${lyActions(t)}`;
  else box.innerHTML = `<div class="ly-msg">No hay letra.</div>${lyActions(t)}`;
  box.classList.toggle('kara', LY.kara && LY.lines.length > 0); karaBar();
  box.scrollTop = 0; syncLyrics(true);
}
function syncLyrics(jump){
  if (!LY.on || !LY.lines.length) return;
  const ct = audio.currentTime + 0.25;
  let i = -1; for (let k = 0; k < LY.lines.length; k++) { if (LY.lines[k].t <= ct) i = k; else break; }
  if (i === LY.idx && !jump) return;
  const box = $('#lyricsBox'); if (!box) return;
  box.querySelector('.ly.now')?.classList.remove('now');
  LY.idx = i; const el = i >= 0 && box.querySelector(`.ly[data-i="${i}"]`);
  if (el) {
    el.classList.add('now'); el.querySelectorAll('.w').forEach(w => w.style.setProperty('--p', '0%')); kick();
    if (Date.now() - LY.userScroll > 3500) box.scrollTo({top: el.offsetTop - box.clientHeight * 0.38, behavior: jump ? 'auto' : 'smooth'});
  }
}
audio.addEventListener('timeupdate', () => syncLyrics());
/* Karaoke: la línea que suena se ilumina de izquierda a derecha, palabra por palabra.
   La letra solo trae el tiempo de cada línea, así que se reparte según el largo de cada palabra. */
function karaokeTick(){
  LY.raf = 0;
  if (!LY.kara || !LY.on || !LY.lines.length || LY.idx < 0) return;
  const box = $('#lyricsBox'), el = box && box.querySelector('.ly.now'); if (!el) return;
  const l = LY.lines[LY.idx], nx = LY.lines[LY.idx + 1];
  const end = nx ? Math.min(nx.t, l.t + Math.max(2, (nx.t - l.t))) : l.t + 5;
  // termina de iluminarse un poco antes de la siguiente línea
  const span = Math.max(0.6, (end - l.t) * 0.92);
  const p = Math.min(1, Math.max(0, (audio.currentTime + 0.25 - l.t) / span));
  const ws = el.querySelectorAll('.w'); let total = 0; ws.forEach(w => total += +w.dataset.n + 1);
  let lit = p * total;
  ws.forEach(w => { const n = +w.dataset.n + 1; const f = Math.min(1, Math.max(0, lit / n)); lit -= n; w.style.setProperty('--p', (f * 100).toFixed(1) + '%'); });
  if (!audio.paused) LY.raf = requestAnimationFrame(karaokeTick);
}
const kick = () => { if (LY.kara && !LY.raf) LY.raf = requestAnimationFrame(karaokeTick); };
audio.addEventListener('timeupdate', kick); audio.addEventListener('play', kick); audio.addEventListener('seeked', kick);
audio.addEventListener('seeked', () => syncLyrics(true));

function lyricsSearchSheet(t){
  const q = cleanQuery(t);
  sheet(`<h4>Buscar letra</h4>
    <input class="field" id="lyT" value="${esc(q.title)}" placeholder="Nombre de la canción">
    <input class="field" id="lyA" value="${esc(q.artist)}" placeholder="Artista (opcional)">
    <button class="btn accent" id="lyGo" style="width:100%">Buscar</button>
    <div id="lyRes" style="margin-top:10px"></div>`, s => {
    const go = async () => {
      const res = s.querySelector('#lyRes'); res.innerHTML = '<div class="sub">Buscando…</div>';
      const list = await lrclibSearch({title: s.querySelector('#lyT').value.trim(), artist: s.querySelector('#lyA').value.trim()}).catch(() => null);
      if (!list) { res.innerHTML = '<div class="sub">No se pudo buscar. Revisa tu internet.</div>'; return; }
      if (!list.length) { res.innerHTML = '<div class="sub">Sin resultados. Prueba con menos palabras.</div>'; return; }
      res.innerHTML = list.slice(0, 12).map((x, i) => `<button class="opt" data-r="${i}"><div style="text-align:left;min-width:0"><div>${esc(x.trackName)}</div><div class="sub" style="margin:0">${esc(x.artistName)} · ${fmt(x.duration || 0)}${x.syncedLyrics ? ' · en tiempo real' : x.instrumental ? ' · instrumental' : ' · sin tiempos'}</div></div></button>`).join('');
      res.onclick = e => { const b = e.target.closest('[data-r]'); if (!b) return; const x = list[+b.dataset.r];
        closeSheet(); saveLyrics(t, x.instrumental ? {instrumental:true, src:'lrclib', name:x.trackName + ' · ' + x.artistName} : {synced:x.syncedLyrics || '', plain:x.plainLyrics || '', src:'lrclib', name:x.trackName + ' · ' + x.artistName}); toast('Letra guardada'); };
    };
    s.querySelector('#lyGo').onclick = go; go();
  });
}
function lyricsPasteSheet(t){
  sheet(`<h4>Pegar letra</h4>
    <div class="sub">Pega la letra. Si tiene tiempos como [01:23.45] (formato LRC), se moverá sola con la canción.</div>
    <textarea class="field" id="lyTxt" rows="9" style="resize:vertical">${esc((t.lyrics && (t.lyrics.synced || t.lyrics.plain)) || '')}</textarea>
    <div class="bar"><button class="btn" id="lyNo">Cancelar</button><button class="btn accent" id="lyOk">Guardar</button></div>`, s => {
    s.querySelector('#lyNo').onclick = closeSheet;
    s.querySelector('#lyOk').onclick = () => { const v = s.querySelector('#lyTxt').value.trim(); closeSheet();
      saveLyrics(t, v ? (parseLRC(v).length ? {synced:v, src:'tuya', name:'Letra tuya'} : {plain:v, src:'tuya', name:'Letra tuya'}) : null); toast(v ? 'Letra guardada' : 'Letra borrada'); };
  });
}
// Al cambiar de canción, cargar su letra si la vista está abierta; y buscar la de la próxima para tenerla sin internet
function lyricsOnTrack(){
  const t = byId(currentId); if (!t) return;
  if (LY.on) loadLyricsFor(t);
  // Si ya usas la letra, se busca de antemano (esta y la próxima) para tenerla sin internet
  if (localStorage.getItem('lyricsUsed') === '1' && navigator.onLine) {
    const nx = typeof upcomingId === 'function' ? byId(upcomingId()) : null;
    setTimeout(() => { for (const x of [t, nx]) if (x && x.lyrics === undefined && !x.remote) findLyrics(x).catch(() => {}); }, 3000);
  }
}
$('#btnLyrics').onclick = () => toggleLyrics();
if (localStorage.getItem('lyricsOn') === '1') toggleLyrics(true);

// Descargar las letras de toda la biblioteca de una vez (para tenerlas sin internet)
async function downloadAllLyrics(){
  if (LY.bulk) return;
  if (!navigator.onLine) return toast('Necesitas internet para descargar las letras');
  const todo = S.tracks.filter(t => t.lyrics === undefined || t.lyrics === null);
  if (!todo.length) return toast('Ya tienes todas las letras que se pueden encontrar');
  LY.bulk = true; localStorage.setItem('lyricsUsed', '1');
  const btn = $('#lyAll'); let found = 0, i = 0, errors = 0;
  for (const t of todo) {
    i++; if ($('#lyAll')) $('#lyAll').textContent = `Descargando ${i} de ${todo.length}…`;
    try { if (await findLyrics(t, true)) found++; } catch { errors++; if (errors >= 3 && !found) break; }
    await new Promise(r => setTimeout(r, 250)); // con calma, para no saturar el servicio
  }
  LY.bulk = false;
  const have = S.tracks.filter(t => t.lyrics).length;
  if ($('#lyAll')) $('#lyAll').textContent = 'Descargar todas las letras';
  if ($('#lyCount')) $('#lyCount').textContent = `${have} de ${S.tracks.length} canciones`;
  toast(errors >= 3 && !found ? 'No se pudo conectar. Inténtalo luego.' : `Listo: ${found} letras nuevas. ${have} de ${S.tracks.length} canciones tienen letra.`);
}
