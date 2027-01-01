'use strict'

const copy = {
  en: {
    focus:'Focus Mode', on:'Your filters are active', off:'Filters paused. Your choices are saved.',
    recommendations:'Hide recommendations', shorts:'Hide Shorts',
    comments:'Hide comments', chat:'Hide live chat',
    autoplay:'Disable autoplay', ads:'Block ads', limit:'Ad reload limit per video', zero:'Off',
    error:'Couldn’t access your settings. Please try again.',
    autoplayTip:'Turns off YouTube’s autoplay switch. You can turn it back on in the player.',
    adsTip:'Block known ad requests, hide sponsored cards and skip or mute detected video ads. Set the limit to zero to prevent reloads.'
  },
  fa: {
    focus:'حالت تمرکز', on:'فیلترهای شما فعال‌اند', off:'فیلترها متوقف شدند. تنظیمات شما محفوظ است.',
    recommendations:'پنهان کردن پیشنهادها', shorts:'پنهان کردن ویدیوهای کوتاه',
    comments:'پنهان کردن دیدگاه‌ها', chat:'پنهان کردن گفت‌وگوی زنده',
    autoplay:'غیرفعال کردن پخش خودکار', ads:'مسدود کردن تبلیغات', limit:'سقف رفرش برای هر ویدیو', zero:'خاموش',
    error:'دسترسی به تنظیمات ممکن نشد. دوباره تلاش کنید.',
    autoplayTip:'پخش خودکار یوتیوب را خاموش می‌کند. می‌توانید از داخل پخش‌کننده آن را دوباره روشن کنید.',
    adsTip:'تبلیغات شناسایی‌شده رد یا بی‌صدا می‌شوند. برای جلوگیری از رفرش خودکار، سقف را روی صفر بگذارید.'
  }
}
const section = document.querySelector('section')
const alertBox = document.querySelector('[role=alert]')
const buttons = document.querySelectorAll('button')
const filters = ['recommendations','shorts','comments','chat','autoplay','ads']
for (const key of filters) {
  const label = document.createElement('label')
  const image = new Image(21,21)
  image.src = 'icons/' + key + '.png'
  image.alt = ''
  const input = document.createElement('input')
  input.type = 'checkbox'
  input.id = key
  input.setAttribute('role','switch')
  label.append(image, document.createElement('span'), input)
  section.append(label)
}

const limit = document.getElementById('reloadLimit')
for (let n = 0; n <= 10; n++) limit.add(new Option(String(n), String(n)))

function render(settings) {
  const lang = settings.language
  const t = copy[lang]
  document.documentElement.lang = lang
  document.documentElement.dir = lang === 'fa' ? 'rtl' : 'ltr'
  document.querySelector('.languages').ariaLabel = lang === 'fa' ? 'زبان' : 'Language'
  for (const b of buttons) b.setAttribute('aria-pressed',String(b.lang === lang))
  document.getElementById('title').textContent = t.focus
  document.getElementById('status').textContent = settings.focus ? t.on : t.off
  section.toggleAttribute('data-paused', !settings.focus)
  for (const input of document.querySelectorAll('input')) {
    input.checked = settings[input.id]
    if (input.id === 'focus') continue
    input.previousElementSibling.textContent = t[input.id]
    const tip = t[input.id+'Tip']
    if (tip) input.parentElement.title = tip
  }
  limit.previousElementSibling.textContent = t.limit
  limit.disabled = !settings.ads
  limit.parentElement.title = t.adsTip
  for (const option of limit.options) option.text = option.index ? option.index.toLocaleString(lang) : t.zero
  limit.value = String(settings.reloadLimit)
  alertBox.textContent = t.error
  showConnection(settings)
}
let statusRequest = 0
async function showConnection({focus, ads, language, reloadLimit}) {
  const request = ++statusRequest
  if (!focus || !ads) return
  const fa = language === 'fa'
  const status = document.getElementById('status')
  try {
    const [tab] = await chrome.tabs.query({active:true, currentWindow:true})
    if (!tab?.id || tab.id === (await chrome.tabs.getCurrent())?.id) return
    const info = await chrome.tabs.sendMessage(tab.id, {type:'ov-status'}, {frameId:0})
    if (request !== statusRequest || !info?.watch) return
    const number = n => n.toLocaleString(language)
    if (!info.player) status.textContent = fa ? 'پخش‌کننده پیدا نشد' : 'Player not found'
    else if (!info.ready) status.textContent = fa ? 'رفرش آماده نیست' : 'Reload not ready'
    else if (!reloadLimit) status.textContent = fa ? 'رفرش خودکار خاموش است' : 'Auto reload off'
    else if (info.count >= reloadLimit) status.textContent = fa ? 'سقف رفرش پر شده' : 'Reload limit reached'
    else status.textContent = fa
      ? (info.detected ? 'تبلیغ' : 'متصل') + ' · ' + number(info.count) + ' از ' + number(reloadLimit) + ' رفرش'
      : (info.detected ? 'Ad detected' : 'Connected') + ' · ' + number(info.count) + '/' + number(reloadLimit) + ' reloads'
  } catch {
    if (request === statusRequest) status.textContent = fa ? 'به یوتیوب متصل نیست' : 'Not connected to YouTube'
  }
}
async function save(key,value) {
  alertBox.hidden = true
  try {
    await chrome.storage.sync.set({[key]:value})
  } catch {
    render(OneVideo.state)
    alertBox.hidden = false
  }
}
OneVideo.subscribe(render, () => {alertBox.hidden = false})
for (const b of buttons) b.onclick = () => save('language', b.lang)
document.addEventListener('change', e => save(e.target.id, e.target === limit ? Number(limit.value) : e.target.checked))
