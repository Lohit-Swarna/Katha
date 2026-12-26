// Runs before the first paint, so Maa's chosen theme and text size never flash.
// External, because the content security policy forbids inline scripts.
;(function () {
  var page = document.documentElement
  var prefix = document.currentScript.dataset.prefix || 'katha:'
  try {
    var theme = localStorage.getItem(prefix + 'theme')
    if (theme === 'light' || theme === 'dark') page.dataset.theme = theme
    var text = localStorage.getItem(prefix + 'text')
    if (text === '1' || text === '2' || text === '3') page.dataset.text = text
    var lang = localStorage.getItem(prefix + 'lang')
    if (lang === 'en' || lang === 'te') page.lang = lang
  } catch {
    // Storage can be blocked. The phone's own theme and the normal size still apply.
  }
})()
