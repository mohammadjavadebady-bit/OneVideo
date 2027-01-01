'use strict'

const playerAds = (() => {
  const state = OneVideo.state
  const enabled = () => state.focus && state.ads
  const skip =
    '.ytp-ad-skip-button, .ytp-ad-skip-button-modern, .ytp-skip-ad-button, .ytp-ad-skip-button-slot button'
  const active = '.ad-showing, .ad-interrupting'
  const indicators = [
    '.ytp-ad-text.ytp-ad-preview-text', '.ytp-ad-simple-ad-badge',
    '.ytp-ad-player-overlay-instream-info', '.ytp-ad-duration-remaining',
    '.ytp-ad-timed-pie-countdown', '.ytp-ad-preview-container',
    '.ytp-ad-visit-advertiser-button', '.ytp-ad-badge',
    '.ytp-ad-player-overlay-layout__ad-info-container', '.ytp-ad-module :is(' + skip + ')'
  ].join(',')
  const sponsor = /^(?:sponsored|advertisement|تبلیغ(?:ات)?|آگهی)(?:\s|[·•]|$)/iu
  const visible = el => !el.closest('[hidden], [aria-hidden="true"]') &&
    el.getClientRects().length > 0 &&
    el.checkVisibility({checkOpacity:true, checkVisibilityCSS:true})

  function inBreak() {
    if (!player?.isConnected) return false
    if (player.matches(active)) return true
    for (const el of player.querySelectorAll(indicators)) {
      if (el.matches(skip) && el.closest('[disabled],[aria-disabled="true"]')) continue
      if ((el.textContent.trim() || el.ariaLabel || el.matches(skip)) && visible(el)) return true
    }
    // Newer player layouts may expose only a sponsor label in the controls.
    // Exclude captions, titles and the surrounding feed.
    for (const el of player.querySelectorAll(
      '.ytp-ad-text, .ytp-ad-info-dialog-button, .ytp-ad-module :is(span,div,button), ' +
      '.ytp-chrome-bottom :is(span,div,button), .ytp-player-content [aria-label], ' +
      '.ytp-ad-player-overlay :is(span,div,button), [aria-label^="Sponsored" i]'
    )) {
      if (el.closest('.ytp-caption-window-container, .ytp-title, .ytp-ce-element')) continue
      const text = el.childElementCount ? '' : el.textContent.trim()
      if ((sponsor.test(text) || sponsor.test(el.ariaLabel || '')) && visible(el)) return true
    }
    return false
  }
  const videoId = () =>
    location.pathname === '/watch' ? new URLSearchParams(location.search).get('v') || '' : ''
  let player,
    id,
    generation = 0,
    ready = false,
    count = 0,
    position = 0,
    resume = 0
  let timer,
    muted,
    began,
    busy = false,
    lastSkip = 0
  const watcher = new MutationObserver(check)

  async function message(payload) {
    try {
      return (await chrome.runtime.sendMessage(payload)) || {}
    } catch {
      return {}
    }
  }

  function restore() {
    clearTimeout(timer)
    began = lastSkip = 0
    player?.removeAttribute('data-ov-break')
    if (muted) {
      if (muted.muted) muted.muted = false
      muted = null
    }
  }

  function playingVideo() {
    return player?.querySelector('video.html5-main-video') || player?.querySelector('video')
  }

  function canRefresh() {
    if (
      !ready ||
      !id ||
      id !== videoId() ||
      count >= state.reloadLimit ||
      document.fullscreenElement ||
      document.pictureInPictureElement ||
      player.matches('.ytp-live, .ytp-fullscreen') ||
      document.querySelector('ytd-watch-flexy[is-live], ytd-watch-flexy[is-live-now]')
    )
      return false
    // A reload would discard a draft or interrupt a search.
    return (
      !document.querySelector('textarea:focus, input:focus, [contenteditable="true"]:focus') &&
      !Array.from(document.querySelectorAll('ytd-commentbox [contenteditable="true"]')).some((e) =>
        e.textContent.trim()
      )
    )
  }

  function check() {
    clearTimeout(timer)
    if (!enabled() || !inBreak()) {
      restore()
      return
    }
    const video = playingVideo()
    if (muted && muted !== video) restore()
    const now = performance.now()
    if (!began) began = now
    const label = state.language === 'fa' ? 'وقفهٔ تبلیغاتی' : 'Ad break'
    if (player.getAttribute('data-ov-break') !== label) player.setAttribute('data-ov-break', label)
    if (video && !video.muted && !muted) {
      muted = video
      video.muted = true
    }
    // Only poll during a confirmed ad break. A skip button can become visible via CSS alone.
    timer = setTimeout(check, 300)
    const button = Array.from(player.querySelectorAll(skip)).find(
      (el) =>
        !el.closest('[disabled], [aria-disabled="true"], [hidden]') &&
        el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) &&
        el.getClientRects().length
    )
    if (button && (!lastSkip || now - lastSkip > 1200)) {
      lastSkip = now
      button.click()
      return
    }
    if (
      busy ||
      !video ||
      video.duration === Infinity ||
      now - began < 1200 + count * 450 ||
      !canRefresh()
    )
      return
    const turn = generation
    busy = true
    message({ type: 'retry', id, position: resume || position }).then((result) => {
      if (turn !== generation) return
      busy = false
      if (!result.reload) {
        ready = false
        return
      }
      if (enabled() && inBreak() && canRefresh()) {
        ready = false
        location.reload()
      } else count++
    })
  }

  function update() {
    const nextId = videoId()
    if (id !== nextId) {
      restore()
      id = nextId
      const turn = ++generation
      ready = busy = false
      count = position = resume = 0
      message({ type: 'init', id }).then((result) => {
        if (turn !== generation) return
        count = result.count || 0
        ready = Number.isInteger(result.count)
        resume = enabled() ? result.resume || 0 : 0
        check()
        const video = playingVideo()
        if (video && !video.paused) progress({ target: video })
      })
    }
    const next = enabled() ? document.getElementById('movie_player') : null
    if (player !== next) {
      watcher.disconnect()
      restore()
      player = next
      if (player) watcher.observe(player, { attributes: true, attributeFilter: ['class'] })
    }
    if (!enabled()) resume = 0
    watchControls()
    check()
  }

  function progress({ target: video }) {
    if (
      !id ||
      !enabled() ||
      !player ||
      began ||
      video !== playingVideo() ||
      !Number.isFinite(video.duration) ||
      video.seeking ||
      video.ended ||
      videoId() !== id
    )
      return
    if (resume && video.readyState >= 2) {
      const saved = resume
      resume = 0
      if (saved > 1 && saved < video.duration && video.currentTime < 2) video.currentTime = saved
    }
    position = video.currentTime
  }
  // Check for injected or CSS-revealed controls even on paused ads, where
  // timeupdate does not fire and #movie_player may never change class.
  let probe
  function watchControls() {
    if (enabled() && id && !probe) {
      probe = setInterval(() => {
        if (id !== videoId() || (!player?.isConnected && document.getElementById('movie_player'))) update()
        else if (!began && inBreak()) check()
      }, 650)
    } else if ((!enabled() || !id) && probe) {
      clearInterval(probe)
      probe = null
    }
  }
  chrome.runtime.onMessage.addListener((request, sender, respond) => {
    if (request?.type !== 'ov-status') return
    respond({count, ready, watch:!!id, detected:!!began, player:!!player?.isConnected})
  })
  document.addEventListener('timeupdate', progress, true)
  document.addEventListener('playing', progress, true)
  window.addEventListener('pagehide', restore)
  return { update, needsPlayer: () => enabled() && !player?.isConnected }
})()
