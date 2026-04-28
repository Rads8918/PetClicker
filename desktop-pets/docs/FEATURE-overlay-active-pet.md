# Feature: sincronizar overlay con `activePet` y mascotas en `userData`

## Objetivo

La ventana `pet-window` debe mostrar la mascota seleccionada en el panel (`activePet` en `electron-store`) y cargar assets desde:

1. **`public/pets/<id>/`** cuando la mascota va embebida en la app, o  
2. **`app.getPath('userData')/pets/<id>/`** cuando el usuario la instaló con el modal (ZIP extraído).

## Estado actual

- `pet-window/index.html` usa rutas fijas a `../public/pets/gecko/`.
- El panel ya persiste `activePet` y `installedPets`.
- `pet:download` extrae correctamente en `userData/pets/<id>/` con `manifest.json` + PNG en la raíz.

## Trabajo propuesto

### Proceso principal

- Al cambiar `activePet` (IPC desde el renderer o lectura tras `store:set`), enviar a la ventana mascota algo como `pet:set-source` con payload:
  - `petId`
  - `basePath`: ruta `file://` o lista de candidatos: primero `userData/pets/<id>`, si no existe manifest, fallback `app.getAppPath()/public/pets/<id>` (empaquetado: ruta dentro de asar o `Resources`).

### Preload `petPreload.js`

- Exponer `onPetSource(cb)` para recibir el payload anterior.

### Renderer `pet-window/index.html`

- Sustituir URLs fijas por las recibidas por IPC.
- Al cambiar fuente: volver a `fetch(manifest.json)`, cargar imágenes, reiniciar animación.
- Respetar `desktop:config` para tamaño del canvas (ya existente).

### IPC desde el panel

- Tras `setActivePet` / al hidratar, el renderer envía `ipcRenderer.send('pet:active-changed', id)` o el main hace `store.onDidChange('activePet')` (si se usa API de electron-store) para reaccionar sin depender solo del renderer.

### Casos borde

- Mascota no instalada en `userData` y ausente en `public`: mostrar placeholder o toast en panel.
- Rutas `file://` en Windows (barra invertida / triple slash).

## Criterios de aceptación

- Cambiar mascota en el panel actualiza el sprite del overlay sin reiniciar la app.
- Mascota solo en `userData` (tras descarga) se ve en el overlay.
- Comportamiento coherente en dev (`electron .` + Vite) y en build NSIS/DMG.

## Etiquetas sugeridas (GitHub)

`enhancement`, `electron`, `pet-window`

---

_Para abrir un issue en GitHub: copia el título y las secciones anteriores en un nuevo issue del repositorio._
