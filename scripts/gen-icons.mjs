// Generates the PWA PNG icons (normal + discreet) with no image dependencies.
// Run: npm run gen:icons   (output is committed, so you only need this if you change the look)
import { deflateSync } from 'node:zlib'
import { writeFileSync, mkdirSync } from 'node:fs'

const OUT = new URL('../public/icons/', import.meta.url)
mkdirSync(OUT, { recursive: true })

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc32 = (buf) => {
  let c = 0xffffffff
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type), data])
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td))
  return Buffer.concat([len, td, crc])
}
const png = (size, pixel) => {
  const raw = Buffer.alloc((size * 4 + 1) * size)
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = pixel(x / size, y / size)
      const o = y * (size * 4 + 1) + 1 + x * 4
      raw[o] = r; raw[o + 1] = g; raw[o + 2] = b; raw[o + 3] = a
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ])
}
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)
const smooth = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t) }
const over = (dst, src, a) => mix(dst, src, a)

const BG = [11, 16, 22], TEAL = [45, 212, 191], VIOLET = [139, 92, 246]
const orb = (scale) => (u, v) => {
  const dx = u - 0.5, dy = v - 0.5, d = Math.hypot(dx, dy)
  const R = 0.30 * scale, px = 1 / 512
  let c = BG
  c = over(c, mix(TEAL, VIOLET, 0.5), 0.35 * Math.exp(-((d - R) ** 2) / (2 * (0.07 * scale) ** 2)) * (d > R ? 1 : 0))
  const grad = mix(TEAL, VIOLET, Math.min(1, Math.max(0, (u + v) / 2 - 0.2) / 0.6))
  const inner = 1 - smooth(R - px * 2, R + px * 2, d)
  const shade = 0.75 + 0.25 * (1 - d / R)
  c = over(c, grad.map((x) => x * shade), inner)
  const ring = 1 - smooth(0.012 * scale, 0.02 * scale, Math.abs(d - R * 0.55))
  c = over(c, [255, 255, 255], ring * 0.35 * inner)
  return [...c.map(Math.round), 255]
}
const DISCREET_BG = [236, 234, 229], DISCREET_FG = [120, 128, 140]
const discreet = (scale) => (u, v) => {
  const d = Math.hypot(u - 0.5, v - 0.5), R = 0.26 * scale, px = 1 / 512
  const a = 1 - smooth(R - px * 2, R + px * 2, d)
  return [...over(DISCREET_BG, DISCREET_FG, a * 0.9).map(Math.round), 255]
}

const files = [
  ['icon-192.png', 192, orb(1)], ['icon-512.png', 512, orb(1)], ['icon-maskable-512.png', 512, orb(0.8)],
  ['apple-touch-icon.png', 180, orb(0.9)],
  ['discreet-192.png', 192, discreet(1)], ['discreet-512.png', 512, discreet(1)],
  ['discreet-maskable-512.png', 512, discreet(0.8)], ['discreet-apple-touch-icon.png', 180, discreet(0.9)],
]
for (const [name, size, fn] of files) writeFileSync(new URL(name, OUT), png(size, fn))
console.log(`Wrote ${files.length} icons to public/icons/`)
