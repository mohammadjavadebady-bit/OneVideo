import { readFileSync } from 'node:fs'
import {testAds} from './ads.mjs'
import assert from 'node:assert/strict'
import { launch } from './launch.mjs'

const { popup, context, errors } = await launch()
const wait = (p, s, visible = true) =>
  p.locator(s).waitFor({ state: visible ? 'visible' : 'hidden', timeout: 3500 })
const show = (...list) => Promise.all(list.map((s) => wait(page, s)))
const hide = (...list) => Promise.all(list.map((s) => wait(page, s, false)))
const click = async (id) => {
  const switcher = popup.locator('#' + id)
  const old = await switcher.isChecked()
  await switcher.click()
  await popup.waitForFunction(
    ([key, value]) => chrome.storage.sync.get(key).then((d) => d[key] === value),
    [id, !old]
  )
}
const fixture = `<!doctype html><meta charset="utf-8">
<style>body{margin:0}body *:not(script,style,span,button){display:block}</style>
<main><button id="native-search">Search</button>
<ytd-browse page-subtype="home">
  <ytd-two-column-browse-results-renderer id="feed">Home feed</ytd-two-column-browse-results-renderer>
</ytd-browse>
<ytd-rich-item-renderer id="paid"><ytd-ad-slot-renderer>Advert</ytd-ad-slot-renderer>CTA</ytd-rich-item-renderer>
<ytd-rich-item-renderer id="sponsored"><yt-lockup-view-model><h3>Research</h3>
  <span class="yt-content-metadata-view-model__metadata-text">Sponsored · Example</span></yt-lockup-view-model></ytd-rich-item-renderer>
<ytd-video-renderer id="regular"><h3>Sponsored</h3><div id="metadata-line"><span>42 views</span></div></ytd-video-renderer>
<ytd-video-renderer id="ordinary"><a href="/@Ad"><span class="yt-content-metadata-view-model__metadata-text">Ad</span></a></ytd-video-renderer>
<ytd-guide-entry-renderer id="shortmenu"><a href="/shorts/">Shorts</a></ytd-guide-entry-renderer>
<ytd-rich-item-renderer id="short"><a href="/shorts/123">Short</a></ytd-rich-item-renderer>
<ytd-reel-shelf-renderer id="shelf">Shorts</ytd-reel-shelf-renderer>
<ytd-watch-flexy>
 <div id="movie_player">
  <video controls></video>
  <button class="ytp-play-button">Play</button>
  <button id="auto"><span class="ytp-autonav-toggle-button" aria-checked="true">Autoplay</span></button>
  <div class="ytp-ce-video">More</div><div class="ytp-videowall-still">Next</div>
  <button class="ytp-autonav-endscreen-cancel-button">Cancel</button>
 </div>
 <div id="secondary"><div id="related">Related</div><div id="chat">Chat</div>
 <ytd-playlist-panel-renderer>Playlist</ytd-playlist-panel-renderer></div>
 <ytd-comments id="comments">Comments</ytd-comments>
</ytd-watch-flexy>
</main>
<script>
window.clicks=0
document.querySelector('#auto').onclick=()=>{clicks++;document.querySelector('#auto span').setAttribute('aria-checked','false')}
</script>`
const page = await context.newPage()
const root = 'https://www.youtube.com/'
const route = async (path) =>
  page.evaluate((path) => {
    history.pushState({}, '', path)
    document.dispatchEvent(new Event('yt-navigate-finish'))
  }, path)
