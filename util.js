'use strict';
/* ============================================================
   Utilidades compartidas (app del salón y página del cliente)
   ============================================================ */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dinero = n => '$' + Number(n || 0).toLocaleString('es-MX');
const pad = n => String(n).padStart(2, '0');

/* ---------- Fechas y horas ---------- */
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const isoFecha = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hoyISO = () => isoFecha(new Date());
const aFecha = iso => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
const sumarDias = (iso, n) => { const [y, m, d] = iso.split('-').map(Number); return isoFecha(new Date(y, m - 1, d + n)); };
const fmtFecha = iso => { const d = aFecha(iso); return `${DIAS[d.getDay()]} ${d.getDate()} ${MESES[d.getMonth()]}`; };
const horaAMin = h => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };
const minAHora = m => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
const fmtHora = h => { const [H, M] = h.split(':').map(Number); return `${H % 12 || 12}:${pad(M)} ${H >= 12 ? 'p. m.' : 'a. m.'}`; };
const fmtDur = min => { const h = Math.floor(min / 60), m = min % 60; return (h ? `${h} h` : '') + (h && m ? ' ' : '') + (m ? `${m} min` : ''); };

/* ---------- Teléfono / WhatsApp (México por defecto) ---------- */
function normTel(t) {
  let d = String(t || '').replace(/\D/g, '');
  if (d.length === 10) d = '52' + d;
  else if (d.length === 13 && d.startsWith('521')) d = '52' + d.slice(3);
  return d;
}
const waLink = (tel, texto) => `https://wa.me/${normTel(tel)}?text=${encodeURIComponent(texto)}`;

/* ---------- PIN (se guarda solo el resumen SHA-256, nunca el PIN) ---------- */
async function hashPin(usuario, pin) {
  const datos = new TextEncoder().encode(`unas|${String(usuario).toLowerCase()}|${pin}`);
  const h = await crypto.subtle.digest('SHA-256', datos);
  return Array.from(new Uint8Array(h)).map(b => b.toString(16).padStart(2, '0')).join('');
}

/* ---------- Imágenes ---------- */
function comprimirImagen(file, maxLado = 900, calidad = 0.72) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      let w = img.naturalWidth, h = img.naturalHeight;
      const k = Math.min(1, maxLado / Math.max(w, h));
      w = Math.max(1, Math.round(w * k)); h = Math.max(1, Math.round(h * k));
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      res(c.toDataURL('image/jpeg', calidad));
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('No se pudo leer la imagen. Prueba con otra foto.')); };
    img.src = url;
  });
}
const porOrden = (a, b) => (a[1].orden || 0) - (b[1].orden || 0) || String(a[1].nombre).localeCompare(String(b[1].nombre), 'es');
const srcFoto = s => (typeof s === 'string' && s.startsWith('data:image/')) ? s : '';

