import {mountCatalogPage} from './catalog-shell.js'
import {mountSearch,fileTypes} from './busca.js'
import {prepareCards,createCard} from './cards.js'
import layout from './inicio.html?raw'
import './minha-conta.css'

const params=new URLSearchParams(location.search)
const shell=document.createElement('template')
shell.innerHTML=layout
const grid=shell.content.querySelector('#posters-grid')
const template=grid.firstElementChild
grid.replaceChildren()
document.title='Todas as artes | Bereshit Designer'
mountCatalogPage(`<main id="all-art" class="flex-1 min-w-0">
  <div class="gallery-heading flex flex-col items-center gap-gutter-md text-center">
    <h1 class="font-display text-headline-lg md:text-display-lg-mobile">Todas as artes</h1>
    <p class="font-body text-label-sm text-muted-gray text-balance">Explore a biblioteca completa The Arts com cartazes e artes editáveis para cultos, eventos e ministérios.</p>
  </div>
  ${shell.content.querySelector('#hero-search-form').outerHTML}
  <div class="gallery-filters">
    <select aria-label="Categoria"><option value="">Todas as Categorias</option></select>
    <select aria-label="Acesso"><option value="">Todos os Acessos</option><option value="premium">Pro</option><option value="free">Grátis</option></select>
    <select aria-label="Ordem"><option value="recent">Mais recentes</option><option value="oldest">Mais antigas</option></select>
  </div>
  <div id="gallery">Carregando…</div>
  <div class="gallery-filters" hidden><button>Anterior</button><output></output><button>Próxima</button></div>
</main>`)
const q=s=>document.querySelector(s)
const [category,access,order]=document.querySelectorAll('.gallery-filters select')
const gallery=q('#gallery')
const pager=gallery.nextElementSibling
const form=q('#hero-search-form')
const format=mountSearch([form],params.get('format')||'all',reset)
const search=q('#search-input-01')
search.value=params.get('search')||''
let posts,page=Math.max(1,parseInt(params.get('page'))||1)
function reset(){page=1;render()}
function render(){
  if(!posts)return
  const query=search.value.toLowerCase().trim()
  const matches=posts.filter(p=>
    (!category.value || String(p.categoryId)===category.value) &&
    (!access.value || (p.isPro||p.licenseType==='premium'?'premium':'free')===access.value) &&
    (format.value==='all'||fileTypes(p).includes(format.value)) &&
    p.title.toLowerCase().includes(query))
  if(order.value==='oldest')matches.reverse()
  const pages=Math.max(1,Math.ceil(matches.length/30))
  page=Math.min(page,pages)
  grid.replaceChildren(...matches.slice((page-1)*30,page*30).map(p=>createCard(template,p)))
  prepareCards(grid)
  if(matches.length)gallery.replaceChildren(grid)
  else gallery.textContent='Nenhuma arte encontrada. Tente outros filtros.'
  pager.hidden=pages===1
  pager.firstElementChild.disabled=page===1
  pager.lastElementChild.disabled=page===pages
  pager.querySelector('output').textContent=page+' de '+pages
  const state=new URLSearchParams({page,search:search.value,format:format.value,category:category.value,access:access.value,order:order.value})
  history.replaceState(null,'','?'+state)
}
form.onsubmit=e=>{e.preventDefault();reset()}
search.oninput=category.onchange=access.onchange=order.onchange=reset
pager.firstElementChild.onclick=()=>{page--;render();window.scrollTo(0,0)}
pager.lastElementChild.onclick=()=>{page++;render();window.scrollTo(0,0)}
fetch('/api/posts/visible').then(r=>{if(!r.ok)throw Error();return r.json()}).then(data=>{
  posts=data
  const categories=new Map(posts.filter(p=>p.categoryId&&p.categoryName).map(p=>[p.categoryId,p.categoryName]))
  for(const [id,name] of categories)category.add(new Option(name,id))
  for(const [name,input] of Object.entries({category,access,order})){
    if([...input.options].some(o=>o.value===params.get(name)))input.value=params.get(name)
  }
  render()
}).catch(()=>gallery.textContent='Não foi possível carregar as artes. Atualize para tentar novamente.')
