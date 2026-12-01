// Regenerates the favicon + PWA icons + social image from the SVGs in /branding.
// Usage (from client/):  npm run icons
import sharp from 'sharp'
import fs from 'node:fs'

const read = (f) => fs.readFileSync(new URL(f, import.meta.url))
const MARK = read('./logo-mark.svg') // rounded tile, transparent corners
const SQUARE = read('./logo-square.svg') // full-bleed, for iOS
const MASKABLE = read('./logo-maskable.svg') // full-bleed, art inside safe zone
const FAVICON = read('./favicon.svg') // simplified mark for tiny sizes
const out = (p) => new URL(`../public/${p}`, import.meta.url).pathname

const png = (svg, size, file) =>
  sharp(svg, { density: 600 }).resize(size, size).png().toFile(out(file))

fs.mkdirSync(out('icons'), { recursive: true })
await png(MARK, 192, 'icons/icon-192.png')
await png(MARK, 512, 'icons/icon-512.png')
await png(MASKABLE, 192, 'icons/maskable-192.png')
await png(MASKABLE, 512, 'icons/maskable-512.png')
await png(SQUARE, 180, 'icons/apple-touch-icon.png')
await png(MARK, 96, 'icons/badge-96.png')
await png(FAVICON, 32, 'favicon-32.png')
await png(FAVICON, 64, 'favicon-64.png')
fs.copyFileSync(new URL('./favicon.svg', import.meta.url), out('favicon.svg'))
fs.copyFileSync(new URL('./logo-mark.svg', import.meta.url), out('logo-mark.svg'))

// Monochrome badge for Android's status bar (white heart on transparent)
const badge = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <path d="M32 52 C18 43 10 35.5 10 26.5 C10 19.6 15.2 14.5 21.6 14.5 C26.4 14.5 29.9 17.3 32 21.4 C34.1 17.3 37.6 14.5 42.4 14.5 C48.8 14.5 54 19.6 54 26.5 C54 35.5 46 43 32 52 Z" fill="#fff"/>
</svg>`)
await png(badge, 96, 'icons/badge-mono-96.png')

// Social share card 1200x630
const mark = await sharp(MARK, { density: 600 }).resize(260, 260).png().toBuffer()
const card = Buffer.from(`<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
  <defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#F3F9F8"/><stop offset="1" stop-color="#DDF3F0"/></linearGradient></defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <circle cx="1080" cy="80" r="220" fill="#13A89E" fill-opacity=".08"/>
  <circle cx="1140" cy="600" r="160" fill="#FFC24B" fill-opacity=".12"/>
  <text x="420" y="290" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="92" font-weight="800" fill="#0B2545">Health<tspan fill="#13A89E">Verse</tspan></text>
  <text x="424" y="358" font-family="Arial, sans-serif" font-size="36" fill="#38506B">Your caring, proactive AI health coach</text>
  <text x="424" y="418" font-family="Arial, sans-serif" font-size="27" fill="#13A89E">Snap meals · Daily check-ins · Lab trends · Reminders</text>
</svg>`)
await sharp(card).composite([{ input: mark, left: 120, top: 185 }]).png().toFile(out('og.png'))
console.log('HealthVerse icons generated in public/')
