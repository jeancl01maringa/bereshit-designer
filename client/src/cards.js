import { showCover } from './catalog-images.js'
import {bind} from './biblioteca.js'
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
      bind(btn,btn.classList.contains('fav-btn')?'like':'save',Number(card.dataset.id))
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
    img.loading='lazy'
    img.alt=p.title
    showCover(img,p.imageUrl,480)
    if(!p.isPro&&p.licenseType!=='premium')card.querySelector('[title="Modelo Pro"]')?.remove()
    return card
}

let touchedCard
let hideActions
document.addEventListener('pointerdown', event => {
  if (event.pointerType !== 'touch') return
  clearTimeout(hideActions)
  touchedCard?.removeAttribute('data-touch-active')
  touchedCard = event.target.closest('.poster-card')
  touchedCard?.setAttribute('data-touch-active','')
}, {passive:true})
function scheduleHide(){
  clearTimeout(hideActions)
  hideActions = setTimeout(()=>touchedCard?.removeAttribute('data-touch-active'),1800)
}
document.addEventListener('pointerup',scheduleHide,{passive:true})
document.addEventListener('pointercancel',scheduleHide,{passive:true})
