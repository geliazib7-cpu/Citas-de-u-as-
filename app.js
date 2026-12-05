'use strict';
/* ============================================================
   App del salón (dueño/a y manicuristas) — index.html
   ============================================================ */
const S = { cfg: null, yo: null, equipo: {}, catalogo: {}, tab: 'agenda', modo: 'dia', fecha: hoyISO(), citas: {}, pend: {}, hist: {}, histC: {}, histT: {}, offs: [], offDia: null, qrs: {} };
const app = $('#app');
const ETIQ = { pendiente: 'Por confirmar', confirmada: 'Confirmada', completada: 'Completada', cancelada: 'Cancelada' };
const esDueno = () => !!S.yo && S.yo.rol === 'dueno';
const manicuristas = () => Object.entries(S.equipo).filter(([, u]) => u.rol === 'manicurista' && u.activo !== false);
const getCita = id => S.citas[id] || S.pend[id] || S.hist[id];
const claveOk = p => typeof p === 'string' && p.length >= 6;
const correoOk = e => /^\S+@\S+\.\S+$/.test(e);
const nativo = () => !!(window.Capacitor && typeof Capacitor.isNativePlatform === 'function' && Capacitor.isNativePlatform());
document.title = MARCA.nombre;

/* ---------- Ayudas ---------- */
async function conBoton(f, fn) {
  const b = $('button:not([type=button])', f);
  if (b) b.disabled = true;
  try { await fn(); }
  catch (e) { console.error(e); toast(msgAuth(e) || e.message || 'Algo salió mal. Intenta de nuevo.'); }
  finally { if (b) b.disabled = false; }
}
async function seguro(fn) { try { await fn(); } catch (e) { console.error(e); toast(msgAuth(e) || e.message || 'Algo salió mal. Intenta de nuevo.'); } }
function escuchar(refOQuery, cb, errCb) {
  const f = refOQuery.on('value', cb, errCb || (e => { console.error(e); toast('No se pudo leer la información. Revisa tu internet.'); }));
  S.offs.push(() => refOQuery.off('value', f));
}
/* mensajes en español para los errores de Firebase Authentication */
function msgAuth(e) {
  const c = (e && e.code) || '';
  if (/invalid-credential|wrong-password|user-not-found|invalid-login/.test(c)) return 'Correo o contraseña incorrectos';
  if (/invalid-email/.test(c)) return 'Ese correo no es válido';
  if (/too-many-requests/.test(c)) return 'Demasiados intentos. Espera unos minutos o usa "¿Olvidaste tu contraseña?"';
  if (/network/.test(c)) return 'Sin internet. Revisa tu conexión';
  if (/weak-password/.test(c)) return 'La contraseña debe tener al menos 6 caracteres';
  if (/email-already-in-use/.test(c)) return 'Ese correo ya tiene una cuenta';
  if (/requires-recent-login/.test(c)) return 'Por seguridad, cierra sesión, vuelve a entrar y repite el cambio';
  if (/operation-not-allowed/.test(c)) return 'Falta activar "Correo/contraseña" en Firebase → Authentication';
  return null;
}
function claveTemporal() { const a = new Uint8Array(12); crypto.getRandomValues(a); return Array.from(a, b => b.toString(36).padStart(2, '0')).join('') + 'Aa1'; }
const appSecundaria = () => (firebase.apps || []).find(x => x.name === 'sec') || firebase.initializeApp(window.FIREBASE_CONFIG, 'sec');
const slug = t => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'cliente';

/* ============================================================
   Pantallas de entrada
   ============================================================ */
function vistaSinFirebase() {
  const msg = window.FIREBASE_MOTIVO === 'config'
    ? '<p>Falta conectar la base de datos.</p><p>Abre el archivo <b>firebase-config.js</b>, pega los datos de tu proyecto de Firebase y vuelve a subir la app. Los pasos están en el <b>README.md</b>.</p>'
    : '<p>No se pudo cargar Firebase.</p><p>Revisa tu conexión a internet y vuelve a abrir la app.</p>';
  return `<div class="pantalla centro"><img class="logo-g" src="${MARCA.logo}" alt=""><h1>${esc(MARCA.nombre)}</h1><div class="card">${msg}</div><small class="ver">v${MARCA.version}</small></div>`;
}
function vistaError(e) {
  return `<div class="pantalla centro"><img class="logo-g" src="${MARCA.logo}" alt=""><h1>${esc(MARCA.nombre)}</h1><div class="card"><p class="error">No se pudo leer la base de datos.</p><p>Revisa que las <b>reglas</b> de Firebase estén publicadas (README, paso 4) y que tengas internet.</p><small>${esc(e && e.message || '')}</small></div><button class="btn" onclick="location.reload()">Reintentar</button></div>`;
}
function vistaPrimerUso() {
  const c = S.cfg || {};
  return `<div class="pantalla centro"><img class="logo-g" src="${MARCA.logo}" alt=""><h1>${esc(MARCA.nombre)}</h1>
  <p class="muted">Configura tu salón. Solo se hace una vez.</p>
  <form id="fPrimer" class="form card" style="text-align:left">
    <label>Nombre del salón<input name="salon" required maxlength="60" autocomplete="off" value="${esc(c.nombre)}"></label>
    <label>Dirección<input name="dir" required maxlength="120" autocomplete="off" value="${esc(c.direccion)}"></label>
    <label>Teléfono / WhatsApp del salón<input name="tel" type="tel" inputmode="tel" required maxlength="20" value="${esc(c.telefono)}"></label>
    <hr><p class="muted">Cuenta del dueño o dueña</p>
    <label>Tu nombre<input name="nombre" required maxlength="40" autocomplete="name"></label>
    <label>Tu correo<input name="correo" type="email" required maxlength="80" autocapitalize="none" autocomplete="email"></label>
    <label>Contraseña (mínimo 6 caracteres)<input name="clave" type="password" required minlength="6" autocomplete="new-password"></label>
    <label>Repite la contraseña<input name="clave2" type="password" required minlength="6" autocomplete="new-password"></label>
    <button class="btn grande">Crear mi salón</button>
  </form><small class="ver">v${MARCA.version}</small></div>`;
}
function vistaLogin() {
  const nombre = (S.cfg && S.cfg.nombre) || MARCA.nombre;
  return `<div class="pantalla centro"><img class="logo-g" src="${MARCA.logo}" alt=""><h1>${esc(nombre)}</h1>
  <p class="muted">Entra con tu correo y contraseña</p>
  <form id="fLogin" class="form card" style="text-align:left">
    <label>Correo<input name="correo" type="email" required autocapitalize="none" autocomplete="username"></label>
    <label>Contraseña<input name="clave" type="password" required autocomplete="current-password"></label>
    <button class="btn grande">Entrar</button>
  </form>
  <button type="button" class="btn sec grande" data-act="olvide">¿Olvidaste tu contraseña? Te enviamos un correo</button>
  <small class="ver">${esc(MARCA.nombre)} · v${MARCA.version}</small></div>`;
}

