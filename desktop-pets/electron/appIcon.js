const fs = require('fs')
const path = require('path')

const PUBLIC_NAMES = [
  'app-icon.png',
  'icon.png',
  'Icon.png',
  'logo.png',
  'tray.png',
]

function publicDir(rootDir) {
  return path.join(rootDir, 'public')
}

function resolvePngIcon(rootDir) {
  const pub = publicDir(rootDir)
  for (const name of PUBLIC_NAMES) {
    const p = path.join(pub, name)
    if (fs.existsSync(p) && fs.statSync(p).size > 32) return p
  }
  return null
}

function resolveIcoPath(rootDir) {
  const pub = publicDir(rootDir)
  for (const name of ['Icon.ico', 'icon.ico', 'app.ico']) {
    const p = path.join(pub, name)
    if (fs.existsSync(p) && isValidIcoFile(p)) return p
  }
  return null
}

function isValidIcoFile(filePath) {
  try {
    const b = fs.readFileSync(filePath)
    if (b.length < 22) return false
    // ICONDIR: reserved 0, type 1 (icon)
    return b[0] === 0 && b[1] === 0 && b[2] === 1 && b[3] === 0
  } catch {
    return false
  }
}

module.exports = {
  resolvePngIcon,
  resolveIcoPath,
  isValidIcoFile,
  publicDir,
}
