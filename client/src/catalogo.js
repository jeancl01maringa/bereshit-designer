import { showCover } from './catalog-images.js'
import { mountSearch } from './busca.js'
import { prepareCards, createCard } from './cards.js'
const select = s => document.querySelector(s)
const all = s => Array.from(document.querySelectorAll(s))
const input = select('#search-input-01')
const compact = select('#header-search-input')
const params=new URLSearchParams(location.search)
const previous = history.state?.bereshitFeed
const format = mountSearch([compact.form,input.form],previous?.format || params.get('formato') || 'all',filter)
const grid = select('#posters-grid')
const template = grid.firstElementChild.cloneNode(true)
const normalize = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
let category = '', tool = ''
function filter() {
  let total = 0
  const query = normalize(input.value)
  for (const card of grid.children) {
    const data = card.dataset
    const words = normalize([data.title,data.category,data.format,data.files,data.tags].join(' '))
    const matchTool = !tool || words.includes(tool) ||
      (tool==='imagens com ia' && /\b(ia|inteligencia artificial)\b/.test(words))
    card.hidden = Boolean((category && category!==data.category) ||
      (format.value!=='all' && !JSON.parse(data.files || '[]').includes(format.value)) ||
      !matchTool || !words.includes(query))
    if (!card.hidden) total++
  }
  select('#empty-state').hidden = total>0
  all('.category-card').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.categoryFilter===category)))
}
function reset(){
  category = tool = input.value = compact.value = ''
  format.value='all'
  filter()
}
function scroll(id){ select('#'+id).scrollIntoView({behavior:'smooth'}) }
select('#reset-filters-btn').onclick = reset
for (const field of [input,compact]) {
  field.oninput=()=>{input.value=compact.value=field.value;category=tool='';filter()}
  field.form.onsubmit=e=>{e.preventDefault();filter();scroll('novidades')}
}
for(const btn of all('.category-card')) btn.onclick=()=>{
  const next=category===btn.dataset.categoryFilter?'':btn.dataset.categoryFilter
  reset();category=next;filter();scroll('novidades')
}
for(const a of all('nav a:not([data-support])')) a.onclick=()=>{
  reset()
  if(a.hash==='#novidades') tool=normalize(a.textContent)
  filter()
}
for(const btn of all('.rail-btn')) btn.onclick=()=>{
  const key=btn.dataset.railFilter
  reset()
  if(key==='categorias') return location.assign('/categorias')
  if(key==='all') return scroll('inicio')
  if(key==='aplicativos') return location.assign('/ferramentas')
  tool=normalize(btn.title);filter();scroll('novidades')
}
select('#categories-next-btn').onclick=()=>{ const row=select('#categories-grid'); if(innerWidth>=768)return location.assign('/categorias'); row.scrollTo({left:row.scrollLeft+row.clientWidth>=row.scrollWidth-2?0:row.scrollLeft+row.clientWidth*.8,behavior:'smooth'}) }
select('[data-component-id="button-secondary"]').onclick=()=>location.assign('/auth/register')
select('[data-component-id="button-primary"]').onclick=()=>location.assign('/auth/login')
input.value=compact.value=params.get('busca')||''
tool=normalize(params.get('ferramenta')||'')
if(previous){
  input.value=compact.value=previous.query
  category=previous.category
  tool=previous.tool
  format.value=previous.format
}else if(input.value||tool||format.value!=='all') scroll('novidades')
grid.addEventListener('click',event=>{
  if(!event.target.closest('a') || event.ctrlKey || event.metaKey || event.shiftKey)return
  history.replaceState({...history.state,bereshitFeed:{
    query:input.value,category,tool,format:format.value,y:window.scrollY
  }},'')
})
function prepare(){prepareCards(grid);filter()}
grid.replaceChildren()
async function loadCatalog(){
  if(location.protocol==='file:') return
  const response=await fetch('/api/catalog')
  if(!response.ok)throw Error()
  const data=await response.json()
  const posts=Array.isArray(data)?data:data.posts
  if(!Array.isArray(posts))throw Error()
  const cards=[]
  const originals = new Map()
  for(const p of posts){
    if(!p.id||!p.title||!p.imageUrl)continue
    const card = createCard(template,p)
    originals.set(card,p.imageUrl)
    cards.push(card)
  }
  if(cards.length){
    for(const button of all('.category-card')){
      const group=cards.filter(card=>card.dataset.category===button.dataset.categoryFilter)
      const count=button.querySelector('.tabular-nums')
      if(count) count.textContent=group.length+(group.length===1?' arte':' artes')
      button.querySelectorAll('img').forEach((img,i)=>{
        if(group.length) showCover(img,originals.get(group[i%group.length]),160)
      })
    }
    for(const card of cards.slice(0,2)){
      const image=card.querySelector('img')
      image.fetchPriority='high'
      image.loading='eager'
    }
    grid.replaceChildren(...cards);prepare()
  }else{grid.replaceChildren();filter()}
}
loadCatalog().catch(()=>{
  const retry=document.createElement('button')
  retry.textContent='Não foi possível carregar as artes. Tentar novamente'
  retry.onclick=()=>location.reload()
  grid.after(retry)
}).finally(()=>{
  if(!previous && (input.value||tool||format.value!=='all'))scroll('novidades')
  if(previous) requestAnimationFrame(()=>window.scrollTo({top:previous.y,behavior:'instant'}))
})
