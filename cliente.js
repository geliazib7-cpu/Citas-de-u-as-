'use strict';
/* ============================================================
   Página del cliente — cliente.html
   Entra desde el QR / enlace (?n=Nombre) y pide su cita.
   ============================================================ */
const C = { cfg: null, cat: {}, sel: new Set(), foto: null, fecha: '', hora: null, exito: false };
const app = $('#app');
const LSC = 'unas_cita';
const nombreURL = (new URLSearchParams(location.search).get('n') || '').trim().slice(0, 40);
const ESTADO_CLI = { pendiente: 'Esperando confirmación del salón', confirmada: '¡Confirmada! Te esperamos', completada: 'Completada', cancelada: 'Cancelada' };
document.title = 'Agenda tu cita';

function pantallaMensaje(titulo, html) {
  app.innerHTML = `<div class="pantalla centro"><img class="logo-g" src="${MARCA.logo}" alt=""><h1>${esc(titulo)}</h1><div class="card">${html}</div></div>`;
}

function totales() {
  let precio = 0, dur = 0;
  C.sel.forEach(id => { const s = C.cat[id]; if (s) { precio += Number(s.precio || 0); dur += Number(s.duracion || 0); } });
  return { precio, dur };
}
function primerDiaAbierto() {
  const h = Citas.horarioDe(C.cfg), ahora = new Date();
  for (let i = 0; i < 21; i++) {
    const f = sumarDias(hoyISO(), i);
    if (!h.diasSet.has(aFecha(f).getDay())) continue;
    if (i === 0 && ahora.getHours() * 60 + ahora.getMinutes() + 30 > horaAMin(h.cierre) - h.paso) continue;
    return f;
  }
  return hoyISO();
}

function pintar() {
  const cfg = C.cfg, servs = Object.entries(C.cat).filter(([, s]) => s.activo !== false).sort(porOrden);
  const tel = String(cfg.telefono || '').replace(/[^\d+]/g, '');
  C.fecha = primerDiaAbierto();
  app.innerHTML = `<header class="top"><img src="${MARCA.logo}" alt=""><div><b>${esc(cfg.nombre)}</b><small>📍 ${esc(cfg.direccion)}</small></div>${tel ? `<a class="btn chico sec" href="tel:${esc(tel)}">Llamar</a>` : ''}</header>
  <main class="cli-main"><div id="tuCita"></div><div id="contenido">
    <h1>¡Hola${nombreURL ? ', ' + esc(nombreURL) : ''}! 💅</h1>
    <p class="muted">Agenda tu cita en 4 pasos. El salón la confirmará contigo.</p>
    <form id="fC" novalidate>
      <section class="paso" id="p1"><h2><span>1</span> Tu nombre</h2>
        <input name="nombre" maxlength="40" autocomplete="name" placeholder="¿Cómo te llamas?" value="${esc(nombreURL)}"></section>
      <section class="paso" id="p2"><h2><span>2</span> ¿Qué te quieres hacer?</h2>
        ${servs.length ? `<div class="catalogo" id="cat">${servs.map(([id, s]) => `<label class="serv" data-id="${id}"><input type="checkbox" value="${id}">
          ${srcFoto(s.foto) ? `<img src="${srcFoto(s.foto)}" alt="">` : '<div class="sinfoto">💅</div>'}
          <div><b>${esc(s.nombre)}</b><span class="precio">${dinero(s.precio)}</span> <small>· ${fmtDur(s.duracion)}</small>${s.descripcion ? `<br><small>${esc(s.descripcion)}</small>` : ''}</div><span class="marca">✓</span></label>`).join('')}</div>`
          : '<p class="muted">El salón aún no tiene servicios disponibles. Intenta más tarde.</p>'}
      </section>
      <section class="paso" id="p3"><h2><span>3</span> Foto de referencia</h2>
        <p class="muted">Sube una foto del diseño que quieres. Es obligatoria.</p>
        <label class="subir"><input type="file" id="foto" accept="image/*"><div id="prev">📷 Toca para subir tu foto</div></label></section>
      <section class="paso" id="p4"><h2><span>4</span> Fecha y hora</h2>
        <input type="date" name="fecha" id="fecha" value="${C.fecha}" min="${hoyISO()}" max="${sumarDias(hoyISO(), 60)}">
        <div id="horasC" style="margin-top:10px"><div class="muted">Elige un servicio para ver los horarios.</div></div></section>
      <section class="paso">
        <label class="campo">Detalles (opcional)<textarea name="notas" rows="2" maxlength="200" placeholder="Color, largo, forma…"></textarea></label>
        <label class="campo">Tu WhatsApp (opcional)<input name="tel" type="tel" inputmode="tel" maxlength="20" placeholder="Para avisarte de tu cita"></label></section>
    </form></div></main>
  <div class="barra"><div><b id="tot">${dinero(0)}</b><small id="durT">Elige un servicio</small></div><button class="btn" id="btnPedir" type="button">Pedir cita</button></div>`;
  seguirMiCita();
}

