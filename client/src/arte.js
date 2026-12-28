import { mountSearch } from './busca.js'
import './inicio.css'
import layout from './inicio.html?raw'
import detail from './arte.html?raw'

const q = selector => document.querySelector(selector)
const set = (selector, value) => { q(selector).textContent = value }
q('#root').innerHTML = layout.replace(/<main\b[\s\S]*?<\/main>/, () => detail)
const header = q('header')
for (const a of header.querySelectorAll('a[href^="#"]')) {
  a.href = a.hash === '#novidades'
    ? '/?ferramenta=' + encodeURIComponent(a.textContent.trim()) + '#novidades'
    : '/' + a.hash
}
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
const back = q('#arte a')
if (document.referrer && new URL(document.referrer).origin === location.origin && history.length > 1) {
  back.onclick = event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return
    event.preventDefault()
    history.back()
  }
}
const premium = p => p.isPro || p.licenseType === 'premium'
const format = p => (p.formato || 'Cartaz').toUpperCase()
const url = p => '/artes/'+p.id+'-'+p.title.normalize('NFD').toLowerCase().replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/-$/,'')
function toggleAction(selector, label, id) {
  const btn = q(selector)
  const key = 'bereshit:'+label+' arte:'+id
  function paint(active) {
    btn.setAttribute('aria-pressed', String(active))
    btn.firstElementChild.style.fontVariationSettings = active ? "'FILL' 1" : "'FILL' 0"
    btn.lastElementChild.textContent = active ? (label==='Salvar' ? 'Salvo' : 'Favoritado') : label
  }
  try { paint(localStorage.getItem(key)==='1') } catch { paint(false) }
  btn.onclick = () => {
    const active = btn.getAttribute('aria-pressed')!=='true'
    paint(active)
    try { localStorage.setItem(key,active?'1':'0') } catch {}
  }
}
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
  const first = q('.format-option-btn')
  const dots = q('[role="tablist"]')
  const dot = dots.firstElementChild
  const toggle = q('#toggle-formats-btn')
  toggle.firstElementChild.textContent = items.length === 1 ? '1 opção' : items.length+' opções'
  toggle.disabled = dots.hidden = q('#toggle-formats-chevron').hidden = items.length===1
  const options = items.map((item,i)=>{
    const button = first.cloneNode(true)
    button.dataset.formatOption = format(item)
    button.querySelector('.text-label-lg').textContent = format(item)
    if (!premium(item)) button.querySelector('.rounded-full.bg-dark-surface-container-highest').textContent='Grátis'
    const img = button.querySelector('img')
    img.onload = () => {
      const size = img.naturalWidth+'×'+img.naturalHeight+'px'
      button.querySelector('.font-mono').textContent = size
      if(!i) set('#detail-dimensions','Resolução original de '+size)
    }
    img.src = item.imageUrl
    const indicator = dot.cloneNode(true)
    indicator.setAttribute('aria-label',format(item))
    indicator.dataset.slide = String(i)
    indicator.setAttribute('aria-selected',String(!i))
    if (i) {
      button.hidden = true
      button.querySelector('.format-status-label').textContent='Selecionar'
      button.querySelector('.format-status-dot').hidden=true
      indicator.className='preview-dot w-2.5 h-2.5 rounded-full bg-dark-surface-container-highest hover:bg-muted-gray'
      button.onclick = indicator.onclick = () => location.replace(url(item))
    } else button.disabled=true
    dots.append(indicator)
    first.parentElement.append(button)
    return button
  })
  first.remove()
  dot.remove()
  toggle.onclick=()=>{
    const open=toggle.getAttribute('aria-expanded')!=='true'
    toggle.setAttribute('aria-expanded',String(open))
    q('#toggle-formats-chevron').style.transform=open?'rotate(180deg)':''
    options.slice(1).forEach(button=>{button.hidden=!open})
  }
}
function render(p,posts) {
  const img=q('#artwork-preview-img')
  img.alt=p.title
  img.src=p.imageUrl
  document.title=p.title+' — Bereshit Designer'
  set('#arte h1',p.title)
  set('#preview-format-badge span',format(p))
  set('#spec-format-value',format(p))
  set('#spec-id','#'+p.id)
  set('#spec-likes-count',p.likeCount ?? 0)
  const author=p.authorName || 'Bereshit Designer'
  set('#artist',author)
  const count=posts.filter(x=>(x.authorName || 'Bereshit Designer')===author).length
  set('#artist-count',count+(count===1?' arte postada':' artes postadas'))
  if(!premium(p)){
    q('#arte [title="Modelo Pro"]').hidden=true
    q('[data-component-id="badge-premium"]').textContent='Grátis'
  }
  const canva = /^https:\/\/(www\.)?canva\.com\//i.test(p.canvaUrl || '')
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
  if(premium(p)){
    action.firstElementChild.textContent='crown'
    action.lastElementChild.textContent='Ver planos Premium'
    action.onclick=()=>location.assign('/planos')
  } else if(canva) action.onclick=()=>window.open(p.canvaUrl,'_blank','noopener,noreferrer')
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
  variants(p,posts)
  toggleAction('#action-favorite-btn','Favoritar',p.id)
  toggleAction('#action-save-btn','Salvar',p.id)
  q('#loading').hidden=true
  q('#arte section').hidden=false
}
async function load() {
  const key=decodeURIComponent(location.pathname.split('/')[2])
  const id=/^(\d+)(?:-|$)/.exec(key)?.[1]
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
