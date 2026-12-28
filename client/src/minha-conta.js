import { mountCatalogPage } from './catalog-shell.js'
import { createCard,prepareCards } from './cards.js'
import { user,library,api,isPro,bind } from './biblioteca.js'
import layout from './inicio.html?raw'
import './minha-conta.css'

const pages={
  perfil:['Minha conta','person','Gerencie sua foto e seus dados pessoais.'],
  assinatura:['Minha assinatura','workspace_premium','Confira seu plano e os detalhes do acesso.'],
  curtidas:['Curtidas','favorite','As artes que você curtiu, das mais recentes às mais antigas.','like','Toque no coração de uma arte para encontrá-la aqui.'],
  salvos:['Salvos','bookmark','Sua coleção de artes para usar quando precisar.','save','Use o marcador para guardar uma arte aqui.'],
  seguindo:['Seguindo','group','Acompanhe as publicações dos criadores que você segue.','follow','Abra uma arte e toque em Seguir ao lado do nome do criador.'],
  'edicoes-recentes':['Edições recentes','history','Últimas artes que você abriu para editar no Canva.','edit','Abra uma arte no Canva para começar seu histórico.'],
  senha:['Alterar senha','lock','Use uma senha exclusiva com pelo menos 8 caracteres.']
}
const page=location.pathname.split('/')[1]
const [title,icon,subtitle,kind,hint]=pages[page]
document.title=title+' | Bereshit Designer'
const symbol=name=>'<span aria-hidden="true" class="material-symbols-outlined">'+name+'</span>'
const nav=Object.entries(pages).map(([key,[label,name]])=>
  '<a href="/'+key+'" '+(page===key?'aria-current="page"':'')+'>'+symbol(name)+label+'</a>').join('')
