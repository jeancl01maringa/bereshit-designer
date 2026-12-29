import { youtubeId, duration } from '../../shared/course-video'
import './lesson-room.css'

function el(parent, tag, css = '', text = '') {
  const node = document.createElement(tag)
  node.className = css
  node.textContent = text
  parent.append(node)
  return node
}
function icon(parent, name) {
  const i = el(parent, 'span', 'material-symbols-outlined', name)
  i.setAttribute('aria-hidden','true')
  return i
}
function button(parent, css, label, glyph) {
  const b = el(parent,'button',css)
  b.type = 'button'
  b.title = label
  b.setAttribute('aria-label',label)
  if(glyph) icon(b,glyph)
  return b
}
const pad = n => String(n).padStart(2,'0')
const plural = (n, one, many) => n+' '+(n===1 ? one : many)
const fileSize = n => n>=1048576 ? (n/1048576).toFixed(1).replace('.',',')+' MB' : Math.ceil(n/1024)+' KB'
async function post(url, data) {
  const res = await fetch(url, {method:'POST', headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
  if(!res.ok) throw Error()
  return res.json()
}

let api
function connectPlayer(frame, onDuration) {
  if(!api) api = new Promise(resolve=>{
    if(window.YT?.Player) return resolve(window.YT)
    window.onYouTubeIframeAPIReady = ()=>resolve(window.YT)
    const script = document.createElement('script')
    script.src = 'https://www.youtube.com/iframe_api'
    document.head.append(script)
  })
  // The iframe retains YouTube's own controls if the optional API cannot load.
  let player
  api.then(YT=>{
    if(!frame.isConnected) return
    function update({target}) {
      const seconds = Math.round(target.getDuration())
      if(seconds>0) onDuration(seconds)
    }
    player = new YT.Player(frame, {events:{onReady:update,onStateChange:update}})
  })
  return ()=>player?.destroy()
}

function videoPreview(view, lesson, label, heading, onDuration) {
  const video = lesson.type==='video' && youtubeId(lesson.content||'')
  if(!video) {
    if(lesson.type==='text') el(view,'p','lr-card',lesson.content)
    else if(/^https?:\/\//i.test(lesson.content||'')){
      const link = el(view,'a','lr-card','Abrir conteúdo da aula ↗')
      link.href = lesson.content
      link.target = '_blank'
      link.rel = 'noopener noreferrer'
    } else el(view,'p','lr-card','Vídeo indisponível.')
    return
  }
  const box = el(view,'div','lr-video')
  const badge = el(box,'span','lr-tag')
  icon(badge,'smart_display')
  badge.append(label)
  const external = el(box,'a','lr-tag lr-source','YouTube ↗')
  external.href = 'https://www.youtube.com/watch?v='+video
  external.target = '_blank'
  external.rel = 'noopener noreferrer'
  const play = button(box,'lr-play','Reproduzir '+lesson.title,'play_arrow')
  el(box,'span','lr-video-name',heading)
  const controls = el(box,'div','lr-controls')
  const seek = el(controls,'input','lr-seek')
  seek.type = 'range'
  seek.min = 0
  seek.max = lesson.duration || 0
  seek.value = 0
  seek.disabled = !lesson.duration
  seek.setAttribute('aria-label','Iniciar em')
  const barPlay = button(controls,'','Reproduzir','play_arrow')
  const sound = button(controls,'','Iniciar sem som','volume_up')
  const clock = el(controls,'code')
  seek.oninput = ()=>{
    const time = Number(seek.value)
    seek.style.setProperty('--played',(time/(lesson.duration||1)*100)+'%')
    clock.textContent = duration(time)+(lesson.duration?' / '+duration(lesson.duration):'')
    seek.setAttribute('aria-valuetext',duration(time))
  }
  seek.oninput()
  let muted = false
  sound.onclick = ()=>{
    muted = !muted
    sound.setAttribute('aria-pressed',String(muted))
    sound.title = muted?'Iniciar com som':'Iniciar sem som'
    sound.setAttribute('aria-label',sound.title)
    sound.firstChild.textContent = muted?'volume_off':'volume_up'
  }
  const options = button(controls,'lr-settings','Opções de reprodução','settings')
  const menu = el(box,'div','lr-menu')
  menu.hidden = true
  const start = button(menu,'','Reproduzir do início')
  start.textContent = start.title
  const quiet = button(menu,'','Reproduzir sem som')
  quiet.textContent = quiet.title
  const link = external.cloneNode(true)
  link.className = ''
  link.textContent = 'Assistir no YouTube ↗'
  menu.append(link)
  options.onclick = ()=>{
    menu.hidden = !menu.hidden
    options.setAttribute('aria-expanded', String(!menu.hidden))
  }
  menu.onkeydown = e=>{if(e.key==='Escape'){options.click(); options.focus()}}
  const full = button(controls,'','Tela cheia','fullscreen')
  full.onclick = async ()=>{
    try {
      if(document.fullscreenElement) await document.exitFullscreen()
      else if(box.requestFullscreen) await box.requestFullscreen()
      else play.click()
    } catch { play.click() }
  }
  let destroy
  play.onclick = barPlay.onclick = ()=>{
    const frame = document.createElement('iframe')
    frame.id = 'lesson-player-'+lesson.id
    frame.title = lesson.title
    frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'
    frame.allowFullscreen = true
    frame.referrerPolicy = 'strict-origin-when-cross-origin'
    const params = new URLSearchParams({autoplay:1,enablejsapi:1,playsinline:1,origin:location.origin,start:seek.value,mute:muted?1:0})
    frame.src = 'https://www.youtube-nocookie.com/embed/'+video+'?'+params
    box.replaceChildren(frame)
    destroy = connectPlayer(frame,onDuration)
  }
  start.onclick = ()=>{seek.value=0; play.click()}
  quiet.onclick = ()=>{muted=true; play.click()}
  return ()=>destroy?.()
}

function avatar(parent,user) {
  const name = user.username || 'Aluno'
  const avatar = el(parent,'span','lr-avatar',name[0].toUpperCase())
  if(/^https:\/\//i.test(user.profile_image||'')){
    const img = el(avatar,'img')
    img.alt=''
    img.onerror = ()=>img.remove()
    img.src=user.profile_image
  }
}
function relative(date) {
  const seconds = Math.max(0,Math.floor((Date.now()-date.getTime())/1000))
  if(seconds<60) return 'agora'
  if(seconds<3600) return 'há '+Math.floor(seconds/60)+' min'
  if(seconds<86400) return 'há '+plural(Math.floor(seconds/3600),'hora','horas')
  if(seconds<172800) return 'ontem'
  return date.toLocaleDateString('pt-BR')
}

function discussion(view,lesson,student) {
  const url = '/api/lessons/'+lesson.id+'/comments'
  const card = el(view,'section','lr-card lr-comments')
  const header = el(card,'div','lr-flex')
  el(header,'h3','','Comentários')
  const count = el(header,'code')
  const form = el(card,'form')
  avatar(form,student)
  const input = el(form,'textarea')
  input.placeholder = 'Escreva sua dúvida ou comentário sobre esta aula…'
  input.setAttribute('aria-label','Seu comentário')
  input.maxLength = 2000
  input.rows = 2
  input.value = lesson.draft || ''
  const submit = el(form,'button','lr-publish')
  icon(submit,'send')
  submit.append('Publicar')
  const feedback = el(card,'div','lr-feedback')
  feedback.setAttribute('role','status')
  const thread = el(card,'div','lr-thread')
  const more = button(card,'lr-more','Carregar mais comentários')
  let total = 0, cursor, pending = false, loading = false
  function update() {
    count.textContent = plural(total,'comentário','comentários')
    submit.disabled = pending || loading || !input.value.trim()
    more.disabled = pending || loading
  }
  input.oninput = ()=>{lesson.draft=input.value;update()}
  function show(item,prepend=false) {
    const row = el(thread,'article','lr-comment')
    if(prepend) thread.prepend(row)
    avatar(row,item)
    const body = el(row,'div')
    const title = el(body,'div','lr-flex')
    el(title,'strong','',item.username || 'Aluno')
    const date = new Date(item.created_at)
    const time = el(title,'time','',relative(date))
    time.dateTime = date.toISOString()
    time.title = date.toLocaleString('pt-BR')
    el(body,'p','',item.comment)
  }
  async function load() {
    loading = true
    feedback.textContent = ''
    more.hidden = true
    update()
    try {
      const r = await fetch(url+(cursor?'?before='+cursor:''), {cache:'no-store'})
      if(!r.ok) throw Error()
      const items = await r.json()
      total = Number(r.headers.get('X-Total-Count'))
      for(const item of items) {show(item);cursor=item.id}
      more.hidden = r.headers.get('X-Has-More')!=='true'
      more.textContent = 'Carregar mais comentários'
    } catch {
      feedback.textContent='Não foi possível carregar os comentários.'
      more.hidden=false
      more.textContent='Tentar novamente'
    } finally {loading=false;update()}
  }
  more.onclick = load
  form.onsubmit = async e=>{
    e.preventDefault()
    if(submit.disabled) return
    pending = true
    feedback.textContent=''
    input.readOnly=true
    update()
    try {
      const item = await post(url,{comment:input.value.trim()})
      show({...student,...item},true)
      total++
      input.value = lesson.draft = ''
      feedback.textContent='Comentário publicado.'
    } catch { feedback.textContent='Não foi possível publicar. Tente novamente.' }
    finally {pending=false;input.readOnly=false;update()}
  }
  load()
}

function details(view,row,refresh) {
  const {lesson,module,number,heading} = row
  const card = el(view,'section','lr-card lr-about')
  const top = el(card,'div','lr-flex lr-meta')
  const name = el(top,'div','lr-name')
  el(name,'span','lr-accent','Módulo '+number+' • '+module.title)
  const title = el(name,'h2','',heading)
  title.title=heading
  const stars = el(top,'div','lr-stars')
  stars.setAttribute('role','group')
  stars.setAttribute('aria-label','Sua avaliação da aula')
  const done = button(top,'lr-done','Marcar aula como concluída')
  const message = el(card,'div','lr-feedback')
  message.setAttribute('role','status')
  function color(n) {
    Array.from(stars.children).forEach((star,i)=>{
      star.classList.toggle('lit',i<n)
      star.setAttribute('aria-pressed',String(i+1===lesson.rating))
    })
  }
  for(let n=1;n<=5;n++){
    const star = button(stars,'',plural(n,'estrela','estrelas'),'star')
    star.onmouseenter = ()=>color(n)
    star.onclick = async ()=>{
      if(lesson.savingRating) return
      lesson.savingRating = true
      message.textContent=''
      try {
        const result = await post('/api/lessons/'+lesson.id+'/rating',{rating:n})
        lesson.rating = result.rating
        message.textContent='Avaliação salva.'
      } catch {message.textContent='Não foi possível salvar a avaliação.'}
      finally {lesson.savingRating=false;refresh()}
    }
  }
  stars.onmouseleave = ()=>color(lesson.rating)
  row.updateDetails = ()=>{
    color(lesson.rating)
    done.disabled = !!lesson.saving
    done.setAttribute('aria-pressed',String(lesson.isCompleted))
    done.title = lesson.isCompleted?'Desmarcar conclusão':'Marcar aula como concluída'
    done.setAttribute('aria-label',done.title)
    done.replaceChildren()
    icon(done,lesson.isCompleted?'check_circle':'radio_button_unchecked')
    done.append(lesson.isCompleted?'Aula concluída':'Concluir aula')
  }
  done.onclick = async ()=>{
    if(lesson.saving) return
    message.textContent=''
    lesson.saving = true
    row.updateDetails()
    try {
      const data = await post('/api/course-progress',{lessonId:lesson.id,isCompleted:!lesson.isCompleted})
      lesson.isCompleted = data.is_completed
    } catch {message.textContent='O progresso não foi salvo. Tente novamente.'}
    finally {lesson.saving=false;refresh()}
  }
  if(lesson.description) {
    const label = el(card,'div','lr-flex lr-label')
    el(label,'span','','Sobre esta aula')
    const expand = button(label,'','Ver mais')
    const description = el(card,'p','lr-summary',lesson.description)
    function toggle(open) {
      description.classList.toggle('collapsed',!open)
      expand.textContent = open?'Ver menos':'Ver mais'
      expand.setAttribute('aria-label',expand.textContent)
      expand.title = expand.textContent
      expand.setAttribute('aria-expanded',String(open))
      icon(expand,open?'expand_less':'expand_more')
    }
    toggle(false)
    expand.onclick = ()=>toggle(description.classList.contains('collapsed'))
    const observer = new ResizeObserver(()=>{
      expand.hidden = description.classList.contains('collapsed') && description.scrollHeight<=description.clientHeight+1
    })
    observer.observe(description)
    row.disconnect = ()=>observer.disconnect()
  }
  if(lesson.materials?.length){
    const files = el(view,'section','lr-card lr-files')
    const header = el(files,'div','lr-flex')
    el(header,'h3','','Materiais para download')
    el(header,'code','',plural(lesson.materials.length,'arquivo','arquivos')+' PDF')
    const grid = el(files,'div','lr-downloads')
    for(const file of lesson.materials){
      const link = el(grid,'a','lr-file')
      link.href = '/api/course-materials/'+file.id
      link.download = file.name
      link.title = 'Baixar '+file.name
      icon(link,'picture_as_pdf')
      const info = el(link,'div')
      el(info,'span','',file.name)
      el(info,'code','','PDF • '+fileSize(file.size))
    }
  }
}

export function renderClassroom(course,root,list) {
  root.classList.add('lr')
  const back = root.querySelector('.course-back')
  const path = document.createElement('div')
  path.className='lr-crumb'
  back.before(path)
  back.replaceChildren()
  icon(back,'arrow_back')
  back.append('Cursos')
  path.append(back,' / ')
  path.append(root.querySelector('h1'))
  list.className='lr-layout'
  const view = el(list,'div','lr-main')
  const rail = el(list,'div','lr-rail')
  const progress = el(rail,'div','lr-card lr-progress')
  progress.setAttribute('aria-live','polite')
  const info = el(progress,'div')
  el(info,'span','lr-accent','Seu progresso')
  el(info,'h3','',course.title)
  const count = el(info,'code')
  const ring = el(progress,'span','lr-ring')
  const percent = el(ring,'code')
  const rows = [], groups = []
  let active, destroyPlayer
  for(const key of ['principal','adicional','trilhas']){
    const modules = course.modules.filter(m=>(m.section||'principal')===key && m.lessons.length)
    if(key!=='principal' && modules.length) el(rail,'h3','lr-section',key==='adicional'?'Bônus':'Trilhas')
    for(const module of modules){
      const number = pad(groups.length+1)
      const group = el(rail,'details','lr-group')
      const header = el(group,'summary')
      el(header,'span','lr-num',number)
      const heading = el(header,'div')
      el(heading,'h3','',module.title)
      const stats = el(heading,'code')
      icon(header,'expand_more')
      const items = el(group,'div','lr-items')
      groups.push({stats,module})
      module.lessons.forEach((lesson,i)=>{
        const choice = button(items,'lr-choice',lesson.title)
        const check = icon(choice,'radio_button_unchecked')
        const heading = pad(i+1)+'. '+lesson.title
        el(choice,'span','',heading)
        const time = el(choice,'code')
        const row = {module,lesson,group,heading,number,index:pad(i+1),choice,time,check}
        rows.push(row)
        choice.onclick = ()=>choose(row,true)
      })
    }
  }
  function refresh() {
    const n = rows.filter(r=>r.lesson.isCompleted).length
    const fraction = Math.round(n*100/rows.length)+'%'
    ring.style.setProperty('--percentage',fraction)
    percent.textContent = fraction
    count.textContent = n+' de '+plural(rows.length,'aula concluída','aulas concluídas')
    for(const {stats,module} of groups){
      const lessons = module.lessons
      const total = lessons.reduce((sum,l)=>sum+(l.duration||0),0)
      stats.textContent = lessons.filter(l=>l.isCompleted).length+'/'+lessons.length+
        (lessons.length===1?' concluída':' concluídas')+
        (lessons.every(l=>l.duration)?' • '+Math.ceil(total/60)+' min':'')
    }
    for(const {lesson,choice,time,check} of rows){
      check.textContent = lesson.isCompleted?'check_circle':'radio_button_unchecked'
      choice.classList.toggle('complete',lesson.isCompleted)
      choice.setAttribute('aria-label',lesson.title+(lesson.isCompleted?', concluída':''))
      time.textContent = lesson.duration?duration(lesson.duration):''
    }
    active?.updateDetails?.()
  }
  function choose(row,clicked=false) {
    if(active!==row){
      if(active){
        active.choice.removeAttribute('aria-current')
        active.disconnect?.()
        destroyPlayer?.()
      }
      active=row
      row.group.open = true
      row.choice.setAttribute('aria-current','true')
      view.replaceChildren()
      const {lesson,heading,number,index} = row
      document.title = lesson.title+' • '+course.title+' | Bereshit Designer'
      destroyPlayer = videoPreview(view,lesson,'Módulo '+number+' • Aula '+index,heading,seconds=>{
        if(lesson.duration!==seconds){lesson.duration=seconds;refresh()}
      })
      details(view,row,refresh)
      discussion(view,lesson,course.student||{})
      refresh()
    }
    if(clicked){
      history.replaceState(null,'','/cursos/'+course.id+'?aula='+row.lesson.id)
      view.firstElementChild.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'})
    }
  }
  const current = new URLSearchParams(location.search).get('aula') || location.pathname.split('/')[4]
  choose(rows.find(r=>String(r.lesson.id)===current) || rows[0])
}
