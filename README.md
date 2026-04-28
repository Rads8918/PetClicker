# PetClicker / Desktop Pets

Overlay de “mascotas” para escritorio (Electron + Vite + React) con tracking global de inputs (via `uiohook-napi`).

El proyecto principal vive en `desktop-pets/`.

## Requisitos

- Node.js + npm (recomendado: Node 18+)
- Windows/macOS/Linux (en Windows se recomienda usar PowerShell)

## Instalación

```bash
cd desktop-pets
npm install
```

## Desarrollo

Inicia Vite y Electron en paralelo:

```bash
cd desktop-pets
npm run dev
```

## Build / Distribución

Build del frontend:

```bash
cd desktop-pets
npm run build
```

Generar instalable/paquete (Electron Builder):

```bash
cd desktop-pets
npm run dist
```

Windows:

```bash
cd desktop-pets
npm run dist:win
```

macOS:

```bash
cd desktop-pets
npm run dist:mac
```

## Mascotas incluidas

El registro de mascotas está en `desktop-pets/public/registry.json` (ej: Gecko, Capibara, Tortuga, Gato).

## Scripts útiles

- `npm run pets:zip`: empaqueta mascotas (zips) desde `desktop-pets/scripts/package-pet-zips.js`.
- `npm run rebuild:natives`: recompila módulos nativos (útil si `uiohook-napi` falla).

