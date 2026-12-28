import { useState } from 'react'
import { usePlatformLogo } from '@/hooks/use-platform-logo'

export default function BereshitLogo({compact=false, small=false}:{compact?:boolean,small?:boolean}) {
  const {logoUrl} = usePlatformLogo()
  const [failed,setFailed] = useState('')
  if (logoUrl && logoUrl !== failed && !/designcup|estetflix|statflix|designparaestetica/i.test(logoUrl)) {
    return <img src={logoUrl} alt="Bereshit Designer" onError={()=>setFailed(logoUrl)}
      className={compact?'w-7 h-7 object-contain':'h-8 max-w-[150px] object-contain'} />
  }
  return <span className="inline-flex items-center gap-2 whitespace-nowrap font-bold tracking-tight text-foreground">
    <span className="inline-flex items-center justify-center bg-[#1D5CFF] text-white rounded-xl w-8 h-8">
      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">auto_awesome</span>
    </span>
    <span className={compact?'sr-only':small?'text-sm':'text-lg'}>Bereshit Designer</span>
  </span>
}
