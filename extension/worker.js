'use strict'

// Chrome applies the bundled rules without exposing request contents to JS.
let changes = Promise.resolve()
function syncRules() {
  changes = changes
    .then(async () => {
      const { focus, ads } = await chrome.storage.sync.get({ focus: true, ads: true })
      const on = focus && ads
      const dnr = chrome.declarativeNetRequest
      if ((await dnr.getEnabledRulesets()).includes('ads') !== on) {
        await dnr.updateEnabledRulesets(
          on ? { enableRulesetIds: ['ads'] } : { disableRulesetIds: ['ads'] }
        )
      }
    })
    .catch(() => console.warn('OneVideo could not update the ad filter.'))
}
chrome.runtime.onInstalled.addListener(syncRules)
chrome.runtime.onStartup.addListener(syncRules)
chrome.storage.onChanged.addListener((keys, area) => {
  if (area === 'sync' && (keys.focus || keys.ads)) syncRules()
})

// A single entry per tab survives reloads and worker shutdown. It is never synced.
const keyFor = (id) => 'playback-' + id
chrome.tabs.onRemoved.addListener((id) => chrome.storage.session.remove(keyFor(id)))
const pending = new Map()
async function playback(key, msg) {
  const session = chrome.storage.session
  const previous = (await session.get(key))[key]
  if (!msg.id) {
    await session.remove(key)
    return {}
  }
  const current = previous?.id === msg.id ? previous : { id: msg.id, count: 0 }
  if (msg.type === 'init') {
    const resume = current.expires > Date.now() ? current.position : 0
    if (current.count) await session.set({ [key]: { id: msg.id, count: current.count } })
    else if (previous) await session.remove(key)
    return { count: current.count, resume }
  }
  if (previous && previous.id !== msg.id) return {}
  const prefs = await chrome.storage.sync.get({ focus: true, ads: true, reloadLimit: 3 })
  if (
    !prefs.focus ||
    !prefs.ads ||
    !Number.isInteger(prefs.reloadLimit) ||
    current.count >= Math.min(10, prefs.reloadLimit)
  )
    return {}
  current.count++
  current.position = msg.position
  current.expires = Date.now() + 60000
  await session.set({ [key]: current })
  return { reload: true }
}
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  const tab = sender.tab?.id
  if (
    tab == null ||
    sender.frameId !== 0 ||
    sender.origin !== 'https://www.youtube.com' ||
    !['init', 'retry'].includes(msg?.type)
  )
    return
  const key = keyFor(tab)
  const task = (pending.get(key) || Promise.resolve())
    .then(() => playback(key, msg))
    .catch(() => ({}))
  pending.set(key, task)
  task.then((result) => {
    if (pending.get(key) === task) pending.delete(key)
    reply(result)
  })
  return true
})
