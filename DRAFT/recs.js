/* Debajo de una canción buscada: más del mismo artista, parecidas de otros y artistas similares. Cada artista abre su lista de canciones. Salen de Deezer, sin clave. */
'use strict';

const dzList = async path => { const j = await getSandboxed('https://api.deezer.com/' + path + (path.includes('?') ? '&' : '?') + 'output=jsonp&callback=cb'); if (j.error) throw new Error(j.error.message || 'error'); return Array.isArray(j.data) ? j.data : []; };
const recKey = x => nn(mainArtist(x)) + '|' + nn(baseTitle(x));
async function songRecs(s){
  if (s.recs) return; s.recs = 'loading'; drawRecs(s);
  try {
    let id = s.artistId;
    if (!id) { // la canción vino de otra fuente: buscar quién es en Deezer
      const l = await findDeezer(songName({artist: mainArtist(s), title: baseTitle(s)})), x = l.find(x => sameArtist(mainArtist(x), s)); id = x && x.artistId;
      if (!id) id = ((await dzList('search/artist?limit=5&q=' + encodeURIComponent(mainArtist(s)))).find(a => sameArtist(a.name, s)) || {}).id;
    }
    if (!id) s.recs = 'none';
    else {
      const [top, mix, rel] = await Promise.allSettled([dzList(`artist/${+id}/top?limit=15`), dzList(`artist/${+id}/radio?limit=40`), dzList(`artist/${+id}/related?limit=15`)]);
      if (top.status === 'rejected' && mix.status === 'rejected') throw top.reason;
      const seen = new Set([recKey(s)]), by = {}, pick = (r, ok, n) => (r.value || []).filter(x => x && x.title).map(dzSong).filter(x => { const k = recKey(x); return ok(x) && !seen.has(k) && seen.add(k); }).slice(0, n);
      const mine = x => String(x.artistId) === String(id) || sameArtist(mainArtist(x), s);
      const own = pick(top, () => true, 6), like = pick(mix, x => !mine(x) && (by[x.artistId] = (by[x.artistId] || 0) + 1) <= 2, 10); // no más de 2 de un mismo artista
      const near = (rel.value || []).filter(a => a && a.id && a.name).map(a => ({id: a.id, name: String(a.name), pic: webURL(a.picture_medium)}));
      s.recs = own.length || like.length || near.length ? {own, like, near, me: {id, name: mainArtist(s), pic: ''}} : 'none';
    }
  } catch (e) { console.warn('recomendadas', e); s.recs = null; s.recBad = true; }
  drawRecs(s);
}
const songLi = s => `<li class="track" data-song="${esc(s.id)}">${playArt(s)}<div class="meta"><div class="txt"><div class="t">${esc(s.title)}</div><div class="a">${esc([s.artist, s.album].filter(Boolean).join(' · '))}</div></div><span class="dur">${s.duration ? fmt(s.duration) : ''}</span>${linkBtn(s)}${likeBtn(s)}</div></li>`;
// Secciones que se abren y se cierran al tocarlas. Si dejas una abierta, sigue abierta en la próxima canción
const fold = (id, title, inner) => { const on = !!(FN.folds || {})[id]; return `<button class="fn-lyb${on ? ' open' : ''}" data-fold="${id}" aria-expanded="${on}"><span>${title}</span>${I.chev}</button><div class="fn-fold${on ? '' : ' hidden'}">${inner}</div>`; };
document.addEventListener('click', e => {
  const b = S.tab === 'online' && e.target.closest('[data-fold]'); if (!b) return;
  const id = b.dataset.fold, on = !(FN.folds || {})[id]; FN.folds = {...FN.folds, [id]: on};
  b.classList.toggle('open', on); b.setAttribute('aria-expanded', on); b.nextElementSibling.classList.toggle('hidden', !on);
});
function recsHTML(s){
  const r = s.recs, part = (id, h, l, more = '') => l.length ? fold(id, h, `<ul class="list">${l.map(songLi).join('')}</ul>${more}`) : '';
  if (r === 'loading') return '<div class="note" style="margin:8px 20px">Buscando canciones parecidas…</div>';
  if (!r) return s.recBad ? '<div class="note" style="margin:8px 20px">No se pudieron cargar las recomendadas. <button id="rcRetry" style="color:var(--accent);font-weight:600">Reintentar</button></div>' : '';
  return r === 'none' ? '' : part('own', 'Más de ' + esc(r.me.name), r.own, '<div class="fn-more"><button data-artist="me">Ver todas</button></div>') + part('like', 'Parecidas', r.like)
    + (r.near.length ? fold('near', 'Artistas similares', `<div class="ar-row">${r.near.map(a => `<button class="ar" data-artist="${esc(a.id)}">${a.pic ? bgArt(a.pic, 'ar-pic') : `<div class="ar-pic">${esc(a.name[0])}</div>`}<span>${esc(a.name)}</span></button>`).join('')}</div>`) : '');
}
function drawRecs(s){ const b = $('#fnRec'); if (!b || FN.song !== s) return; const h = recsHTML(s); if (b.dataset.n !== String(h.length)) { b.dataset.n = h.length; b.innerHTML = h; } }
/* ---------- Página de un artista ---------- */
const AR_PAGE = 50;
function openArtist(a){ goFrom(); FN.song = null; FN.artist = {...a, songs: [], skip: 0, state: 'loading'}; drawOnline(); $('#view').scrollTop = 0; artistSongs(FN.artist); }
async function artistSongs(a){
  a.state = 'loading'; if (FN.artist === a) drawOnline();
  try {
    const l = await dzList(`artist/${+a.id}/top?limit=${AR_PAGE}&index=${a.skip}`), seen = new Set(a.songs.map(recKey));
    const add = l.filter(x => x && x.title).map(dzSong).filter(x => { const k = recKey(x); return !seen.has(k) && seen.add(k); }); // la misma canción sale en varios discos
    a.songs.push(...add); a.skip += AR_PAGE; a.more = l.length >= AR_PAGE * .8 && add.length > 0; a.state = 'done';
  } catch (e) { console.warn('artista', e); a.state = 'error'; }
  if (FN.artist === a) drawOnline();
}
function artistHTML(a){
  const wait = a.state === 'loading', bad = a.state === 'error';
  return `<button class="back" id="fnBack">${I.back}Volver</button><div class="pl-head fn-head">${a.pic ? bgArt(a.pic, 'ar-big') : ''}<h2>${esc(a.name)}</h2><div class="c">${a.tag ? 'Canciones de listas de Deezer sobre este tema' : 'Sus canciones más escuchadas'}</div></div>
    ${a.songs.length ? `<ul class="list">${a.songs.map(songLi).join('')}</ul>` : wait || bad ? '' : `<div class="empty">No encontré canciones de ${a.tag ? 'este tema' : 'este artista'}.</div>`}
    ${wait ? '<div class="empty" style="padding:24px">Buscando canciones…</div>' : bad ? '<div class="fn-more"><button id="arMore">No se pudieron cargar. Reintentar</button></div>' : a.more ? '<div class="fn-more"><button id="arMore">Ver más canciones</button></div>' : ''}`;
}
document.addEventListener('click', e => {
  if (S.tab !== 'online') return; const t = e.target, s = FN.song;
  if (s && t.closest('#rcRetry')) return songRecs(s);
  if (FN.artist && t.closest('#arMore')) return FN.artist.tag ? tagSongs(FN.artist) : artistSongs(FN.artist);
  const b = s && s.recs && s.recs.near && t.closest('[data-artist]'); if (!b) return;
  const a = b.dataset.artist === 'me' ? s.recs.me : s.recs.near.find(x => String(x.id) === b.dataset.artist); if (a) openArtist(a);
});