const respond = (r) => r.fulfill({ contentType: 'text/html', body: fixture })
try {
  await context.route('https://www.youtube.com/**', respond)
  await page.goto(root)
  await show('#onevideo-home', '#native-search', '#ordinary', '#regular')
  await hide('#feed', '#short', '#shortmenu', '#shelf', '#paid', '#sponsored')
  await page.locator('#onevideo-home input').fill('   ')
  await page.locator('#onevideo-home button').click()
  assert.equal(page.url(), root)
  await popup.click('button[lang=fa]')
  await wait(page, '#onevideo-home[dir=rtl]')
  assert.equal(await popup.locator('html').getAttribute('dir'), 'rtl')
  assert.equal(await popup.locator('input:checked').count(), 5)
  assert.ok(await popup.evaluate(() => document.fonts.check('15px Estedad')))
  await popup.reload()
  await wait(popup, 'html[dir=rtl] #title')
  assert.ok(await popup.evaluate(() => document.body.scrollHeight <= 600))
  await page.locator('#onevideo-home input').fill('  کوه & lake  ')
  await page.locator('#onevideo-home input').press('Enter')
  await page.waitForURL('**/results?**')
  assert.equal(new URL(page.url()).searchParams.get('search_query'), 'کوه & lake')
  await hide('#onevideo-home', '#sponsored')
  console.log(
    'PASS  home, search, sync persistence, Persian RTL, Shorts, ad cards, false positives'
  )
  await route('/')
  await show('#onevideo-home')
  await click('recommendations')
  await show('#feed')
  await hide('#sponsored', '#paid', '#onevideo-home')
  await page.evaluate(() => {
    const ad = document.createElement('ytd-rich-item-renderer')
    ad.id = 'lazy'
    ad.innerHTML =
      '<span class="yt-content-metadata-view-model__metadata-text">تبلیغ · نمونه</span>'
    document.body.append(ad)
  })
  await page.waitForSelector('#lazy[data-ov-sponsored]', { state: 'attached', timeout: 2500 })
  await hide('#lazy')
  await page.evaluate(() => {
    document.querySelector('#lazy span').textContent = '30 views'
  })
  await show('#lazy')
  await click('ads')
  await show('#paid', '#sponsored', '#ordinary')
  await click('ads')
  await hide('#paid', '#sponsored')
  await click('shorts')
  await show('#short', '#shortmenu', '#shelf')
  await click('shorts')
  await click('recommendations')
  console.log(
    'PASS  sponsored cards independent of feed, delayed ads, recycled cards, independent toggles'
  )
  await route('/watch?v=one')
  await show(
    '#comments',
    '#chat',
    'ytd-playlist-panel-renderer',
    '.ytp-play-button',
    '.ytp-autonav-endscreen-cancel-button'
  )
  await hide('#onevideo-home', '#related', '.ytp-ce-video', '.ytp-videowall-still')
  assert.equal(await page.evaluate(() => window.clicks), 1)
  await click('comments')
  await click('chat')
  await hide('#chat', '#comments')
  await click('focus')
  await show('#chat', '#comments', '#short', '#paid', '#sponsored', '#related', '.ytp-ce-video')
  await click('focus')
  await hide('#chat', '#comments', '#short', '#paid', '#sponsored', '#related', '.ytp-ce-video')
  await route('/watch?v=two&list=test')
  const enable = () =>
    page.evaluate(() => document.querySelector('#auto span').setAttribute('aria-checked', 'true'))
  await enable()
  await show('ytd-playlist-panel-renderer')
  await page.waitForTimeout(100)
  assert.equal(await page.evaluate(() => window.clicks), 1)
  await route('/watch?v=three')
  assert.equal(await page.evaluate(() => window.clicks), 2)
  await click('autoplay')
  await enable()
  await route('/watch?v=four')
  assert.equal(await page.evaluate(() => window.clicks), 2)
  await click('autoplay')
  await page.waitForFunction(() => window.clicks === 3)
  await route('/watch?v=five')
  await enable()
  await page.waitForFunction(() => window.clicks === 4)
  const clip = readFileSync('tests/clip.webm').toString('base64')
  const ended = () =>
    page.evaluate(async (data) => {
      const video = document.querySelector('video')
      video.muted = true
      video.src = 'data:video/webm;base64,' + data
      window.cancelled = 0
      document.querySelector('.ytp-autonav-endscreen-cancel-button').onclick = () =>
        window.cancelled++
      const finished = new Promise((resolve) => (video.onended = () => resolve(true)))
      await video.play()
      return Promise.race([
        finished,
        new Promise((_, reject) => setTimeout(() => reject(Error('Video did not end')), 4000))
      ])
    }, clip)
  await ended()
  await page.waitForFunction(() => window.cancelled === 1, null, { timeout: 3000 })
  await route('/watch?v=six&list=keep')
  await ended()
  await page.waitForTimeout(80)
  assert.equal(await page.evaluate(() => window.cancelled), 0)
  assert.ok(await page.locator('video').evaluate((v) => v.controls))
  console.log(
    'PASS  SPA, end screen, player controls, autoplay, playlist exception, chat and comments'
  )
  for (const path of ['/feed/subscriptions', '/@channel', '/playlist?list=test', '/shorts/123']) {
    await route(path)
    await hide('#onevideo-home')
    await show(
      '#native-search',
      '#feed',
      '#related',
      'ytd-playlist-panel-renderer',
      '.ytp-play-button'
    )
  }
  const other = await context.newPage()
  await other.goto(root)
  await wait(other, '#onevideo-home')
  await click('focus')
  await show('#paid')
  await wait(other, '#feed')
  await click('focus')
  await wait(other, '#onevideo-home')
  await popup.click('button[lang=en]')
  await wait(other, '#onevideo-home[dir=ltr]')
  await testAds({context,popup,click})
  assert.deepEqual(errors, [])
  console.log('PASS  protected routes, multi-tab updates, zero console errors')
} finally {
  await context.close()
}