const q=s=>document.querySelector(s)
const sheet=document.createElement('template')
sheet.innerHTML=layout
const grid=sheet.content.querySelector('#posters-grid')
const poster=grid.firstElementChild
grid.replaceChildren()
mountCatalogPage(`<main id="account-page">
  <nav aria-label="Minha conta">${nav}</nav>
  <div class="account-heading"><h1>${title}</h1><p>${subtitle}</p></div>
  <div id="account-content" aria-live="polite">Carregando…</div>
</main>`)
const root=q('#account-content')
const text=(selector,value)=>q(selector).textContent=value
const date=value=>new Date(value).toLocaleDateString('pt-BR')
let rendered,posts
function subscription(){
  const pro=isPro(user)
  root.innerHTML=`<section class="account-panel">
    <div class="identity">${symbol('workspace_premium')}<div><h2></h2><p></p></div></div>
    <dl><dt>Conta</dt><dd></dd><dt>Acesso</dt><dd>${pro?'Pro':'Gratuito'}</dd>
    <dt>Vencimento</dt><dd>${user.data_vencimento?date(user.data_vencimento):'Sem data definida'}</dd></dl>
    <a class="account-primary" href="/planos">Ver planos</a></section>`
  text('#account-content h2',pro?library.plan||'Pro':'Plano gratuito')
  text('#account-content p',pro?'Assinatura ativa':'Acesso às artes gratuitas')
  text('#account-content dd',user.email)
}
async function avatar(file){
  if(!file?.size)return
  if(file.size>8000000)throw Error('Escolha uma imagem de até 8 MB.')
  const img=await createImageBitmap(file).catch(()=>null)
  if(!img)throw Error('Escolha uma foto em PNG, JPG ou WebP.')
  const size=Math.min(img.width,img.height)
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=360
  canvas.getContext('2d').drawImage(img,(img.width-size)/2,(img.height-size)/2,size,size,0,0,360,360)
  img.close()
  return canvas.toDataURL('image/jpeg',.88).split(',')[1]
}
function form(){
  const profile=page==='perfil'
  root.innerHTML=`<form class="account-panel">
    ${profile?`<div class="identity"><span class="bd-avatar"></span>
      <div><h2></h2><p></p></div></div>
      <label>Foto de perfil<input type="file" accept="image/png,image/jpeg,image/webp" name="photo"></label>
      <label>Nome<input required name="username" autocomplete="name" minlength="2" maxlength="80"></label>
      <label>E-mail<input name="email" type="email" readonly></label>
      <label>Telefone<input type="tel" name="telefone" autocomplete="tel" maxlength="25"></label>
      <label>Sobre mim<textarea name="bio" rows="3" maxlength="400"></textarea></label>`:
    `<label>Senha atual<input required name="current" type="password" autocomplete="current-password" maxlength="256"></label>
     <label>Nova senha<input required name="password" type="password" autocomplete="new-password" minlength="8" maxlength="256"></label>
     <label>Confirme a nova senha<input required name="confirm" type="password" autocomplete="new-password" minlength="8" maxlength="256"></label>`}
    <div class="account-submit"><button class="account-primary">${profile?'Salvar alterações':'Alterar senha'}</button>
    <output role="status"></output></div></form>`
  const form=q('#account-content form')
  if(profile){
    q('.identity .bd-avatar').replaceWith(q('.bd-account .bd-avatar').cloneNode(true))
    text('.identity h2',user.username)
    text('.identity p',[isPro(user)?'Pro':'Gratuito',user.isAdmin?'Administrador':'',user.createdAt?'Desde '+date(user.createdAt):''].filter(Boolean).join(' · '))
    for(const name of ['username','telefone','email','bio'])form.elements[name].value=user[name]||''
  }
  form.onsubmit=async event=>{
    event.preventDefault()
    const button=form.querySelector('button')
    const out=form.querySelector('output')
    const data=Object.fromEntries(new FormData(form))
    button.disabled=true
    out.textContent='Salvando…'
    try{
      if(profile){
        const {username,telefone,bio,photo}=data
        const owner=user.id
        const image=await avatar(photo)
        if(owner!==user?.id)return
        await api('profile','PATCH',{username,telefone,bio,photo:image})
        sessionStorage.setItem('profile-updated',String(owner))
        location.reload()
      }else{
        if(data.password!==data.confirm)throw Error('As senhas não coincidem.')
        await api('password','PATCH',{current:data.current,password:data.password})
        form.reset()
        out.textContent='Senha alterada.'
      }
    }catch(e){out.textContent=e.message}
    finally{button.disabled=false}
  }
  if(profile && sessionStorage.getItem('profile-updated')===String(user.id)){
    sessionStorage.removeItem('profile-updated')
    text('#account-content output','Alterações salvas.')
  }
}
function collection(){
  root.replaceChildren()
  const items=new Map(posts.map(p=>[p.id,p]))
  let selected=library[kind].map(id=>items.get(id)).filter(Boolean)
  if(kind==='follow'){
    const authors=new Set(library.follow)
    selected=posts.filter(p=>authors.has(p.userId))
    for(const id of authors){
      const row=document.createElement('div')
      row.className='account-author'
      row.textContent=selected.find(p=>p.userId===id)?.authorName||'Criador sem publicações'
      const btn=document.createElement('button')
      bind(btn,'follow',id)
      row.append(btn)
      root.append(row)
    }
  }
  if(!selected.length){
    root.insertAdjacentHTML('beforeend','<section class="account-empty">'+symbol(icon)+'<p>'+hint+'</p><a class="account-primary" href="/#novidades">Explorar artes</a></section>')
    return
  }
  grid.replaceChildren(...selected.map(p=>createCard(poster,p)))
  prepareCards(grid)
  root.append(grid)
}
async function render(){
  if(user===null){root.replaceChildren();location.replace('/auth/login');return}
  if(!user || library===undefined){rendered=null;root.textContent='Carregando…';return}
  if(!library){rendered=null;root.innerHTML='<a href="">Tentar carregar a conta novamente</a>';return}
  if(!kind){
    if(page==='assinatura')return subscription()
    if(rendered!==user.id){rendered=user.id;form()}
    return
  }
  try{
    posts??=await fetch('/api/posts/visible',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error();return r.json()})
    if(library)collection()
  }catch{root.innerHTML='<a href="">Tentar carregar as artes novamente</a>'}
}
document.addEventListener('librarychange',render)
window.addEventListener('pagehide',()=>{root.replaceChildren();rendered=null})
render()
