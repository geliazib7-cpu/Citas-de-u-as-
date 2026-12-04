# Agenda de Uñas — versión 0.03

Agendador de citas para un salón de uñas (dueño/a + manicuristas + clientes).
Es una **PWA**: se sube a Netlify y se instala en el celular desde el navegador.

## Qué incluye (desde la v0.01)

**Dueño/a del salón** (`index.html`)
- Primera vez: registra nombre, dirección y teléfono del salón y crea su cuenta (usuario + PIN).
- **Agenda** por día y lista de citas **por confirmar**; asigna cada cita a una manicurista, confirma, completa, reprograma o cancela.
- **Nueva cita** hecha por el salón (con foto opcional).
- **QR / enlace por cliente**: escribes el nombre del cliente, se genera el QR y el enlace; se manda por WhatsApp, se comparte o se descarga el QR. También hay un **QR general** del salón.
- **Catálogo**: servicios con nombre, precio, duración, descripción y foto (opcional).
- **Equipo**: da de alta a las manicuristas (usuario + PIN), las activa o desactiva.
- **Salón**: datos, horario de atención y días de servicio.

**Manicuristas** (`index.html`, con su usuario y PIN)
- Ven sus citas y las que están sin asignar, ven la foto de referencia, toman/confirman/completan citas.
- No pueden tener dos citas a la misma hora.

**Cliente** (`cliente.html`, sin cuenta)
- Abre el QR/enlace y ve su nombre. Elige servicios del catálogo, **sube una foto de referencia (obligatoria)**, elige fecha y hora libre y pide su cita.
- Ve el estado de su cita (por confirmar / confirmada) cuando vuelve a abrir el enlace.
- Después de pedir la cita puede avisar al salón por WhatsApp.

**Horarios:** citas cada 30 min. Se pueden atender tantas citas al mismo tiempo como manicuristas activas haya (con 6 manicuristas, 6 a la vez). Si un horario se llena, ya no aparece.

---

## Puesta en marcha (desde el celular)

### 1. Crear el proyecto NUEVO de Firebase
1. Entra a <https://console.firebase.google.com> → **Agregar proyecto** (ponle otro nombre que el de DogMy; puedes desactivar Google Analytics).
2. Menú **Compilación → Realtime Database → Crear base de datos**. Elige la ubicación y **modo de prueba** (las reglas las cambiamos en el paso 4).
3. **Configuración del proyecto (⚙️) → Tus apps → Web (`</>`)** → registra la app (cualquier nombre). Firebase te muestra un bloque `firebaseConfig`.

### 2. Pegar los datos en `firebase-config.js`
Abre `firebase-config.js` y reemplaza `PEGA_AQUI` con los valores de `firebaseConfig`
(`apiKey`, `authDomain`, `databaseURL`, `projectId`, `appId`).
La `databaseURL` se ve como `https://TU-PROYECTO-default-rtdb.firebaseio.com`
(si no aparece, cópiala de la pantalla de Realtime Database).

### 3. Subir a Netlify
Comprime todos los archivos en un `.zip` (los archivos deben quedar en la raíz del zip, no dentro de otra carpeta) y súbelo en Netlify (**Deploy manually / Drop**), como con DogMy.
- App del salón: `https://TU-SITIO.netlify.app/`
- Enlace de clientes: `https://TU-SITIO.netlify.app/cliente.html`

### 4. Reglas de la base de datos
En Firebase → Realtime Database → pestaña **Reglas**, pega esto y pulsa **Publicar**:

```json
{
  "rules": {
    ".read": true,
    ".write": true,
    "citas": { ".indexOn": ["fecha", "estado"] }
  }
}
```

> **Importante:** estas reglas son abiertas, para poder probar rápido (igual que en las primeras versiones de DogMy). Los PIN se guardan cifrados (SHA-256), pero cualquiera que conozca la dirección de la base de datos podría leer o escribir datos. **Antes de usarla con clientes reales** hay que pasar a Firebase Authentication y reglas cerradas; lo dejamos para la siguiente versión.

### 5. Primer uso
Abre la app del salón → te pide los datos del salón y tu cuenta de dueño/a. Luego:
1. **Catálogo** → "Agregar ejemplos para editar" (o crea tus servicios).
2. **Equipo** → agrega a las manicuristas.
3. **QR** → genera el enlace de tu primer cliente.

---

## Archivos
| Archivo | Para qué sirve |
|---|---|
| `index.html`, `app.js` | App del salón (dueño/a y manicuristas) |
| `cliente.html`, `cliente.js` | Página del cliente |
| `db.js` | Base de datos y reglas de citas/horarios |
| `util.js` | Funciones comunes (fechas, fotos, QR…) |
| `marca.js` | **Nombre, colores y logo** (aquí se cambia el diseño) |
| `estilos.css` | Estilos |
| `firebase-config.js` | Conexión con Firebase |
| `qrcode.js` | Generador de QR (MIT, incluido; no necesita internet) |
| `sw.js`, `manifest.webmanifest` | Para instalarla como app (PWA) |
| `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png`, `favicon-32.png` | Iconos de la app |

## Siguientes pasos (ya acordados)
1. Nombre, logotipo y apariencia definitivos (`marca.js` + los archivos `icon-*.png`).
2. Versión APK de Android (Capacitor + GitHub Actions).
3. Después, valorar iPhone (la PWA ya se instala en iPhone desde Safari con "Agregar a pantalla de inicio").

## Cambios de la v0.03
- **Inicio de sesión:** botón de ojo (👁) para ver u ocultar el PIN (también en los demás campos de PIN) y botón **"¿Olvidaste tu PIN? Avisa al dueño por WhatsApp"**, que abre un WhatsApp al teléfono del salón con el mensaje ya escrito (incluye el usuario si ya lo escribiste).
- **Restablecer PIN (dueño/a):** en **Equipo** hay un botón "Restablecer PIN". La manicurista entra con su usuario, deja el PIN vacío, toca Entrar y la app le pide crear uno nuevo. (El botón "Editar / nuevo PIN" sigue existiendo si prefieres ponerle tú el PIN.)
- **Citas canceladas y terminadas:** nueva pestaña **Terminadas** en la agenda (solo dueño/a) con todas las citas canceladas y completadas. Se pueden eliminar una por una o con "Borrar todas". También aparece "Eliminar" en esas citas dentro de la vista **Por día**. Al eliminar se borra también la foto de referencia.
- `firebase-config.js` no cambia: conserva el tuyo.

### Si el dueño/a olvida su propio PIN
Como el mensaje de WhatsApp llega al teléfono del salón, el dueño/a se restablece desde Firebase:
1. Firebase → **Realtime Database** → abre `usuarios` → el registro con `rol: "dueno"`.
2. Borra el campo **`pin`** (pasa el dedo/ratón sobre el campo y toca el ícono de eliminar).
3. En la app escribe tu usuario, deja el PIN vacío y toca **Entrar**: te pide crear un PIN nuevo.

## Cambios de la v0.02
- Todos los archivos quedan en la raíz (sin carpetas), para subirlos fácil a GitHub desde el celular.
- Los iconos ya se encuentran donde la app los busca, y se agregan `manifest.webmanifest` y este `README.md`.

## Pendientes conocidos
- Reglas de Firebase abiertas (ver aviso del paso 4).
- Avisos al cliente por WhatsApp son manuales (se abre el chat con el mensaje listo; no se envían solos).
- Los clientes no pueden cancelar ni mover su cita desde la página; lo hace el salón.