/* ============================================================
   Estructura principal
   ============================================================ */
const TABS_DUENO = [['agenda', '📅', 'Agenda'], ['qr', '🔗', 'QR'], ['catalogo', '💅', 'Catálogo'], ['equipo', '👥', 'Equipo'], ['salon', '⚙️', 'Salón']];
const TABS_MIC = [['agenda', '📅', 'Agenda'], ['qr', '🔗', 'QR'], ['salon', '⚙️', 'Mi cuenta']];

function entrar() {
  S.tab = 'agenda'; S.modo = 'dia'; S.fecha = hoyISO(); S.offs = [];
  app.innerHTML = `<header class="top"><img src="${MARCA.logo}" alt=""><div><b id="hSalon"></b><small id="hYo"></small></div><button class="btn chico sec" data-act="salir">Salir</button></header><main id="vista"></main><nav class="tabs" id="tabs"></nav>`;
  pintarCabecera();
  $('#tabs').innerHTML = (esDueno() ? TABS_DUENO : TABS_MIC).map(([k, i, t]) => `<button data-act="tab" data-tab="${k}"><span>${i}</span>${t}</button>`).join('');
  escuchar(db.ref('config'), s => { S.cfg = s.val() || S.cfg; pintarCabecera(); });
  escuchar(db.ref('staff'), s => {
    S.equipo = s.val() || {};
    const u = S.equipo[S.yo.id];
    if (!u || u.activo === false) { salir(); toast('Tu cuenta ya no está activa'); return; }
    S.yo = Object.assign({ id: S.yo.id, email: S.yo.email }, u);
    if (S.tab === 'equipo') pintarVista(); else if (S.tab === 'agenda') pintarLista();
  }, () => { salir(); toast('Tu cuenta ya no tiene acceso'); });
  escuchar(db.ref('catalogo'), s => { S.catalogo = s.val() || {}; if (S.tab === 'catalogo') pintarVista(); });
  escuchar(db.ref('citas').orderByChild('estado').equalTo('pendiente'), s => {
    S.pend = s.val() || {}; badge();
    if (S.tab === 'agenda' && S.modo === 'pend') pintarLista();
  });
  pintarVista();
}
function salir() {
  S.offs.forEach(f => { try { f(); } catch (e) { } }); S.offs = [];
  if (S.offDia) { S.offDia(); S.offDia = null; }
  S.yo = null;
  if (window.auth) auth.signOut().catch(() => { });
  app.innerHTML = vistaLogin();
}
function pintarCabecera() {
  if (!S.yo || !$('#hSalon')) return;
  $('#hSalon').textContent = (S.cfg && S.cfg.nombre) || MARCA.nombre;
  $('#hYo').textContent = `${S.yo.nombre} · ${esDueno() ? 'Dueño/a' : 'Manicurista'}`;
}
function pintarVista() {
  const v = $('#vista'); if (!v) return;
  if (S.tab === 'catalogo' && !esDueno()) S.tab = 'agenda';
  if (S.tab === 'equipo' && !esDueno()) S.tab = 'agenda';
  switch (S.tab) {
    case 'agenda': v.innerHTML = vistaAgenda(); iniciarAgenda(); break;
    case 'qr': v.innerHTML = vistaQR(); pintarQRGeneral(); break;
    case 'catalogo': v.innerHTML = vistaCatalogo(); break;
    case 'equipo': v.innerHTML = vistaEquipo(); break;
    default: v.innerHTML = vistaSalon();
  }
  $$('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === S.tab));
  window.scrollTo(0, 0);
}

/* ============================================================
   AGENDA
   ============================================================ */
function vistaAgenda() {
  return `<div class="chips">
    <button class="chip ${S.modo === 'dia' ? 'on' : ''}" data-act="modo" data-m="dia">Por día</button>
    <button class="chip ${S.modo === 'pend' ? 'on' : ''}" data-act="modo" data-m="pend">Por confirmar <span class="badge" id="nPend"></span></button>
    ${esDueno() ? `<button class="chip ${S.modo === 'hist' ? 'on' : ''}" data-act="modo" data-m="hist">Terminadas</button>` : ''}
  </div>
  ${S.modo === 'dia' ? `<div class="dia-nav"><button data-act="diaMenos" aria-label="Día anterior">‹</button><input type="date" id="fechaSel" data-chg="fecha" value="${S.fecha}"><button data-act="diaMas" aria-label="Día siguiente">›</button></div>
  <div class="dia-titulo">${fmtFecha(S.fecha)}${S.fecha === hoyISO() ? ' · hoy' : ''}</div>` : ''}
  ${S.modo === 'hist' ? '' : '<button class="btn grande" data-act="nuevaCita">+ Nueva cita</button>'}
  <div id="lista" style="margin-top:8px"></div>`;
}
function iniciarAgenda() {
  badge();
  if (S.offDia) { S.offDia(); S.offDia = null; }
  if (S.modo === 'dia') {
    const q = db.ref('citas').orderByChild('fecha').equalTo(S.fecha);
    const f = q.on('value', s => { S.citas = s.val() || {}; pintarLista(); });
    S.offDia = () => q.off('value', f);
  } else if (S.modo === 'hist') {
    const qc = db.ref('citas').orderByChild('estado').equalTo('cancelada'), qt = db.ref('citas').orderByChild('estado').equalTo('completada');
    const fc = qc.on('value', s => { S.histC = s.val() || {}; S.hist = Object.assign({}, S.histC, S.histT); pintarLista(); });
    const ft = qt.on('value', s => { S.histT = s.val() || {}; S.hist = Object.assign({}, S.histC, S.histT); pintarLista(); });
    S.offDia = () => { qc.off('value', fc); qt.off('value', ft); };
  } else pintarLista();
}
const visible = c => esDueno() || !c.manicuristaId || c.manicuristaId === S.yo.id;
function badge() {
  const b = $('#nPend'); if (!b) return;
  const n = Object.values(S.pend).filter(visible).length;
  b.textContent = n || '';
}
function pintarLista() {
  const box = $('#lista'); if (!box) return;
  const fuente = S.modo === 'dia' ? S.citas : S.modo === 'hist' ? S.hist : S.pend;
  const arr = Object.entries(fuente).filter(([, c]) => visible(c));
  arr.sort((a, b) => {
    if (S.modo === 'hist') return String(b[1].fecha).localeCompare(String(a[1].fecha)) || b[1].iniMin - a[1].iniMin;
    const ca = a[1].estado === 'cancelada' ? 1 : 0, cb = b[1].estado === 'cancelada' ? 1 : 0;
    return ca - cb || String(a[1].fecha).localeCompare(String(b[1].fecha)) || a[1].iniMin - b[1].iniMin;
  });
  box.innerHTML = arr.length ? (S.modo === 'hist' ? `<button class="btn mal grande" data-act="vaciarHist">🗑 Borrar todas (${arr.length})</button>` : '') + arr.map(([id, c]) => tarjetaCita(id, c)).join('')
    : (S.modo === 'hist' ? '<div class="vacio">No hay citas canceladas ni terminadas.</div>' : S.modo === 'dia' ? '<div class="vacio">No hay citas este día.<br>Toca “+ Nueva cita” o comparte tu QR con tus clientes.</div>' : '<div class="vacio">No hay citas por confirmar 🎉</div>');
}
function msgCliente(c) {
  const salon = (S.cfg && S.cfg.nombre) || '', dir = (S.cfg && S.cfg.direccion) || '';
  return `Hola ${c.clienteNombre} 💅 Tu cita en ${salon} es el ${fmtFecha(c.fecha)} a las ${fmtHora(c.hora)}.${dir ? ' Dirección: ' + dir + '.' : ''} ¡Te esperamos!`;
}
function tarjetaCita(id, c) {
  const mic = c.manicuristaId && S.equipo[c.manicuristaId];
  const activa = c.estado === 'pendiente' || c.estado === 'confirmada';
  const cuando = S.modo !== 'dia' ? `${fmtFecha(c.fecha)} · ${fmtHora(c.hora)}` : `${fmtHora(c.hora)} – ${fmtHora(minAHora(c.finMin))}`;
  const b = [];
  if (c.tieneFoto) b.push(`<button class="btn chico sec" data-act="verFoto" data-id="${id}">📷 Ver foto</button>`);
  if (c.estado === 'pendiente') b.push(`<button class="btn chico" data-act="confirmar" data-id="${id}">${!esDueno() && !c.manicuristaId ? 'Tomar y confirmar' : 'Confirmar'}</button>`);
  if (c.estado === 'confirmada') b.push(`<button class="btn chico" data-act="completar" data-id="${id}">Completar</button>`);
  if (c.estado === 'confirmada' && !esDueno() && !c.manicuristaId) b.push(`<button class="btn chico sec" data-act="tomar" data-id="${id}">Tomar cita</button>`);
  if (c.clienteTelefono) b.push(`<a class="btn chico sec" target="_blank" rel="noopener" href="${waLink(c.clienteTelefono, msgCliente(c))}">💬 WhatsApp</a>`);
  if (activa) b.push(`<button class="btn chico sec" data-act="repro" data-id="${id}">Reprogramar</button><button class="btn chico mal" data-act="cancelar" data-id="${id}">Cancelar</button>`);
  if (esDueno() && (c.estado === 'cancelada' || c.estado === 'completada')) b.push(`<button class="btn chico mal" data-act="eliminarCita" data-id="${id}">🗑 Eliminar</button>`);
  let asignar = '';
  if (esDueno() && activa) {
    const lista = manicuristas();
    if (c.manicuristaId && mic && !lista.some(([m]) => m === c.manicuristaId)) lista.push([c.manicuristaId, mic]);
    asignar = `<select data-chg="asignar" data-id="${id}" aria-label="Asignar manicurista"><option value="">Sin asignar</option>${lista.map(([mid, u]) => `<option value="${mid}"${mid === c.manicuristaId ? ' selected' : ''}>${esc(u.nombre)}</option>`).join('')}</select>`;
  }
  return `<article class="card cita est-${esc(c.estado)}">
    <div class="cita-top"><b>${cuando}</b><span class="estado e-${esc(c.estado)}">${ETIQ[c.estado] || esc(c.estado)}</span></div>
    <div class="cita-cliente">${esc(c.clienteNombre)}</div>
    <div class="cita-serv">${esc(c.servicioTexto)} · ${dinero(c.total)}</div>
    ${c.notas ? `<div class="cita-notas">“${esc(c.notas)}”</div>` : ''}
    <div class="cita-quien">${mic ? '💅 ' + esc(mic.nombre) : '<span class="sin">Sin asignar</span>'}</div>
    <div class="acciones">${asignar}${b.join('')}</div>
  </article>`;
}
function cambiarDia(f) { S.fecha = f; pintarVista(); }

async function cambiarEstado(id, estado) {
  const c = getCita(id); if (!c) return;
  if (estado === 'confirmada') {
    const extra = {};
    if (!c.manicuristaId && !esDueno()) {
      if (await Citas.choque(c.fecha, S.yo.id, c.iniMin, c.finMin, id)) throw new Error('Ya tienes otra cita a esa hora');
      extra.manicuristaId = S.yo.id;
    }
    await Citas.confirmar(id, c, S.cfg, extra);   // aparta el horario
    toast('Cita confirmada ✅');
  } else {
    await db.ref('citas/' + id).update({ estado });
    toast('Cita completada ✅');
  }
}
async function asignar(id, mid) {
  const c = getCita(id); if (!c) return;
  if (mid && await Citas.choque(c.fecha, mid, c.iniMin, c.finMin, id)) { toast('Esa manicurista ya tiene una cita a esa hora'); pintarLista(); return; }
  await db.ref('citas/' + id).update({ manicuristaId: mid || '' });
}

/* ---------- Nueva cita (hecha por el salón) ---------- */
function modalNuevaCita() {
  const serv = Object.entries(S.catalogo).filter(([, s]) => s.activo !== false).sort(porOrden);
  if (!serv.length) { toast('Primero agrega servicios al catálogo'); return; }
  const fMin = hoyISO(), fIni = S.fecha >= fMin ? S.fecha : fMin;
  Modal.abrir('Nueva cita', `<form id="fNC" class="form">
    <label>Cliente<input name="nombre" required maxlength="50" autocomplete="off"></label>
    <label>Teléfono (opcional)<input name="tel" type="tel" inputmode="tel" maxlength="20"></label>
    <div class="grupo"><span class="lbl">Servicios</span>${serv.map(([id, s]) => `<label class="chk"><input type="checkbox" name="serv" value="${id}"><span>${esc(s.nombre)}</span><small>${dinero(s.precio)} · ${fmtDur(s.duracion)}</small></label>`).join('')}</div>
    <label>Fecha<input type="date" name="fecha" value="${fIni}" min="${fMin}" required></label>
    <div class="grupo"><span class="lbl">Hora</span><div id="horasNC"><div class="muted">Elige un servicio para ver los horarios.</div></div></div>
    ${esDueno() ? `<label>Manicurista<select name="mic"><option value="">Sin asignar</option>${manicuristas().map(([id, u]) => `<option value="${id}">${esc(u.nombre)}</option>`).join('')}</select></label>` : ''}
    <label>Notas (opcional)<textarea name="notas" rows="2" maxlength="200"></textarea></label>
    <label>Foto de referencia (opcional)<input type="file" name="foto" accept="image/*"></label>
    <button class="btn grande">Guardar cita</button></form>`);
  const f = $('#fNC'); let hora = null;
  const dur = () => $$('input[name=serv]:checked', f).reduce((a, i) => a + Number(S.catalogo[i.value].duracion || 0), 0);
  const refrescar = () => {
    const d = dur(), box = $('#horasNC');
    if (!d) { hora = null; box.innerHTML = '<div class="muted">Elige un servicio para ver los horarios.</div>'; return; }
    cargarHoras(box, { fecha: f.elements.fecha.value, dur: d, cfg: S.cfg, sel: hora, onPick: h => { hora = h; } });
  };
  f.addEventListener('change', e => { if (e.target.name === 'serv' || e.target.name === 'fecha') refrescar(); });
  f._hora = () => hora;
}
async function guardarNuevaCita(f) {
  const el = f.elements, hora = f._hora();
  const ids = $$('input[name=serv]:checked', f).map(i => i.value);
  if (!ids.length) throw new Error('Elige al menos un servicio');
  if (!hora) throw new Error('Elige una hora');
  const servicios = ids.map(id => Object.assign({ id }, S.catalogo[id]));
  const dur = servicios.reduce((a, s) => a + Number(s.duracion || 0), 0), fecha = el.fecha.value;
  const mic = esDueno() ? el.mic.value : S.yo.id;
  const r = Citas.rango(hora, dur, S.cfg);
  if (mic && await Citas.choque(fecha, mic, r.iniMin, r.finMin)) throw new Error('Esa manicurista ya tiene una cita a esa hora');
  const file = el.foto.files[0], foto = file ? await comprimirImagen(file) : null;
  const res = await Citas.crear({ clienteNombre: el.nombre.value, clienteTelefono: el.tel.value.trim(), servicios, fecha, hora, notas: el.notas.value.trim(), foto, origen: 'salon', estado: 'confirmada', manicuristaId: mic }, S.cfg);
  if (!res.ok) throw new Error('Ese horario se acaba de ocupar. Elige otro.');
  Modal.cerrar(); S.tab = 'agenda'; S.modo = 'dia'; S.fecha = fecha; pintarVista();
  toast('Cita guardada ✅');
}

/* ---------- Reprogramar ---------- */
function modalRepro(id) {
  const c = getCita(id); if (!c) return;
  Modal.abrir('Reprogramar cita', `<p><b>${esc(c.clienteNombre)}</b><br><small>${esc(c.servicioTexto)} · ahora: ${fmtFecha(c.fecha)} ${fmtHora(c.hora)}</small></p>
    <form id="fRepro" class="form"><label>Nueva fecha<input type="date" name="fecha" min="${hoyISO()}" value="${c.fecha}" required></label>
    <div class="grupo"><span class="lbl">Nueva hora</span><div id="horasR"></div></div>
    <button class="btn grande">Guardar cambio</button></form>`);
  const f = $('#fRepro'); let hora = null; f._id = id;
  const refrescar = () => cargarHoras($('#horasR'), { fecha: f.elements.fecha.value, dur: c.duracion, cfg: S.cfg, sel: hora, descontar: c.estado === 'confirmada' ? { fecha: c.fecha, bloques: c.bloques.split(',') } : null, onPick: h => { hora = h; } });
  f.addEventListener('change', e => { if (e.target.name === 'fecha') { hora = null; refrescar(); } });
  f._hora = () => hora; refrescar();
}
async function guardarRepro(f) {
  const hora = f._hora(); if (!hora) throw new Error('Elige una hora');
  const id = f._id, c = getCita(id), fecha = f.elements.fecha.value;
  if (!c) throw new Error('No se encontró la cita');
  if (fecha === c.fecha && hora === c.hora) { Modal.cerrar(); return; }
  const r = await Citas.reprogramar(id, c, fecha, hora, S.cfg);
  if (!r.ok) throw new Error('Ese horario se acaba de ocupar. Elige otro.');
  Modal.cerrar();
  toast(r.sinAsignar ? 'Cita movida. Quedó sin asignar por cruce de horario.' : 'Cita reprogramada ✅');
}

/* ============================================================
   CATÁLOGO (solo dueño/a)
   ============================================================ */
function vistaCatalogo() {
  const items = Object.entries(S.catalogo).sort(porOrden);
  return `<div class="sec-h"><h2>Catálogo</h2><button class="btn" data-act="nuevoServ">+ Servicio</button></div>
  <p class="muted">Esto es lo que ven tus clientes al agendar. La foto de cada servicio es opcional.</p>
  ${items.length ? items.map(([id, s]) => `<div class="card item ${s.activo === false ? 'inactivo' : ''}">
    ${srcFoto(s.foto) ? `<img src="${srcFoto(s.foto)}" alt="">` : '<div class="sinfoto">💅</div>'}
    <div><b>${esc(s.nombre)}</b><span>${dinero(s.precio)} · ${fmtDur(s.duracion)}</span>
    ${s.descripcion ? `<br><small>${esc(s.descripcion)}</small>` : ''}${s.activo === false ? '<br><small>(oculto para clientes)</small>' : ''}
    <div class="acciones"><button class="btn chico sec" data-act="editServ" data-id="${id}">Editar</button><button class="btn chico sec" data-act="toggleServ" data-id="${id}">${s.activo === false ? 'Mostrar' : 'Ocultar'}</button><button class="btn chico mal" data-act="delServ" data-id="${id}">Eliminar</button></div></div></div>`).join('')
      : '<div class="vacio">Aún no hay servicios.<br><br><button class="btn" data-act="ejemplosServ">Agregar ejemplos para editar</button></div>'}`;
}
function modalServ(id) {
  const s = id ? S.catalogo[id] : { nombre: '', precio: '', duracion: 60, descripcion: '', activo: true };
  const h = Citas.horarioDe(S.cfg), opts = []; for (let m = h.paso; m <= 300; m += h.paso) opts.push(m);
  Modal.abrir(id ? 'Editar servicio' : 'Nuevo servicio', `<form id="fServ" class="form" data-id="${id || ''}">
    <label>Nombre<input name="nombre" required maxlength="50" value="${esc(s.nombre)}"></label>
    <div class="fila2"><label>Precio ($)<input name="precio" type="number" min="0" step="1" inputmode="numeric" required value="${esc(s.precio)}"></label>
    <label>Duración<select name="duracion">${opts.map(m => `<option value="${m}"${m === Number(s.duracion) ? ' selected' : ''}>${fmtDur(m)}</option>`).join('')}</select></label></div>
    <label>Descripción (opcional)<textarea name="descripcion" rows="2" maxlength="140">${esc(s.descripcion)}</textarea></label>
    <label>Foto (opcional)<input type="file" name="foto" accept="image/*"></label>
    ${srcFoto(s.foto) ? '<label class="chk"><input type="checkbox" name="quitarFoto"><span>Quitar la foto actual</span></label>' : ''}
    <label class="chk"><input type="checkbox" name="activo"${s.activo !== false ? ' checked' : ''}><span>Visible para los clientes</span></label>
    <button class="btn grande">Guardar</button></form>`);
}
async function guardarServ(f) {
  const el = f.elements, id = f.dataset.id, previo = id ? S.catalogo[id] : null;
  const data = { nombre: el.nombre.value.trim(), precio: Number(el.precio.value), duracion: Number(el.duracion.value), descripcion: el.descripcion.value.trim(), activo: el.activo.checked, orden: previo ? (previo.orden || 0) : Date.now() };
  const file = el.foto.files[0];
  if (file) data.foto = await comprimirImagen(file, 480, 0.7);
  else if (previo && srcFoto(previo.foto) && !(el.quitarFoto && el.quitarFoto.checked)) data.foto = previo.foto;
  const key = id || db.ref('catalogo').push().key;
  await db.ref('catalogo/' + key).set(data);
  Modal.cerrar(); toast('Servicio guardado ✅');
}
const EJEMPLOS = [['Manicure tradicional', 200, 60, 'Limado, cutícula y esmaltado'], ['Esmaltado semipermanente', 280, 60, ''], ['Uñas acrílicas', 500, 120, ''], ['Retiro de acrílico o gel', 120, 30, ''], ['Diseño por uña (nail art)', 20, 30, 'Precio por uña']];

/* ============================================================
   EQUIPO (solo dueño/a)
   ============================================================ */
function vistaEquipo() {
  const us = Object.entries(S.equipo).sort((a, b) => ((a[1].rol === 'dueno' ? 0 : 1) - (b[1].rol === 'dueno' ? 0 : 1)) || String(a[1].nombre).localeCompare(String(b[1].nombre), 'es'));
  const n = manicuristas().length;
  return `<div class="sec-h"><h2>Equipo</h2><button class="btn" data-act="nuevoMic">+ Manicurista</button></div>
  <p class="muted">${n} manicurista${n === 1 ? '' : 's'} activa${n === 1 ? '' : 's'} → pueden atenderse ${Math.max(1, n)} cita${n > 1 ? 's' : ''} al mismo tiempo.</p>
  ${us.map(([id, u]) => `<div class="card item ${u.activo === false ? 'inactivo' : ''}"><div class="sinfoto">${u.rol === 'dueno' ? '👑' : '💅'}</div>
    <div><b>${esc(u.nombre)}${id === S.yo.id ? ' (tú)' : ''}</b><small>${esc(u.email)} · ${u.rol === 'dueno' ? 'Dueño/a' : 'Manicurista'}${u.activo === false ? ' · desactivada' : ''}</small>
    ${u.rol === 'manicurista' ? `<div class="acciones"><button class="btn chico sec" data-act="editMic" data-id="${id}">Editar nombre</button><button class="btn chico sec" data-act="reenviarCorreo" data-id="${id}">Reenviar correo de contraseña</button><button class="btn chico ${u.activo === false ? '' : 'mal'}" data-act="toggleMic" data-id="${id}">${u.activo === false ? 'Activar' : 'Desactivar'}</button></div>` : ''}</div></div>`).join('')}`;
}
function modalMic(id) {
  const u = id ? S.equipo[id] : { nombre: '', email: '' };
  Modal.abrir(id ? 'Editar manicurista' : 'Nueva manicurista', `<form id="fMic" class="form" data-id="${id || ''}">
    <label>Nombre<input name="nombre" required maxlength="40" value="${esc(u.nombre)}" autocomplete="off"></label>
    <label>Correo de la manicurista<input name="correo" type="email" required maxlength="80" autocapitalize="none" autocomplete="off" value="${esc(u.email)}" ${id ? 'readonly' : ''}></label>
    ${id ? '' : '<p class="muted">Le llegará un correo para que cree su propia contraseña.</p>'}
    <button class="btn grande">Guardar</button></form>`);
}
async function sincCapacidad() {
  const us = (await leer('staff')) || {};
  const n = Object.values(us).filter(u => u.rol === 'manicurista' && u.activo !== false).length;
  await db.ref('config/capacidad').set(Math.max(1, n));
}
async function guardarMic(f) {
  const el = f.elements, id = f.dataset.id, nombre = el.nombre.value.trim();
  if (id) { await db.ref('staff/' + id + '/nombre').set(nombre); Modal.cerrar(); toast('Guardado ✅'); return; }
  const email = el.correo.value.trim().toLowerCase();
  if (!correoOk(email)) throw new Error('Escribe un correo válido');
  if (Object.values(S.equipo).some(u => String(u.email || '').toLowerCase() === email)) throw new Error('Ese correo ya está en el equipo');
  // La cuenta se crea con una app secundaria para no cerrar la sesión del dueño
  const sec = appSecundaria();
  let cred;
  try { cred = await sec.auth().createUserWithEmailAndPassword(email, claveTemporal()); }
  catch (e) {
    if (e.code === 'auth/email-already-in-use') throw new Error('Ese correo ya tiene una cuenta en Firebase. Usa otro correo, o bórrala en Firebase → Authentication.');
    throw e;
  }
  try { await db.ref('staff/' + cred.user.uid).set({ nombre, email, rol: 'manicurista', activo: true, creado: TS() }); }
  finally { try { await sec.auth().signOut(); } catch (e) { } }
  await sincCapacidad();
  Modal.cerrar();
  try { await auth.sendPasswordResetEmail(email); toast(`Listo. Le enviamos un correo a ${email} para que cree su contraseña.`, 6000); }
  catch (e) { toast('Se agregó a la manicurista, pero no se pudo enviar el correo. Usa "Reenviar correo de contraseña".', 6000); }
}

/* ============================================================
   SALÓN / MI CUENTA
   ============================================================ */
function vistaSalon() {
  const c = S.cfg || {}, h = Citas.horarioDe(c);
  const salon = esDueno() ? `<h2>Datos del salón</h2>
  <form id="fSalon" class="form card">
    <label>Nombre<input name="nombre" required maxlength="60" value="${esc(c.nombre)}"></label>
    <label>Dirección<input name="dir" required maxlength="120" value="${esc(c.direccion)}"></label>
    <label>Teléfono / WhatsApp<input name="tel" type="tel" inputmode="tel" required maxlength="20" value="${esc(c.telefono)}"></label>
    <hr><span class="lbl">Horario de atención</span>
    <div class="fila2"><label>Abre<input type="time" name="ap" step="1800" value="${h.apertura}" required></label><label>Cierra<input type="time" name="ci" step="1800" value="${h.cierre}" required></label></div>
    <span class="lbl">Días de servicio</span>
    <div class="dias">${[1, 2, 3, 4, 5, 6, 0].map(d => `<label><input type="checkbox" name="dia" value="${d}"${h.diasSet.has(d) ? ' checked' : ''}><span>${DIAS[d].slice(0, 3)}</span></label>`).join('')}</div>
    <p class="muted" style="margin-top:10px">Citas cada ${h.paso} min · ${Citas.capacidad(c)} cita${Citas.capacidad(c) > 1 ? 's' : ''} al mismo tiempo (una por manicurista activa).</p>
    <button class="btn grande">Guardar datos</button>
  </form>` : '';
  return `${salon}<h2>Mi cuenta</h2><div class="card"><b>${esc(S.yo.nombre)}</b><br><small>${esc(S.yo.email || '')}</small>
    <div class="acciones"><button class="btn sec" data-act="cambiarPin">Cambiar mi contraseña</button><button class="btn mal" data-act="salir">Cerrar sesión</button></div></div>
  <small class="ver">${esc(MARCA.nombre)} · versión ${MARCA.version}</small>`;
}
async function guardarSalon(f) {
  const el = f.elements, h = Citas.horarioDe(S.cfg);
  const ap = el.ap.value, ci = el.ci.value, dias = $$('input[name=dia]:checked', f).map(i => i.value);
  if (!dias.length) throw new Error('Elige al menos un día de servicio');
  if (horaAMin(ci) - horaAMin(ap) < h.paso) throw new Error('El horario de cierre debe ser después de la apertura');
  if (horaAMin(ap) % h.paso || horaAMin(ci) % h.paso) throw new Error(`Usa horas en punto o y media (citas cada ${h.paso} min)`);
  await db.ref('config').update({ nombre: el.nombre.value.trim(), direccion: el.dir.value.trim(), telefono: el.tel.value.trim(), horario: { apertura: ap, cierre: ci, paso: h.paso, dias: dias.join(',') } });
  toast('Datos guardados ✅');
}
async function guardarPin(f) {
  const el = f.elements, actual = el.actual.value, p = el.pin.value, p2 = el.pin2.value;
  if (!claveOk(p)) throw new Error('La contraseña nueva debe tener al menos 6 caracteres');
  if (p !== p2) throw new Error('Las contraseñas nuevas no coinciden');
  const user = window.auth && auth.currentUser; if (!user) throw new Error('Vuelve a iniciar sesión');
  try { await user.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(user.email, actual)); }
  catch (e) { if (/wrong-password|invalid-credential/.test(e.code || '')) throw new Error('La contraseña actual no es correcta'); throw e; }
  await user.updatePassword(p);
  Modal.cerrar(); toast('Contraseña actualizada ✅');
}

