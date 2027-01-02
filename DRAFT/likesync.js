/* "Actualizar" de Me gustan: busca en la Biblioteca los MP3 de las canciones guardadas y les pone su nombre, artista y foto.
   Siempre enseña los cambios antes, y se pueden deshacer. Solo cambia la ficha de la canción: el archivo de audio no se toca. */
'use strict';

const noArtist = a => !hasText(a) || /desconocido/i.test(a);
// Qué tan seguro es que este MP3 sea esa canción: {n, why} o null. why = lo que hay que revisar; vacío si está claro
function likeMatch(t, x){
  const title = plainTitle(x), who = flat(mainArtist(x)); if (!title) return null;
  const names = [t.title, titleFromName(t.fname || '')].filter(hasText).map(n => nn(unHTML(n))), all = names.join(' ');
  const hit = names.filter(n => hasTitle(n, title)); if (!hit.length) return null;
  const by = !!who && flat(all + ' ' + (noArtist(t.artist) ? '' : t.artist)).includes(who), exact = [t.title, titleFromName(t.fname || '')].some(n => nn(cleanQuery({title: n, artist: ''}).title) === title);
  if (!by && !exact) return null; // solo comparten una palabra
  const asked = nn(x.title), other = [...new Set((all.match(OTHER) || []).filter(w => !asked.includes(w) && !SOFT.test(w)))], gap = t.duration && x.duration ? Math.abs(t.duration - x.duration) : 0;
  const why = other.length ? 'Dice «' + other[0] + '»: puede ser otra versión' : gap > 25 ? `Dura ${fmt(t.duration)} y la guardada ${fmt(x.duration)}` : !by ? (noArtist(t.artist) ? 'El archivo no dice el artista' : 'El archivo dice otro artista: ' + t.artist) : '';
  return {n: (by ? 100 : 0) + (exact ? 20 : 0) - other.length * 40 - Math.min(60, gap), why};
}
const likeDone = (t, x) => t.likeId === String(x.id) || (!t.likeId && x.trackId === t.id && !!t.cover && recKey(t) === recKey(x)); // ya tiene sus datos
async function likePairs(){
  const l = likes(), used = new Set(), paired = new Set(), pairs = [];
  for (const x of l) { const t = S.tracks.find(t => likeDone(t, x)); if (t) { used.add(t.id); paired.add(x.id); } }
  const cand = []; let i = 0;
  for (const x of l) { if (paired.has(x.id)) continue;
    for (const t of S.tracks) { if (used.has(t.id) || !likeMatch(t, x)) continue;
      if (!t.duration) { const rec = await DB.get('audio', t.id).catch(() => null), d = rec && rec.blob ? await getDuration(rec.blob) : 0; if (isFinite(d) && d > 0) { t.duration = d; await DB.put('tracks', t); } }
      cand.push({t, x, ...likeMatch(t, x), n: likeMatch(t, x).n + (x.trackId === t.id ? 500 : 0)});
    }
    if (++i % 15 === 0) await new Promise(r => setTimeout(r)); // que la pantalla no se trabe
  }
  for (const c of cand.sort((a, b) => b.n - a.n)) { if (used.has(c.t.id) || paired.has(c.x.id)) continue; used.add(c.t.id); paired.add(c.x.id); if (c.x.trackId === c.t.id) c.why = ''; pairs.push(c); }
  return {pairs, done: l.length - pairs.length - l.filter(x => !paired.has(x.id)).length, left: l.filter(x => !paired.has(x.id))};
}
const setCover = (t, c) => { t.cover = c; if (coverURLs.has(t.id)) { URL.revokeObjectURL(coverURLs.get(t.id)); coverURLs.delete(t.id); } };
// Pone los datos de la guardada en el MP3. Devuelve cómo estaba, para deshacer
async function applyLike(t, x, img){
  const was = {t, title: t.title, artist: t.artist, album: t.album, cover: t.cover, likeId: t.likeId};
  t.title = x.title; t.artist = x.artist || t.artist; t.album = x.album || t.album || '';
  if (img) setCover(t, await shrinkCover(img));
  t.likeId = img || !(x.big || x.cover) ? String(x.id) : undefined; // sin la foto, queda pendiente para la próxima vez
  await DB.put('tracks', t); return was;
}
function linkLikes(list){ const l = likes(); for (const [x, t] of list) { const m = l.find(y => recKey(y) === recKey(x)); if (m) { if (t) m.trackId = t.id; else delete m.trackId; } } saveLikes(l); }
const afterSync = ids => { songArtCache.clear(); render(); if (ids.includes(currentId)) updateNowPlaying(); };

