/* Historial de canciones escuchadas y reporte de las más escuchadas.
   Todo queda en el teléfono, en el almacén 'kv' que ya existe. No subir la versión de la base de datos por esto:
   OFFICIAL y DRAFT comparten la misma base y OFFICIAL dejaría de abrir.
   'h:<momento>' = una canción escuchada · 'r:<momento>' = un reporte ya hecho. */
'use strict';

const HI = { plays: [], reps: [], cur: null, seg: 'hist', range: 7, show: 100, ready: false };
const RANGES = [[7, '7 días'], [30, '30 días'], [0, 'Todo']];
const DAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const FREQS = [['day', 'Cada día'], ['week', 'Cada semana'], ['2weeks', 'Cada 2 semanas'], ['month', 'Cada mes'], ['off', 'Apagado']];
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const capital = s => s.charAt(0).toUpperCase() + s.slice(1);
const hhmm = d => new Date(d).toLocaleTimeString('es', {hour:'numeric', minute:'2-digit', hour12:true});
const dayMonth = d => new Date(d).toLocaleDateString('es', {weekday:'short', day:'numeric', month:'short'});
const listenTime = s => { const m = Math.round(s / 60); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };

async function loadHistory(){
  const all = await DB.all('kv');
  HI.plays = all.filter(x => /^h:/.test(x.id)).sort((a, b) => a.ts - b.ts);
  HI.reps = all.filter(x => /^r:/.test(x.id)).sort((a, b) => b.to - a.to);
}

/* ---------- Qué cuenta como escuchada ----------
   30 segundos sonando de verdad (o la mitad, si dura menos de un minuto). Adelantar no suma. */
function histTick(){
  if (!HI.ready || !currentId) return;
  const c = audio.currentTime || 0, now = Date.now();
  let k = HI.cur;
  if (!k || k.id !== currentId) {
    if (audio.paused) return;
    k = HI.cur = {id: currentId, secs: 0, pos: c, at: now, rec: null};
    // La app se cerró a mitad de una canción y ahora sigue desde ahí: es la misma escuchada
    const last = HI.plays[HI.plays.length - 1];
    if (c > 5 && last && last.tid === currentId && now - last.ts < 432e5) { k.rec = last; k.secs = last.secs; }
    return;
  }
  const dc = c - k.pos, dw = (now - k.at) / 1000;
  k.pos = c; k.at = now;
  if (dc > 0) k.secs += Math.min(dc, dw + .5);
  if (!k.rec) {
    const d = audio.duration;
    if (k.secs < (isFinite(d) && d > 0 && d < 60 ? d / 2 : 30)) return;
    const t = byId(currentId); if (!t) return;
    k.rec = {id: 'h:' + now, ts: now, tid: t.id, fp: t.fp || '', title: t.title, artist: t.artist, secs: Math.round(k.secs)};
    HI.plays.push(k.rec); DB.put('kv', k.rec).catch(console.warn);
    if (S.tab === 'history' && HI.seg !== 'rep') render();
  } else if (k.secs - k.rec.secs >= 30) histSave();
}
function histSave(){
  const k = HI.cur; if (!k || !k.rec || Math.round(k.secs) <= k.rec.secs) return;
  k.rec.secs = Math.round(k.secs); DB.put('kv', k.rec).catch(console.warn);
}
function histEnd(){ histSave(); HI.cur = null; }
audio.addEventListener('timeupdate', histTick);
audio.addEventListener('play', () => { if (HI.cur) HI.cur.at = Date.now(); });
audio.addEventListener('pause', () => { histTick(); histSave(); });
audio.addEventListener('ended', histEnd);
audio.addEventListener('loadstart', histEnd);
audio.addEventListener('seeking', () => {
  const k = HI.cur; if (!k) return;
  if (k.rec && audio.currentTime < 2) return histEnd(); // la pusiste otra vez desde el principio
  k.pos = audio.currentTime; k.at = Date.now();
});