function actualizarTotales() {
  const t = totales();
  $('#tot').textContent = dinero(t.precio);
  $('#durT').textContent = t.dur ? `Duración: ${fmtDur(t.dur)}` : 'Elige un servicio';
}
function recargarHoras() {
  const box = $('#horasC'); if (!box) return;
  const { dur } = totales();
  if (!dur) { C.hora = null; box.onclick = null; box.innerHTML = '<div class="muted">Elige un servicio para ver los horarios.</div>'; return; }
  C.fecha = $('#fecha').value;
  if (!C.fecha) { box.innerHTML = '<div class="muted">Elige una fecha.</div>'; return; }
  cargarHoras(box, { fecha: C.fecha, dur, cfg: C.cfg, sel: C.hora, onPick: h => { C.hora = h; $('#p4').classList.remove('falta'); } });
}

/* ---------- Eventos ---------- */
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.closest('#cat') && t.type === 'checkbox') {
    if (t.checked) C.sel.add(t.value); else C.sel.delete(t.value);
    t.closest('.serv').classList.toggle('on', t.checked);
    $('#p2').classList.remove('falta'); actualizarTotales(); C.hora = null; recargarHoras();
  } else if (t.id === 'foto') {
    const file = t.files[0]; if (!file) return;
    const prev = $('#prev'); prev.textContent = 'Procesando foto…';
    try {
      C.foto = await comprimirImagen(file, 900, 0.72);
      prev.innerHTML = `<img src="${C.foto}" alt="Tu foto de referencia">Toca para cambiar la foto`;
      $('#p3').classList.remove('falta');
    } catch (err) { C.foto = null; prev.textContent = '📷 Toca para subir tu foto'; toast(err.message); }
  } else if (t.id === 'fecha') { C.hora = null; recargarHoras(); }
});
document.addEventListener('input', e => { if (e.target.name === 'nombre') $('#p1').classList.remove('falta'); });
document.addEventListener('click', e => {
  if (e.target.closest('#btnPedir')) pedir();
  if (e.target.closest('[data-otra]')) { localStorage.removeItem(LSC); location.href = location.pathname + location.search; }
});

async function pedir() {
  const f = $('#fC'), nombre = f.elements.nombre.value.trim();
  const falta = nombre.length < 2 ? ['p1', 'Escribe tu nombre'] : !C.sel.size ? ['p2', 'Elige al menos un servicio'] : !C.foto ? ['p3', 'Sube una foto de referencia'] : !C.hora ? ['p4', 'Elige fecha y hora'] : null;
  $$('.paso').forEach(p => p.classList.remove('falta'));
  if (falta) { const s = $('#' + falta[0]); s.classList.add('falta'); s.scrollIntoView({ behavior: 'smooth', block: 'center' }); toast(falta[1]); return; }
  const btn = $('#btnPedir'); btn.disabled = true; btn.textContent = 'Enviando…';
  try {
    const servicios = Array.from(C.sel).map(id => Object.assign({ id }, C.cat[id]));
    const res = await Citas.crear({ clienteNombre: nombre, clienteTelefono: f.elements.tel.value.trim(), servicios, fecha: C.fecha, hora: C.hora, notas: f.elements.notas.value.trim(), foto: C.foto, origen: 'cliente', estado: 'pendiente' }, C.cfg);
    if (!res.ok) { toast('Ese horario se acaba de ocupar 😕 Elige otro.'); C.hora = null; recargarHoras(); btn.disabled = false; btn.textContent = 'Pedir cita'; return; }
    try { localStorage.setItem(LSC, res.id); } catch (e) { }
    exito(res.cita, res.fotoFallo);
  } catch (e) {
    console.error(e); toast('No se pudo enviar. Revisa tu internet e intenta de nuevo.');
    btn.disabled = false; btn.textContent = 'Pedir cita';
  }
}

