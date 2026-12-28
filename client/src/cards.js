import { fileTypes } from './busca.js'
const normalize = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
export function prepareCards(grid){
  for (const card of grid.children) {
    const img=card.querySelector('img')
    const link=document.createElement('a')
    link.className='block w-full h-full focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-bellator-glow'
    const slug=normalize(card.dataset.title).replace(/[^a-z0-9]+/g,'-').replace(/-$/,'')
    link.href='/artes/'+card.dataset.id+'-'+slug
    img.replaceWith(link)
    link.append(img)
    card.querySelector('[title="Modelo Pro"]')?.classList.add('pointer-events-none')
    for(const btn of card.querySelectorAll('button')){
      const key='bereshit:'+btn.getAttribute('aria-label')+':'+card.dataset.id
      function render(active){
        btn.setAttribute('aria-pressed',String(active))
        btn.firstElementChild.style.fontVariationSettings=active?"'FILL' 1":"'FILL' 0"
        btn.style.color=active?'#6889ff':''
      }
      const restore=()=>{try{render(localStorage.getItem(key)==='1')}catch{render(false)}}
      restore()
      btn.addEventListener('restore-state',restore)
      btn.onclick=()=>{
        const active=btn.getAttribute('aria-pressed')!=='true'
        render(active)
        try{localStorage.setItem(key,active?'1':'0')}catch{}
      }
    }
  }
}

export function createCard(template,p){
    const card=template.cloneNode(true)
    card.dataset.id=String(p.id)
    card.dataset.title=p.title
    card.dataset.tags=Array.isArray(p.tags) ? p.tags.map(t=>typeof t==='string'?t:t?.name).join(' ') : ''
    card.dataset.files=JSON.stringify(fileTypes(p))
    card.dataset.category=normalize(p.categoryName||p.category?.name||'').replace('santa ceia','ceia')
    card.dataset.format=normalize(p.formato||'feed').replace('cartaz','cartaz feed')+' '+normalize(String(p.format||''))
    const img=card.querySelector('img')
    img.loading='lazy';img.src=p.imageUrl;img.alt=p.title
    if(!p.isPro&&p.licenseType!=='premium')card.querySelector('[title="Modelo Pro"]')?.remove()
    return card
}
