/* "Me gustan": canciones guardadas desde Buscar. Aquí solo va su ficha (nombre, foto, artista); no es el audio.
   Cuando el usuario consigue el MP3, lo añade desde aquí y queda en la Biblioteca con el nombre y la foto de la canción, para oírla sin internet. */
'use strict';

const LIKE_KEEP = ['id', 'title', 'artist', 'artistId', 'album', 'albumId', 'year', 'genre', 'duration', 'thumb', 'cover', 'big', 'page', 'src'];
function likes(){ try { const l = JSON.parse(localStorage.getItem('likes') || '[]'); return Array.isArray(l) ? l.filter(x => x && x.title) : []; } catch { return []; } }
function saveLikes(l){ try { localStorage.setItem('likes', JSON.stringify(l)); return true; } catch (e) { console.warn('me gustan', e); toast('No hay espacio para guardarla'); return false; } }
const isLiked = (s, l = likes()) => { const k = recKey(s); return l.some(x => recKey(x) === k); };
function toggleLike(s){
  const l = likes(), k = recKey(s), had = isLiked(s, l);
  if (!saveLikes(had ? l.filter(x => recKey(x) !== k) : [{...Object.fromEntries(LIKE_KEEP.filter(p => s[p]).map(p => [p, s[p]])), added: Date.now()}, ...l])) return;
  toast(had ? 'Quitada de Me gustan' : 'Guardada en Biblioteca → Me gustan');
  document.querySelectorAll('[data-like]').forEach(b => { if (b.dataset.like === String(s.id)) { b.classList.toggle('on', !had); b.setAttribute('aria-pressed', !had); } });
}
const HEART = '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 20.3 4.3 12.7a5 5 0 0 1 7.1-7.1l.6.7.6-.7a5 5 0 0 1 7.1 7.1z"/></svg>';
const likeBtn = (s, big) => { const on = isLiked(s); return `<button class="${big ? 'fn-ic like-big' : 'like-h'}${on ? ' on' : ''}" data-like="${esc(s.id)}" aria-pressed="${on}" aria-label="Me gusta: ${esc(s.title)}">${HEART}</button>`; };

/* Icono junto al corazón: copia el enlace youtube.com/watch de la canción. Se busca solo al tocarlo, para no gastar búsquedas con toda la lista */
const LINK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13.5a4.5 4.5 0 0 0 6.6.4l3-3a4.5 4.5 0 0 0-6.4-6.4l-1.6 1.6"/><path d="M14 10.5a4.5 4.5 0 0 0-6.6-.4l-3 3a4.5 4.5 0 0 0 6.4 6.4l1.6-1.6"/></svg>';
const linkBtn = s => `<button class="like-h link-h" data-ytlink="${esc(s.id)}" aria-label="Copiar el enlace de YouTube de ${esc(s.title)}">${LINK}</button>`;
const LINKS = new Map(); // los de Me gustan que ya se buscaron
async function watchLink(s){
  const k = recKey(s), ok = () => VID_ID.test(s.vid || ''); if (!ok() && LINKS.has(k)) return LINKS.get(k);
  if (!ok() && s.vid !== 'loading') songVideo(s);
  for (let i = 0; s.vid === 'loading' && i < 400; i++) await new Promise(r => setTimeout(r, 150));
  if (!ok()) throw new Error(ytOut(s) ? 'No la encontré sin gastar búsquedas. Vuelven a las ' + ytBack() : s.vid === 'loading' ? 'YouTube está tardando. Inténtalo otra vez' : 'No encontré su enlace de YouTube');
  const l = {url: watchURL(s.vid), near: !!s.near}; LINKS.set(k, l); return l;
}
async function copyWatch(s, b){
  if (b.classList.contains('busy')) return; if (!navigator.onLine) return toast('Necesitas internet para buscar el enlace');
  const slow = setTimeout(() => toast('Buscando el enlace…'), 500), p = watchLink(s), blob = p.then(x => new Blob([x.url], {type: 'text/plain'})); blob.catch(() => {}); b.classList.add('busy'); let l = null, done = false;
  // El iPhone solo deja copiar si se pide en el momento del toque: se pide ya y el enlace llega después
  try { if (navigator.clipboard && window.ClipboardItem) { await navigator.clipboard.write([new ClipboardItem({'text/plain': blob})]); done = true; } } catch (e) { console.warn('copiar', e); }
  try { l = await p; } catch (e) { toast(e.message); } finally { clearTimeout(slow); b.classList.remove('busy'); }
  if (!l) return; const ok = l.near ? 'Enlace copiado. Es el más parecido: compruébalo' : 'Enlace de YouTube copiado';
  if (done) return toast(ok);
  sheet(`<h4>${esc(s.title)}</h4><div class="sub" style="word-break:break-all">${esc(l.url)}</div><div class="bar"><button class="btn" id="wlNo">Cerrar</button><button class="btn accent" id="wlOk">Copiar enlace</button></div>`, el => {
    el.querySelector('#wlNo').onclick = closeSheet; el.querySelector('#wlOk').onclick = async () => { const c = await copyText(l.url); closeSheet(); toast(c ? ok : 'No se pudo copiar'); };
  });
}

