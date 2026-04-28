/**
 * Genera public/releases/<petId>.zip con manifest + assets en la raíz del ZIP.
 * Ejecutar: node scripts/package-pet-zips.js
 */
const fs = require('fs')
const path = require('path')
const AdmZip = require('adm-zip')

const root = path.join(__dirname, '..')
const petsDir = path.join(root, 'public', 'pets')
const outDir = path.join(root, 'public', 'releases')

fs.mkdirSync(outDir, { recursive: true })

const petIds = fs
  .readdirSync(petsDir, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)

for (const id of petIds) {
  const dir = path.join(petsDir, id)
  const manifestPath = path.join(dir, 'manifest.json')
  if (!fs.existsSync(manifestPath)) {
    console.warn('Saltando', id, '(sin manifest.json)')
    continue
  }
  const zip = new AdmZip()
  const files = fs.readdirSync(dir)
  for (const name of files) {
    const fp = path.join(dir, name)
    if (fs.statSync(fp).isFile()) {
      zip.addLocalFile(fp, '')
    }
  }
  const out = path.join(outDir, `${id}.zip`)
  zip.writeZip(out)
  const stat = fs.statSync(out)
  console.log('Escrito', path.relative(root, out), `(${(stat.size / 1024 / 1024).toFixed(2)} MB)`)
}

console.log('Listo.')
