/* ---------- Copia de seguridad ----------
   Un solo archivo .musi con todo: canciones, portadas, letras, playlists, carpetas y ajustes.
   Se arma con los archivos que ya están guardados (no se cargan en memoria). */
const BAK_KEYS = ['accent','appName','iconData','displayMode','lockMode','sleepMode','sort','repeat','shuffle'];
const BAK_MAGIC = 'MUSIBAK1';

async function buildBackup(onStep){
  const parts = [], meta = {v:1, made:Date.now(), tracks:[], playlists:S.playlists, folders:S.folders, settings:{}};
  let off = 0;
  const add = blob => { const o = {o:off, len:blob.size, type:blob.type || ''}; parts.push(blob); off += blob.size; return o; };
  for (const k of BAK_KEYS) { const v = localStorage.getItem(k); if (v != null) meta.settings[k] = v; }
  let i = 0;
  for (const t of S.tracks) {
    onStep && onStep(++i, S.tracks.length);
    const rec = await DB.get('audio', t.id).catch(() => null);
    if (!rec || !rec.blob) continue;
    const {cover, ...rest} = t;
    meta.tracks.push({...rest, audio: add(rec.blob), cover: cover ? add(cover) : null});
  }
  const head = new TextEncoder().encode(JSON.stringify(meta));
  const len = new Uint8Array(4); new DataView(len.buffer).setUint32(0, head.length);
  const d = new Date(), stamp = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  return new File([BAK_MAGIC, len, head, ...parts], `${appName().replace(/[^\w\- áéíóúñÁÉÍÓÚÑ]/g, '')} copia ${stamp}.musi`, {type:'application/octet-stream'});
}

async function backupSheet(){
  if (!S.tracks.length) return toast('No hay canciones para guardar');
  sheet(`<h4>Copia de seguridad</h4><div class="sub" id="bkTxt">Preparando…</div>`);
  let file;
  try { file = await buildBackup((i, n) => { const e = $('#bkTxt'); if (e) e.textContent = `Preparando ${i} de ${n}…`; }); }
  catch (e) { console.error(e); return sheet(`<h4>Copia de seguridad</h4><div class="sub">No se pudo preparar la copia.</div><div class="bar"><button class="btn accent" id="bkOk">Cerrar</button></div>`, s => s.querySelector('#bkOk').onclick = closeSheet); }
  const mb = (file.size / 1048576).toFixed(file.size < 10485760 ? 1 : 0);
  const canShare = navigator.canShare && navigator.canShare({files:[file]});
  sheet(`<h4>Copia lista</h4>
    <div class="sub">${S.tracks.length} canciones, ${S.playlists.length} playlists · ${mb} MB</div>
    <div class="note">${canShare ? 'Toca <b>Guardar</b> y escoge <b>Guardar en Archivos</b> (mejor en iCloud Drive). ' : ''}Guarda el archivo en un lugar seguro. Para recuperar todo: Ajustes → <b>Restaurar copia</b>.</div>
    <div class="bar"><button class="btn" id="bkNo">Cancelar</button><button class="btn accent" id="bkGo">Guardar</button></div>`, s => {
    s.querySelector('#bkNo').onclick = closeSheet;
    s.querySelector('#bkGo').onclick = async () => {
      if (canShare) {
        try { await navigator.share({files:[file], title:file.name}); localStorage.setItem('lastBackup', Date.now()); closeSheet(); toast('Copia guardada'); return; }
        catch (e) { if (e && e.name === 'AbortError') return; }
      }
      const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; document.body.appendChild(a); a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 60000);
      localStorage.setItem('lastBackup', Date.now()); closeSheet(); toast('Copia descargada');
    };
  });
}

