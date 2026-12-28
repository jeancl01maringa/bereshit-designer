import './busca.css'

const key = s => String(s || '').trim().toLowerCase()
const icons = {canva:'palette', png:'image', psd:'layers', jpeg:'photo', jpg:'photo', pdf:'picture_as_pdf', svg:'polyline', mp4:'movie'}
let pending
function activeFormats(){
  if (!pending) pending = fetch('/api/file-formats',{cache:'no-store'}).then(async response=>{
    if (!response.ok) throw Error('Formatos indisponíveis')
    const rows = await response.json()
    const options = new Map()
    for (const {name,icon} of rows) {
      const value = key(name)
      if (!value || options.has(value) || value==='all') continue
      const symbol = icons[value] || (/^[a-z_]+$/.test(icon || '') ? icon : 'draft')
      options.set(value,{value,name,symbol})
    }
    return [...options.values()]
  }).finally(()=>{pending=null})
  return pending
}

// O campo formato descreve a proporção da arte. Os arquivos ficam nos links e em formats.
export function fileTypes(post){
  const list = new Set()
  for (const item of Array.isArray(post.formats) ? post.formats : []) {
    if (typeof item==='string') list.add(key(item))
  }
  if (post.canvaUrl) list.add('canva')
  let data = post.formatData
  if (typeof data==='string') {
    try { data = JSON.parse(data) } catch { data = [] }
  }
  for (const variant of Array.isArray(data) ? data : []) {
    for (const link of Array.isArray(variant?.links) ? variant.links : []) {
      if (link?.provider && link.url) list.add(key(link.provider))
    }
  }
  return [...list]
}

let sequence = 0
export function mountSearch(forms, initial='all', change=()=>{}){
  let value = key(initial) || 'all'
  let disposed = false
  const all = {name:'Formato',value:'all',symbol:'grid_view'}
  let options = [all]
  const menus = forms.map(form=>{
    const input = form.querySelector('input[type=search]')
    form.classList.add('bd-search')
    form.innerHTML = `
      <div class="bd-query"><span class="material-symbols-outlined" aria-hidden="true">search</span></div>
      <div class="bd-controls">
        <div class="bd-picker">
          <button type="button" class="bd-trigger" aria-haspopup="listbox" aria-expanded="false">
            <span class="material-symbols-rounded" aria-hidden="true"></span>
            <span class="bd-label"></span>
            <span class="material-symbols-outlined" aria-hidden="true">expand_more</span>
          </button>
          <div class="bd-list" role="listbox" aria-label="Selecionar formato de arquivo" hidden></div>
        </div>
        <button type="submit" class="bd-submit"><span class="material-symbols-outlined" aria-hidden="true">search</span>Buscar</button>
      </div>`
    form.querySelector('.bd-query').append(input)
    const trigger = form.querySelector('.bd-trigger')
    const list = form.querySelector('.bd-list')
    list.id = 'bd-formats-'+(++sequence)
    trigger.setAttribute('aria-controls',list.id)
    const close = () => {
      list.hidden = true
      trigger.setAttribute('aria-expanded','false')
      form.classList.remove('bd-open')
    }
    function open(){
      menus.forEach(menu=>menu.close())
      list.hidden = false
      trigger.setAttribute('aria-expanded','true')
      form.classList.add('bd-open')
      list.style.left = ''
      list.style.right = '0'
      const rect = list.getBoundingClientRect()
      if (rect.left<8) {list.style.left = '0';list.style.right = 'auto'}
      list.querySelector('[aria-selected=true]')?.focus({preventScroll:true})
    }
    trigger.onclick = () => list.hidden ? open() : close()
    trigger.onkeydown = e => {
      if (['ArrowDown','ArrowUp'].includes(e.key)) {e.preventDefault();open()}
    }
    list.onkeydown = e => {
      if (e.key==='Escape') {close();trigger.focus();return}
      const items = [...list.querySelectorAll('[role=option]')]
      const i = items.indexOf(document.activeElement)
      const next = {ArrowDown:i+1,ArrowUp:i-1,Home:0,End:items.length-1}[e.key]
      if (typeof next==='number') {e.preventDefault();items[(next+items.length)%items.length].focus()}
    }
    const outside = e => {if (!trigger.parentElement.contains(e.target)) close()}
    document.addEventListener('pointerdown',outside)
    document.addEventListener('focusin',outside)
    function paint(message=''){
      const selected = options.find(o=>o.value===value) || all
      trigger.classList.toggle('bd-selected',selected!==all)
      trigger.firstElementChild.textContent = selected.symbol
      trigger.querySelector('.bd-label').textContent = selected.name
      trigger.setAttribute('aria-label','Filtrar por formato, '+selected.name)
      list.replaceChildren()
      for (const option of options) {
        const b = document.createElement('button')
        b.type = 'button'
        b.tabIndex = -1
        b.setAttribute('role','option')
        b.setAttribute('aria-selected',String(option===selected))
        b.classList.toggle('bd-selected',option===selected && option!==all)
        b.innerHTML = '<span class="material-symbols-rounded" aria-hidden="true"></span><span></span>'
        b.firstElementChild.textContent = option.symbol
        b.lastElementChild.textContent = option.name
        b.onclick = () => {close();trigger.focus();set(option.value);change()}
        list.append(b)
      }
      if (message) {
        const note = document.createElement('small')
        note.textContent = message
        list.append(note)
      }
    }
    const dispose = () => {
      document.removeEventListener('pointerdown',outside)
      document.removeEventListener('focusin',outside)
    }
    return {paint,close,dispose,list}
  })
  function set(next){
    value = key(next) || 'all'
    menus.forEach(menu=>menu.paint())
  }
  menus.forEach(menu=>menu.paint('Carregando…'))
  activeFormats().then(rows=>{
    if (disposed) return
    options = [all,...rows]
    const invalid = !options.some(o=>o.value===value)
    if (invalid) value='all'
    for (const menu of menus) {
      menu.paint()
      if (!menu.list.hidden) menu.list.querySelector('[aria-selected=true]').focus({preventScroll:true})
    }
    if (invalid) change()
  }).catch(()=>{if (!disposed) menus.forEach(menu=>menu.paint('Formatos indisponíveis'))})
  return {
    get value(){return value},
    set value(next){set(next)},
    dispose(){disposed=true;menus.forEach(menu=>menu.dispose())}
  }
}