/* ============================================================
   QR Y ENLACES
   ============================================================ */
function urlCliente(nombre) {
  const base = MARCA.urlCliente || new URL('cliente.html', location.href).href;   // en la app de Android hace falta MARCA.urlCliente
  const u = new URL(base); u.search = ''; u.hash = '';
  if (nombre) u.searchParams.set('n', nombre);
  return u.href;
}
function vistaQR() {
  return `<h2>Enlace para un cliente</h2>
  <p class="muted">Escribe el nombre de tu cliente: al abrir el enlace o escanear el QR, verá el catálogo con su nombre.</p>
  <form id="fQR" class="form card">
    <label>Nombre del cliente<input name="n" required maxlength="40" autocomplete="off"></label>
    <label>WhatsApp del cliente (opcional)<input name="t" type="tel" inputmode="tel" maxlength="20"></label>
    <button class="btn grande">Generar QR y enlace</button></form>
  <div id="resQR"></div>
  <h2>QR general del salón</h2>
  <p class="muted">El cliente escribe su nombre al entrar. Imprímelo o pégalo en tu local.</p>
  <div id="qrGeneral"></div>`;
}
function tarjetaQR(k, botonesExtra) {
  const q = S.qrs[k];
  return `<div class="card qrbox"><img src="${q.canvas.toDataURL('image/png')}" alt="Código QR"><div class="enlace">${esc(q.url)}</div>
  <div class="fila-btn">${botonesExtra || ''}<button class="btn chico" data-act="compartir" data-k="${k}">Compartir</button>${nativo() ? '' : `<button class="btn chico sec" data-act="descargarQR" data-k="${k}">Descargar QR</button>`}<button class="btn chico sec" data-act="copiar" data-k="${k}">Copiar enlace</button></div></div>`;
}
function pintarQRGeneral() {
  const box = $('#qrGeneral'); if (!box) return;
  const salon = (S.cfg && S.cfg.nombre) || MARCA.nombre, url = urlCliente('');
  S.qrs.general = { url, canvas: qrCanvas(url, salon, 'Escanea y agenda tu cita'), archivo: 'qr-' + slug(salon) + '.png', texto: `Agenda tu cita en ${salon}:` };
  box.innerHTML = tarjetaQR('general');
}
function generarQRCliente(f) {
  const el = f.elements, nombre = el.n.value.trim(), tel = el.t.value.trim(), salon = (S.cfg && S.cfg.nombre) || MARCA.nombre;
  const url = urlCliente(nombre), texto = `Hola ${nombre} 💅 Agenda tu cita en ${salon} aquí:`;
  S.qrs.cliente = { url, canvas: qrCanvas(url, nombre, salon), archivo: 'cita-' + slug(nombre) + '.png', texto };
  $('#resQR').innerHTML = tarjetaQR('cliente', `<a class="btn chico" target="_blank" rel="noopener" href="${waLink(tel, texto + ' ' + url)}">💬 WhatsApp</a>`);
}
async function copiarEnlace(k) {
  const url = S.qrs[k].url;
  try { await navigator.clipboard.writeText(url); toast('Enlace copiado ✅'); }
  catch (e) { const t = document.createElement('textarea'); t.value = url; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); toast('Enlace copiado ✅'); } catch (e2) { toast('No se pudo copiar'); } t.remove(); }
}
async function compartirQR(k) {
  const q = S.qrs[k];
  try {
    const P = nativo() && Capacitor.Plugins;
    if (P && P.Share && P.Filesystem) {   // app de Android: guarda el QR en caché y abre el menú de compartir
      const r = await P.Filesystem.writeFile({ path: q.archivo, data: q.canvas.toDataURL('image/png').split(',')[1], directory: 'CACHE' });
      await P.Share.share({ title: q.texto, text: q.texto + ' ' + q.url, files: [r.uri], dialogTitle: 'Enviar enlace' });
      return;
    }
    const blob = await new Promise(r => q.canvas.toBlob(r, 'image/png'));
    const file = new File([blob], q.archivo, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text: q.texto + ' ' + q.url }); return; }
    if (navigator.share) { await navigator.share({ text: q.texto, url: q.url }); return; }
    await copiarEnlace(k);
  } catch (e) { if (e.name !== 'AbortError' && !/cancel/i.test(String(e && e.message))) toast('No se pudo compartir. Prueba con “Copiar enlace”.'); }
}
function descargarQR(k) {
  const q = S.qrs[k], a = document.createElement('a');
  a.href = q.canvas.toDataURL('image/png'); a.download = q.archivo; document.body.appendChild(a); a.click(); a.remove();
}

