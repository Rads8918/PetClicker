# Problemas frecuentes

## uiohook-napi y compilación nativa (node-gyp)

Si al instalar dependencias, al ejecutar `npm run dev` o al empaquetar ves errores de **node-gyp**, **Visual Studio** faltante o **`uiohook-napi` no carga el addon**:

### Frase para Cursor (Agent)

> **uiohook-napi falla al compilar, arréglalo con electron-rebuild.**

Con eso el asistente debería recompilar el módulo contra la versión de Electron del proyecto y revisar scripts o `electron-builder`.

### Qué hacer en la máquina

1. **Windows:** instala [Build Tools for Visual Studio](https://visualstudio.microsoft.com/visual-cpp-build-tools/) con la carga **“Desarrollo para escritorio con C++”**.
2. **macOS:** `xcode-select --install` (herramientas de línea de comandos).
3. En la carpeta `desktop-pets`:

   ```bash
   npm install
   npm run rebuild:natives
   ```

   Eso ejecuta `electron-rebuild -f -w uiohook-napi` (fuerza recompilar solo ese módulo para la versión de `electron` en `package.json`).

4. Si necesitas que **electron-builder** vuelva a recompilar al hacer `dist:*`, en `electron-builder.config.js` quita o pon en `false` la opción `npmRebuild` según tu caso (ahora está en `false` para evitar node-gyp en PCs sin VS; con VS instalado puedes volver a permitir el rebuild automático).

### Referencia

- Paquete: [`@electron/rebuild`](https://github.com/electron/rebuild)
- Script del proyecto: `npm run rebuild:natives`
