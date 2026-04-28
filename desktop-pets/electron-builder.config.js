const fs = require('fs')
const path = require('path')
const { isValidIcoFile } = require('./electron/appIcon')

const root = __dirname

function firstValidWinIcoRel() {
  for (const rel of ['public/icon.ico', 'public/Icon.ico', 'public/app.ico']) {
    const p = path.join(root, rel)
    if (fs.existsSync(p) && isValidIcoFile(p)) return rel
  }
  return null
}

function firstExisting(relPaths) {
  for (const rel of relPaths) {
    const p = path.join(root, rel)
    if (fs.existsSync(p)) return rel
  }
  return null
}

const winIconRel =
  firstValidWinIcoRel() ||
  firstExisting([
    'public/app-icon.png',
    'public/icon.png',
    'public/Icon.png',
    'public/logo.png',
  ])
const macIconRel = firstExisting([
  'public/icon.icns',
  'public/Icon.icns',
  'public/icon.png',
  'public/Icon.png',
])

module.exports = {
  appId: 'com.tuusuario.desktop-pets',
  productName: 'Pet Clicker',
  // Sin VS Build Tools, evita node-gyp al empaquetar. Si uiohook falla: npm run rebuild:natives
  // y toolchain C++; luego puedes quitar npmRebuild o poner true para rebuild en dist.
  npmRebuild: false,
  directories: { output: 'dist-app' },
  files: [
    'dist/**',
    'electron/**',
    'public/**',
    'pet-window/**',
    'package.json',
  ],
  asarUnpack: ['public/releases/**'],
  extraResources: [
    { from: 'node_modules/uiohook-napi', to: 'uiohook-napi' },
  ],
  win: {
    target: [{ target: 'nsis', arch: ['x64'] }],
    ...(winIconRel ? { icon: winIconRel } : {}),
    requestedExecutionLevel: 'asInvoker',
    // Evita descargar winCodeSign (7z con symlinks que fallan sin modo desarrollador / admin).
    signAndEditExecutable: false,
  },
  mac: {
    target: ['dmg'],
    ...(macIconRel ? { icon: macIconRel } : {}),
    category: 'public.app-category.entertainment',
    entitlements: 'build/entitlements.mac.plist',
    entitlementsInherit: 'build/entitlements.mac.plist',
  },
  nsis: { oneClick: false, allowToChangeInstallationDirectory: true },
}
