# Mi Música — reproductor offline para iPhone

App web (PWA) para subir tus MP3, guardarlos en el teléfono y escucharlos sin internet,
con la pantalla bloqueada o mientras usas otras apps. No necesita Claude ni ningún servidor propio.

## 1. Publicarla gratis (una sola vez)

El iPhone necesita abrirla desde una dirección `https://`. Elige una opción:

**GitHub Pages (recomendada, gratis y permanente)**
1. Entra a github.com → **New repository** → nombre `musica` → **Public** → Create.
2. **Add file → Upload files** y arrastra TODOS los archivos de esta carpeta (no la carpeta, su contenido). Commit.
3. **Settings → Pages** → Source: *Deploy from a branch* → Branch `main` / `(root)` → Save.
4. En 1–2 minutos queda en `https://TU-USUARIO.github.io/musica/`.

**Netlify (arrastrar y soltar)**
1. Entra a app.netlify.com/drop (crea cuenta gratis).
2. Arrastra esta carpeta completa. Te da un enlace `https://….netlify.app`.

> Tu música NO se sube a ningún lado: solo el código de la app. Las canciones viven en tu teléfono.

## 2. Instalarla en el iPhone

1. Abre el enlace en **Safari**.
2. (Opcional) Ve a **Ajustes** dentro de la app y cambia el **nombre**, el **ícono** y el color.
3. Toca **Compartir** (cuadro con flecha) → **Agregar a pantalla de inicio** → Agregar.
4. Abre la app desde el ícono nuevo y **ahí** sube tu música con **Subir** (desde Archivos / iCloud Drive).

## Cosas importantes de iOS

- La app instalada tiene su propio almacenamiento, separado de Safari. Sube la música desde el ícono, no desde Safari.
- Si borras el ícono de la pantalla de inicio, se borra la música que tenía.
- Para cambiar el nombre o ícono de una app ya instalada: cámbialos en Ajustes, borra el ícono viejo y vuelve a agregarla (y vuelve a subir la música). iOS no deja cambiar el ícono de una web app ya instalada.
- Controles en la pantalla de bloqueo y Centro de control: play/pausa, siguiente, anterior y barra de tiempo.

## Tu logo

La app usa el archivo **logo.png** de esta carpeta como ícono y logo (cuadrado, idealmente 512×512 o más).
Para cambiarlo: reemplaza `logo.png` por tu imagen (mismo nombre) y vuelve a publicar la carpeta.
La app lo toma sola la próxima vez que la abras con internet. En el iPhone, el ícono de la pantalla de
inicio solo cambia si borras y vuelves a agregar la app (límite de iOS).

## Actualizar tu música

Toca **Actualizar** y elige la carpeta con todas tus canciones. Solo se añaden las nuevas; las que ya tienes
no se duplican. Si la carpeta tiene subcarpetas (ej. `Musica/Reggaeton`), las canciones nuevas entran a una
carpeta de la app con ese nombre. Las canciones se ordenan A–Z; con **Seleccionar** puedes moverlas a carpetas.

## Funciones

Biblioteca A–Z con búsqueda · Carpetas · Botón Actualizar · Playlists · Cola ("a continuación") · Aleatorio y repetir (todo / una) ·
Temporizador para dormir · Lee título, artista y portada del MP3 · Editar título/artista/portada ·
Funciona sin internet · Nombre, ícono y color personalizables.

## Archivos

`index.html`, `styles.css`, `app.js` (la app), `sw.js` (modo sin internet), `manifest.webmanifest` y `logo.png` (tu logo).
