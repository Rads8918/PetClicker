# Mascotas: ZIPs, registro e iconos

## Registro embebido (recomendado en dev y en el .exe/.dmg)

- Catálogo: `public/registry.json` con entradas `downloadUrl: "bundled:<id>"`.
- Paquetes: `public/releases/<id>.zip` (generar con `npm run pets:zip`).
- La app lee el registro por IPC (`registry:get`); no hace falta GitHub para probar descargas.
- Los ZIP se desempaquetan fuera del asar (`asarUnpack: public/releases/**`) para que `bundled:` funcione en builds.

## Registro remoto (GitHub)

- Sube `public/releases/*.zip` como assets de un **Release** (o hosting con URL directa).
- Ajusta la raíz `registry.json` del repo (o `VITE_REGISTRY_URL`) con `downloadUrl` HTTPS reales.
- Sustituye `TU_USUARIO` en las URLs.

## Iconos del instalador

- Windows: `public/icon.ico` o `public/Icon.ico`.
- macOS: `public/icon.icns` / `Icon.icns`, o `icon.png` / `Icon.png` como respaldo.
- `electron-builder.config.js` detecta la primera ruta que exista.

## Comandos

```bash
npm run pets:zip   # genera public/releases/*.zip
npm run build
npm run dist:win   # Windows (requiere herramientas de build si rebuild falla)
npm run dist:mac   # solo en macOS
```
