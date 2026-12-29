import pdfIcon from './lesson-pdf.webp'
import { youtubeId, duration, loadYoutubePoster } from '../../shared/course-video'
import './lesson-room.css'

function el(parent, tag, css = '', text = '') {
  const node = document.createElement(tag)
  node.className = css
  node.textContent = text
  parent.append(node)
  return node
}
const glyphs = {
  arrow_back: 'M20 12H4m7-7-7 7 7 7',
  smart_display: 'M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1ZM10 9l5 3-5 3Z',
  play_arrow: 'M7 5l11 7-11 7Z',
  volume_up: 'M3 9h4l5-4v14l-5-4H3Zm13 0q3 3 0 6m3-9q5 6 0 12',
  volume_off: 'M3 9h4l5-4v14l-5-4H3Zm13 0 6 6m0-6-6 6',
  settings: 'M10 3l.6-1h2.8l.6 2.5 2.4 1.2 2.5-.8 1.9 2.4-1.4 2.3.5 2.4 2 1.8-1 3-2.7.1-1.8 1.7-.2 2.6-3 .7-1.8-2-2.4-.4-2.2 1.3-2.1-2.3.9-2.7L4.3 14 2 13.2v-3L4.5 9l1-2-.7-2.4L7.2 3 9 4.5Zm5.4 9a3.4 3.4 0 1 1-6.8 0 3.4 3.4 0 1 1 6.8 0Z',
  fullscreen: 'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
  send: 'M3 4l18 8-18 8 2-8ZM5 12h15',
  star: 'M12 2.4l2.9 6.1 6.6.9-4.8 4.8 1.2 6.7-5.9-3.2-5.9 3.2 1.2-6.7-4.8-4.8 6.6-.9Z',
  radio_button_unchecked: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0Z',
  expand_less: 'M7 14l5-5 5 5',
  expand_more: 'M7 10l5 5 5-5'
}
glyphs.check_circle = glyphs.radio_button_unchecked+'M8 12l3 3 5-6'
function icon(parent, name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg')
  const path = document.createElementNS(svg.namespaceURI,'path')
  path.setAttribute('d',glyphs[name])
  svg.setAttribute('viewBox','0 0 24 24')
  svg.setAttribute('aria-hidden','true')
  svg.append(path)
  parent.append(svg)
  return path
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
function connectPlayer(frame, lessonId, onDuration) {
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
    let recorded = false
    function update({target}) {
      const seconds = Math.round(target.getDuration())
      if(seconds>0) onDuration(seconds)
      const state = target.getPlayerState()
      if(state===YT.PlayerState.PAUSED || state===YT.PlayerState.ENDED) recorded=false
      if(state!==YT.PlayerState.PLAYING || recorded || !frame.isConnected) return
      recorded=true
      fetch('/api/lessons/'+lessonId+'/play',{
        method:'POST',headers:{'Content-Type':'application/json'},body:'{}',keepalive:true
      }).then(res=>{if(!res.ok) recorded=false}).catch(()=>{recorded=false})
    }
    player = new YT.Player(frame, {events:{onReady:update,onStateChange:update}})
  })
  return ()=>player?.destroy()
}

function videoPreview(view, lesson, label, onDuration) {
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
  const poster = el(box,'img','lr-poster')
  loadYoutubePoster(poster,video)
  const badge = el(box,'span','lr-tag')
  icon(badge,'smart_display')
  badge.append(label)
  const external = el(box,'a','lr-tag lr-source','YouTube ↗')
  external.href = 'https://www.youtube.com/watch?v='+video
  external.target = '_blank'
  external.rel = 'noopener noreferrer'
  const play = button(box,'lr-play','Reproduzir '+lesson.title,'play_arrow')
  poster.onclick = ()=>play.click()
  const controls = el(box,'div','lr-controls')
  const seek = el(controls,'input','lr-seek')
  seek.type = 'range'
  seek.min = 0
  seek.max = lesson.duration || 0
  seek.value = 0
  seek.disabled = !lesson.duration
  seek.setAttribute('aria-label','Iniciar em')
  const barPlay = button(controls,'','Reproduzir','play_arrow')
  const sound = button(controls,'','Iniciar sem som')
  const speaker = icon(sound,'volume_up')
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
    speaker.setAttribute('d',muted?glyphs.volume_off:glyphs.volume_up)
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
    destroy = connectPlayer(frame,lesson.id,onDuration)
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
  submit.append('Enviar')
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
  input.oninput = ()=>{feedback.textContent='';lesson.draft=input.value;update()}
  function show(item) {
    const row = el(thread,'article','lr-comment')
    avatar(row,item)
    const body = el(row,'div')
    const title = el(body,'div','lr-flex')
    el(title,'strong','',item.username || 'Aluno')
    const date = new Date(item.created_at)
    const time = el(title,'time','',relative(date))
    time.dateTime = date.toISOString()
    time.title = date.toLocaleString('pt-BR')
    el(body,'p','',item.comment)
    if(item.reply){
      const reply = el(body,'div','lr-reply')
      const author = el(reply,'div','lr-flex')
      el(author,'strong','',item.reply_author ? item.reply_author+' • Equipe' : 'Equipe Bereshit')
      if(item.replied_at){
        const date = new Date(item.replied_at)
        const when = el(author,'time','',relative(date))
        when.dateTime = date.toISOString()
        when.title = date.toLocaleString('pt-BR')
      }
      el(reply,'p','',item.reply)
    }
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
      await post(url,{comment:input.value.trim()})
      input.value = lesson.draft = ''
      feedback.textContent='Comentário enviado para aprovação.'
    } catch { feedback.textContent='Não foi possível enviar. Tente novamente.' }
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
      const image = el(link,'img','lr-pdf')
      image.alt = ''
      image.width = image.height = 28
      image.src = pdfIcon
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
        // Reuse durations returned by YouTube during this browser session.
        const key = youtubeId(lesson.content||'')
        if(key && !lesson.duration){
          try {lesson.duration = Number(sessionStorage.getItem('duration:'+key))||null} catch {}
        }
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
      check.setAttribute('d',lesson.isCompleted?glyphs.check_circle:glyphs.radio_button_unchecked)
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
      const {lesson,number,index} = row
      document.title = lesson.title+' • '+course.title+' | Bereshit Designer'
      destroyPlayer = videoPreview(view,lesson,'Módulo '+number+' • Aula '+index,seconds=>{
        if(lesson.duration!==seconds){
          lesson.duration=seconds
          try {sessionStorage.setItem('duration:'+youtubeId(lesson.content),String(seconds))} catch {}
          refresh()
        }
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
