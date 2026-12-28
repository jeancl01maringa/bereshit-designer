import React, { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AdminLayout } from "@/components/admin/layout/AdminLayout";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Check, Copy, ExternalLink, Plus, Search, X } from "lucide-react";
import "./webhooks.css";

const platforms = {
  hotmart: {
    name: "Hotmart", summary: "Compras, renovações e reembolsos",
    guide: "https://developers.hotmart.com/docs/pt-BR/2.0.0/webhook/purchase-webhook/",
    setup: "Na Hotmart, escolha o Webhook 2.0.0 e os produtos da Bereshit. O servidor precisa validar o Hottok antes de processar os eventos."
  },
  cakto: {
    name: "Cakto", summary: "Vendas, assinaturas e estornos",
    guide: "https://docs.cakto.com.br/conceitos/webhooks",
    setup: "Na Cakto, abra Integrações → Webhooks e selecione os produtos e eventos. A chave secreta deve ser configurada também no servidor para validar a assinatura."
  },
  kiwify: {
    name: "Kiwify", summary: "Pedidos e pagamentos recorrentes",
    guide: "https://ajuda.kiwify.com.br/pt-br/article/como-funcionam-os-webhooks-2ydtgl/",
    setup: "A Kiwify gerencia os envios em Apps → Webhooks. O recebimento de eventos dessa plataforma ainda precisa ser implementado na Bereshit."
  },
  greenn: {
    name: "Greenn", summary: "Vendas e contratos de assinatura",
    guide: "https://ajuda.greenn.com.br/",
    setup: "Na Greenn, escolha o produto e os eventos de venda e contrato. Antes de ativar, valide a origem dos eventos e o plano correspondente na Bereshit."
  }
};
type Provider = { id:keyof typeof platforms; icon:string|null; url:string; enabled:boolean };
const normalize = (s:string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();

function Logo({provider}:{provider:Provider}) {
  return <span className="wh-logo" aria-hidden="true">
    {provider.icon ? <span className={provider.id}><img src={provider.icon} alt="" /></span> : platforms[provider.id].name[0]}
  </span>;
}

function Connector({provider}:{provider:Provider}) {
  const {name,summary,setup,guide} = platforms[provider.id];
  const [feedback,setFeedback] = useState<"idle"|"copied"|"manual">("idle");
  const input = useRef<HTMLInputElement>(null);
  async function copy(){
    try {
      await navigator.clipboard.writeText(provider.url);
      setFeedback("copied");
    } catch {
      input.current?.focus();
      input.current?.select();
      setFeedback("manual");
    }
  }
  return <Dialog onOpenChange={()=>setFeedback("idle")}>
    <DialogTrigger className="wh-row">
      <Logo provider={provider}/>
      <span><strong>{name}</strong><small>{summary}</small></span>
      <Plus size={17} aria-hidden="true"/>
    </DialogTrigger>
    <DialogContent className="wh-dialog">
      <div className="wh-heading">
        <Logo provider={provider}/>
        <div><DialogTitle>{name}</DialogTitle><DialogDescription>{summary}</DialogDescription></div>
      </div>
      {!provider.enabled && <p className="wh-notice">Recebimento desativado. Você pode copiar a URL para preparar a configuração. Aguarde a ativação antes de enviar vendas.</p>}
      <div>
        <label htmlFor="wh-url">URL do webhook</label>
        <div className="wh-copy">
          <input id="wh-url" ref={input} readOnly value={provider.url} onFocus={e=>e.target.select()}/>
          <button onClick={copy}>
            {feedback==="copied"?<Check size={15}/>:<Copy size={15}/>}
            <span aria-live="polite">{feedback==="copied"?"Copiado":"Copiar URL"}</span>
          </button>
        </div>
        {feedback==="manual" && <p role="status">URL selecionada. Use a opção Copiar do seu dispositivo.</p>}
      </div>
      <p>{setup}</p>
      <a href={guide} target="_blank" rel="noopener noreferrer">Documentação da {name}<ExternalLink size={14}/></a>
    </DialogContent>
  </Dialog>;
}

export default function IntegracoesPage(){
  const [search,setSearch] = useState("");
  const {data,isLoading,isError,refetch} = useQuery<Provider[]>({
    queryKey:["/api/admin/webhooks"], staleTime:0, refetchOnMount:"always"
  });
  const results=(data || []).filter(({id})=>{
    const {name,summary}=platforms[id];
    return normalize(name+" "+summary).includes(normalize(search));
  });
  return <AdminLayout>
    <div className="wh-catalog">
      <div className="wh-top">
        <h1>Webhooks</h1>
        <div className="wh-search">
          <Search size={16} aria-hidden="true"/>
          <input aria-label="Pesquisar plataformas" placeholder="Pesquisar plataformas" value={search}
            onChange={e=>setSearch(e.target.value)} onKeyDown={e=>{if(e.key==="Escape")setSearch("")}}/>
          {search && <button aria-label="Limpar pesquisa" onClick={()=>setSearch("")}><X size={15}/></button>}
        </div>
      </div>
      <section aria-labelledby="wh-title">
        <h2 id="wh-title">Plataformas de pagamento</h2>
        <p>Selecione uma plataforma para ver e copiar a URL do webhook.</p>
        {isLoading ? <p role="status">Carregando plataformas…</p> :
          isError ? <p role="alert">Não foi possível carregar as plataformas. <button onClick={()=>refetch()}>Tentar novamente</button></p> :
          !results.length ? <p role="status">Nenhuma plataforma encontrada. <button onClick={()=>setSearch("")}>Limpar pesquisa</button></p> :
          <div className="wh-grid">{results.map(provider=><Connector key={provider.id} provider={provider}/>)}</div>}
        {data?.length && !data.some(p=>p.enabled) ? <p className="wh-status">O recebimento de eventos está desativado em todas as plataformas.</p> : null}
      </section>
    </div>
  </AdminLayout>;
}
