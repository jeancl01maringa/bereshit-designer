export function supportUrl(value) {
  const digits = String(value || '').replace(/\D/g,'')
  const phone = /^\d{10,11}$/.test(digits) ? '55'+digits : digits
  return /^55[1-9]\d{9,10}$/.test(phone) ? 'https://wa.me/'+phone : null
}

export function mountSupport() {
  const links = document.querySelectorAll('[data-support]')
  let revision = 0
  async function refresh() {
    const current = ++revision
    try {
      const response = await fetch('/api/settings/numero_suporte',{cache:'no-store'})
      if (!response.ok) return
      const url = supportUrl((await response.json())?.value)
      if (current !== revision) return
      for (const link of links) {
        link.hidden = !url
        if (url) link.href = url
        else link.removeAttribute('href')
      }
    } catch { /* Keep the last available contact if the request fails. */ }
  }
  refresh()
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()})
  window.addEventListener('pageshow',event=>{if(event.persisted)refresh()})
}
