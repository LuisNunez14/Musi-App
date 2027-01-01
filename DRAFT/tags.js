/* Etiquetas de tema. Salen de las palabras de la letra y del género. Al tocar una se ven canciones de listas públicas de Deezer sobre ese tema. */
'use strict';

// [nombre, palabras en la letra (sin acentos), qué buscar si la canción está en español, y en inglés]
const THEMES = [
  ['Amor', /\b(te amo|te quiero|amor|amarte|enamorad[oa]s?|mi vida|besos?|besarte|corazon|i love you|love|lover|kiss|my heart|darling)\b/g, 'romanticas amor', 'love songs'],
  ['Desamor', /\b(te fuiste|me dejaste|olvidarte|olvidar|ya no estas|adios|sin ti|extran[oa]|lagrimas?|llorar|llorando|lloro|traicion|mentiras?|me duele|dolor|rompiste|goodbye|broken|heartbreak|cry|crying|tears|without you|miss you|you left|lonely)\b/g, 'desamor', 'heartbreak'],
  ['Fiesta', /\b(fiesta|party|discoteca|disco|club|botella|tragos?|borrach[oa]s?|beber|bebiendo|alcohol|dj|rumba|farra|drinks?|drunk|weekend|tonight we)\b/g, 'fiesta', 'party hits'],
  ['Para bailar', /\b(bailar|baila|bailando|bailes?|perre[oa]|perreando|mueve|muevel[oa]|cintura|caderas?|dance|dancing|move your body|dancefloor)\b/g, 'para bailar', 'dance hits'],
  ['Seducción', /\b(tu cuerpo|tu piel|tu boca|deseo|ganas|caliente|la cama|desnud[oa]|sensual|provoca|your body|touch me|desire|sexy|in bed)\b/g, 'sensual', 'sensual r&b'],
  ['Nostalgia', /\b(recuerdos?|recordar|recuerdo|aquellos|aquel|antes|ayer|nostalgia|volver atras|pasado|remember|memories|memory|yesterday|used to|old days)\b/g, 'nostalgia recuerdos', 'nostalgia throwback'],
  ['Triste', /\b(triste|tristeza|solo|sola|soledad|vacio|sufr[oei]\w*|depresion|perdid[oa]|sad|sadness|alone|empty|pain|hurts?|suffer)\b/g, 'canciones tristes', 'sad songs'],
  ['Motivación', /\b(suenos?|luchar|luche|lograr|lograrlo|nunca me rendi|rendir|levantar|levanto|fuerte|ganar|triunfo|exito|dreams?|fight|stronger|rise|champion|never give up|believe)\b/g, 'motivacion', 'motivation'],
  ['Calle', /\b(calle|barrio|bloque|glock|pistola|maleantes?|gangsta|bandido|tiros|hustle|streets?|hood|gang)\b/g, 'trap calle', 'street rap'],
  ['Dinero', /\b(dinero|plata|billetes?|millones|millonario|ferrari|lambo|rolex|gucci|cash|money|rich|diamonds?|bands)\b/g, 'flow dinero trap', 'money rap'],
  ['Fe', /\b(dios|jesus|senor|cristo|gloria|aleluya|oracion|bendicion|cielo santo|god|lord|hallelujah|pray|prayer|amen|heaven)\b/g, 'musica cristiana', 'worship'],
  ['Verano', /\b(verano|playa|sol|arena|mar|olas|calor|summer|beach|sun|sunshine|ocean|waves)\b/g, 'verano playa', 'summer hits'],
  ['Familia', /\b(mama|madre|papa|padre|hij[oa]s?|herman[oa]s?|abuel[oa]|familia|mother|father|mom|daddy s|son|daughter|family)\b/g, 'para mama familia', 'family songs'],
  ['Amistad', /\b(amig[oa]s?|amistad|hermandad|friends?|friendship)\b/g, 'amistad amigos', 'friendship songs'],
  ['Navidad', /\b(navidad|nochebuena|villancico|reyes magos|parranda|christmas|santa|jingle)\b/g, 'navidad', 'christmas']];
