import { mountCatalogPage } from './catalog-shell.js'
import markup from './planos.html?raw'

mountCatalogPage(markup)
document.title = 'Planos | Bereshit Designer'
document.querySelector('header a[href="/planos"]').setAttribute('aria-current','page')
const grid = document.querySelector('#plan-grid')
const feedback = document.querySelector('#subscribe-feedback')
const periods = {Mensal:'mês',Trimestral:'trimestre',Semestral:'semestre',Anual:'ano'}
const lines = text => String(text || '').split('\n').map(s=>s.trim()).filter(Boolean)
function price(raw) {
  const digits = String(raw || '').replace(/[^\d.,]/g,'')
  const n = Number(digits.includes(',') ? digits.replaceAll('.','').replace(',','.') : digits)
  return digits && Number.isFinite(n) ? n.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}) : ''
}

function selectPlan(plan) {
  if (plan.isGratuito) return location.assign('/auth/register')
  if (plan.urlHotmart) {
    try {
      const checkout = new URL(plan.urlHotmart)
      if (checkout.protocol==='https:') return location.assign(checkout.href)
    } catch { /* Campo incompleto no painel. */ }
  }
  feedback.textContent = 'As assinaturas do '+plan.name+' ainda não estão disponíveis. Nenhuma cobrança foi feita.'
  feedback.hidden = false
  feedback.focus({preventScroll:true})
  feedback.scrollIntoView({block:'nearest'})
}

function renderPlan(plan) {
  const template = document.querySelector(plan.isPrincipal?'#featured-tier':'#standard-tier')
  const card = template.content.firstElementChild.cloneNode(true)
  const field = name => card.querySelector('[data-field="'+name+'"]')
  const before = price(plan.valorOriginal)
  field('name').textContent = plan.name
  field('price').textContent = plan.isGratuito ? '0,00' : price(plan.valor)
  field('original').hidden = !before || plan.isGratuito
  field('original').textContent = 'De R$ '+before
  field('period').textContent = periods[plan.periodo] ? '/'+periods[plan.periodo] : plan.periodo
  const discount = plan.porcentagemEconomia?.trim()
  field('caption').textContent = discount ? 'Economize '+discount.replace(/%?$/,'%') :
    plan.name.toLowerCase().includes('igreja pro') ? 'Para equipes de mídia' :
    plan.periodo==='Mensal' ? 'Flexibilidade mensal' : plan.periodo
  const list = card.querySelector('ul')
  list.setAttribute('aria-label','Benefícios do '+plan.name)
  const row = list.firstElementChild
  list.replaceChildren()
  function item(label, included) {
    const li = row.cloneNode(true)
    li.lastElementChild.textContent = label
    if (!included) {
      li.firstElementChild.textContent = 'close'
      li.lastElementChild.classList.add('line-through')
      li.lastElementChild.setAttribute('aria-label','Não inclui '+label)
    }
    list.append(li)
  }
  lines(plan.beneficios).forEach(label=>item(label,true))
  lines(plan.itensRestritos).forEach(label=>item(label,false))
  const button = card.querySelector('button')
  button.setAttribute('aria-label','Assinar agora — '+plan.name)
  button.onclick = () => selectPlan(plan)
  return card
}

async function loadPlans(){
  grid.setAttribute('aria-busy','true')
  feedback.hidden = true
  try {
    const response = await fetch('/api/plans',{cache:'no-store'})
    if (!response.ok) throw Error()
    const plans = (await response.json()).filter(p=>p.isActive!==false)
    grid.replaceChildren(...plans.map(renderPlan))
    if (!plans.length) {
      feedback.textContent = 'Nenhum plano disponível no momento.'
      feedback.hidden = false
    }
  } catch {
    feedback.hidden = false
    feedback.textContent = 'Não foi possível carregar os planos. '
    const retry = document.createElement('button')
    retry.textContent = 'Tentar novamente'
    retry.className = 'underline'
    retry.onclick = loadPlans
    feedback.append(retry)
  } finally {
    grid.removeAttribute('aria-busy')
  }
}
loadPlans()
