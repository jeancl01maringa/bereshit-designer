import { showCover } from './catalog-images.js'
import {bind,api,user,isPro} from './biblioteca.js'
import { mountCatalogPage } from './catalog-shell.js'
import detail from './arte.html?raw'

const q = selector => document.querySelector(selector)
const set = (selector, value) => { q(selector).textContent = value }
mountCatalogPage(detail)
const back = q('#arte a')
let adminPreview = false
if (document.referrer && new URL(document.referrer).origin === location.origin && history.length > 1) {
  back.onclick = event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return
    event.preventDefault()
    history.back()
  }
}
const premium = p => p.isPro || p.licenseType === 'premium'
const format = p => (p.formato || 'Cartaz').toUpperCase()
const url = p => adminPreview ? '/preview/'+p.id : '/artes/'+p.id+'-'+p.title.normalize('NFD').toLowerCase().replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/-$/,'')
q('#action-share-btn').onclick = async () => {
  try {
    if (navigator.share) return await navigator.share({title:document.title,url:location.href})
    await navigator.clipboard.writeText(location.href)
    set('#share-btn-label','Copiado!')
    setTimeout(()=>set('#share-btn-label','Compartilhar'),2200)
  } catch (error) {
    if(error.name!=='AbortError') window.prompt('Copie o link da arte',location.href)
  }
}
function variants(p, posts) {
  const items = [p,...posts.filter(x=>p.groupId && x.groupId===p.groupId && x.id!==p.id)]
  const current = q('.format-option-btn')
  const dots = q('[role="tablist"]')
  const dot = dots.firstElementChild
  const toggle = q('#toggle-formats-btn')
  toggle.firstElementChild.textContent = items.length === 1 ? '1 opção' : items.length+' opções'
  dots.hidden = items.length===1
  const alternatives = q('#format-alternatives')
  const panel = alternatives.parentElement
  const template = current.cloneNode(true)
  items.forEach((item,i)=>{
    const button = i ? template.cloneNode(true) : current
    button.dataset.formatOption = format(item)
    button.querySelector('.text-label-lg').textContent = format(item)
    if (!premium(item)) button.querySelector('.rounded-full.bg-dark-surface-container-highest').textContent='Grátis'
    const img = button.querySelector('img')
    img.onload = () => {
      const size = img.naturalWidth+'×'+img.naturalHeight+'px'
      button.querySelector('.font-mono').textContent = size
      if(!i) set('#detail-dimensions','Resolução original de '+size)
    }
    showCover(img,item.imageUrl)
    const indicator = dot.cloneNode(true)
    indicator.setAttribute('aria-label',format(item))
    indicator.dataset.slide = String(i)
    indicator.setAttribute('aria-selected',String(!i))
    if (i) {
      button.querySelector('.format-status-label').textContent='Selecionar'
      button.querySelector('.format-status-dot').hidden=true
      indicator.className='preview-dot w-2.5 h-2.5 rounded-full bg-dark-surface-container-highest hover:bg-muted-gray'
      button.onclick = indicator.onclick = () => location.replace(url(item))
      alternatives.append(button)
    }
    dots.append(indicator)
  })
  dot.remove()
  if(items.length===1) {
    const note=document.createElement('p')
    note.className='text-label-sm text-dark-on-surface-variant'
    note.textContent='Esta arte está disponível somente em '+format(p)+'.'
    alternatives.append(note)
  }
  current.querySelector('.format-status-dot').after(toggle.querySelector('.format-chevron').cloneNode(true))
  current.setAttribute('aria-controls',alternatives.id)
  function expand(open){
    alternatives.hidden=!open
    for(const trigger of [toggle,current]) trigger.setAttribute('aria-expanded',String(open))
  }
  expand(false)
  toggle.onclick=current.onclick=()=>expand(alternatives.hidden)
  panel.addEventListener('keydown',event=>{
    if(event.key==='Escape' && !alternatives.hidden){
      expand(false)
      current.focus()
    }
  })
  document.addEventListener('click',event=>{
    if(!alternatives.hidden && !panel.contains(event.target)) expand(false)
  })
}
function render(p,posts) {
  if(adminPreview){
    back.href='/admin/postagens'
    const label=document.createElement('span')
    label.className='text-muted-gray text-label-sm'
    const status = {rascunho:'Rascunho',aprovado:'Aprovado',rejeitado:'Rejeitado'}
    label.textContent='Prévia administrativa · '+(status[p.status] || p.status)+(p.isVisible===false?' · Oculta':'')
    back.after(label)
    if(p.status!=='aprovado' || p.isVisible===false){
      const share=q('#action-share-btn')
      share.hidden=true
      share.parentElement.style.gridTemplateColumns='repeat(2,minmax(0,1fr))'
    }
  }
  const img=q('#artwork-preview-img')
  img.alt=p.title
  img.fetchPriority='high'
  showCover(img,p.imageUrl)
  document.title=p.title+' — Bereshit Designer'
  set('#arte h1',p.title)
  set('#preview-format-badge span',format(p))
  set('#spec-format-value',format(p))
  set('#spec-id','#'+p.id)
  set('#spec-likes-count',p.likeCount ?? 0)
  const author=p.authorName || 'Bereshit Designer'
  set('#artist',author)
  const count=p.authorCount ?? posts.filter(x=>(x.authorName || 'Bereshit Designer')===author).length
  set('#artist-count',count+(count===1?' arte postada':' artes postadas'))
  if(!premium(p)){
    q('#arte [title="Modelo Pro"]').hidden=true
    q('[data-component-id="badge-premium"]').textContent='Grátis'
  }
  const canva = p.hasCanva || /^https:\/\/(www\.)?canva\.com\//i.test(p.canvaUrl || '')
  const type=canva?'Canva':(/\.(png|webp|jpg|jpeg)(?:\?|$)/i.exec(p.imageUrl)?.[1]?.toUpperCase() || 'Imagem')
  set('#spec-type',type)
  set('#detail-category',p.categoryName || format(p))
  set('#detail-site',premium(p)?'Conteúdo Premium':'Acesso gratuito')
  const action=q('#edit-canva-btn')
  if(!canva){
    q('#benefit').previousElementSibling.replaceWith(q('#detail-category').previousElementSibling.cloneNode(true))
    set('#benefit','Arquivo em '+type)
    action.firstElementChild.textContent='download'
    action.lastElementChild.textContent='Baixar '+type
  }
  const baseLabel=action.lastElementChild.textContent
  const baseIcon=action.firstElementChild.textContent
  function access(){
    action.disabled=premium(p) && user===undefined
    action.lastElementChild.textContent=baseLabel
    action.firstElementChild.textContent=baseIcon
    const offer = premium(p) && user !== undefined && (p.hasCanva || (!isPro(user) && !user?.isAdmin))
    q('#premium-notice').hidden = !offer
    action.style.background = offer ? 'linear-gradient(90deg, #FFE066 0%, #F5A623 50%, #D96B08 100%)' : ''
    action.style.color = offer ? '#211608' : ''
    if(offer){
    action.firstElementChild.textContent='crown'
    action.lastElementChild.textContent='Torne-se premium'
    action.onclick=()=>location.assign('/planos')
  } else if(canva) action.onclick=()=>{
    if(user)api('edit/'+p.id,'PUT',{active:true}).catch(()=>console.warn('Histórico indisponível'))
    window.open(p.canvaUrl,'_blank','noopener,noreferrer')
  }
  else action.onclick=()=>{
    const download=new URL(p.imageUrl,location.origin)
    if(download.protocol!=='https:' && download.origin!==location.origin)return
    const file='bereshit-'+p.id+'.'+type.toLowerCase()
    download.searchParams.set('download',file)
    const a=document.createElement('a')
    a.href=download.href
    a.download=file
    a.click()
  }
  }
  access()
  document.addEventListener('librarychange',access)
  variants(p,posts)
  bind(q('#action-favorite-btn'),'like',p.id)
  bind(q('#action-save-btn'),'save',p.id)
  window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
  if(p.userId){
    const follow=document.createElement('button')
    q('#artist').parentElement.parentElement.append(follow)
    bind(follow,'follow',p.userId)
  }
  q('#loading').hidden=true
  q('#arte section').hidden=false
}
async function load() {
  const key=decodeURIComponent(location.pathname.split('/')[2])
  const id=/^(\d+)(?:-|$)/.exec(key)?.[1]
  if(location.pathname.startsWith('/preview/') && id){
    const preview=await fetch('/api/admin/posts/'+id+'/preview',{cache:'no-store'})
    if(preview.ok){
      const posts=await preview.json()
      const post=posts.find(item=>String(item.id)===id)
      if(!post)return set('#loading','Esta postagem não foi encontrada.')
      adminPreview=true
      return render(post,posts)
    }
    if(preview.status===404)return set('#loading','Esta postagem não foi encontrada.')
    // Visitors can still open approved posts via previously shared preview links.
    if(preview.status!==401 && preview.status!==403)throw Error('Prévia indisponível')
  }
  const response=await fetch('/api/posts/visible')
  if(!response.ok)throw Error('Catálogo indisponível')
  const posts=await response.json()
  const post=posts.find(item=>String(item.id)===id || item.uniqueCode===key)
  if(!post)return set('#loading','Esta arte não está disponível.')
  render(post,posts)
}
load().catch(error=>{
  console.error(error)
  set('#loading','Não foi possível carregar a arte. Atualize a página para tentar novamente.')
})
