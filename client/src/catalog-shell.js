import { mountSearch } from './busca.js'
import { mountAccount } from './conta.js'
import './inicio.css'
import layout from './inicio.html?raw'

export function mountCatalogPage(detail) {
  const q = selector => document.querySelector(selector)
  q('#root').innerHTML = layout.replace(/<main\b[\s\S]*?<\/main>/, () => detail)
  const header = q('header')
  for (const a of header.querySelectorAll('a[href^="#"]')) {
    a.href = a.hash === '#novidades'
      ? '/?ferramenta=' + encodeURIComponent(a.textContent.trim()) + '#novidades'
      : '/' + a.hash
  }
  if (q('#account-page > nav[aria-label="Minha conta"]')) {
    const links = header.querySelector('nav')
    links.classList.add('bd-flow-nav')
    header.after(links)
  }
  mountAccount()
  const fileFormat = mountSearch([q('#header-search-form')])
  q('#header-search-form').onsubmit = event => {
    event.preventDefault()
    location.assign('/?busca=' + encodeURIComponent(q('#header-search-input').value.trim()) + '&formato=' + encodeURIComponent(fileFormat.value) + '#novidades')
  }
  header.querySelector('[data-component-id="button-secondary"]').onclick = () => location.assign('/auth/register')
  header.querySelector('[data-component-id="button-primary"]').onclick = () => location.assign('/auth/login')
  const shortcuts = {all:'/', categorias:'/categorias', aplicativos:'/ferramentas'}
  for (const btn of document.querySelectorAll('.rail-btn')) {
    btn.onclick = () => location.assign(shortcuts[btn.dataset.railFilter] || '/?ferramenta='+encodeURIComponent(btn.title)+'#novidades')
  }
}
