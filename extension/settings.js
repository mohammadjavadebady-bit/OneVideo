'use strict'

// Both contexts run in private extension worlds. No page scripts or messages.
const OneVideo = (() => {
  const defaults = {
    focus: true, recommendations: true, shorts: true, comments: false,
    chat: false, autoplay: true, ads: true, reloadLimit: 3,
    language: chrome.i18n.getUILanguage().startsWith('fa') ? 'fa' : 'en'
  }
  const state = { ...defaults }
  function assign(key, value) {
    if (!Object.hasOwn(defaults, key)) return
    if (key === 'reloadLimit') {
      state[key] = Number.isInteger(value) && value >= 0 && value <= 10 ? value : defaults[key]
      return
    }
    const valid = key === 'language' ? ['fa','en'].includes(value) : typeof value === 'boolean'
    state[key] = valid ? value : defaults[key]
  }
  async function subscribe(render, onError) {
    const changed = new Set()
    let ready = false
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'sync') return
      for (const [key, change] of Object.entries(changes)) {
        if (!ready) changed.add(key)
        assign(key, change.newValue)
      }
      if (ready) render(state)
    })
    try {
      const initial = await chrome.storage.sync.get(defaults)
      for (const [key, value] of Object.entries(initial)) {
        if (!changed.has(key)) assign(key, value)
      }
    } catch {
      onError?.()
      if (!onError) return // leave the site untouched if storage isn't available
    }
    ready = true
    render(state)
  }
  return { subscribe, state }
})()
