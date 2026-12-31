import { launch } from './launch.mjs'
import { mkdir } from 'node:fs/promises'
await mkdir('.test', { recursive: true })
const { context, popup, errors, id } = await launch()
try {
  const page = await context.newPage()
  page.setDefaultTimeout(15500)
  await page.goto('https://www.youtube.com/', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(4200)
  console.log('Home', await page.title(), (await page.locator('body').innerText()).slice(0, 180))
  await page.screenshot({ path: '.test/live-home.png' })
  const q = page.locator('#onevideo-home input')
  await q.fill('mountain landscapes')
  await q.press('Enter')
  await page.waitForURL('**/results?**', { waitUntil: 'domcontentloaded' })
  const link = page.locator('ytd-video-renderer a#video-title:not([href*="list="])').first()
  await link.waitFor()
  console.log('Results', await page.locator('ytd-video-renderer').count())
  await page.screenshot({ path: '.test/live-results.png' })
  await link.click()
  await page.waitForURL('**/watch?**', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(5000)
  const info = async () =>
    page.evaluate(() =>
      Object.fromEntries(
        [
          '#related',
          '#movie_player',
          'video',
          '.ytp-autonav-toggle-button',
          '#comments',
          'ytd-watch-next-secondary-results-renderer',
          '.ytp-play-button'
        ].map((s) => [
          s,
          [...document.querySelectorAll(s)].map((e) => [
            e.clientWidth,
            e.clientHeight,
            e.getAttribute('aria-checked')
          ])
        ])
      )
    )
  console.log('Watch', JSON.stringify(await info()))
  await page.screenshot({ path: '.test/live-watch.png' })
  await popup.locator('#focus').click()
  await page.waitForTimeout(500)
  console.log('Paused', JSON.stringify(await info()))
} finally {
  console.log(
    'Extension errors',
    errors.filter((e) => e.includes(id)),
    'Site error count',
    errors.length
  )
  await context.close()
}
