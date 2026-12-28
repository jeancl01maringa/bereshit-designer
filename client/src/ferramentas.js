import { mountCatalogPage } from './catalog-shell.js'
import markup from './ferramentas.html?raw'

mountCatalogPage(markup)
document.title = 'Ferramentas Úteis | Bereshit Designer'
const q = s => document.querySelector(s)
const clone = id => document.getElementById(id).content.firstElementChild.cloneNode(true)
const normalize = s => s.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
const search = q('#tools-search-input')
const select = q('#tools-category-select')
const grid = q('#tools-grid')
const groups = q('#tool-groups')
const empty = q('#tools-empty-state')
const feedback = q('#tools-launch-feedback')
q('nav a[href="/#inicio"]').classList.remove('text-dark-on-surface')
const home = q('[data-rail-filter="all"]')
home.className = q('[data-rail-filter="categorias"]').className
for (const item of document.querySelectorAll('header a[href="/ferramentas"], [data-rail-filter="aplicativos"]')) {
  item.setAttribute('aria-current','page')
  item.classList.add('text-dark-on-surface')
}

function filter(){
  feedback.hidden = true
  const query = normalize(search.value)
  let count = 0
  for (const card of grid.children) {
    card.hidden = (select.value!=='all' && select.value!==card.dataset.group) || !card.dataset.key.includes(query)
    if (!card.hidden) count++
  }
  empty.hidden = count>0
  for (const pill of groups.children) pill.setAttribute('aria-pressed',String(pill.dataset.group===select.value))
}

function toolIcon(tool) {
  const name = normalize(tool.name)
  const icon = document.createElement('div')
  icon.className = 'w-11 h-11 rounded-lg overflow-hidden flex items-center justify-center shrink-0 bg-dark-surface-container-highest'
  icon.textContent = tool.name.slice(0,1).toUpperCase()
  const fallback = ['chatgpt','gemini','photopea','canva'].includes(name) ? clone('icon-'+name) : icon
  if (!tool.image_url) return fallback
  const img = new Image()
  img.className = 'w-11 h-11 rounded-lg object-cover shrink-0'
  img.alt = ''
  img.onerror = ()=>img.replaceWith(fallback)
  img.src = tool.image_url
  return img
}

function toolCard(tool,url,group) {
  const card = clone('app-template')
  card.dataset.group = group
  card.dataset.key = normalize([tool.name,group,tool.description].join(' '))
  const title = card.querySelector('h2')
  title.textContent = title.title = tool.name
  title.nextElementSibling.textContent = group.toLowerCase()
  card.querySelector('[data-identity]').prepend(toolIcon(tool))
  card.querySelector('[data-badge]').hidden = !tool.is_new
  const link = card.querySelector('a')
  link.href = url.href
  link.setAttribute('aria-label','Acessar ferramenta '+tool.name+' em nova aba')
  link.onclick = ()=>{
    feedback.textContent = 'Abrindo '+tool.name+' em uma nova aba…'
    feedback.hidden = false
  }
  return card
}

async function load(){
  feedback.hidden = false
  feedback.textContent = 'Carregando aplicativos…'
  try {
    const response = await fetch('/api/tools',{cache:'no-store'})
    if (!response.ok) throw Error()
    const rows = await response.json()
    const counts = new Map()
    const cards = []
    for (const tool of rows) {
      if (!tool.name || !tool.url || !tool.is_active) continue
      let url
      try {url = new URL(tool.url)} catch {continue}
      if (!['https:','http:'].includes(url.protocol)) continue
      const group = tool.category_name || 'Outros'
      cards.push(toolCard(tool,url,group))
      counts.set(group,(counts.get(group)||0)+1)
    }
    grid.replaceChildren(...cards)
    groups.replaceChildren()
    groups.parentElement.hidden = !counts.size
    select.options.length = 1
    for (const [name,count] of [...counts].sort(([a],[b])=>a.localeCompare(b,'pt-BR'))) {
      select.add(new Option(name,name))
      const pill = clone('category-template')
      pill.dataset.group = name
      pill.firstElementChild.textContent = name
      pill.lastElementChild.textContent = count+(count===1?' ferramenta':' ferramentas')
      pill.onclick = ()=>{
        select.value = select.value===name ? 'all' : name
        filter()
        if (window.innerWidth<768) search.closest('section').scrollIntoView({block:'start'})
      }
      groups.append(pill)
    }
    search.oninput = select.onchange = filter
    filter()
  } catch {
    feedback.textContent = 'Não foi possível carregar os aplicativos. '
    const retry = document.createElement('button')
    retry.textContent = 'Tentar novamente'
    retry.className = 'underline'
    retry.onclick = load
    feedback.append(retry)
  }
}
load()
