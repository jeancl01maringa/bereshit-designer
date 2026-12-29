import { mountCatalogPage } from './catalog-shell.js'
import { showCover } from './catalog-images.js'
import './cursos.css'

const id = location.pathname.split('/')[2]
const login = '/auth/login?returnTo=' + encodeURIComponent(location.pathname)
mountCatalogPage(`
  <main id="courses" class="flex-1 min-w-0">
    ${id ? '<a class="course-back" href="/cursos">← Todos os cursos</a>' : ''}
    <h1 class="font-display text-headline-lg md:text-display-lg-mobile">Cursos</h1>
    <p class="course-status" role="status">Carregando…</p>
    <section class="course-list" aria-label="Cursos disponíveis"></section>
  </main>`)
document.title = 'Cursos | Bereshit Designer'
document.querySelectorAll('a[href="/cursos"]:not(.course-back)').forEach(link=>link.setAttribute('aria-current','page'))
document.querySelector('header nav a:first-child').classList.remove('text-dark-on-surface')
const home = document.querySelector('[data-rail-filter="all"]')
home.classList.remove('bg-light-on-primary','text-dark-background')
home.classList.add('text-dark-on-surface-variant')
document.querySelector('header [data-component-id="button-primary"]').onclick = () => location.assign(login)
const root = document.querySelector('#courses')
const status = root.querySelector('[role=status]')
const list = root.querySelector('section')

function add(parent, tag, text, className) {
  const node = document.createElement(tag)
  if (text) node.textContent = text
  if (className) node.className = className
  parent.append(node)
  return node
}

function cover(parent, url, width) {
  const container = add(parent, 'div', '', 'course-cover')
  if (url) {
    const image = add(container, 'img')
    image.alt = ''
    image.loading = 'lazy'
    showCover(image, url, width)
  } else {
    add(container, 'span', 'play_arrow', 'material-symbols-outlined').ariaHidden = 'true'
  }
}

function renderList(courses) {
  if (!courses.length) {
    status.textContent = 'Ainda não há cursos disponíveis.'
    return
  }
  status.hidden = true
  if (courses.length > 1) {
    const input = document.createElement('input')
    input.type = 'search'
    input.placeholder = 'Buscar cursos'
    input.setAttribute('aria-label',input.placeholder)
    status.before(input)
    input.oninput = () => {
      const query = input.value.trim().toLocaleLowerCase('pt-BR')
      for (const item of list.children) item.hidden = !item.textContent.toLocaleLowerCase('pt-BR').includes(query)
      status.textContent = 'Nenhum curso encontrado.'
      status.hidden = !!list.querySelector('a:not([hidden])')
    }
  }
  for (const course of courses) {
    const card = add(list,'a','','course-card')
    card.href = '/cursos/' + course.id
    cover(card,course.coverImage,480)
    const info = add(card,'div','','course-info')
    add(info,'h2',course.title)
    add(info,'p',course.shortDescription || course.description)
    const lessons = Number(course.lessonCount)
    const progress = Math.round(Number(course.progress))
    const count = lessons === 1 ? '1 aula' : lessons+' aulas'
    add(info,'small',lessons ? count + (course.hasAccess && progress ? ' · '+progress+'% concluído' : '') : 'Aulas em breve')
    add(info,'span',course.hasAccess ? 'Ver curso →' : 'Premium · Ver detalhes →',course.hasAccess ? 'course-open' : 'course-premium')
  }
}

function renderLesson(parent, lesson) {
  const row = add(parent,'div','','course-lesson')
  add(row,'h3',(lesson.isCompleted ? '✓ ' : '') + lesson.title)
  if (lesson.description) add(row,'p',lesson.description)
  if (lesson.type === 'text' && lesson.content) {
    add(row,'p',lesson.content)
  } else if (/^https?:\/\//i.test(lesson.content || '')) {
    const link = add(row,'a',lesson.type === 'video' ? 'Assistir à aula ↗' : 'Abrir material ↗','course-open')
    link.href = lesson.content
    link.target = '_blank'
    link.rel = 'noopener noreferrer'
  } else {
    add(row,'small','Conteúdo em breve')
  }
}

function renderCourse(course) {
  document.title = course.title+' | Bereshit Designer'
  root.querySelector('h1').textContent = course.title
  status.hidden = true
  list.className = 'course-detail'
  const summary = add(list,'div','','course-card')
  cover(summary, course.cover_image, 0)
  const info = add(summary,'div','','course-info')
  add(info,'p',course.description || course.short_description)
  const panel = add(list,'div','','course-lessons')
  add(panel,'h2','Conteúdo do curso')
  if (!course.hasAccess) {
    add(panel,'p','As aulas estão disponíveis para assinantes Premium e alunos matriculados.')
    add(panel,'a','Torne-se premium','course-action course-upgrade').href = '/planos'
    return
  }
  if (!course.modules.length) {
    add(panel,'p','As aulas deste curso serão publicadas em breve.')
    return
  }
  for (const module of course.modules) {
    const group = add(panel,'details')
    group.open = module === course.modules[0]
    add(group,'summary',module.title)
    if (!module.lessons.length) add(group,'p','Aulas em breve')
    for (const lesson of module.lessons) renderLesson(group,lesson)
  }
}

async function load() {
  const response = await fetch('/api/courses' + (id ? '/'+id : ''), {cache:'no-store'})
  if (response.status === 401) {
    status.textContent = 'Entre na sua conta para acessar os cursos.'
    add(root,'a','Entrar','course-action').href = login
    return
  }
  if (response.status === 404) {
    status.textContent = 'Este curso não está disponível.'
    return
  }
  if (!response.ok) throw Error()
  const data = await response.json()
  if (id) renderCourse(data)
  else renderList(data)
}

load().catch(()=>{
  status.hidden = false
  status.textContent = 'Não foi possível carregar os cursos.'
  add(root,'a','Tentar novamente','course-action').href = location.pathname
})
window.addEventListener('pageshow',e=>{ if (e.persisted) location.reload() })
