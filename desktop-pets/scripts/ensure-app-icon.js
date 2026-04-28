/**
 * Crea public/app-icon.png (256×256) si no existe, para splash / tray / builder.
 */
const fs = require('fs')
const path = require('path')
const zlib = require('zlib')

function crc32(data) {
  let c = 0xffffffff
  for (let i = 0; i < data.length; i++) {
    c ^= data[i]
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1))
    }
  }
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length, 0)
  const c = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(c), 0)
  return Buffer.concat([len, c, crc])
}

function writePng(outPath, width, height, rgba) {
  const stride = width * 4 + 1
  const raw = Buffer.alloc(height * stride)
  for (let y = 0; y < height; y++) {
    raw[y * stride] = 0
    for (let x = 0; x < width; x++) {
      const i = y * stride + 1 + x * 4
      const [r, g, b, a] = rgba(x, y)
      raw[i] = r
      raw[i + 1] = g
      raw[i + 2] = b
      raw[i + 3] = a
    }
  }
  const idat = zlib.deflateSync(raw)
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  const png = Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ])
  fs.mkdirSync(path.dirname(outPath), { recursive: true })
  fs.writeFileSync(outPath, png)
}

const root = path.join(__dirname, '..')
const out = path.join(root, 'public', 'app-icon.png')
if (fs.existsSync(out)) {
  console.log('app-icon.png ya existe, no se sobrescribe.')
  process.exit(0)
}

const W = 256
const H = 256
writePng(out, W, H, (x, y) => {
  const cx = W / 2
  const cy = H / 2
  const d = Math.hypot(x - cx, y - cy)
  const edge = Math.min(
    Math.abs(x - cx),
    Math.abs(y - cy),
    W / 2 - Math.abs(x - cx),
    H / 2 - Math.abs(y - cy),
  )
  const r = Math.floor(108 + (x / W) * 40)
  const g = Math.floor(99 + (y / H) * 30)
  const b = Math.floor(255 - edge * 3)
  const a = d < 118 ? 255 : Math.max(0, 255 - (d - 118) * 8)
  return [r, g, b, a]
})
console.log('Creado', path.relative(root, out))
