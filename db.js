'use strict';
/* ============================================================
   Base de datos (Firebase Realtime Database) y lógica de citas
   ------------------------------------------------------------
   /config            datos del salón, horario y capacidad
   /staff/{uid}       dueño y manicuristas (cuenta de Firebase Authentication)
   /catalogo/{id}     servicios
   /citas/{id}        citas (sin la foto, para que la agenda cargue rápido)
   /fotos/{id}        foto de referencia de cada cita (JPEG comprimido)
   /ocupacion/{fecha}/{HH:MM}  cuántas citas CONFIRMADAS hay en cada bloque (se aparta al confirmar)
   ============================================================ */
window.FIREBASE_LISTO = false;
window.FIREBASE_MOTIVO = '';
(function () {
  const txt = JSON.stringify(window.FIREBASE_CONFIG || {});
  if (/PEGA_AQUI|TU-PROYECTO/.test(txt)) { window.FIREBASE_MOTIVO = 'config'; return; }
  if (typeof firebase === 'undefined') { window.FIREBASE_MOTIVO = 'sdk'; return; }
  try {
    firebase.initializeApp(window.FIREBASE_CONFIG);
    window.db = firebase.database();
    window.auth = (typeof firebase.auth === 'function') ? firebase.auth() : null;   // la página del cliente no carga Authentication
    window.FIREBASE_LISTO = true;
  } catch (e) { window.FIREBASE_MOTIVO = 'init'; console.error(e); }
})();

const TS = () => firebase.database.ServerValue.TIMESTAMP;
const leer = async p => (await db.ref(p).once('value')).val();

const HORARIO_BASE = { apertura: '10:00', cierre: '19:00', paso: 30, dias: '1,2,3,4,5,6' };

