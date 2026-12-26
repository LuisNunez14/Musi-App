/* ---------- Tiempo escuchado y notificaciones ----------
   Cuenta los segundos de música que suenan (por día) y, si lo activas, avisa cada hora.
   iPhone: las notificaciones solo funcionan con la app abierta desde el ícono de la pantalla de inicio. */
const NT = { lastT: null };
const dayKey = (d = new Date()) => `${d.getFullYear()}-${d.getMonth()+1}-${d.getDate()}`;
function listenLog(){ try { return JSON.parse(localStorage.getItem('listenLog') || '{}'); } catch { return {}; } }
function addListen(sec){
  const log = listenLog(), k = dayKey();
  log[k] = (log[k] || 0) + sec;
  const keys = Object.keys(log); if (keys.length > 60) delete log[keys[0]];
  localStorage.setItem('listenLog', JSON.stringify(log));
  localStorage.setItem('listenTotal', (+localStorage.getItem('listenTotal') || 0) + sec);
}
const fmtLong = s => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return h ? `${h} h ${m} min` : m ? `${m} min` : `${s} s`; };
const todaySec = () => listenLog()[dayKey()] || 0;

audio.addEventListener('timeupdate', () => {
  const now = audio.currentTime;
  if (NT.lastT != null && !audio.paused) { const d = now - NT.lastT; if (d > 0 && d < 3) addListen(d); }
  NT.lastT = now;
  checkHourly();
});
audio.addEventListener('seeking', () => { NT.lastT = null; });
audio.addEventListener('emptied', () => { NT.lastT = null; });

const notifSupported = () => 'Notification' in window && 'serviceWorker' in navigator;
async function notify(title, body){
  if (!notifSupported() || Notification.permission !== 'granted') return false;
  const reg = await navigator.serviceWorker.ready;
  await reg.showNotification(title, {body, icon: localStorage.getItem('iconData') || 'logo.png', badge:'logo.png', tag:'musi-hour'});
  return true;
}
async function askPermission(){
  if (!notifSupported()) { toast(navigator.standalone === false ? 'Abre la app desde el ícono de tu pantalla de inicio' : 'Este navegador no permite notificaciones'); return false; }
  if (Notification.permission === 'granted') return true;
  if (Notification.permission === 'denied') { toast('Las notificaciones están bloqueadas: actívalas en Ajustes del iPhone → Notificaciones'); return false; }
  return (await Notification.requestPermission()) === 'granted';
}
async function testNotification(){
  if (!(await askPermission())) return render();
  const ok = await notify('🎵 Prueba de notificación', `Funciona. Hoy llevas ${fmtLong(todaySec())} de música.`);
  toast(ok ? 'Notificación enviada' : 'No se pudo enviar'); render();
}
async function toggleHourly(){
  const on = localStorage.getItem('hourly') === '1';
  if (!on && !(await askPermission())) return render();
  localStorage.setItem('hourly', on ? '0' : '1');
  if (!on) { localStorage.setItem('hourlyNext', Date.now() + 3600000); localStorage.setItem('hourlyBase', todaySec()); }
  render(); toast(on ? 'Aviso cada hora apagado' : 'Te aviso cada hora');
}
function checkHourly(){
  if (localStorage.getItem('hourly') !== '1') return;
  const next = +localStorage.getItem('hourlyNext') || 0; if (Date.now() < next) return;
  const today = todaySec(), base = +localStorage.getItem('hourlyBase') || 0;
  const lastHour = Math.max(0, today >= base ? today - base : today);
  localStorage.setItem('hourlyNext', Date.now() + 3600000); localStorage.setItem('hourlyBase', today);
  notify('🎵 Tu música', `Última hora: ${fmtLong(lastHour)}. Hoy en total: ${fmtLong(today)}.`);
}
setInterval(checkHourly, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkHourly(); });

function notifyGroupHTML(){
  const perm = notifSupported() ? Notification.permission : 'unsupported';
  const on = localStorage.getItem('hourly') === '1';
  return `<div class="group"><h3>Notificaciones</h3><div class="card">
    <div class="item"><div class="txt"><div class="t">Música escuchada hoy</div><div class="a">${fmtLong(todaySec())} · en total ${fmtLong(+localStorage.getItem('listenTotal') || 0)}</div></div></div>
    <div class="item"><div class="txt"><div class="t">Aviso cada hora</div><div class="a">Cuánta música escuchaste en la última hora y en el día</div></div><button class="switch${on ? ' on' : ''}" id="ntHourly" aria-label="Aviso cada hora"><span></span></button></div>
    <button class="item" id="ntTest" style="width:100%;color:var(--accent);font-weight:600;justify-content:center">Enviar notificación de prueba</button></div>
    <p class="note">${perm === 'unsupported' ? 'Para recibir notificaciones en el iPhone, abre la app desde el ícono de tu pantalla de inicio (no desde Safari).' : perm === 'denied' ? 'Las notificaciones están bloqueadas. Actívalas en Ajustes del iPhone → Notificaciones → ' + esc(appName()) + '.' : 'Los avisos llegan mientras la app está abierta o sonando música en el fondo. Si cierras la app del todo, iPhone no la deja enviar avisos.'}</p></div>`;
}