function exito(c, fotoFallo) {
  C.exito = true;
  const bar = $('.barra'); if (bar) bar.remove();
  $('#tuCita').innerHTML = '';
  const msg = `Hola, soy ${c.clienteNombre}. Acabo de pedir mi cita: ${fmtFecha(c.fecha)} a las ${fmtHora(c.hora)} (${c.servicioTexto}). ¡Gracias!`;
  $('#contenido').innerHTML = `<div class="card exito"><div class="grande-emoji">✅</div><h1>¡Listo, ${esc(c.clienteNombre)}!</h1>
    <p>Tu cita quedó <b>pedida</b>. El horario se aparta cuando el salón la confirme.</p>${fotoFallo ? '<p class="error">No se pudo subir tu foto. Mándala por WhatsApp al salón.</p>' : ''}
    <div class="resumen"><b>${fmtFecha(c.fecha)}</b> · ${fmtHora(c.hora)}<br>${esc(c.servicioTexto)}<br><b>${dinero(c.total)}</b> · ${fmtDur(c.duracion)}<br><small>📍 ${esc(C.cfg.direccion)}</small></div>
    ${C.cfg.telefono ? `<a class="btn grande" style="display:block;text-decoration:none;text-align:center" target="_blank" rel="noopener" href="${waLink(C.cfg.telefono, msg)}">💬 Avisar al salón por WhatsApp</a>` : ''}
    <button class="btn grande sec" data-otra type="button">Pedir otra cita</button></div>`;
  window.scrollTo(0, 0);
}

/* ---------- Estado de mi última cita ---------- */
function seguirMiCita() {
  let id = null; try { id = localStorage.getItem(LSC); } catch (e) { }
  if (!id) return;
  db.ref('citas/' + id).on('value', s => {
    const c = s.val(), box = $('#tuCita'); if (!box || C.exito) return;
    if (!c || c.estado === 'completada' || c.fecha < hoyISO()) { box.innerHTML = ''; return; }
    box.innerHTML = `<div class="card tu-cita"><b>Tu cita</b><br>${fmtFecha(c.fecha)} · ${fmtHora(c.hora)}<br><small>${esc(c.servicioTexto)}</small><div style="margin-top:6px"><span class="estado e-${esc(c.estado)}">${ESTADO_CLI[c.estado] || esc(c.estado)}</span></div></div>`;
  });
}

/* ---------- Arranque ---------- */
(async function iniciar() {
  if (!window.FIREBASE_LISTO) {
    pantallaMensaje(MARCA.nombre, window.FIREBASE_MOTIVO === 'config' ? '<p>Esta página aún no está conectada a la base de datos.</p>' : '<p>No se pudo cargar. Revisa tu conexión a internet.</p>');
    return;
  }
  try { [C.cfg, C.cat] = await Promise.all([leer('config'), leer('catalogo')]); C.cat = C.cat || {}; }
  catch (e) { console.error(e); pantallaMensaje('Sin conexión', '<p>No se pudo cargar el catálogo. Revisa tu internet e intenta de nuevo.</p><button class="btn" onclick="location.reload()">Reintentar</button>'); return; }
  if (!C.cfg) { pantallaMensaje('Casi listo', '<p>Este salón aún no termina su configuración. Vuelve a intentarlo más tarde.</p>'); return; }
  document.title = 'Agenda tu cita · ' + C.cfg.nombre;
  pintar();
})();
