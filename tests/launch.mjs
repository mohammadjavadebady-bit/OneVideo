import { chromium } from 'playwright'
import { resolve } from 'node:path'

export async function launch() {
  const context = await chromium.launchPersistentContext('', {
    channel: process.env.CHROME_CHANNEL || 'chrome',
    headless: true,
    ignoreDefaultArgs: ['--disable-extensions'],
    args: ['--enable-unsafe-extension-debugging'],
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: Number(process.env.RENDER_SCALE || 1)
  })
  try {
    const session = await context.browser().newBrowserCDPSession()
    const { id } = await session.send('Extensions.loadUnpacked', {
      path: resolve(process.env.ONEVIDEO_PATH || 'extension')
    })
    const errors = []
    const watch = (p) => {
      p.on('pageerror', (e) => errors.push(String(e)))
      p.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text() + ' ' + m.location().url)
      })
    }
    context.on('page', watch)
    const popup = await context.newPage()
    await popup.goto('chrome-extension://' + id + '/popup.html')
    await popup.waitForSelector('#title:not(:empty)')
    await popup.evaluate(() => document.fonts.ready)
    return { context, popup, errors, id }
  } catch (e) {
    await context.close()
    throw e
  }
}