/* ============================================================
   Eventos
   ============================================================ */
const ACT = {
  salir,
  tab: b => { S.tab = b.dataset.tab; pintarVista(); },
  modo: b => { S.modo = b.dataset.m; pintarVista(); },
  diaMenos: () => cambiarDia(sumarDias(S.fecha, -1)),
  diaMas: () => cambiarDia(sumarDias(S.fecha, 1)),
  nuevaCita: modalNuevaCita,
  olvide: () => seguro(async () => {
    const campo = $('#fLogin [name=correo]'), email = campo ? campo.value.trim().toLowerCase() : '';
    if (!correoOk(email)) throw new Error('Escribe tu correo arriba y vuelve a tocar este botón');
    try { await auth.sendPasswordResetEmail(email); } catch (e) { if (!/user-not-found/.test(e.code || '')) throw e; }
    toast('Si ese correo tiene cuenta, te enviamos un enlace para cambiar la contraseña. Revisa también la carpeta de spam.', 7000);
  }),
  eliminarCita: b => seguro(async () => {
    const c = getCita(b.dataset.id); if (!c) return;
    if (!confirm(`¿Eliminar para siempre la cita de ${c.clienteNombre} (${fmtFecha(c.fecha)})?`)) return;
    await Citas.eliminar(b.dataset.id, c); toast('Cita eliminada');
  }),
  vaciarHist: () => seguro(async () => {
    const arr = Object.entries(S.hist); if (!arr.length) return;
    if (!confirm(`¿Eliminar para siempre las ${arr.length} citas canceladas y terminadas?`)) return;
    for (const [id, c] of arr) await Citas.eliminar(id, c);
    toast('Citas eliminadas ✅');
  }),
  reenviarCorreo: b => seguro(async () => {
    const u = S.equipo[b.dataset.id]; if (!u) return;
    await auth.sendPasswordResetEmail(u.email);
    toast(`Le enviamos un correo a ${u.email} para que cambie su contraseña.`, 5000);
  }),
  verFoto: b => seguro(async () => {
    const body = Modal.abrir('Foto de referencia', '<div class="muted">Cargando…</div>');
    const src = srcFoto(await leer('fotos/' + b.dataset.id));
    body.innerHTML = src ? `<img class="foto-grande" src="${src}" alt="Foto de referencia">` : '<div class="muted">Esta cita no tiene foto.</div>';
  }),
  confirmar: b => seguro(() => cambiarEstado(b.dataset.id, 'confirmada')),
  completar: b => seguro(() => cambiarEstado(b.dataset.id, 'completada')),
  tomar: b => seguro(async () => {
    const c = getCita(b.dataset.id); if (!c) return;
    if (await Citas.choque(c.fecha, S.yo.id, c.iniMin, c.finMin, b.dataset.id)) throw new Error('Ya tienes otra cita a esa hora');
    await db.ref('citas/' + b.dataset.id).update({ manicuristaId: S.yo.id }); toast('Cita tomada ✅');
  }),
  cancelar: b => seguro(async () => {
    const c = getCita(b.dataset.id); if (!c) return;
    if (!confirm(`¿Cancelar la cita de ${c.clienteNombre}?`)) return;
    await Citas.cancelar(b.dataset.id, c); toast('Cita cancelada');
  }),
  repro: b => modalRepro(b.dataset.id),
  nuevoServ: () => modalServ(null),
  editServ: b => modalServ(b.dataset.id),
  toggleServ: b => seguro(() => db.ref('catalogo/' + b.dataset.id + '/activo').set(S.catalogo[b.dataset.id].activo === false)),
  delServ: b => seguro(async () => { if (confirm(`¿Eliminar “${S.catalogo[b.dataset.id].nombre}” del catálogo? Las citas ya hechas no se borran.`)) await db.ref('catalogo/' + b.dataset.id).remove(); }),
  ejemplosServ: b => seguro(async () => {
    const upd = {}; let t = Date.now();
    EJEMPLOS.forEach(([nombre, precio, duracion, descripcion]) => { upd['catalogo/' + db.ref('catalogo').push().key] = { nombre, precio, duracion, descripcion, activo: true, orden: t++ }; });
    await db.ref().update(upd); toast('Ejemplos agregados. Edita nombres y precios ✏️');
  }),
  nuevoMic: () => modalMic(null),
  editMic: b => modalMic(b.dataset.id),
  toggleMic: b => seguro(async () => { await db.ref('staff/' + b.dataset.id + '/activo').set(S.equipo[b.dataset.id].activo === false); await sincCapacidad(); }),
  cambiarPin: () => Modal.abrir('Cambiar mi contraseña', `<form id="fPin" class="form"><label>Contraseña actual<input name="actual" type="password" required autocomplete="current-password"></label><label>Contraseña nueva (mínimo 6 caracteres)<input name="pin" type="password" required minlength="6" autocomplete="new-password"></label><label>Repite la contraseña nueva<input name="pin2" type="password" required minlength="6" autocomplete="new-password"></label><button class="btn grande">Guardar contraseña</button></form>`),
  compartir: b => compartirQR(b.dataset.k),
  descargarQR: b => descargarQR(b.dataset.k),
  copiar: b => copiarEnlace(b.dataset.k)
};
const CHG = {
  fecha: t => { if (t.value) cambiarDia(t.value); },
  asignar: t => seguro(() => asignar(t.dataset.id, t.value))
};
const SUBMIT = {
  fPrimer: f => conBoton(f, async () => {
    const el = f.elements, email = el.correo.value.trim().toLowerCase(), clave = el.clave.value;
    if (!correoOk(email)) throw new Error('Escribe un correo válido');
    if (!claveOk(clave)) throw new Error('La contraseña debe tener al menos 6 caracteres');
    if (clave !== el.clave2.value) throw new Error('Las contraseñas no coinciden');
    let user;
    try { user = (await auth.createUserWithEmailAndPassword(email, clave)).user; }
    catch (e) { if (e.code === 'auth/email-already-in-use') user = (await auth.signInWithEmailAndPassword(email, clave)).user; else throw e; }
    const nombre = el.nombre.value.trim(), c = S.cfg || {};
    await db.ref().update({
      'config/nombre': el.salon.value.trim(), 'config/direccion': el.dir.value.trim(), 'config/telefono': el.tel.value.trim(),
      'config/capacidad': Number(c.capacidad) || 1, 'config/horario': c.horario || Object.assign({}, HORARIO_BASE),
      'config/listo': true, 'config/creado': c.creado || TS(),
      ['staff/' + user.uid]: { nombre, email, rol: 'dueno', activo: true, creado: TS() }
    });
    S.cfg = await leer('config');
    S.yo = { id: user.uid, email, nombre, rol: 'dueno', activo: true };
    entrar();
  }),
  fLogin: f => conBoton(f, async () => {
    const email = f.elements.correo.value.trim().toLowerCase(), clave = f.elements.clave.value;
    const user = (await auth.signInWithEmailAndPassword(email, clave)).user;
    if (!(await abrirSesion(user))) throw new Error('Tu cuenta no tiene acceso a este salón. Pídele al dueño que te agregue.');
  }),
  fNC: f => conBoton(f, () => guardarNuevaCita(f)),
  fRepro: f => conBoton(f, () => guardarRepro(f)),
  fServ: f => conBoton(f, () => guardarServ(f)),
  fMic: f => conBoton(f, () => guardarMic(f)),
  fSalon: f => conBoton(f, () => guardarSalon(f)),
  fPin: f => conBoton(f, () => guardarPin(f)),
  fQR: f => { generarQRCliente(f); }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && ACT[b.dataset.act]) ACT[b.dataset.act](b, e); });