/* ---------- Más escuchadas ---------- */
const liveTrack = p => byId(p.tid) || findByFp(p.fp);
function topSongs(from, to, max){
  const m = new Map(); let plays = 0, secs = 0;
  for (const p of HI.plays) {
    if (p.ts < from || p.ts >= to) continue;
    const t = liveTrack(p), key = t ? t.id : p.fp || p.tid;
    const g = m.get(key) || {tid: p.tid, fp: p.fp, title: p.title, artist: p.artist, n: 0, secs: 0};
    if (t) { g.tid = t.id; g.title = t.title; g.artist = t.artist; } else { g.title = p.title; g.artist = p.artist; }
    g.n++; g.secs += p.secs; plays++; secs += p.secs; m.set(key, g);
  }
  const top = [...m.values()].sort((a, b) => b.n - a.n || b.secs - a.secs || coll.compare(a.title, b.title));
  return {top: top.slice(0, max), songs: top.length, plays, secs};
}

/* ---------- Horario del reporte ---------- */
function repSched(){
  let s = {}; try { s = JSON.parse(localStorage.getItem('repSched')) || {}; } catch {}
  s = Object.assign({freq: 'week', dow: 5, dom: 1, time: '18:00', anchor: 0}, s);
  if (!FREQS.some(f => f[0] === s.freq)) s.freq = 'week';
  if (!/^\d\d:\d\d$/.test(s.time)) s.time = '18:00';
  return s;
}
function cutIn(s, y, mo, day){ const [h, m] = s.time.split(':'); return new Date(y, mo, day, +h, +m); }
// Mes: si el mes no tiene ese día (31 en febrero), se usa el último
const monthCut = (s, y, mo) => cutIn(s, y, mo, Math.min(s.dom, new Date(y, mo + 1, 0).getDate()));
function stepCut(s, c, n){
  if (s.freq === 'month') return monthCut(s, c.getFullYear(), c.getMonth() + n);
  return cutIn(s, c.getFullYear(), c.getMonth(), c.getDate() + n * {day: 1, week: 7, '2weeks': 14}[s.freq]);
}
// La última hora de reporte que ya pasó
function lastCut(s, now = Date.now()){
  const d = new Date(now), y = d.getFullYear(), mo = d.getMonth();
  let c;
  if (s.freq === 'month') { c = monthCut(s, y, mo); return c > d ? monthCut(s, y, mo - 1) : c; }
  if (s.freq === 'day') { c = cutIn(s, y, mo, d.getDate()); return c > d ? stepCut(s, c, -1) : c; }
  const week = {...s, freq: 'week'};
  c = cutIn(s, y, mo, d.getDate() - (d.getDay() - s.dow + 7) % 7);
  if (c > d) c = stepCut(week, c, -1);
  if (s.freq === '2weeks' && Math.round((c - s.anchor) / 6048e5) % 2) c = stepCut(week, c, -1);
  return c;
}
const nextCut = s => stepCut(s, lastCut(s), 1);
function saveSched(ch){
  const s = Object.assign(repSched(), ch);
  if (s.freq === '2weeks') s.anchor = +nextCut({...s, freq: 'week'}); // empieza a contar desde el próximo día elegido
  localStorage.setItem('repSched', JSON.stringify(s));
  if (s.freq !== 'off') localStorage.setItem('repLast', +lastCut(s)); // cambiar el horario no crea reportes de fechas pasadas
}

/* Una app web no puede despertarse sola. Con la app abierta (o sonando) el reporte se hace a su hora;
   si estaba cerrada, se hace al abrirla y cubre las mismas fechas. */