/* ---------- Carpeta en Biblioteca ---------- */
// La canción de la Biblioteca que corresponde a cada guardada: la que se añadió desde aquí, o una con el mismo título y artista
function likeFinder(){
  const by = new Map(S.tracks.map(t => [recKey(t), t]));
  return x => (x.trackId && byId(x.trackId)) || by.get(recKey(x)) || null;
}
function likesRow(){
  const n = likes().length;
  return `<li class="track folder-row" id="openLikes"><div class="art fic like-ic">${HEART}</div><div class="meta"><div class="txt"><div class="t">Me gustan</div><div class="a">${n ? plural(n, 'canción guardada', 'canciones guardadas') : 'Guarda aquí canciones de Buscar'}</div></div><span class="chev">${I.chev}</span></div></li>`;
}
function renderLikes(){
  const l = likes(), find = likeFinder(), rows = l.map(x => ({x, t: find(x)})), have = rows.filter(r => r.t).length;
  $('#viewTitle').textContent = 'Me gustan'; $('#topActions').innerHTML = l.length ? `<button id="lkSync">${I.refresh}Actualizar</button>` : '';
  $('#view').innerHTML = `<button class="back" id="lkBack">${I.back}Biblioteca</button>` + (l.length ? `
    <div class="note" style="margin:0 16px 10px">${plural(l.length, 'canción', 'canciones')} · ${have} con MP3. Las que dicen «Sin MP3» necesitan internet.</div>
    ${have ? `<div class="row-actions"><button id="lkPlay">${I.play}Reproducir las que tienen MP3</button></div>` : ''}
    <ul class="list">${rows.map(({x, t}) => `<li class="track" data-saved="${esc(x.id)}">${bgArt(x.thumb)}<div class="meta"><div class="txt"><div class="t">${esc(x.title)}</div><div class="a">${esc(x.artist)}</div><div class="like-st${t ? ' ok' : ''}">${t ? I.check + 'En tu biblioteca' : 'Sin MP3'}</div></div>${linkBtn(x)}${t ? '' : `<button class="like-h like-add" data-mp3="${esc(x.id)}" aria-label="Añadir el MP3 de ${esc(x.title)}">${I.plus}</button>`}<button class="more" data-savedmore="${esc(x.id)}" aria-label="Opciones">${I.more}</button></div></li>`).join('')}</ul>`
    : `<div class="empty"><div class="big-ic like-ic">${HEART}</div><h2>Nada guardado todavía</h2>En Buscar, toca el corazón de una canción y aparecerá aquí.<br><button id="lkFind">Ir a Buscar</button></div>`);
}
function openLikes(){ S.tab = 'likes'; S.query = ''; S.selectMode = false; S.selected.clear(); render(); $('#view').scrollTop = 0; }
// La ficha completa (video, letra, parecidas) se ve en Buscar; "Volver" regresa aquí
function openSaved(x){
  S.tab = 'online'; FN.from = [{likes: true, y: $('#view').scrollTop}]; FN.song = FN.artist = null; render(); showSong({...x});
}
function savedMenu(x){
  const t = likeFinder()(x);
  sheet(`<h4>${esc(x.title)}</h4><div class="sub">${esc(x.artist)}</div>
    ${t ? `<button class="opt" data-a="play">${I.play}Reproducir</button>` : `<button class="opt" data-a="mp3">${I.plus}Añadir su MP3</button>`}
    <button class="opt" data-a="see">${I.search}Ver video y letra</button>
    <button class="opt danger" data-a="del">${I.trash}Quitar de Me gustan</button>${t ? '<div class="note">Si la quitas de aquí, el MP3 se queda en tu biblioteca.</div>' : ''}`, el => {
    el.onclick = e => {
      const a = (e.target.closest('[data-a]') || {dataset: {}}).dataset.a; if (!a) return; closeSheet();
      if (a === 'play') playTrack(t.id, [t.id]); else if (a === 'mp3') mp3Sheet(x); else if (a === 'see') openSaved(x); else { toggleLike(x); render(); }
    };
  });
}