document.addEventListener('change', e => { const t = e.target.closest('[data-chg]'); if (t && CHG[t.dataset.chg]) CHG[t.dataset.chg](t, e); });
document.addEventListener('submit', e => { const f = e.target; if (f.id && SUBMIT[f.id]) { e.preventDefault(); SUBMIT[f.id](f); } });

/* ============================================================
   Arranque
   ============================================================ */
const primeraSesion = () => new Promise(res => { const off = auth.onAuthStateChanged(u => { try { off(); } catch (e) { } res(u); }); });
async function abrirSesion(user) {
  let u = null;
  try { u = await leer('staff/' + user.uid); } catch (e) { console.warn(e); }
  if (!u || u.activo === false) { try { await auth.signOut(); } catch (e) { } return false; }
  S.yo = Object.assign({ id: user.uid, email: user.email }, u);
  entrar();
  return true;
}
async function iniciar() {
  if (!window.FIREBASE_LISTO || !window.auth) { app.innerHTML = vistaSinFirebase(); return; }
  try { S.cfg = await leer('config'); } catch (e) { app.innerHTML = vistaError(e); return; }
  if (!S.cfg || !S.cfg.listo) { app.innerHTML = vistaPrimerUso(); return; }
  const user = await primeraSesion();
  if (user && await abrirSesion(user)) return;
  app.innerHTML = vistaLogin();
}
if ('serviceWorker' in navigator && location.protocol !== 'file:' && !nativo()) navigator.serviceWorker.register('sw.js').catch(() => { });
iniciar();