/* ---------- Pantallas ---------- */
function syncSheet(){
  if (!likes().length) return toast('Guarda canciones con el corazón en Buscar');
  sheet(`<h4>Actualizar canciones</h4><div class="sub">Musi busca los MP3 de tus Me gustan y les pone su nombre, artista y foto. Verás los cambios antes de guardarlos.</div>
    <button class="opt" data-y="add">${I.plus}Añadir MP3 nuevos y actualizarlos</button>
    <button class="opt" data-y="check">${I.refresh}Actualizar los que ya tengo</button>
    <div class="note" style="text-align:center">En Archivos puedes tocar "Seleccionar" y marcar varias canciones a la vez.</div>`, el => {
    el.onclick = e => {
      const a = (e.target.closest('[data-y]') || {dataset: {}}).dataset.y; if (!a) return;
      if (a === 'check') return checkLikes();
      closeSheet(); const i = document.createElement('input'); i.type = 'file'; i.multiple = true; i.accept = $('#fileInput').accept; i.hidden = true; document.body.appendChild(i);
      i.onchange = async () => { const f = [...i.files]; i.remove(); if (f.length) { await importFiles(f); checkLikes(); } }; i.oncancel = () => i.remove(); i.click();
    };
  });
}
async function checkLikes(){
  sheet('<h4>Actualizar canciones</h4><div class="sub">Comparando tus MP3 con Me gustan…</div>');
  const {pairs, done, left} = await likePairs(); if (!$('#sheet').innerHTML) return; // la cerró mientras comparaba
  const on = new Set(pairs.filter(p => !p.why).map(p => p.t.id)), miss = left.length ? `<div class="note" style="margin:10px 4px">${left.length === 1 ? 'Falta el MP3 de 1 canción' : `Faltan los MP3 de ${left.length} canciones`}: ${esc(left.slice(0, 6).map(x => x.title).join(', '))}${left.length > 6 ? '…' : ''}. Si ya tienes uno con otro nombre, toca <b>+ MP3</b> en esa canción y escógelo de tu biblioteca.</div>` : '';
  if (!pairs.length) return sheet(`<h4>${done ? 'Todo está al día' : 'No encontré MP3 para actualizar'}</h4><div class="sub">${done ? plural(done, 'canción ya tiene', 'canciones ya tienen') + ' sus datos.' : 'Añade los MP3 y vuelve a intentarlo.'}</div>${miss}<div class="bar"><button class="btn accent" id="syOk">Listo</button></div>`, el => { el.querySelector('#syOk').onclick = closeSheet; });
  const row = ({t, x, why}) => `<li class="track sy-row" data-sy="${esc(t.id)}">${bgArt(x.thumb)}<div class="meta"><div class="txt"><div class="t">${esc(x.title)}</div><div class="a">${esc(x.artist)}</div><div class="sy-was">Antes: ${esc(t.title)}${noArtist(t.artist) ? '' : ' · ' + esc(t.artist)}</div>${why ? `<div class="sy-why">${esc(why)}</div>` : ''}</div><span class="selchk${on.has(t.id) ? ' on' : ''}">${I.check}</span></div></li>`;
  const sure = pairs.filter(p => !p.why), ask = pairs.filter(p => p.why);
  sheet(`<h4>Así van a quedar</h4><div class="sub">Quita la marca a las que no quieras cambiar.</div>
    ${sure.length ? `<ul class="list">${sure.map(row).join('')}</ul>` : ''}${ask.length ? `<div class="sec-h"><span>Revisa estas</span></div><ul class="list">${ask.map(row).join('')}</ul>` : ''}${miss}
    <div class="bar sy-bar"><button class="btn" id="syNo">Cancelar</button><button class="btn accent" id="syOk"></button></div>`, el => {
    const ok = el.querySelector('#syOk'), count = () => { ok.textContent = `Actualizar ${on.size}`; ok.disabled = !on.size; }; count();
    el.onclick = e => { const r = e.target.closest('[data-sy]'); if (!r) return; const id = r.dataset.sy; on.has(id) ? on.delete(id) : on.add(id); r.querySelector('.selchk').classList.toggle('on', on.has(id)); count(); };
    el.querySelector('#syNo').onclick = closeSheet; ok.onclick = () => { el.onclick = null; runSync(pairs.filter(p => on.has(p.t.id))); };
  });
}
async function runSync(list){
  sheet(`<h4>Actualizando…</h4><div class="sub" id="syTxt">0 de ${list.length}</div><div class="progress-import" style="margin:0 4px 14px"><div class="b" style="margin:0"><div id="syBar"></div></div></div>`);
  const was = [], linked = new Map(likes().map(x => [recKey(x), x.trackId])), q = [...list]; let n = 0, noPic = 0, bad = 0;
  const work = async () => { for (let p; p = q.shift();) {
    try { const img = await songImage(p.x); if (!img && (p.x.big || p.x.cover)) noPic++; was.push(await applyLike(p.t, p.x, img)); } catch (e) { console.error('actualizar', e); bad++; }
    n++; if ($('#syTxt')) { $('#syTxt').textContent = `${n} de ${list.length}`; $('#syBar').style.width = n / list.length * 100 + '%'; }
  } };
  await Promise.all([work(), work(), work()]);
  linkLikes(list.map(p => [p.x, p.t])); const ids = list.map(p => p.t.id); afterSync(ids);
  sheet(`<h4>${plural(was.length, 'canción actualizada', 'canciones actualizadas')}</h4><div class="sub">Ya salen con su nombre, artista y foto en tu Biblioteca.</div>${noPic ? `<div class="note" style="margin:0 4px 10px">No se pudo bajar la foto de ${noPic}. Toca Actualizar otra vez cuando tengas buen internet.</div>` : ''}${bad ? `<div class="note" style="margin:0 4px 10px">${bad} no se ${bad === 1 ? 'pudo' : 'pudieron'} guardar.</div>` : ''}
    <div class="bar"><button class="btn" id="syUndo">Deshacer</button><button class="btn accent" id="syOk">Listo</button></div>`, el => {
    el.querySelector('#syOk').onclick = closeSheet;
    el.querySelector('#syUndo').onclick = async () => {
      closeSheet(); for (const {t, cover, ...old} of was) { Object.assign(t, old); setCover(t, cover); await DB.put('tracks', t); }
      linkLikes(list.map(p => [p.x, linked.get(recKey(p.x)) ? {id: linked.get(recKey(p.x))} : null])); afterSync(ids); toast('Quedaron como estaban');
    };
  });
}
// El archivo tiene un nombre que no dice nada ("videoplayback"): el usuario lo señala en su biblioteca
function pickMine(x){
  const taken = new Set(likes().map(y => y.trackId).filter(Boolean)), l = S.tracks.filter(t => !t.likeId && !taken.has(t.id)).sort((a, b) => b.added - a.added);
  sheet(`<h4>¿Cuál es «${esc(x.title)}»?</h4><div class="sub">Las últimas que añadiste salen primero.</div>
    <label class="search" style="margin:0 4px 8px">${I.search}<input id="pmQ" type="search" placeholder="Buscar en tu biblioteca" autocomplete="off"></label><ul class="list" id="pmL"></ul><div class="bar sy-bar"><button class="btn" id="pmNo">Cancelar</button></div>`, el => {
    const draw = () => { const k = nn(el.querySelector('#pmQ').value); el.querySelector('#pmL').innerHTML = l.filter(t => !k || nn(t.title + ' ' + t.artist).includes(k)).slice(0, 60).map(t => `<li class="track" data-pm="${esc(t.id)}">${artHTML(t)}<div class="meta"><div class="txt"><div class="t">${esc(t.title)}</div><div class="a">${esc(t.artist)}</div></div></div></li>`).join('') || '<div class="empty">No hay canciones con ese nombre.</div>'; }; draw();
    el.querySelector('#pmQ').oninput = draw; el.querySelector('#pmNo').onclick = closeSheet;
    el.querySelector('#pmL').onclick = e => { const r = e.target.closest('[data-pm]'), t = r && byId(r.dataset.pm); if (t) runSync([{t, x}]); };
  });
}
document.addEventListener('click', e => { if (e.target.closest('#lkSync')) syncSheet(); });
