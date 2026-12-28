export let user
export let library
let revision = 0
const pending = new Set()
export const isPro = u => ['premium','pro'].includes(u?.tipo) && (!u.data_vencimento || Date.parse(u.data_vencimento)>Date.now())

export async function api(path,method='GET',body){
  const res=await fetch('/api/account/'+path,{
    method,cache:'no-store',credentials:'same-origin',keepalive:path.startsWith('edit/'),
    headers:{'X-Account':String(user.id),'Content-Type':'application/json'},
    body:JSON.stringify(body)
  })
  if(res.status===401 || res.status===409) location.reload()
  if(!res.ok) throw Error(res.status===403?'Senha atual incorreta.':'Não foi possível concluir. Tente novamente.')
  return res.status===204 ? null : res.json()
}

function notify(){
  document.querySelectorAll('[data-reaction]').forEach(paint)
  document.dispatchEvent(new Event('librarychange'))
}
export async function session(value){
  const current=++revision
  if(value?.id!==user?.id) library=undefined
  user=value
  if(!user){ library=undefined; notify(); return }
  if(!library) notify()
  try{
    const data=await api('library')
    if(current!==revision || pending.size || data.id!==user.id)return
    library=data
  }catch{
    if(current!==revision)return
    library=null
  }
  notify()
}
const labels={like:['Curtir','Curtido'],save:['Salvar','Salvo'],follow:['Seguir','Seguindo']}
function paint(btn){
  const {reaction,subject}=btn.dataset
  const active=!!library?.[reaction].includes(Number(subject))
  btn.disabled=user===undefined || (user && library===undefined) || pending.has(reaction+'/'+subject)
  btn.setAttribute('aria-pressed',String(active))
  if(reaction==='follow'){
    btn.hidden=Number(subject)===user?.id
    btn.textContent=labels.follow[+active]
  } else {
    btn.firstElementChild.style.fontVariationSettings=active?"'FILL' 1":"'FILL' 0"
    if(btn.children.length>1)btn.lastElementChild.textContent=labels[reaction][+active]
  }
}
export function bind(btn,kind,id){
  const key=kind+'/'+id
  btn.dataset.reaction=kind
  btn.dataset.subject=id
  paint(btn)
  btn.onclick=async event=>{
    event.preventDefault()
    event.stopPropagation()
    if(!user) return location.assign('/auth/login')
    if(!library) return session(user)
    if(pending.has(key)) return
    const owner=user.id
    const active=!library[kind].includes(id)
    pending.add(key)
    paint(btn)
    try{
      const data=await api(key,'PUT',{active})
      if(user?.id!==owner || !library)return
      ++revision
      library[kind]=library[kind].filter(x=>x!==id)
      if(data.active)library[kind].unshift(id)
      const count=document.querySelector('#spec-likes-count')
      if(count && kind==='like')count.textContent=data.count
    }catch(e){window.alert(e.message)}
    finally{ pending.delete(key); notify() }
  }
}
