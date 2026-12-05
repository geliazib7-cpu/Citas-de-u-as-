# Agenda de Uñas — versión 0.04

Novedades de esta versión
- **Base de datos privada**: solo entra quien tiene cuenta (correo y contraseña). Los clientes siguen sin cuenta, pero solo pueden pedir una cita con su foto; no pueden ver ni modificar nada más.
- **Inicio de sesión con correo y contraseña** (dueño/a y manicuristas). "¿Olvidaste tu contraseña?" manda un correo de Firebase para crear una nueva (reemplaza el PIN y el WhatsApp).
- **El horario se aparta cuando el salón confirma la cita.** Una solicitud pendiente no bloquea el horario.
- **App de Android (APK)** con Capacitor + GitHub Actions.

---

## A. Pasar a reglas privadas (en este orden)

1. **Firebase → Compilación → Authentication → Comenzar → Método de acceso → Correo electrónico/contraseña → Activar → Guardar.**
2. **Borra los datos de prueba** (Realtime Database → Datos): `usuarios`, `citas`, `fotos` y `ocupacion` (botón de borrar al pasar el cursor/mantener presionado sobre cada nodo). Puedes dejar `config` y `catalogo`.
3. **Sube los archivos de esta carpeta a GitHub** (reemplaza los anteriores). **No reemplaces tu `firebase-config.js`**; este zip no lo incluye. Espera 1–2 minutos a que GitHub Pages publique.
4. **Publica las reglas**: Realtime Database → pestaña **Reglas** → copia todo el contenido de `reglas-firebase.json` → **Publicar**. (Guarda antes las reglas abiertas por si necesitas regresar.)
5. Abre la app (en el navegador, en una pestaña nueva o actualizando) → aparece **"Configura tu salón"**: confirma nombre/dirección/teléfono y crea la cuenta del dueño con **tu correo real** (lo necesitarás si olvidas la contraseña). Ese primer registro queda como dueño; después ya nadie más puede registrarse como dueño.
6. **Equipo → + Manicurista**: nombre y correo. A cada una le llega un correo para crear su contraseña (revisar spam). Si no le llegó: "Reenviar correo de contraseña".

### Probar las reglas (recomendado)
Realtime Database → Reglas → **Simulador de reglas (Rules Playground)**:
- Lectura de `/citas` sin autenticar → debe **denegar**.
- Lectura de `/config` sin autenticar → debe **permitir**.
- Escritura en `/catalogo` sin autenticar → debe **denegar**.
- Lectura de `/citas` autenticado como una manicurista → permitir.
Las reglas se probaron con un simulador (no con Firebase real), por eso conviene esta verificación.

## B. Quién puede qué

| | Cliente (sin cuenta) | Manicurista | Dueño/a |
|---|---|---|---|
| Ver catálogo, datos del salón y horarios ocupados | Sí | Sí | Sí |
| Pedir una cita (queda **pendiente**) con foto | Sí | — | — |
| Ver su propia cita con su enlace | Sí | — | — |
| Ver agenda y fotos, confirmar/cancelar/reprogramar | No | Sí | Sí |
| Catálogo, equipo, datos del salón | No | No | Sí |

Reservas: las solicitudes de clientes quedan **pendientes** y no bloquean horario; al **confirmar** se aparta. Si en ese momento ya está lleno, la app avisa y la cita sigue pendiente.

## C. Contraseñas
- Mínimo 6 caracteres.
- Olvidada: "¿Olvidaste tu contraseña?" en la pantalla de entrada (correo de Firebase).
- Dueño/a puede reenviar el correo a una manicurista; no puede ver contraseñas de nadie.
- Una manicurista **desactivada** pierde el acceso de inmediato.
- Si el correo de recuperación no llega, revisa spam; el remitente es `noreply@TU-PROYECTO.firebaseapp.com`. Si una cuenta quedó a medias ("ese correo ya tiene una cuenta"), bórrala en Firebase → Authentication → Usuarios.

## D. App de Android (APK)

Esta carpeta ya trae `package.json`, `capacitor.config.json`, los iconos `icono-*.png` y `.github/workflows/android-apk.yml`.

1. Sube **todo** al repositorio (incluida la carpeta oculta `.github/workflows/`; desde el navegador de GitHub usa **Add file → Upload files** y arrastra también `.github`, o crea el archivo `android-apk.yml` con **Add file → Create new file** escribiendo la ruta `.github/workflows/android-apk.yml`).
2. En GitHub → pestaña **Actions** → **Crear APK de Android** → **Run workflow**. Tarda ~5–10 minutos.
3. Al terminar, entra a la ejecución → abajo, **Artifacts → agenda-unas-apk** (descarga un zip con `app-debug.apk`).
4. Pásalo al celular, ábrelo y permite "instalar apps de orígenes desconocidos". Es una APK de prueba (debug); para Google Play se necesita después firmarla.

Notas
- La app abre la parte del **salón** (dueño y manicuristas). La página del cliente sigue siendo web (`cliente.html`), porque el cliente no instala nada.
- En la app, el enlace/QR del cliente usa la dirección de `marca.js` → `urlCliente`. Si cambias de dominio, edítalo ahí.
- "Compartir" en la app abre el menú de Android con la imagen del QR.
- Si en Google Cloud restringiste la API key de Firebase por sitio web, la app no podrá conectarse; déjala sin restricción de referente (los datos los protegen las reglas).
- iPhone: la PWA se instala desde Safari ("Agregar a pantalla de inicio"); una app iOS requiere Mac/cuenta de Apple Developer, lo vemos después.

## E. Pendientes conocidos
- Cualquiera con el enlace puede mandar solicitudes pendientes (el salón decide cuáles confirmar). Si hay abuso, se puede añadir App Check / límite.
- Los avisos al cliente por WhatsApp son manuales.
- El nombre, logotipo y colores definitivos se cambian en `marca.js` e iconos.

## Archivos
`index.html`/`app.js` salón · `cliente.html`/`cliente.js` cliente · `db.js` base de datos y reglas de cupo · `util.js` utilidades · `marca.js` nombre/colores/URL · `reglas-firebase.json` reglas · `sw.js`, `manifest.webmanifest` PWA · `package.json`, `capacitor.config.json`, `.github/` APK · `icono-*.png` iconos para la APK.
