import './conta.css'
import {session,isPro} from './biblioteca.js'
import {mountSupport} from './suporte.js'

function mountQuickNavigation(header){
  const nav = header.querySelector(':scope > nav')
  if (!nav) return
  let anchor = Math.max(0, window.scrollY)
  function reveal(){
    header.classList.remove('quick-nav-hidden')
    anchor = Math.max(0, window.scrollY)
  }
  nav.addEventListener('focusin', reveal)
  window.addEventListener('scroll', () => {
    const y = Math.max(0, window.scrollY)
    if (y <= 4 || nav.matches(':focus-within') && document.activeElement.matches(':focus-visible')) {
      reveal()
      return
    }
    const hidden = header.classList.contains('quick-nav-hidden')
    // Track the last turning point so small trackpad movements accumulate.
    anchor = hidden ? Math.max(y, anchor) : Math.min(y, anchor)
    if (hidden && anchor - y >= 4) reveal()
    else if (!hidden && y - anchor >= 10) {
      header.classList.add('quick-nav-hidden')
      anchor = y
    }
  }, {passive:true})
}

export function mountAccount(){
  const actions = document.getElementById('account-actions')
  const header = actions.closest('header')
  mountQuickNavigation(header)
  const dock = document.createElement('div')
  dock.className = 'mobile-dock'
  dock.setAttribute('role','navigation')
  dock.setAttribute('aria-label','Navegação mobile')
  dock.innerHTML = '<button type="button" aria-label="Todas as opções" aria-controls="mobile-options" aria-expanded="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18"/></svg></button><div id="mobile-options" hidden></div>'
  const dockToggle = dock.firstElementChild
  const shortcuts = {all:'/', letras3d:'/?ferramenta=Letras%203D#novidades', categorias:'/categorias', aplicativos:'/ferramentas'}
  for (const [key,href] of Object.entries(shortcuts)) {
    const original = document.querySelector('[data-rail-filter="'+key+'"]')
    const icon = original?.querySelector('svg')
    if (!icon) continue
    const link = document.createElement('a')
    link.href = href
    link.setAttribute('aria-label', original.title)
    link.append(icon.cloneNode(true))
    if (link.pathname === location.pathname && link.search === location.search) link.setAttribute('aria-current','page')
    dock.insertBefore(link,dockToggle)
  }
  const dockMenu = dock.lastElementChild
  for (const link of document.querySelectorAll('nav[aria-label="Categorias rápidas"] a')) {
    const item = link.cloneNode(true)
    if (item.hash === '#novidades') item.href='/?ferramenta='+encodeURIComponent(item.textContent.trim())+'#novidades'
    if (item.hash === '#inicio') item.href='/'
    dockMenu.append(item)
  }
  dock.querySelector('button').onclick = event => {
    dockMenu.hidden = !dockMenu.hidden
    event.currentTarget.setAttribute('aria-expanded',String(!dockMenu.hidden))
  }
  document.body.append(dock)
  let lastY = window.scrollY
  window.addEventListener('scroll',()=>{
    const y = window.scrollY
    if (Math.abs(y-lastY)<5) return
    header.classList.toggle('mobile-search-visible',y>140 && y<lastY)
    lastY=y
  },{passive:true})
  const guests = actions.querySelectorAll('button')
  const premium = actions.querySelector('a[href="/planos"]')
  const account = document.createElement('div')
  account.className = 'bd-account'
  account.hidden = true
  account.innerHTML = `
    <button type="button" aria-expanded="false" aria-controls="account-links">
      <span class="bd-avatar" aria-hidden="true"></span>
      <span class="bd-name"></span>
      <span class="material-symbols-outlined" aria-hidden="true">expand_more</span>
    </button>
    <div id="account-links" hidden>
      <strong></strong>
      <a href="/admin" hidden><span aria-hidden="true" class="material-symbols-outlined">dashboard</span>Painel administrativo</a>
      <a href="/perfil"><span aria-hidden="true" class="material-symbols-outlined">person</span>Minha conta</a>
      <a href="/assinatura"><span aria-hidden="true" class="material-symbols-outlined">workspace_premium</span>Minha assinatura</a>
      <a href="/curtidas"><span aria-hidden="true" class="material-symbols-outlined">favorite</span>Curtidas</a>
      <a href="/salvos"><span aria-hidden="true" class="material-symbols-outlined">bookmark</span>Salvos</a>
      <a href="/seguindo"><span aria-hidden="true" class="material-symbols-outlined">group</span>Seguindo</a>
      <a href="/edicoes-recentes"><span aria-hidden="true" class="material-symbols-outlined">history</span>Edições recentes</a>
      <a href="/senha"><span aria-hidden="true" class="material-symbols-outlined">lock</span>Alterar senha</a>
      <hr>
      <a data-support hidden target="_blank" rel="noopener noreferrer"><img src="/whatsapp.svg" alt="" width="17" height="17">Suporte no WhatsApp</a>
      <button type="button"><span aria-hidden="true" class="material-symbols-outlined">logout</span>Sair da conta</button>
      <small role="alert" hidden>Não foi possível sair. Tente novamente.</small>
    </div>`
  actions.append(account)
  mountSupport()
  const trigger = account.firstElementChild
  const menu = account.lastElementChild
  const avatar = trigger.firstElementChild
  const logout = menu.querySelector('button')
  const error = menu.querySelector('small')
  function toggle(open){
    menu.hidden = !open
    trigger.setAttribute('aria-expanded',String(open))
  }
  trigger.onclick = ()=>toggle(menu.hidden)
  account.onkeydown = e=>{
    if(e.key==='Escape'){toggle(false);trigger.focus()}
  }
  function dismiss(e){if(!account.contains(e.target)) toggle(false)}
  document.addEventListener('pointerdown',dismiss)
  document.addEventListener('focusin',dismiss)
  function show(user){
    actions.setAttribute('aria-busy','false')
    guests.forEach(b=>b.hidden=!!user)
    premium.hidden = isPro(user)
    account.hidden = !user
    menu.querySelector('a[href="/admin"]').hidden = !user?.isAdmin
    if (!user) { toggle(false); session(null); return }
    const name = user.username?.trim() || 'Minha conta'
    trigger.querySelector('.bd-name').textContent = name.split(/\s+/)[0]
    trigger.setAttribute('aria-label','Menu da conta de '+name)
    menu.querySelector('strong').textContent = name+(isPro(user)?' · Pro':'')
    avatar.textContent = name.slice(0,1).toUpperCase()
    if(user.profileImage){
      const photo = new Image()
      photo.alt = ''
      photo.referrerPolicy = 'no-referrer'
      photo.onerror = ()=>photo.remove()
      photo.src = user.profileImage
      avatar.append(photo)
    }
    session(user)
  }
  let revision = 0
  async function refresh(){
    const request = ++revision
    try {
      const res = await fetch('/api/user',{credentials:'same-origin',cache:'no-store'})
      if(!res.ok && res.status!==401 && res.status!==404) throw Error()
      const user = res.ok ? await res.json() : null
      if(request===revision) show(user)
    } catch {
      if(request===revision && account.hidden) show(null)
    }
  }
  logout.onclick = async ()=>{
    logout.disabled = true
    error.hidden = true
    try {
      const res = await fetch('/api/logout',{method:'POST',credentials:'same-origin'})
      if(!res.ok) throw Error()
      ++revision
      show(null)
      location.replace('/')
    } catch {
      error.hidden = false
      logout.disabled = false
    }
  }
  window.addEventListener('pageshow',e=>{if(e.persisted)refresh()})
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()})
  refresh()
}
