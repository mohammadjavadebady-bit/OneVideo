import sharp from 'sharp'
import fs from 'node:fs/promises'

const atlasPath = process.argv[2]
if (atlasPath) {
  const out = 'extension/icons/'
  const names = [
    'mark',
    'recommendations',
    'shorts',
    'comments',
    'chat',
    'autoplay',
    'ads',
    'search',
    'focus'
  ]
  for (const [i, name] of names.entries()) {
    const pixels = await sharp(atlasPath)
      .extract({ left: 418 * (i % 3), top: 418 * Math.floor(i / 3), width: 418, height: 418 })
      .raw()
      .toBuffer()
    // Remove near-transparent speckling before downsampling the original artwork.
    for (let j = 3; j < pixels.length; j += 4) if (pixels[j] < 110) pixels[j] = 0
    const tile = sharp(pixels, { raw: { width: 418, height: 418, channels: 4 } }).trim({
      threshold: 30
    })
    const glyph = await tile.png().toBuffer()
    if (name === 'mark') {
      for (const width of [16, 32, 48, 128]) {
        const edge = width === 128 ? 16 : width / 8
        const size = width - edge * 2
        const mark = await sharp(glyph).resize(size, size, { fit: 'fill' }).png().toBuffer()
        const square = Buffer.from(
          '<svg width="' +
            width +
            '" height="' +
            width +
            '"><rect width="100%" height="100%" rx="' +
            width * 0.205 +
            '" fill="#0E1A2B"/></svg>'
        )
        await sharp(square)
          .composite([{ input: mark }])
          .png()
          .toFile(out + width + '.png')
      }
    }
    const size = name === 'mark' ? 144 : 72
    await sharp(glyph)
      .resize(size, size, { fit: 'contain', background: '#0000' })
      .png()
      .toFile(out + name + '.png')
  }
}

// A layered alpine panorama shared by the popup and the home page.
let seed = 4202
function rand() {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
}
let art = `<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="480" viewBox="0 0 720 240">
<defs>
<radialGradient id="sky" cx=".67" cy=".78" r=".65" gradientTransform="translate(0 -.45) scale(1 1.6)">
<stop stop-color="#ffbb61"/><stop offset=".19" stop-color="#bd7b4e"/><stop offset=".43" stop-color="#574558"/><stop offset=".72" stop-color="#223651"/><stop offset="1" stop-color="#14263E"/>
</radialGradient>
</defs><rect width="720" height="240" fill="url(#sky)"/>`
for (let i = 0; i < 138; i++)
  art +=
    '<circle fill="#ffedc5" opacity="' +
    rand() * 0.8 +
    '" cx="' +
    rand() * 720 +
    '" cy="' +
    rand() * 154 +
    '" r="' +
    (0.3 + rand() * 0.9) +
    '"/>'
art += '<circle cx="482" cy="158" r="38" fill="#ffdc8d"/>'
for (const [color, ridge] of [
  ['#916057', [136, 158, 140, 166, 141, 158, 160, 177, 171, 153, 129, 126, 108]],
  ['#624c58', [102, 125, 112, 133, 150, 130, 166, 171, 189, 166, 151, 115, 134]],
  ['#383a50', [86, 120, 128, 157, 136, 153, 177, 195, 201, 175, 126, 112, 83]],
  ['#1e2b42', [140, 147, 165, 145, 168, 180, 199, 207, 216, 190, 160, 152, 105]],
  ['#0e1a2b', [126, 153, 164, 173, 192, 199, 215, 226, 216, 204, 187, 151, 141]]
]) {
  let d = 'M0 240'
  for (let i = 0; i < 720; i++) {
    const k = Math.floor(i / 60),
      y = ridge[k] + ((ridge[k + 1] - ridge[k]) * (i % 60)) / 60
    d +=
      ' L' +
      i +
      ' ' +
      (y + Math.sin(i / 3) * 1 + Math.sin(i / 7) * 2 + Math.sin(i / 15) * 3 + rand() * 3).toFixed(1)
  }
  art += '<path d="' + d + ' L720 240Z" fill="' + color + '"/>'
}
await sharp(Buffer.from(art + '</svg>'))
  .webp({ quality: 94 })
  .toFile('extension/horizon.webp')