/* ---------- Añadir el MP3 ---------- */
function mp3Sheet(x){
  const pages = myLinks().filter(l => l.kind !== 'foto' && webURL(l.url));
  sheet(`<h4>Añadir el MP3</h4><div class="sub">${esc(songName(x))}</div>
    <div class="note" style="margin:0 4px 12px">Escoge el archivo que ya tienes en el teléfono. Musi le pone el nombre, el artista y la foto, y la canción se oye sin internet.</div>
    <div class="bar"><button class="btn accent" id="mpPick">Escoger el archivo</button></div>${S.tracks.length ? `<button class="opt" id="mpMine">${I.library}Ya está en mi biblioteca</button>` : ''}
    <div class="note" style="margin:16px 4px 6px">${pages.length ? '¿No lo tienes? Copia el nombre y búscalo en tus páginas:' : '¿No lo tienes? En Buscar → Mis enlaces puedes guardar las páginas donde consigues tu música, y saldrán aquí.'}</div>
    <button class="opt" id="mpCopy">${I.edit}Copiar el nombre</button>${pages.map(l => `<a class="opt" href="${esc(webURL(l.url))}" target="_blank" rel="noopener noreferrer">${I.music}${esc(l.name)}</a>`).join('')}
    <div class="bar"><button class="btn" id="mpNo">Cancelar</button></div>`, el => {
    const art = songImage(x); // se va bajando mientras escoge el archivo
    el.querySelector('#mpNo').onclick = closeSheet;
    const mine = el.querySelector('#mpMine'); if (mine) mine.onclick = () => pickMine(x);
    el.querySelector('#mpCopy').onclick = async () => toast(await copyText(songName(x)) ? 'Nombre copiado' : 'No se pudo copiar');
    el.querySelector('#mpPick').onclick = () => {
      const i = document.createElement('input'); i.type = 'file'; i.accept = $('#fileInput').accept; i.hidden = true; document.body.appendChild(i);
      i.onchange = () => { const f = i.files[0]; i.remove(); if (f) { closeSheet(); addMp3(x, f, art); } }; i.oncancel = () => i.remove(); i.click();
    };
  });
}
// "+" en la página de la canción. Si ya está en la Biblioteca, sale una marca
function drawAdd(s){
  const b = $('#fnAddBox'); if (!b || FN.song !== s) return; const t = mineTrack(s), h = `<button class="fn-ic${t ? ' have' : ''}" id="fnAdd" aria-label="${t ? 'Ya está en tu biblioteca' : 'Añadir su MP3'}">${t ? I.check : I.plus}</button>`;
  if (b.dataset.h !== h) { b.dataset.h = h; b.innerHTML = h; }
}
async function addMp3(x, f, art){
  const before = new Set(S.tracks.map(t => t.id)); let img = null;
  try { img = await Promise.race([art, new Promise(r => setTimeout(r, 6000))]); } catch {}
  await importFiles([f], {as: {title: x.title, artist: x.artist, album: x.album || '', cover: img || null}});
  let t = S.tracks.find(t => !before.has(t.id));
  if (!t) { const fp = await fingerprint(f).catch(() => ''); t = S.tracks.find(t => (fp && t.fp === fp) || (t.size === f.size && normName(t.fname) === normName(f.name))); } // ese archivo ya estaba en la biblioteca
  if (!t) return;
  if (!before.has(t.id)) { if (img) { t.likeId = String(x.id); await DB.put('tracks', t); } }
  else if (!t.likeId && !likes().some(y => y.trackId === t.id)) { await applyLike(t, x, img); if (t.id === currentId) updateNowPlaying(); } // ya estaba, pero sin estos datos
  const l = likes(), k = recKey(x), m = l.find(y => recKey(y) === k); if (m) { m.trackId = t.id; saveLikes(l); }
  if (S.tab === 'likes') render(); else if (S.tab === 'online' && FN.song) { drawAdd(FN.song); drawFull(FN.song); }
  toast(before.has(t.id) ? 'Ese archivo ya estaba en tu biblioteca' : 'Lista para oír sin internet');
}

document.addEventListener('click', e => {
  const q = s => e.target.closest(s), by = id => likes().find(x => String(x.id) === id);
  if (q('#openLikes')) return openLikes();
  const h = q('[data-like]'); if (h && S.tab === 'online') { const s = findSong(h.dataset.like); if (s) toggleLike(s); return; }
  if (S.tab === 'online' && FN.song && q('#fnAdd')) return mineTrack(FN.song) ? toast('Ya está en tu biblioteca') : mp3Sheet(FN.song);
  const w = q('[data-ytlink]'); if (w && (S.tab === 'online' || S.tab === 'likes')) { const s = S.tab === 'online' ? findSong(w.dataset.ytlink) : by(w.dataset.ytlink); if (s) copyWatch(s, w); return; }
  if (S.tab !== 'likes') return;
  if (q('#lkBack')) { S.tab = 'library'; render(); $('#view').scrollTop = 0; return; }
  if (q('#lkFind')) { S.tab = 'online'; render(); $('#view').scrollTop = 0; return; }
  const find = likeFinder();
  if (q('#lkPlay')) { const ids = [...new Set(likes().map(find).filter(Boolean).map(t => t.id))]; return ids.length && playTrack(ids[0], ids); }
  const m = q('[data-mp3]'), o = q('[data-savedmore]'), r = q('[data-saved]'), x = by((m || o || r || {dataset: {}}).dataset[m ? 'mp3' : o ? 'savedmore' : 'saved']); if (!x) return;
  if (m) return mp3Sheet(x); if (o) return savedMenu(x);
  const t = find(x); if (t) { const ids = [...new Set(likes().map(find).filter(Boolean).map(t => t.id))]; playTrack(t.id, ids); } else openSaved(x);
});
