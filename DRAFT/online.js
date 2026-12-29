/* Buscar en internet: busca en YouTube y da el link de cada resultado.
   Los resultados dentro de la app usan la clave gratuita de YouTube de cada persona (se guarda solo en su equipo).
   Sin clave, el buscador abre los resultados en YouTube. */
'use strict';

const YT = { q: '', done: '', seq: 0, state: 'idle', items: [], next: '', err: '', more: false }; // idle | loading | done | error
const YT_API = 'https://www.googleapis.com/youtube/v3/';
const ytKey = () => localStorage.getItem('ytKey') || '';
const ytLink = id => 'https://www.youtube.com/watch?v=' + encodeURIComponent(id);
const ytResults = q => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q);
const ytText = s => new DOMParser().parseFromString(String(s || ''), 'text/html').documentElement.textContent; // YouTube manda &amp; y &#39;
const ytSecs = d => { const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(d || ''); return m ? (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0) : 0; };
const ytDur = s => s >= 3600 ? Math.floor(s / 3600) + ':' + String(Math.floor(s % 3600 / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0') : fmt(s);

async function ytGet(path, params){
  const c = new AbortController(), to = setTimeout(() => c.abort(), 15000);
  try {
    const r = await fetch(YT_API + path + '?' + new URLSearchParams({...params, key: ytKey()}), {signal: c.signal});
    const j = await r.json().catch(() => ({}));
    if (r.ok) return j;
    const e = j.error || {}, why = JSON.stringify(e.details || '') + ((e.errors || [])[0]?.reason || '');
    throw Object.assign(new Error(e.message || 'HTTP ' + r.status), {kind: /quota|rateLimit/i.test(why) ? 'quota' : /API_KEY|SERVICE_DISABLED|accessNotConfigured|keyInvalid|REFERRER/i.test(why) ? 'key' : 'net'});
  } finally { clearTimeout(to); }
}
async function ytSearch(more){
  const q = YT.q.trim(); if (!q) return;
  if (!navigator.onLine) return drawOnline();
  if (!ytKey()) return drawOnline();
  if (more && (YT.more || !YT.next)) return;
  const seq = ++YT.seq;
  if (more) YT.more = true; else { YT.items = []; YT.next = ''; YT.more = false; YT.state = 'loading'; YT.done = q; }
  drawOnline();
  try {
    const j = await ytGet('search', {part: 'snippet', type: 'video', maxResults: 25, q: YT.done, ...(more ? {pageToken: YT.next} : {})});
    if (seq !== YT.seq) return;
    const got = (j.items || []).filter(x => x.id && x.id.videoId && !YT.items.some(y => y.id === x.id.videoId)).map(x => ({
      id: x.id.videoId, title: ytText(x.snippet.title), channel: ytText(x.snippet.channelTitle), live: x.snippet.liveBroadcastContent === 'live', dur: 0,
    }));
    YT.items = YT.items.concat(got); YT.next = j.nextPageToken || ''; YT.more = false; YT.state = 'done'; drawOnline();
    if (!got.length) return;
    // Duraciones: si fallan, se muestran los resultados sin ellas
    const d = await ytGet('videos', {part: 'contentDetails', id: got.map(x => x.id).join(',')}).catch(() => null);
    if (!d || seq !== YT.seq) return;
    for (const v of d.items || []) { const it = YT.items.find(x => x.id === v.id); if (it) it.dur = ytSecs(v.contentDetails && v.contentDetails.duration); }
    drawOnline();
  } catch (e) {
    console.warn('YouTube', e); if (seq !== YT.seq) return;
    YT.more = false; YT.err = e.kind || 'net';
    if (more) toast(YT.err === 'quota' ? 'Se acabaron las búsquedas de hoy' : 'No se pudieron cargar más'); else YT.state = 'error';
    drawOnline();
  }
}

/* ---------- Pantalla ---------- */
function openOnline(q){
  S.tab = 'online'; S.query = ''; S.openFolder = null; S.selectMode = false; S.selected.clear();
  if (q) YT.q = q;
  render(); $('#view').scrollTop = 0;
  if (q) ytSearch(); else setTimeout(() => $('#ytQ') && $('#ytQ').focus(), 50);
}
function renderOnline(){
  $('#viewTitle').textContent = 'YouTube';
  $('#view').innerHTML = `<button class="back" id="ytBack">${I.back}Biblioteca</button>
    <form class="search" id="ytForm" action="#">${I.search}<input id="ytQ" type="search" enterkeyhint="search" autocomplete="off" placeholder="Buscar música en YouTube" value="${esc(YT.q)}"></form>
    <div id="ytRes"></div>`;
  $('#ytForm').onsubmit = e => { e.preventDefault(); $('#ytQ').blur(); YT.q = $('#ytQ').value; ytSearch(); };
  $('#ytQ').oninput = e => { YT.q = e.target.value; if (!ytKey()) drawOnline(); };
  drawOnline();
}
function drawOnline(){
  const el = $('#ytRes'); if (S.tab !== 'online' || !el) return;
  const q = (ytKey() && YT.done) || YT.q.trim();
  const msg = (h, p, btn = '') => `<div class="empty" style="padding-top:36px"><h2>${h}</h2>${p}${btn}</div>`;
  const link = (txt = 'Buscar en YouTube') => q ? `<div class="row-actions" style="margin-top:14px"><a class="ytgo" href="${esc(ytResults(q))}" target="_blank" rel="noopener">${I.search}${txt}: «${esc(q)}»</a></div>` : '';
  const change = '<br><button id="ytSetup">Revisar mi clave</button>';
  if (!navigator.onLine) { el.innerHTML = msg('Sin internet', 'Este buscador necesita conexión. La música de tu biblioteca sigue sonando sin internet.'); return; }
  if (!ytKey()) { el.innerHTML = link() + msg('Resultados dentro de la app', 'Para ver aquí los videos y sus links, YouTube pide una clave gratis. Se pone una sola vez. Sin ella, el botón de búsqueda abre YouTube.', '<br><button id="ytSetup">Poner mi clave</button>'); return; }
  if (YT.state === 'idle') { el.innerHTML = msg('Busca en YouTube', 'Escribe una canción o un artista y toca Buscar en el teclado.', '<br><button id="ytSetup" style="background:var(--bg3)">Cambiar mi clave</button>'); return; }
  if (YT.state === 'loading') { el.innerHTML = '<div class="empty">Buscando…</div>'; return; }
  if (YT.state === 'error') {
    el.innerHTML = (YT.err === 'quota' ? msg('Se acabaron las búsquedas de hoy', 'YouTube da 100 búsquedas gratis al día y vuelven mañana. Mientras tanto puedes buscar en YouTube.')
      : YT.err === 'key' ? msg('YouTube no aceptó la clave', 'Revisa que esté completa y que "YouTube Data API v3" esté activada.', change)
      : msg('No se pudo buscar', 'Revisa tu internet e inténtalo de nuevo.', '<br><button id="ytRetry">Reintentar</button>')) + link();
    return;
  }
  el.innerHTML = (YT.items.length ? `<ul class="list">${YT.items.map(v => `<li class="track" data-yt="${esc(v.id)}">
      <div class="art ytart" style="background-image:url('https://i.ytimg.com/vi/${encodeURIComponent(v.id)}/mqdefault.jpg')"></div>
      <div class="meta"><div class="txt"><div class="t two">${esc(v.title)}</div><div class="a">${esc(v.channel)}</div></div>
      <span class="dur">${v.live ? 'En vivo' : v.dur ? ytDur(v.dur) : ''}</span><button class="more" data-ytmenu="${esc(v.id)}" aria-label="Opciones">${I.more}</button></div></li>`).join('')}</ul>` : msg('Sin resultados', 'Prueba con otras palabras.'))
    + (YT.next && YT.items.length ? `<div class="row-actions" style="margin-top:12px"><button id="ytMore">${YT.more ? 'Cargando…' : 'Ver más'}</button></div>` : '') + link('Abrir en YouTube');
}

/* ---------- Un resultado: verlo, abrirlo o llevarse el link ---------- */
async function copyText(txt){
  try { await navigator.clipboard.writeText(txt); return true; } catch {}
  const a = document.createElement('textarea'); a.value = txt; a.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(a); a.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch {} a.remove(); return ok;
}
function ytSheet(id, play){
  const v = YT.items.find(x => x.id === id); if (!v) return;
  const url = ytLink(id);
  if (play) audio.pause(); // que no suenen dos cosas a la vez
  sheet(`${play ? `<div class="ytbox"><iframe src="https://www.youtube.com/embed/${encodeURIComponent(id)}?autoplay=1&playsinline=1&rel=0" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" title="${esc(v.title)}"></iframe></div>` : ''}
    <h4>${esc(v.title)}</h4><div class="sub">${esc(v.channel)}</div>
    <div class="ytlink" id="ytUrl">${esc(url)}</div>
    <button class="opt" data-a="copy">${I.list}Copiar link</button>
    ${navigator.share ? `<button class="opt" data-a="share">${I.upload}Compartir link</button>` : ''}
    <a class="opt" style="color:inherit;text-decoration:none" href="${esc(url)}" target="_blank" rel="noopener">${I.play}Abrir en YouTube</a>
    ${play ? '<div class="note" style="text-align:center">El video se detiene si bloqueas la pantalla o cierras esta ventana. Si dice que no está disponible, ábrelo en YouTube.</div>' : `<button class="opt" data-a="play">${I.play}Ver aquí</button>`}
    <div class="bar"><button class="btn" data-a="close">Cerrar</button></div>`, s => {
    s.onclick = async e => {
      const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
      if (a === 'close') closeSheet();
      if (a === 'play') ytSheet(id, true);
      if (a === 'copy') toast(await copyText(url) ? 'Link copiado' : 'Mantén presionado el link para copiarlo');
      if (a === 'share') navigator.share({title: v.title, url}).catch(() => {});
    };
  });
}
function ytKeySheet(){
  sheet(`<h4>Clave gratis de YouTube</h4>
    <div class="note" style="margin-bottom:12px">Es más fácil en la computadora, y no pide tarjeta:<br>
      1. Entra a <a href="https://console.cloud.google.com/apis/library/youtube.googleapis.com" target="_blank" rel="noopener" style="color:var(--accent)">esta página de Google</a> con tu cuenta y crea un proyecto.<br>
      2. Toca <b>Habilitar</b> en "YouTube Data API v3".<br>
      3. Ve a <b>Credenciales</b> → <b>Crear credenciales</b> → <b>Clave de API</b>.<br>
      4. En la clave, limita su uso al sitio web <b>${esc(location.origin)}/*</b> para que nadie más la use.<br>
      5. Cópiala y pégala aquí.</div>
    <input class="field" id="ytK" value="${esc(ytKey())}" placeholder="Pega tu clave" autocomplete="off" autocapitalize="off" spellcheck="false">
    <div class="note" style="margin:0 4px 10px">Se guarda en este equipo. Alcanza para 100 búsquedas al día.</div>
    <div class="bar"><button class="btn" id="ytKNo">Cancelar</button><button class="btn accent" id="ytKOk">Guardar</button></div>`, s => {
    s.querySelector('#ytKNo').onclick = closeSheet;
    s.querySelector('#ytKOk').onclick = () => {
      const k = s.querySelector('#ytK').value.trim();
      if (k) localStorage.setItem('ytKey', k); else localStorage.removeItem('ytKey');
      YT.state = 'idle'; YT.done = ''; closeSheet(); drawOnline(); toast(k ? 'Clave guardada' : 'Clave borrada');
      if (k && YT.q.trim()) ytSearch();
    };
  });
}

document.addEventListener('click', e => {
  const t = e.target;
  if (t.closest('#openOnline')) return openOnline();
  if (t.closest('#findOnline')) return openOnline(S.query.trim());
  if (S.tab !== 'online') return;
  if (t.closest('#ytBack')) { S.tab = 'library'; return render(); }
  if (t.closest('#ytSetup')) return ytKeySheet();
  if (t.closest('#ytRetry')) return ytSearch();
  if (t.closest('#ytMore')) return ytSearch(true);
  const m = t.closest('[data-ytmenu]'); if (m) return ytSheet(m.dataset.ytmenu, false);
  const r = t.closest('[data-yt]'); if (r) return ytSheet(r.dataset.yt, true);
});
addEventListener('offline', drawOnline);
addEventListener('online', drawOnline);
