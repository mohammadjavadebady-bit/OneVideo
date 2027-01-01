import { launch } from '../tests/launch.mjs'
import sharp from 'sharp'
import { mkdir } from 'node:fs/promises'
process.env.RENDER_SCALE = '2'
const { popup, context } = await launch()
const dir = 'store/images/'
await mkdir(dir, { recursive: true })
async function save(buf, name, w, h) {
  await sharp(buf)
    .resize(w, h)
    .removeAlpha()
    .png()
    .toFile(dir + name + '.png')
}
try {
  const home = await context.newPage()
  await home.route('https://www.youtube.com/**', (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><style>body{margin:0}ytd-browse{display:block}</style><ytd-browse page-subtype="home"></ytd-browse>'
    })
  )
  await home.setViewportSize({ width: 1280, height: 856 })
  await home.goto('https://www.youtube.com/')
  await home.waitForSelector('#onevideo-home')
  for (const lang of ['en', 'fa']) {
    await popup.locator('button[lang=' + lang + ']').click()
    await popup.mouse.move(0, 0)
    await home.waitForSelector('#onevideo-home[lang=' + lang + ']')
    await home.evaluate(() => document.fonts.ready)
    await popup.evaluate(() => document.fonts.ready)
    await popup.waitForTimeout(250)
    const ui = await popup.locator('body').screenshot()
    await save(ui, 'popup-' + lang, 744, Math.round((await popup.locator('body').boundingBox()).height * 2))
    const page = await home.locator('#onevideo-home').screenshot()
    await save(page, 'search-' + lang, 1280, 800)
    // Present real UI captures together, leaving all text and controls intact.
    const style = await home.addStyleTag({
      content: `
      #onevideo-home{padding-inline-end:490px!important;position:relative}
      #onevideo-home:lang(en){transform:scaleX(-1);padding-left:490px!important;padding-right:24px!important}
      #onevideo-home:lang(en)>*{transform:scaleX(-1)}
      #preview{position:absolute;left:77px;top:64px;width:448px;border-radius:23px;
        box-shadow:0 0 0 1px #ffffff29,0 22px 70px #02091685}
    `
    })
    await home.locator('#onevideo-home').evaluate(
      async (box, url) => {
        const img = new Image()
        img.id = 'preview'
        img.src = url
        await img.decode()
        box.append(img)
      },
      'data:image/png;base64,' + ui.toString('base64')
    )
    const shot = await home.locator('#onevideo-home').screenshot()
    await save(shot, 'overview-' + lang, 1280, 800)
    await home.locator('#preview').evaluate((node) => node.remove())
    await style.evaluate((node) => node.remove())
  }
  await popup.locator('button[lang=en]').click()
  await popup.addStyleTag({
    content: `
    body{width:100%;height:100vh;background:linear-gradient(#0e1a2b,transparent 50%) center bottom/100% 33.33vw no-repeat,
    #0e1a2b url(horizon.webp) center bottom/100% 33.33vw no-repeat;padding:0}
    main,.languages{display:none}
    header{display:flex;justify-content:center;margin:0;padding-top:21vh}
    h1{font-size:9vw;gap:3vw;letter-spacing:-.35vw}
    h1 img{width:12vw;height:12vw}
  `
  })
  for (const [width, height] of [
    [440, 280],
    [1400, 560]
  ]) {
    await popup.setViewportSize({ width, height })
    await save(await popup.screenshot(), 'promo-' + width, width, height)
  }
} finally {
  await context.close()
}
