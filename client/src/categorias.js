import { showCover } from './catalog-images.js'
import { mountSearch, fileTypes } from './busca.js'
import { mountAccount } from './conta.js'
import layout from './inicio.html?raw'
import directory from './categorias.html?raw'
import { prepareCards, createCard } from './cards.js'

const q = selector => document.querySelector(selector)
const normalize = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
const shell = document.createElement('template')
shell.innerHTML = layout
const posters = shell.content.querySelector('#posters-grid')
const poster = posters.firstElementChild
posters.replaceChildren()
shell.content.querySelector('main').outerHTML = directory
q('#root').replaceChildren(shell.content)
mountAccount()
const grid = q('#categories-grid')
const input = q('#search-input-01')
const compact = q('#header-search-input')
const clear = q('#clear-search')
const status = q('#status')
const params = new URLSearchParams(location.search)
const slug = decodeURIComponent(location.pathname.split('/')[2] || '')
const title = q('#directory h1 span')
document.title = 'Categorias | Bereshit Designer'
input.value = compact.value = params.get('busca') || ''
const format = mountSearch([compact.form,input.form],params.get('formato') || 'all',search)

for (const a of document.querySelectorAll('header a[href^="#"]')) {
  a.href = a.hash === '#novidades' ? '/?ferramenta='+encodeURIComponent(a.textContent.trim())+'#novidades' : '/'
}
const active = q('nav a[href="/categorias"]')
active.setAttribute('aria-current','page')
active.classList.add('text-dark-on-surface')
q('nav a[href="/"]').classList.remove('text-dark-on-surface')
const home = q('[data-rail-filter="all"]')
const folder = q('[data-rail-filter="categorias"]')
;[home.className,folder.className] = [folder.className,home.className]
folder.setAttribute('aria-current','page')
const shortcuts = {all:'/',categorias:'/categorias',aplicativos:'/ferramentas'}
for (const b of document.querySelectorAll('.rail-btn')) {
  b.onclick = () => location.assign(shortcuts[b.dataset.railFilter] || '/?ferramenta='+encodeURIComponent(b.title)+'#novidades')
}
q('[data-component-id="button-secondary"]').onclick = () => location.assign('/auth/register')
q('[data-component-id="button-primary"]').onclick = () => location.assign('/auth/login')

function categoryCard(category, posts) {
  const link = q('#category-template').content.firstElementChild.cloneNode(true)
  link.href = '/categorias/'+encodeURIComponent(category.slug || category.id)+location.search
  link.querySelector('h2').textContent = category.name
  link.querySelector('span').textContent = posts.length+(posts.length===1?' arte':' artes')
  const mosaic = link.firstElementChild
  const images = new Set()
  for (const post of posts) {
    if (images.has(post.imageUrl)) continue
    images.add(post.imageUrl)
    const img = new Image()
    img.alt = ''
    img.loading = 'lazy'
    img.onerror = () => img.remove()
    showCover(img,post.imageUrl,160)
    mosaic.append(img)
    if (images.size===4) break
  }
  if (!posts.length) {
    mosaic.className = 'w-full aspect-square rounded-xl bg-dark-surface-container grid place-items-center text-muted-gray'
    mosaic.textContent = 'Em breve'
  }
  return link
}

let groups
function render() {
  if (!groups) return
  const query = normalize(input.value)
  const filtered = Boolean(query || format.value!=='all')
  const results = []
  for (const {category, posts} of groups) {
    const matchesName = normalize(category.name).includes(query)
    const matches = posts.filter(p => {
      const fits = format.value==='all' || fileTypes(p).includes(format.value)
      return fits && (matchesName || normalize(p.title).includes(query))
    })
    if (slug) {
      for (const p of matches) results.push(createCard(poster,p))
    } else if (matches.length || (matchesName && format.value==='all')) {
      results.push(categoryCard(category,matches))
    }
  }
  const target = slug ? posters : grid
  target.replaceChildren(...results)
  if (slug) prepareCards(posters)
  status.hidden = results.length>0
  status.textContent = slug ? 'Nenhuma arte encontrada.' : 'Nenhuma categoria encontrada.'
  clear.hidden = results.length>0 || !filtered
}
function search() {
  const url = new URL(location.href)
  if (input.value.trim()) url.searchParams.set('busca',input.value.trim())
  else url.searchParams.delete('busca')
  if (format.value!=='all') url.searchParams.set('formato',format.value)
  else url.searchParams.delete('formato')
  history.replaceState(history.state,'',url)
  render()
}
for (const field of [input,compact]) {
  field.oninput = () => { input.value = compact.value = field.value; search() }
  field.form.onsubmit = event => {
    event.preventDefault()
    search()
    q('#results').scrollIntoView({behavior:'smooth'})
  }
}
clear.onclick = () => { input.value = compact.value = ''; format.value='all'; search(); input.focus() }
q('#results').addEventListener('click',event=>{
  if (event.target.closest('a')) history.replaceState({scrollY:window.scrollY},'')
})
window.addEventListener('pageshow',event=>{
  if (event.persisted) posters.querySelectorAll('button').forEach(b=>b.dispatchEvent(new Event('restore-state')))
})
async function load(path) {
  const response = await fetch(path)
  if (!response.ok) throw Error(path)
  return response.json()
}
async function start() {
  const [categories,posts] = await Promise.all([load('/api/categories'),load('/api/catalog')])
  const selected = categories.find(c=>c.slug===slug || String(c.id)===slug)
  if (slug) {
    title.textContent = selected?.name || 'Categoria indisponível'
    document.title = title.textContent+' | Bereshit Designer'
    const back = document.createElement('a')
    back.href = '/categorias'
    back.textContent = '← Todas as categorias'
    q('#directory p').replaceChildren(back)
    grid.replaceWith(posters)
    if (!selected) { status.textContent = 'Esta categoria não está disponível.'; return }
  }
  const byId = new Map()
  for (const p of posts) {
    if (!p.id || !p.title || !p.imageUrl) continue
    const key = String(p.categoryId)
    if (!byId.has(key)) byId.set(key,[])
    byId.get(key).push(p)
  }
  groups = (slug?[selected]:categories).map(category=>({category, posts:byId.get(String(category.id)) || []}))
  render()
  if (history.state?.scrollY) requestAnimationFrame(()=>window.scrollTo(0,history.state.scrollY))
}
start().catch(()=>{
  status.textContent = 'Não foi possível carregar o catálogo.'
  clear.hidden = false
  clear.textContent = 'Tentar novamente'
  clear.onclick = () => location.reload()
})