async function checkReports(){
  if (!HI.ready || HI.busy) return;
  const s = repSched(); if (s.freq === 'off') return showPending();
  HI.busy = true;
  try {
    const last = +localStorage.getItem('repLast');
    const lc = lastCut(s);
    if (!last) localStorage.setItem('repLast', +lc);
    else if (+lc > last) {
      histSave();
      const cuts = []; for (let c = lc; +c > last && cuts.length < 12; c = stepCut(s, c, -1)) cuts.push(c);
      for (const c of cuts.reverse()) {
        const from = +stepCut(s, c, -1), to = +c, r = topSongs(from, to, 10);
        if (!r.plays) continue;
        const rep = {id: 'r:' + to, from, to, freq: s.freq, ...r};
        await DB.put('kv', rep);
        HI.reps = [rep, ...HI.reps.filter(x => x.id !== rep.id)].sort((a, b) => b.to - a.to);
        localStorage.setItem('repNew', rep.id);
      }
      localStorage.setItem('repLast', +lc);
      if ((S.tab === 'history' || S.tab === 'library') && !typing()) render();
    }
  } catch (e) { console.warn('reporte', e); } finally { HI.busy = false; }
  showPending();
}
const typing = () => /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName || '');
// El reporte nuevo se abre solo, sin tapar otra cosa que estés haciendo
function showPending(){
  const id = localStorage.getItem('repNew'); if (!id || document.hidden || window.__importing || S.selectMode || typing()) return;
  if (!$('#sheetWrap').classList.contains('hidden')) return;
  const r = HI.reps.find(x => x.id === id);
  if (r) reportSheet(r); else localStorage.removeItem('repNew');
}

/* ---------- Pantallas ---------- */
function songRow(p, right, attr, rank){
  const t = liveTrack(p);
  return `<li class="track${t && t.id === currentId ? ' playing' : ''}${t ? '' : ' gone'}" ${attr}="${esc(t ? t.id : '')}">${rank ? `<span class="hi-rank">${rank}</span>` : ''}${artHTML(t)}
    <div class="meta"><div class="txt"><div class="t">${esc(t ? t.title : p.title)}</div><div class="a">${esc(t ? t.artist : p.artist)}</div></div><span class="dur">${right}</span></div></li>`;
}
const topRows = top => top.map((g, i) => songRow(g, plural(g.n, 'vez', 'veces'), 'data-hid', i + 1)).join('');
const totals = r => `${plural(r.plays, 'canción escuchada', 'canciones escuchadas')} · ${listenTime(r.secs)}`;
const repRange = r => `${dayMonth(r.from)} al ${dayMonth(r.to)}`;
const repName = r => ({day: 'Tu día', week: 'Tu semana', '2weeks': 'Tus 2 semanas', month: 'Tu mes'}[r.freq] || 'Tu reporte') + ' en música';

