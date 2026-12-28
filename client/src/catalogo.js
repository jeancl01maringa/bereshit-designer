const select = s => document.querySelector(s)
const all = s => Array.from(document.querySelectorAll(s))
const input = select('#search-input-01')
const compact = select('#header-search-input')
const format = select('#format-select')
const grid = select('#posters-grid')
const template = grid.firstElementChild.cloneNode(true)
const normalize = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
let category = '', tool = ''
function filter() {
  let total = 0
  for (const card of grid.children) {
    const data = card.dataset
    const query = normalize(input.value)
    const words = normalize(data.title+' '+data.category+' '+data.format)
    card.hidden = Boolean((category && category!==data.category) ||
      (format.value!=='all' && !data.format.includes(format.value)) ||
      (tool && !words.includes(tool)) || !words.includes(query))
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
format.onchange=filter
for(const btn of all('.category-card')) btn.onclick=()=>{
  const next=category===btn.dataset.categoryFilter?'':btn.dataset.categoryFilter
  reset();category=next;filter();scroll('novidades')
}
for(const a of all('nav a')) a.onclick=()=>{
  reset()
  if(a.hash==='#novidades') tool=normalize(a.textContent)
  filter()
}
for(const btn of all('.rail-btn')) btn.onclick=()=>{
  const key=btn.dataset.railFilter
  reset()
  if(key==='all'||key==='categorias') return scroll(key==='all'?'inicio':'categorias')
  if(key==='aplicativos') return location.assign('/ferramentas')
  tool=normalize(btn.title);filter();scroll('novidades')
}
select('#categories-next-btn').onclick=()=>location.assign('/categorias')
select('[data-component-id="button-secondary"]').onclick=()=>location.assign('/auth/register')
select('[data-component-id="button-primary"]').onclick=()=>location.assign('/auth/login')
const preview=document.createElement('dialog')
preview.innerHTML='<form method="dialog"><button aria-label="Fechar prévia">Fechar ×</button></form><img alt="">'
document.body.append(preview)
function prepare(){
  for (const card of grid.children) {
    const img=card.querySelector('img')
    img.tabIndex=0
    img.setAttribute('role','button')
    img.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();img.click()}}
    card.onclick=e=>{
      if(e.target.closest('button'))return
      preview.querySelector('button').textContent='Fechar ×'
      let caption=preview.querySelector('p')
      if(!caption){caption=document.createElement('p');preview.append(caption)}
      caption.textContent=card.dataset.title
      const full=preview.querySelector('img')
      full.src=img.src;full.alt=img.alt;preview.showModal()
    }
    for(const btn of card.querySelectorAll('button')){
      const key='bereshit:'+btn.ariaLabel+':'+(card.dataset.id||img.getAttribute('src'))
      function render(active){
        btn.setAttribute('aria-pressed',String(active))
        btn.firstElementChild.style.fontVariationSettings=active?"'FILL' 1":"'FILL' 0"
        btn.style.color=active?'#6889ff':''
      }
      try{render(localStorage.getItem(key)==='1')}catch{render(false)}
      btn.onclick=()=>{
        const active=btn.getAttribute('aria-pressed')!=='true'
        render(active)
        try{localStorage.setItem(key,active?'1':'0')}catch{}
      }
    }
  }
  filter()
}
prepare()
async function loadCatalog(){
  if(location.protocol==='file:') return
  const response=await fetch('/api/posts/visible')
  if(!response.ok)return
  const data=await response.json()
  const posts=Array.isArray(data)?data:data.posts
  if(!Array.isArray(posts))return
  const cards=[]
  for(const p of posts){
    if(!p.id||!p.title||!p.imageUrl)continue
    const card=template.cloneNode(true)
    card.dataset.id=String(p.id)
    card.dataset.title=p.title
    card.dataset.category=normalize(p.categoryName||p.category?.name||'').replace('santa ceia','ceia')
    card.dataset.format=normalize(p.formato||'feed').replace('cartaz','feed')+' '+normalize(String(p.format||''))
    const img=card.querySelector('img')
    img.loading='lazy';img.src=p.imageUrl;img.alt=p.title
    if(!p.isPro&&p.licenseType!=='premium')card.querySelector('[title="Modelo Pro"]')?.remove()
    cards.push(card)
  }
  if(cards.length){
    for(const button of all('.category-card')){
      const group=cards.filter(card=>card.dataset.category===button.dataset.categoryFilter)
      const count=button.querySelector('.tabular-nums')
      if(count) count.textContent=group.length+(group.length===1?' arte':' artes')
      button.querySelectorAll('img').forEach((img,i)=>{
        if(group.length) img.src=group[i%group.length].querySelector('img').src
      })
    }
    grid.replaceChildren(...cards);prepare()
  }
}
loadCatalog().catch(()=>console.warn('Catálogo indisponível. Exibindo modelos de referência.'))
