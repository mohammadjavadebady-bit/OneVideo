'use strict'

const copy = {
  en: {
    focus:'Focus Mode', on:'Your filters are active', off:'Filters paused. Your choices are saved.',
    recommendations:'Hide recommendations', shorts:'Hide Shorts',
    comments:'Hide comments', chat:'Hide live chat',
    autoplay:'Disable autoplay', ads:'Hide sponsored ads',
    error:'Couldn’t access your settings. Please try again.',
    autoplayTip:'Turns off YouTube’s autoplay switch. You can turn it back on in the player.',
    adsTip:'Hide sponsored cards and banners on the page. In-video ads are unaffected.'
  },
  fa: {
    focus:'حالت تمرکز', on:'فیلترهای شما فعال‌اند', off:'فیلترها متوقف شدند. تنظیمات شما محفوظ است.',
    recommendations:'پنهان کردن پیشنهادها', shorts:'پنهان کردن ویدیوهای کوتاه',
    comments:'پنهان کردن دیدگاه‌ها', chat:'پنهان کردن گفت‌وگوی زنده',
    autoplay:'غیرفعال کردن پخش خودکار', ads:'پنهان کردن تبلیغات',
    error:'دسترسی به تنظیمات ممکن نشد. دوباره تلاش کنید.',
    autoplayTip:'پخش خودکار یوتیوب را خاموش می‌کند. می‌توانید از داخل پخش‌کننده آن را دوباره روشن کنید.',
    adsTip:'فقط کارت‌ها و بنرهای تبلیغاتی صفحه پنهان می‌شوند. تبلیغات داخل ویدیو تغییری نمی‌کنند.'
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
  alertBox.textContent = t.error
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
document.addEventListener('change', e => save(e.target.id,e.target.checked))