const Citas = {
  horarioDe(cfg) {
    const h = Object.assign({}, HORARIO_BASE, (cfg && cfg.horario) || {});
    h.paso = Number(h.paso) || 30;
    h.diasSet = new Set(String(h.dias).split(',').filter(Boolean).map(Number));
    return h;
  },
  capacidad(cfg) { return Math.max(1, Number(cfg && cfg.capacidad) || 1); },

  /* bloques de 30 min que ocupa una cita: ["10:00","10:30",...] */
  bloques(hora, durMin, paso) {
    const ini = horaAMin(hora), n = Math.max(1, Math.ceil(durMin / paso));
    return Array.from({ length: n }, (_, i) => minAHora(ini + i * paso));
  },
  rango(hora, durMin, cfg) {
    const h = this.horarioDe(cfg), b = this.bloques(hora, durMin, h.paso), iniMin = horaAMin(hora);
    return { bloques: b, iniMin, finMin: iniMin + b.length * h.paso };
  },

  async ocupacion(fecha) { return Object.assign({}, (await leer('ocupacion/' + fecha)) || {}); },

  /* horas disponibles de un día para un servicio de durMin minutos */
  horarios(fecha, durMin, cfg, ocupacion) {
    const h = this.horarioDe(cfg), cap = this.capacidad(cfg);
    if (!h.diasSet.has(aFecha(fecha).getDay())) return { cerrado: true, slots: [] };
    const ap = horaAMin(h.apertura), ci = horaAMin(h.cierre), n = Math.max(1, Math.ceil(durMin / h.paso));
    const ahora = new Date(), limite = ahora.getHours() * 60 + ahora.getMinutes() + 30, esHoy = fecha === hoyISO();
    const slots = [];
    for (let t = ap; t + n * h.paso <= ci; t += h.paso) {
      let libre = true;
      for (let i = 0; i < n; i++) if ((ocupacion[minAHora(t + i * h.paso)] || 0) >= cap) { libre = false; break; }
      if (esHoy && t < limite) libre = false;
      slots.push({ hora: minAHora(t), libre });
    }
    return { cerrado: false, slots };
  },

  /* reserva los bloques con transacciones (evita que dos clientes tomen el mismo lugar) */
  async reservar(fecha, bloques, cap) {
    const hechos = [];
    for (const b of bloques) {
      const r = await db.ref(`ocupacion/${fecha}/${b}`).transaction(v => { v = v || 0; return v >= cap ? undefined : v + 1; });
      if (!r.committed) { await this.liberar(fecha, hechos); return false; }
      hechos.push(b);
    }
    return true;
  },
  async liberar(fecha, bloques) {
    for (const b of bloques) await db.ref(`ocupacion/${fecha}/${b}`).transaction(v => (v && v > 1) ? v - 1 : null);
  },

  /* ¿la manicurista ya tiene otra cita que se cruza con este horario? */
  async choque(fecha, manicuristaId, iniMin, finMin, ignorarId) {
    if (!manicuristaId) return false;
    const todas = (await db.ref('citas').orderByChild('fecha').equalTo(fecha).once('value')).val() || {};
    return Object.entries(todas).some(([id, c]) => id !== ignorarId && c.estado !== 'cancelada' && c.manicuristaId === manicuristaId && c.iniMin < finMin && iniMin < c.finMin);
  },

  /* ¿queda lugar libre (contando solo citas confirmadas) en todos esos bloques? */
  async hayCupo(fecha, bloques, cap) {
    const occ = await this.ocupacion(fecha);
    return bloques.every(b => (occ[b] || 0) < cap);
  },

  /* crea una cita. d: {clienteNombre, clienteTelefono, servicios[], fecha, hora, notas, foto, origen, estado, manicuristaId}
     - Hecha por el salón (estado 'confirmada'): aparta el horario de una vez.
     - Pedida por el cliente (estado 'pendiente'): NO aparta nada; el horario se aparta cuando el salón la confirma. */
  async crear(d, cfg) {
    const h = this.horarioDe(cfg), cap = this.capacidad(cfg);
    const dur = d.servicios.reduce((a, s) => a + Number(s.duracion || 0), 0) || h.paso;
    const { bloques, iniMin, finMin } = this.rango(d.hora, dur, cfg);
    const estado = d.estado || 'pendiente', aparta = estado === 'confirmada';
    if (aparta) { if (!(await this.reservar(d.fecha, bloques, cap))) return { ok: false, motivo: 'ocupado' }; }
    else if (!(await this.hayCupo(d.fecha, bloques, cap))) return { ok: false, motivo: 'ocupado' };
    const ref = db.ref('citas').push(), id = ref.key;
    const cita = {
      clienteNombre: String(d.clienteNombre).trim(),
      clienteTelefono: d.clienteTelefono || '',
      servicios: d.servicios.map(s => ({ id: s.id, nombre: s.nombre, precio: Number(s.precio || 0), duracion: Number(s.duracion || 0) })),
      servicioTexto: d.servicios.map(s => s.nombre).join(' + '),
      total: d.servicios.reduce((a, s) => a + Number(s.precio || 0), 0),
      duracion: dur, fecha: d.fecha, hora: d.hora, iniMin, finMin, bloques: bloques.join(','),
      estado, manicuristaId: d.manicuristaId || '',
      notas: d.notas || '', tieneFoto: !!d.foto, origen: d.origen || 'cliente', creada: TS()
    };
    try { await ref.set(cita); }
    catch (e) { if (aparta) await this.liberar(d.fecha, bloques); throw e; }
    let fotoFallo = false;
    if (d.foto) {   // la foto va DESPUÉS de la cita: las reglas solo la aceptan si la cita ya existe
      try { await db.ref('fotos/' + id).set(d.foto); }
      catch (e) { try { await db.ref('fotos/' + id).set(d.foto); } catch (e2) { console.error(e2); fotoFallo = true; } }
    }
    return { ok: true, id, cita, fotoFallo };
  },

  /* confirma una cita pendiente: solo una persona puede hacerlo, y aquí se aparta el horario */
  async confirmar(id, cita, cfg, extra) {
    const r = await db.ref('citas/' + id + '/estado').transaction(v => (v === 'pendiente' || v === null) ? 'confirmada' : undefined);
    if (!r.committed) throw new Error('Esa cita ya no está por confirmar');
    const ok = await this.reservar(cita.fecha, cita.bloques.split(','), this.capacidad(cfg));
    if (!ok) { await db.ref('citas/' + id + '/estado').set('pendiente'); throw new Error('Ese horario ya está lleno. Reprograma la cita a otra hora.'); }
    if (extra && Object.keys(extra).length) await db.ref('citas/' + id).update(extra);
  },

  async cancelar(id, cita) {
    if (cita.estado === 'cancelada') return;
    await db.ref('citas/' + id).update({ estado: 'cancelada' });
    if (cita.estado === 'confirmada' && cita.bloques) await this.liberar(cita.fecha, cita.bloques.split(','));   // las pendientes nunca apartaron horario
  },

  /* borra una cita y su foto. Una cita completada todavía tiene bloques reservados: se liberan */
  async eliminar(id, cita) {
    if (cita && cita.estado === 'completada' && cita.bloques) await this.liberar(cita.fecha, cita.bloques.split(','));
    await db.ref('citas/' + id).remove();
    await db.ref('fotos/' + id).remove();
  },

  /* cambia fecha/hora. Si la cita estaba confirmada se cambia también el horario apartado.
     Si la manicurista asignada se cruza, la cita queda sin asignar */
  async reprogramar(id, cita, fecha, hora, cfg) {
    const cap = this.capacidad(cfg), nuevo = this.rango(hora, cita.duracion, cfg), retiene = cita.estado === 'confirmada';
    if (retiene) {
      const viejos = cita.bloques.split(',');
      await this.liberar(cita.fecha, viejos);
      if (!(await this.reservar(fecha, nuevo.bloques, cap))) { await this.reservar(cita.fecha, viejos, 9999); return { ok: false }; }
    } else if (!(await this.hayCupo(fecha, nuevo.bloques, cap))) return { ok: false };
    let mic = cita.manicuristaId || '', sinAsignar = false;
    if (mic && await this.choque(fecha, mic, nuevo.iniMin, nuevo.finMin, id)) { mic = ''; sinAsignar = true; }
    await db.ref('citas/' + id).update({ fecha, hora, iniMin: nuevo.iniMin, finMin: nuevo.finMin, bloques: nuevo.bloques.join(','), manicuristaId: mic });
    return { ok: true, sinAsignar };
  }
};