/* ---------- Avisos y ventanas ---------- */
let _toastT;
function toast(msg, ms = 2800) {
  let t = $('#toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.textContent = msg; t.classList.add('on');
  clearTimeout(_toastT); _toastT = setTimeout(() => t.classList.remove('on'), ms);
}
const Modal = {
  abrir(titulo, html) {
    Modal.cerrar();
    const o = document.createElement('div'); o.className = 'overlay';
    o.innerHTML = `<div class="modal" role="dialog" aria-modal="true"><div class="modal-h"><b>${esc(titulo)}</b><button type="button" class="x" data-cerrar aria-label="Cerrar">✕</button></div><div class="modal-b">${html}</div></div>`;
    o.addEventListener('click', e => { if (e.target === o || e.target.closest('[data-cerrar]')) Modal.cerrar(); });
    document.body.appendChild(o); document.body.classList.add('sin-scroll');
    return $('.modal-b', o);
  },
  cerrar() { const o = $('.overlay'); if (o) o.remove(); document.body.classList.remove('sin-scroll'); }
};
document.addEventListener('keydown', e => { if (e.key === 'Escape') Modal.cerrar(); });

/* ---------- Selector de horas libres (lo usan cliente y salón) ---------- */
async function cargarHoras(box, o) {
  // o: {fecha, dur, cfg, sel, onPick, descontar:{fecha, bloques[]}}
  const tok = box._tok = (box._tok || 0) + 1;
  box.innerHTML = '<div class="muted">Buscando horarios…</div>';
  let occ;
  try { occ = await Citas.ocupacion(o.fecha); }
  catch (e) { if (tok === box._tok) box.innerHTML = '<div class="error">No se pudieron cargar los horarios. Revisa tu internet.</div>'; return; }
  if (tok !== box._tok) return;
  if (o.descontar && o.descontar.fecha === o.fecha) o.descontar.bloques.forEach(b => { if (occ[b]) occ[b]--; });
  const r = Citas.horarios(o.fecha, o.dur, o.cfg, occ);
  box.onclick = null;
  if (r.cerrado) { box.innerHTML = '<div class="muted">Ese día no hay servicio. Elige otra fecha.</div>'; o.onPick(null); return; }
  const libres = r.slots.filter(s => s.libre);
  if (!libres.length) { box.innerHTML = '<div class="muted">No quedan horarios libres ese día. Prueba con otra fecha.</div>'; o.onPick(null); return; }
  if (o.sel && !libres.some(s => s.hora === o.sel)) o.onPick(null);
  box.innerHTML = '<div class="horas">' + libres.map(s => `<button type="button" class="hora${s.hora === o.sel ? ' on' : ''}" data-h="${s.hora}">${fmtHora(s.hora)}</button>`).join('') + '</div>';
  box.onclick = e => {
    const b = e.target.closest('[data-h]'); if (!b) return;
    $$('.hora', box).forEach(x => x.classList.toggle('on', x === b));
    o.onPick(b.dataset.h);
  };
}

/* ---------- Código QR (imagen PNG con el nombre) ---------- */
function qrCanvas(texto, titulo, subtitulo) {
  const qr = qrcode(0, 'M'); qr.addData(texto); qr.make();
  const n = qr.getModuleCount(), celda = Math.max(4, Math.floor(520 / n)), lado = n * celda, margen = 56;
  const W = lado + margen * 2, extra = (titulo || subtitulo) ? 120 : 0;
  const c = document.createElement('canvas'); c.width = W; c.height = W + extra;
  const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = '#000';
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (qr.isDark(r, k)) x.fillRect(margen + k * celda, margen + r * celda, celda, celda);
  x.textAlign = 'center'; x.fillStyle = '#2b1b24';
  if (titulo) { x.font = 'bold 34px system-ui, sans-serif'; x.fillText(titulo.slice(0, 32), W / 2, W + 38, W - 40); }
  if (subtitulo) { x.font = '26px system-ui, sans-serif'; x.fillStyle = '#7a6872'; x.fillText(subtitulo.slice(0, 40), W / 2, W + 80, W - 40); }
  return c;
}

/* ---------- Botón "ver / ocultar" en todos los campos de PIN ---------- */
function decorarPins(raiz) {
  $$('input[type=password]', raiz || document).forEach(inp => {
    if (inp.dataset.ojo) return;
    inp.dataset.ojo = '1';
    const w = document.createElement('span'); w.className = 'pw';
    inp.parentNode.insertBefore(w, inp); w.appendChild(inp);
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'ojo'; b.textContent = '👁'; b.setAttribute('aria-label', 'Mostrar PIN');
    b.addEventListener('click', () => {
      const ver = inp.type === 'password';
      inp.type = ver ? 'text' : 'password';
      b.textContent = ver ? '🙈' : '👁';
      b.setAttribute('aria-label', ver ? 'Ocultar PIN' : 'Mostrar PIN');
    });
    w.appendChild(b);
  });
}
new MutationObserver(() => decorarPins()).observe(document.documentElement, { childList: true, subtree: true });
document.addEventListener('DOMContentLoaded', () => decorarPins());
