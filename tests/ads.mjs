import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

export async function testAds({ context, popup, click }) {
  const limit = popup.locator('#reloadLimit')
  assert.equal(await limit.inputValue(), '3')
  assert.equal(await limit.locator('option').count(), 11)
  const setLimit = async (n) => {
    await limit.selectOption(String(n))
    await popup.waitForFunction(
      (n) => chrome.storage.sync.get('reloadLimit').then((s) => s.reloadLimit === n),
      n
    )
  }
  const rules = async (enabled) =>
    popup.waitForFunction(
      async (value) =>
        (await chrome.declarativeNetRequest.getEnabledRulesets()).includes('ads') === value,
      enabled
    )
  const matches = (url, initiator = 'https://www.youtube.com') =>
    popup.evaluate(
      async (request) =>
        (await chrome.declarativeNetRequest.testMatchOutcome(request)).matchedRules.length,
      { url, initiator, type: 'xmlhttprequest' }
    )
  await rules(true)
  const ad = 'https://googleads.g.doubleclick.net/pagead/ads'
  assert.equal(await matches(ad), 1)
  assert.equal(await matches(ad, 'https://example.com'), 0)
  assert.equal(await matches('https://www.youtube.com/youtubei/v1/player?key=test'), 0)
  assert.equal(await matches('https://r1.googlevideo.com/videoplayback?test'), 0)
  await click('ads')
  await rules(false)
  assert.equal(await matches(ad), 0)
  await click('ads')
  await rules(true)
  await click('focus')
  await rules(false)
  await click('focus')
  await rules(true)
  console.log('PASS  Chrome ad rules, site isolation, media exclusions, live rule changes')

  await setLimit(10)
  await popup.reload()
  await popup.waitForFunction(() => document.querySelector('#reloadLimit').value === '10')
  await setLimit(0)
  const page = await context.newPage()
  page.setDefaultTimeout(8000)
  let loads = 0
  const clip = readFileSync('tests/resume.webm').toString('base64')
  await page.route('https://www.youtube.com/watch?**', (r) => {
    loads++
    return r.fulfill({
      contentType: 'text/html',
      body:
        '<!doctype html><div id="movie_player"><video controls muted preload="auto" src="data:video/webm;base64,' +
        clip +
        '"></video><button class="ytp-ad-skip-button" disabled>Skip</button><div class="ytp-ad-overlay-container">Banner</div></div>'
    })
  })
  const start = () =>
    page.evaluate(() => {
      const v = document.querySelector('video')
      v.muted = false
      document.querySelector('#movie_player').classList.add('ad-showing')
    })
  const quiet = () =>
    page.waitForFunction(() => {
      const video = document.querySelector('video')
      return video.muted && getComputedStyle(video).opacity === '0'
    })
  await page.goto('https://www.youtube.com/watch?v=ads')
  await page.waitForSelector('html[data-ov-ads]')
  const report = () => popup.evaluate(async () => {
    const [tab] = await chrome.tabs.query({active:true, currentWindow:true})
    return chrome.tabs.sendMessage(tab.id, {type:'ov-status'}, {frameId:0})
  })
  await page.bringToFront()
  assert.equal((await report()).player, true)
  assert.equal(await page.locator('.ytp-ad-overlay-container').isVisible(), false)
  await start()
  await quiet()
  await page.waitForTimeout(1700)
  assert.equal(loads, 1)
  await click('ads')
  await page.waitForFunction(() => !document.querySelector('video').muted)
  await click('ads')
  await quiet()
  await page.evaluate(() => {
    const button = document.querySelector('button')
    button.onclick = () => document.querySelector('#movie_player').classList.remove('ad-showing')
    button.disabled = false
  })
  await page.waitForFunction(() => !document.querySelector('video').muted)
  assert.equal(await page.locator('video').evaluate((v) => getComputedStyle(v).opacity), '1')
  await page.evaluate(() => {
    document.querySelector('button').disabled = true
  })
  console.log('PASS  0 and 10 persisted, overlay hidden, skip and mute restored')
  const cap = process.env.FULL_RELOAD_TEST ? 10 : 2
  await setLimit(cap)
  await page.evaluate(() => {
    const player = document.querySelector('#movie_player')
    player.insertAdjacentHTML('beforeend',
      '<div class="ytp-chrome-bottom"><span hidden>Sponsored · 1 of 2</span></div>' +
      '<div class="ytp-caption-window-container">Sponsored · 1 of 2</div>')
  })
  await page.waitForTimeout(1450)
  assert.equal(loads, 1)
  assert.equal(await page.locator('#movie_player[data-ov-break]').count(), 0)
  for (let i = 0; i < cap; i++) {
    if (i === 0) {
      await page.evaluate(async () => {
        const video = document.querySelector('video')
        video.currentTime = 3
        await new Promise((resolve) => {
          video.onseeked = resolve
        })
        video.dispatchEvent(new Event('timeupdate'))
      })
    }
    const loaded = page.waitForEvent('load')
    if (i === 0) {
      await page.evaluate(() => {
        document.querySelector('.ytp-chrome-bottom span').hidden = false
      })
      await quiet()
      assert.equal((await report()).detected, true)
    } else await start()
    await loaded
    await page.waitForSelector('html[data-ov-ads]')
    await page.evaluate(() => document.querySelector('video').play())
    await page.waitForFunction(() => document.querySelector('video').currentTime >= 2.95, null, {
      timeout: 1800
    })
    await page.evaluate(() => document.querySelector('video').pause())
  }
  await start()
  await quiet()
  await page.waitForTimeout(1900 + 450 * cap)
  assert.equal(loads, cap + 1)
  assert.equal((await report()).count, cap)
  await page.evaluate(() => {
    history.pushState({}, '', '/watch?v=next')
    document.dispatchEvent(new Event('yt-navigate-finish'))
  })
  await page.waitForEvent('load')
  assert.equal(loads, cap + 2)
  await page.close()
  console.log('PASS  resume, reload cap of', cap, 'and fresh budget on SPA navigation')
}
