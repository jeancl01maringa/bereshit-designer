import { useEffect, useRef } from 'react'
import { mountSearch } from './busca.js'

type Props = {
  query?: string
  format?: string
  onSearch?: (text: string, format: string) => void
}

export default function Busca({query='',format='all',onSearch}:Props) {
  const host = useRef<HTMLDivElement>(null)
  const callback = useRef(onSearch)
  callback.current = onSearch
  const current = useRef<{input: HTMLInputElement, picker: ReturnType<typeof mountSearch>} | null>(null)
  useEffect(()=>{
    const form = document.createElement('form')
    form.setAttribute('role','search')
    const input = document.createElement('input')
    input.type = 'search'
    input.placeholder = 'Pesquisar cultos, eventos, temas...'
    input.setAttribute('aria-label','Pesquisar artes')
    form.append(input)
    host.current?.replaceChildren(form)
    const update = () => callback.current?.(input.value,picker.value)
    const picker = mountSearch([form],format,update)
    current.current = {input,picker}
    input.oninput = update
    form.onsubmit = e=>{
      e.preventDefault()
      if (callback.current) update()
      else window.location.assign('/?'+new URLSearchParams({busca:input.value.trim(),formato:picker.value})+'#novidades')
    }
    return ()=>{ picker.dispose(); form.remove(); current.current=null }
  },[])
  useEffect(()=>{
    if (!current.current) return
    current.current.input.value = query
    if (current.current.picker.value!==format) current.current.picker.value = format
  },[query,format])
  return <div className="mx-auto w-full max-w-2xl" ref={host}/>
}