function reportSheet(r){
  if (localStorage.getItem('repNew') === r.id) localStorage.removeItem('repNew');
  const ids = r.top.map(liveTrack).filter(Boolean).map(t => t.id);
  sheet(`<h4>${repName(r)}</h4><div class="sub">${repRange(r)}<br>${totals(r)}</div>
    <ul class="list">${topRows(r.top)}</ul>
    <div class="bar hi-bar"><button class="btn" id="rpOk">Cerrar</button>${ids.length ? '<button class="btn accent" id="rpPlay">Reproducir</button>' : ''}</div>`, s => {
    const close = () => { closeSheet(); if (S.tab === 'history' || S.tab === 'library') render(); };
    s.querySelector('#rpOk').onclick = close;
    const go = id => { S.shuffle = false; saveModes(); playTrack(id, ids); close(); };
    if (ids.length) s.querySelector('#rpPlay').onclick = () => go(ids[0]);
    s.querySelectorAll('[data-hid]').forEach(li => li.onclick = () => li.dataset.hid ? go(li.dataset.hid) : toast('Esa canción ya no está en el teléfono'));
  });
}
function historyRow(){
  return `<li class="track folder-row" id="openHistory"><div class="art fic">${I.clock}</div><div class="meta"><div class="txt"><div class="t">Historial</div><div class="a">${localStorage.getItem('repNew') ? 'Tienes un reporte nuevo' : 'Tus canciones más escuchadas'}</div></div><span class="chev">${I.chev}</span></div></li>`;
}
function histHTML(){
  if (!HI.plays.length) return `<div class="empty"><div class="big-ic">${I.clock}</div><h2>Todavía no hay historial</h2>Una canción se anota aquí cuando la escuchas al menos 30 segundos.</div>`;
  const list = HI.plays.slice(-HI.show).reverse(), today = new Date().toDateString(), y = new Date(); y.setDate(y.getDate() - 1);
  let h = '', day = '';
  for (const p of list) {
    const d = new Date(p.ts).toDateString();
    if (d !== day) {
      h += `${day ? '</ul>' : ''}<div class="sec-h"><span>${d === today ? 'Hoy' : d === y.toDateString() ? 'Ayer' : esc(capital(new Date(p.ts).toLocaleDateString('es', {weekday:'long', day:'numeric', month:'long'})))}</span></div><ul class="list">`;
      day = d;
    }
    h += songRow(p, hhmm(p.ts), 'data-hid');
  }
  h += '</ul><div class="row-actions" style="margin-top:14px">';
  if (HI.plays.length > HI.show) h += '<button id="hiMore">Ver más</button>';
  return h + '<button id="hiWipe" style="color:#ff5a5a">Borrar historial</button></div>';
}
function topHTML(){
  const r = topSongs(HI.range ? Date.now() - HI.range * 864e5 : 0, Infinity, 50);
  return `<div class="chips">${RANGES.map(([n, l]) => `<button class="chip${HI.range === n ? ' on' : ''}" data-hrange="${n}">${l}</button>`).join('')}</div>
    ${r.plays ? `<div class="note hi-pad">${totals(r)}</div><ul class="list">${topRows(r.top)}</ul>` : '<div class="empty">No has escuchado canciones en estas fechas.</div>'}`;
}
function nextText(){
  const s = repSched(); if (s.freq === 'off') return 'El reporte está apagado. El historial se sigue guardando.';
  const n = nextCut(s);
  return `Próximo reporte: <b>${n.toLocaleDateString('es', {weekday:'long', day:'numeric', month:'long'})}, ${hhmm(n)}</b><br>Si la app está cerrada a esa hora, lo verás al abrirla.`;
}
function schedHTML(){
  const s = repSched(), sel = (id, opts, v) => `<select id="${id}">${opts.map(([k, l]) => `<option value="${k}"${String(k) === String(v) ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
  const weekly = s.freq === 'week' || s.freq === '2weeks';
  return `<div class="group"><h3>Cuándo hacer el reporte</h3><div class="card">
    <label class="item"><span class="lbl">Frecuencia</span>${sel('rsFreq', FREQS, s.freq)}</label>
    ${weekly ? `<label class="item"><span class="lbl">Día</span>${sel('rsDow', [1, 2, 3, 4, 5, 6, 0].map(i => [i, capital(DAYS[i])]), s.dow)}</label>` : ''}
    ${s.freq === 'month' ? `<label class="item"><span class="lbl">Día del mes</span>${sel('rsDom', Array.from({length: 31}, (_, i) => [i + 1, i === 30 ? 'Último día' : i + 1]), s.dom)}</label>` : ''}
    ${s.freq !== 'off' ? `<label class="item"><span class="lbl">Hora</span><input type="time" id="rsTime" value="${s.time}"></label>` : ''}
    </div><p class="note" id="rsNext">${nextText()}</p></div>`;
}
function repHTML(){
  return `<div id="rsBox">${schedHTML()}</div><div class="sec-h"><span>Reportes</span></div>
    ${HI.reps.length ? `<ul class="list">${HI.reps.map(r => `<li class="track" data-rep="${r.id}">${artHTML(r.top[0] && liveTrack(r.top[0]))}<div class="meta"><div class="txt"><div class="t">${repRange(r)}</div><div class="a">${esc(r.top[0] ? '1. ' + r.top[0].title : '')} · ${plural(r.plays, 'escuchada', 'escuchadas')}</div></div>${localStorage.getItem('repNew') === r.id ? '<span class="hi-new">Nuevo</span>' : ''}<span class="chev">${I.chev}</span></div></li>`).join('')}</ul>`
      : '<div class="note hi-pad">Aquí quedarán guardados tus reportes. Mientras tanto, mira la pestaña <b>Más escuchadas</b>.</div>'}`;
}
function renderHistory(){
  $('#viewTitle').textContent = 'Historial';
  $('#view').innerHTML = `<button class="back" id="hiBack">${I.back}Biblioteca</button>
    <div class="chips hi-seg">${[['hist', 'Escuchadas'], ['top', 'Más escuchadas'], ['rep', 'Reportes']].map(([k, l]) => `<button class="chip${HI.seg === k ? ' on' : ''}" data-hseg="${k}">${l}</button>`).join('')}</div>
    ${HI.seg === 'top' ? topHTML() : HI.seg === 'rep' ? repHTML() : histHTML()}`;
}
function openHistory(seg){ HI.seg = seg; HI.show = 100; S.tab = 'history'; S.selectMode = false; S.selected.clear(); render(); $('#view').scrollTop = 0; }

document.addEventListener('click', e => {
  const t = e.target;
  if (t.closest('#openHistory')) return openHistory(localStorage.getItem('repNew') ? 'rep' : 'hist');
  if (t.closest('#openReport')) return openHistory('rep');
  if (S.tab !== 'history' || !t.closest('#view')) return;
  if (t.closest('#hiBack')) { S.tab = 'library'; render(); $('#view').scrollTop = 0; return; }
  const g = t.closest('[data-hseg]'); if (g) return openHistory(g.dataset.hseg);
  const r = t.closest('[data-hrange]'); if (r) { HI.range = +r.dataset.hrange; return render(); }
  if (t.closest('#hiMore')) { HI.show += 200; return render(); }
  if (t.closest('#hiWipe')) return confirmSheet('¿Borrar el historial?', 'Se borran las canciones escuchadas. Tus reportes y tu música se quedan.', 'Borrar', async () => {
    await DB.tx('kv', 'readwrite', s => s.delete(IDBKeyRange.bound('h:', 'h:\uffff')));
    HI.plays = []; HI.cur = null; render(); toast('Historial borrado');
  });
  const rp = t.closest('[data-rep]'); if (rp) { const x = HI.reps.find(y => y.id === rp.dataset.rep); return x && reportSheet(x); }
  const li = t.closest('[data-hid]'); if (li) {
    const id = li.dataset.hid; if (!id) return toast('Esa canción ya no está en el teléfono');
    if (id === currentId) return openPlayer();
    playTrack(id, [...new Set([...document.querySelectorAll('#view [data-hid]')].map(x => x.dataset.hid).filter(Boolean))]);
  }
});
document.addEventListener('change', async e => {
  const id = e.target.id, v = e.target.value;
  if (!/^rs(Freq|Dow|Dom|Time)$/.test(id) || (id === 'rsTime' && !v)) return;
  await checkReports(); // si ya tocaba uno con el horario anterior, se hace primero
  saveSched(id === 'rsFreq' ? {freq: v} : id === 'rsDow' ? {dow: +v} : id === 'rsDom' ? {dom: +v} : {time: v.slice(0, 5)});
  // La hora no se vuelve a dibujar: cerraría la rueda del iPhone mientras escoges
  if (id === 'rsFreq') $('#rsBox').innerHTML = schedHTML(); else $('#rsNext').innerHTML = nextText();
});

async function historyInit(){
  try { await loadHistory(); } catch (e) { console.warn('historial', e); }
  HI.ready = true;
  if (S.tab === 'history') render();
  checkReports();
  setInterval(checkReports, 15000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) histSave(); else checkReports(); });
}