const inSpanish = txt => { const w = (' ' + nn(txt) + ' ').match(/ (que|de|no|tu|yo|mi|te|la|el|y|en|con|por|me|se)(?= )/g) || [], e = (' ' + nn(txt) + ' ').match(/ (the|you|and|to|my|it|of|in|your|i|is|that)(?= )/g) || []; return w.length >= e.length; };
// Hasta 4 temas: los que más se repiten, contando cuántas líneas distintas los mencionan
function themesOf(txt){
  const lines = [...new Set(String(txt || '').split('\n').map(nn).filter(Boolean))]; if (!lines.length) return [];
  return THEMES.map(([name, re]) => ({name, n: lines.reduce((k, l) => k + Math.min(2, (l.match(re) || []).length), 0)}))
    .filter(x => x.n >= (x.name === 'Navidad' || x.name === 'Fe' ? 3 : 2)).sort((a, b) => b.n - a.n).slice(0, 4).map(x => x.name);
}
function songTags(s){
  const ly = s.ly && s.ly.text || '';
  if (ly && s.tagLy !== ly) { s.tagLy = ly; s.es = inSpanish(ly); s.themes = themesOf(ly); }
  return [...(s.themes || []).map(name => ({name, kind: 'tema'})), ...[...new Set([s.genre, ...(s.genres || [])].filter(Boolean))].filter(g => !/^(music|música|all|todos)$/i.test(g)).slice(0, 2).map(name => ({name, kind: 'genero'}))];
}
// El género no viene en los resultados de Deezer: está en el disco
async function songGenre(s){
  if (s.genre || s.genres || !s.albumId) return; s.genres = [];
  try { const j = await getSandboxed('https://api.deezer.com/album/' + +s.albumId + '?output=jsonp&callback=cb'); s.genres = ((j.genres || {}).data || []).map(g => String(g.name || '')).filter(Boolean); }
  catch (e) { console.warn('género', e); s.genres = null; }
  if (FN.song === s) drawTags(s);
}
function tagsHTML(s){
  const l = songTags(s); if (!l.length) return '';
  return `<div class="sec-h" style="font-size:17px;padding-bottom:8px"><span>Temas</span></div><div class="chips tg">${l.map(t => `<button class="chip" data-tag="${esc(t.name)}" data-kind="${t.kind}">#${esc(t.name)}</button>`).join('')}</div>`;
}
function drawTags(s){ const b = $('#fnTags'); if (!b || FN.song !== s) return; const h = tagsHTML(s); if (b.dataset.h !== h) { b.dataset.h = h; b.innerHTML = h; } }
const exploreHTML = () => `<div class="sec-h"><span>Explora por tema</span></div><div class="tg-all">${THEMES.map(([n]) => `<button class="chip" data-tag="${esc(n)}" data-kind="tema">#${esc(n)}</button>`).join('')}</div>`;

/* ---------- Canciones de un tema ---------- */
function openTag(name, kind, from){
  const t = THEMES.find(x => x[0] === name), en = from && from.es === false, g = from && kind === 'tema' ? [from.genre, ...(from.genres || [])].filter(Boolean)[0] : '';
  const q = kind === 'tema' && t ? (en ? t[3] : t[2]) : name;
  goFrom(); FN.song = null;
  FN.artist = {tag: true, name: '#' + name, songs: [], lists: null, qs: [...new Set([g ? q + ' ' + g : '', q].filter(Boolean))], skipKey: from ? recKey(from) : '', state: 'loading'};
  drawOnline(); $('#view').scrollTop = 0; tagSongs(FN.artist);
}
async function tagSongs(a){
  a.state = 'loading'; if (FN.artist === a) drawOnline();
  try {
    if (!a.lists) { // primero listas del tema dentro del mismo género; después del tema en general
      const r = await Promise.allSettled(a.qs.map(q => dzList('search/playlist?limit=12&q=' + encodeURIComponent(q)))); if (r.every(x => x.status === 'rejected')) throw r[0].reason;
      const ids = new Set(); a.lists = r.flatMap(x => x.value || []).filter(p => p && p.id && (p.nb_tracks || 0) >= 10 && !ids.has(p.id) && ids.add(p.id)).map(p => p.id);
    }
    const use = a.lists.slice(0, 3), r = await Promise.allSettled(use.map(id => dzList(`playlist/${+id}/tracks?limit=40`)));
    if (use.length && r.every(x => x.status === 'rejected')) throw r[0].reason;
    a.lists = a.lists.slice(3);
    const seen = new Set([a.skipKey, ...a.songs.map(recKey)]), by = {}, L = r.map(x => (x.value || []).filter(y => y && y.title).map(dzSong)), add = [];
    for (let i = 0; i < 40; i++) for (const l of L) { const x = l[i], k = x && recKey(x); if (x && !seen.has(k) && (by[x.artistId] = (by[x.artistId] || 0) + 1) <= 3) { seen.add(k); add.push(x); } } // mezcladas, y no más de 3 de un artista
    a.songs.push(...add); a.more = a.lists.length > 0; a.state = 'done';
  } catch (e) { console.warn('tema', e); a.state = 'error'; }
  if (FN.artist === a) drawOnline();
}
document.addEventListener('click', e => { const b = S.tab === 'online' && e.target.closest('[data-tag]'); if (b) openTag(b.dataset.tag, b.dataset.kind, FN.song); });
