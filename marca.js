/* ============================================================
   MARCA — nombre, versión, colores y logo de la app.
   La próxima semana solo se cambia este archivo (y los iconos).
   ============================================================ */
window.MARCA = {
  nombre: "Agenda de Uñas",       // nombre provisional
  version: "0.04",
  lema: "Reserva tu cita de uñas",
  logo: "icon-192.png",
  // Dirección pública de la página del cliente (la usan el QR y los enlaces; en la app de Android es indispensable)
  urlCliente: "https://geliazib7-cpu.github.io/Citas-de-u-as-/cliente.html",
  colores: {
    principal: "#c2417a",
    principalOscuro: "#9d2c60",
    suave: "#fde8f1",
    fondo: "#fff8fb",
    texto: "#2b1b24",
    gris: "#7a6872"
  }
};

(function () {
  var r = document.documentElement.style, c = window.MARCA.colores;
  r.setProperty("--c-principal", c.principal);
  r.setProperty("--c-oscuro", c.principalOscuro);
  r.setProperty("--c-suave", c.suave);
  r.setProperty("--c-fondo", c.fondo);
  r.setProperty("--c-texto", c.texto);
  r.setProperty("--c-gris", c.gris);
})();
