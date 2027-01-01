'use strict'

;(() => {
  const {state} = OneVideo
  const enabled = key => state.focus && state[key]
  const homeSelector = 'ytd-browse[page-subtype="home"]:not([hidden])'
  const toggleSelector = '#movie_player .ytp-autonav-toggle-button[aria-checked="true"]'
  const cancelSelector = '#movie_player .ytp-autonav-endscreen-cancel-button'
  const autoplayUI = '.ytp-autonav-toggle-button,.ytp-autonav-endscreen-cancel-button'
  const card = 'ytd-rich-item-renderer,ytd-video-renderer,ytd-compact-video-renderer,ytd-grid-video-renderer,yt-lockup-view-model'
  const metadata = [
    '.yt-content-metadata-view-model__metadata-text', '.yt-content-metadata-view-model__metadata-row',
    'ytd-badge-supported-renderer', '.yt-badge-shape__text', '#metadata-line span',
    '.yt-content-metadata-view-model__metadata-row b', '.yt-content-metadata-view-model__metadata-row strong'
  ].join(',')
  const sponsor = /^(?:sponsored|advertisement|ad|تبلیغ(?:ات)?|آگهی|حمایت‌شده|دارای حمایت مالی)(?:\s*[·•⋅]|$)/iu
  let home, route, lastToggle, frame, watchingAds = false
  const cards = new Set()

  function mountHome() {
    const parent = document.querySelector(homeSelector)
    if (!parent) return
    if (!home) {
      home = document.createElement('div')
      home.id = 'onevideo-home'
      const brand = document.createElement('h1')
      brand.dir = 'ltr'
      brand.textContent = 'OneVideo'
      const form = document.createElement('form')
      form.role = 'search'
      form.action = 'https://www.youtube.com/results'
      form.method = 'get'
      const input = document.createElement('input')
      input.name = 'search_query'
      input.type = 'search'
      input.required = true
      input.autocomplete = 'off'
      input.maxLength = 500
      const button = document.createElement('button')
      button.type = 'submit'
      form.addEventListener('submit', event => {
        input.value = input.value.trim()
        if (!input.value) event.preventDefault()
      })
      form.append(input,button)
      home.append(brand,form)
    }
    const fa = state.language === 'fa'
    home.lang = state.language
    home.dir = fa ? 'rtl' : 'ltr'
    const input = home.querySelector('input')
    input.placeholder = fa ? 'در یوتیوب جست‌وجو کنید' : 'Search YouTube'
    input.ariaLabel = input.placeholder
    home.querySelector('button').ariaLabel = fa ? 'جست‌وجو' : 'Search'
    if (home.parentNode !== parent) parent.prepend(home)
  }

  function updateAutoplay() {
    if (!enabled('autoplay') || route !== 'watch' ||
        new URLSearchParams(location.search).has('list')) return
    const toggle = document.querySelector(toggleSelector)
    if (!toggle || toggle === lastToggle || toggle.closest('[hidden], [aria-disabled="true"], [disabled]')) return
    // Use only the native switch. Never seek, pause or intercept player events.
    lastToggle = toggle
    const button = toggle.closest('button') || toggle
    button.click()
  }

  function refresh() {
    const root = document.documentElement
    if (!root) return
    route = location.pathname === '/' ? 'home' :
      /^\/(watch\/?$|live\/)/.test(location.pathname) ? 'watch' : 'other'
    root.toggleAttribute('data-ov-home',route === 'home')
    root.toggleAttribute('data-ov-watch',route === 'watch')
    for (const key of ['recommendations','shorts','comments','chat','ads']) {
      root.toggleAttribute('data-ov-' + key, enabled(key))
    }
    if (route === 'home' && enabled('recommendations')) mountHome()
    else if (home) {
      home.remove()
      home = null
    }
    if (!enabled('autoplay')) lastToggle = null
    if (enabled('ads') && !watchingAds) {
      document.querySelectorAll(card).forEach(queueCard)
    }
    watchingAds = enabled('ads')
    playerAds.update()
    updateAutoplay()
  }

  // Prefer the outer tile so the grid can reclaim the space. Only inspect metadata,
  // never the title, description, player, comments or chat messages.
  function queueCard(node) {
    const tile = node.closest('ytd-rich-item-renderer') || node.closest(card)
    if (!tile) return
    cards.add(tile)
    if (!frame) frame = requestAnimationFrame(() => {
      frame = 0
      for (const item of cards) {
        if (!item.isConnected) continue
        const paid = Array.from(item.querySelectorAll(metadata)).some(el =>
          !el.closest('a, #channel-name') && !el.querySelector('a[href^="/@"]') &&
          sponsor.test(el.textContent.replace(/[\u200e\u200f\u2066-\u2069]/g,'').trim()))
        item.toggleAttribute('data-ov-sponsored',paid)
      }
      cards.clear()
    })
  }

  function navigate() {
    lastToggle = null
    refresh()
  }

  function playerEvent(event) {
    const video = event.target
    if (route !== 'watch' || !enabled('autoplay') || !(video instanceof HTMLVideoElement) ||
        !video.closest('#movie_player') || video.closest('.ad-showing') ||
        new URLSearchParams(location.search).has('list')) return
    if (event.type === 'playing') {
      // Controls can be constructed before YouTube attaches their listeners.
      lastToggle = null
      updateAutoplay()
    } else {
      requestAnimationFrame(() => {
        if (!video.ended || !video.isConnected || !enabled('autoplay') || route !== 'watch' ||
            new URLSearchParams(location.search).has('list')) return
        const cancel = document.querySelector(cancelSelector)
        if (cancel?.checkVisibility({visibilityProperty:true}) && cancel.getClientRects().length) cancel.click()
      })
    }
  }

  function observe() {
    refresh()
    for (const type of ['yt-navigate-finish','yt-page-data-updated']) {
      document.addEventListener(type,type === 'yt-navigate-finish' ? navigate : refresh)
    }
    window.addEventListener('popstate',navigate)
    window.addEventListener('pageshow',refresh)
    document.addEventListener('playing',playerEvent,true)
    document.addEventListener('ended',playerEvent,true)
    window.navigation?.addEventListener('currententrychange',navigate)
    // YouTube builds and recycles individual cards long after route completion.
    // Scan added branches only. CSS handles structural selectors without JS.
    const observer = new MutationObserver(records => {
      if (!state.focus) return
      let checkToggle = false
      let checkHome = false
      for (const record of records) {
        const target = record.target
        if (record.type === 'attributes') {
          if (record.attributeName === 'page-subtype') checkHome = true
          else if (target.matches('.ytp-autonav-toggle-button')) checkToggle = true
          continue
        }
        if (target.nodeType === 1 && target.closest('ytd-comments,ytd-live-chat-frame,.ytp-caption-window-container')) continue
        const scanAds = state.ads && !(target.nodeType === 1 && target.closest('#movie_player'))
        if (scanAds && target.nodeType === 1) queueCard(target)
        for (const node of record.addedNodes) {
          if (node.nodeType !== 1) continue
          if (scanAds && node.childElementCount) {
            if (node.matches(card)) queueCard(node)
            else node.querySelectorAll(card).forEach(queueCard)
          }
          if (route === 'home' && state.recommendations && !home?.isConnected) checkHome = true
          if (route === 'watch' && state.autoplay && !checkToggle &&
              (node.matches(autoplayUI) || node.querySelector(autoplayUI))) checkToggle = true
        }
      }
      if (checkHome && route === 'home' && state.recommendations) mountHome()
      if (playerAds.needsPlayer() && document.getElementById('movie_player')) playerAds.update()
      if (checkToggle) updateAutoplay()
    })
    observer.observe(document,{childList:true,subtree:true,attributeFilter:['page-subtype','aria-checked']})
    if (!document.documentElement) document.addEventListener('DOMContentLoaded',refresh,{once:true})
  }
  let started = false
  OneVideo.subscribe(() => {
    if (started) refresh()
    else { started = true; observe() }
  })
})()