function restorePick(){
  const inp = document.createElement('input'); inp.type = 'file';
  inp.onchange = () => inp.files[0] && restoreBackup(inp.files[0]);
  inp.click();
}
async function restoreBackup(file){
  try {
    const magic = new TextDecoder().decode(await file.slice(0, 8).arrayBuffer());
    if (magic !== BAK_MAGIC) return toast('Ese archivo no es una copia de la app');
    const hl = new DataView(await file.slice(8, 12).arrayBuffer()).getUint32(0);
    const meta = JSON.parse(new TextDecoder().decode(await file.slice(12, 12 + hl).arrayBuffer()));
    const base = 12 + hl;
    const piece = x => file.slice(base + x.o, base + x.o + x.len, x.type);
    sheet(`<h4>Restaurando…</h4><div class="sub" id="rsTxt"></div>`);
    window.__importing = true;
    let added = 0, skipped = 0, i = 0; const idMap = {};
    for (const f of meta.folders || []) if (!S.folders.some(x => x.id === f.id)) { await DB.put('folders', f); S.folders.push(f); }
    for (const t of meta.tracks) {
      const e = $('#rsTxt'); if (e) e.textContent = `${++i} de ${meta.tracks.length}: ${t.title}`;
      const {audio: a, cover: c, ...rest} = t;
      const have = S.tracks.find(x => x.id === t.id) || (t.fp && S.tracks.find(x => x.fp === t.fp));
      if (have) {
        // Ya la tienes: queda tal cual estaba en la copia (nombre, artista, portada, letra, carpeta)
        idMap[t.id] = have.id;
        for (const k of ['title','artist','album','lyrics','folderId','added','origTitle']) if (k in rest) have[k] = rest[k];
        if (c) { have.cover = new Blob([await piece(c).arrayBuffer()], {type: c.type}); if (coverURLs.has(have.id)) { URL.revokeObjectURL(coverURLs.get(have.id)); coverURLs.delete(have.id); } }
        await DB.put('tracks', have); skipped++; continue;
      }
      idMap[t.id] = t.id;
      const tr = {...rest, cover: c ? piece(c) : null};
      // Copiar el pedazo del archivo a la app (en pedazos si hace falta)
      const blob = new File([piece(a)], t.fname || (t.title + '.mp3'), {type: a.type});
      await saveAudio(t.id, blob);
      if (tr.cover) tr.cover = new Blob([await tr.cover.arrayBuffer()], {type: c.type});
      await DB.put('tracks', tr); S.tracks.push(tr); added++;
      if (i % 5 === 0) await new Promise(r => setTimeout(r, 30));
    }
    // Playlists: mismo nombre, mismo orden de canciones y mismo orden de creación
    for (const p0 of meta.playlists || []) {
      const p = {...p0, trackIds: (p0.trackIds || []).map(id => idMap[id] || id).filter(id => S.tracks.some(x => x.id === id))};
      const have = S.playlists.find(x => x.id === p.id);
      if (have) { have.name = p.name; have.created = p.created; have.trackIds = [...p.trackIds, ...(have.trackIds || []).filter(id => !p.trackIds.includes(id))]; await DB.put('playlists', have); }
      else { await DB.put('playlists', p); S.playlists.push(p); }
    }
    S.playlists.sort((a, b) => a.created - b.created);
    for (const [k, v] of Object.entries(meta.settings || {})) if (localStorage.getItem(k) == null) localStorage.setItem(k, v);
    window.__importing = false;
    render(); applyBranding();
    sheet(`<h4>Copia restaurada</h4><div class="sub">${added} canciones recuperadas${skipped ? ` · ${skipped} ya estaban (puestas como en la copia)` : ''} · ${(meta.playlists || []).length} playlists</div><div class="bar"><button class="btn accent" id="rsOk">Listo</button></div>`, s => s.querySelector('#rsOk').onclick = closeSheet);
  } catch (e) {
    console.error(e); window.__importing = false;
    sheet(`<h4>No se pudo restaurar</h4><div class="sub">${esc(e && e.message || 'Error')}</div><div class="bar"><button class="btn accent" id="rsOk">Cerrar</button></div>`, s => s.querySelector('#rsOk').onclick = closeSheet);
  }
}
