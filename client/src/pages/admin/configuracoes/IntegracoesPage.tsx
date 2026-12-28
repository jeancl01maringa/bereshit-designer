import React, { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AdminLayout } from "@/components/admin/layout/AdminLayout";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ArrowUpRight, Check, ChevronDown, ChevronRight, Copy, ExternalLink, ListFilter, MoreHorizontal, Plus, RefreshCw, Search, SearchX, X } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import "./webhooks.css";

const groups = [
  {title:"Gateways populares", ids:["hotmart","kiwify","cakto","eduzz","kirvano","braip"]},
  {title:"Novos e imperdíveis", ids:["perfectpay","greenn","ticto","monetizze","stripe","mercadopago"]}
] as const;
type Id = typeof groups[number]["ids"][number];
type Provider = { id:Id; icon:string; url:string; enabled:boolean; connected:boolean };
const platforms:Record<Id,{name:string;summary:string;guide?:string;setup?:string}> = {
  hotmart:{name:"Hotmart",summary:"Compras, assinaturas e reembolsos automáticos",
    guide:"https://developers.hotmart.com/docs/pt-BR/2.0.0/webhook/purchase-webhook/",
    setup:"Use o Webhook 2.0.0 da Hotmart. Valide o Hottok no servidor antes de processar os eventos."},
  kiwify:{name:"Kiwify",summary:"Checkout rápido, Pix e webhooks em tempo real",
    guide:"https://ajuda.kiwify.com.br/pt-br/article/como-funcionam-os-webhooks-2ydtgl/"},
  cakto:{name:"Cakto",summary:"Pagamentos recorrentes e gestão de acessos",
    guide:"https://docs.cakto.com.br/conceitos/webhooks",
    setup:"Na Cakto, abra Integrações → Webhooks. A chave secreta também deve ser configurada no servidor para validar a assinatura."},
  eduzz:{name:"Eduzz",summary:"Infoprodutos, afiliados e liberações via API"},
  kirvano:{name:"Kirvano",summary:"Checkout de alta conversão e eventos POST"},
  braip:{name:"Braip",summary:"Produtos digitais, físicos e pós-venda"},
  perfectpay:{name:"Perfect Pay",summary:"Vendas diretas, upsell e assinaturas"},
  greenn:{name:"Greenn",summary:"Recorrência, recuperação e área de membros",guide:"https://ajuda.greenn.com.br/"},
  ticto:{name:"Ticto",summary:"Funis de alta escala e notificações instantâneas"},
  monetizze:{name:"Monetizze",summary:"Gestão de ofertas, afiliados e webhooks"},
  stripe:{name:"Stripe",summary:"Pagamentos globais, cartão e Apple Pay"},
  mercadopago:{name:"Mercado Pago",summary:"Pix instantâneo, boleto e parcelamento"}
};
const key=["/api/admin/webhooks"];
const normalize = (s:string) => s.normalize("NFD").replace(/[\u0300-\u036f\s]/g,"").toLowerCase();

function Logo({provider}:{provider:Provider}){
  return <span className="wh-logo" aria-hidden="true"><span className={provider.id}><img src={provider.icon} alt=""/></span></span>;
}

function Details({provider,close}:{provider:Provider;close:()=>void}){
  const {name,summary,setup,guide}=platforms[provider.id];
  const client=useQueryClient();
  const [busy,setBusy]=useState(false);
  const [failed,setFailed]=useState(false);
  const [feedback,setFeedback]=useState<"idle"|"copied"|"manual">("idle");
  const input=useRef<HTMLInputElement>(null);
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
  async function save(){
    setBusy(true);
    setFailed(false);
    try {
      const response=await apiRequest("PUT",key[0]+"/"+provider.id,{connected:!provider.connected});
      const updated=await response.json();
      await client.cancelQueries({queryKey:key});
      client.setQueryData<Provider[]>(key,old=>old?.map(p=>p.id===updated.id?{...p,connected:updated.connected}:p));
      close();
    } catch {setFailed(true);setBusy(false)}
  }
  return <Dialog open onOpenChange={open=>{if(!open&&!busy)close()}}>
    <DialogContent className="wh-dialog" onOpenAutoFocus={e=>{e.preventDefault();input.current?.focus()}}>
      <div className="wh-heading">
        <Logo provider={provider}/>
        <div><DialogTitle>{name}</DialogTitle><DialogDescription>{summary}</DialogDescription></div>
      </div>
      <div>
        <label htmlFor="wh-url">URL do webhook (POST)</label>
        <div className="wh-copy">
          <input id="wh-url" ref={input} readOnly value={provider.url} onFocus={e=>e.target.select()}/>
          <button onClick={copy}>
            {feedback==="copied"?<Check size={15}/>:<Copy size={15}/>}
            <span aria-live="polite">{feedback==="copied"?"Copiado":"Copiar URL"}</span>
          </button>
        </div>
        {feedback==="manual" && <p role="status">URL selecionada. Use a opção Copiar do seu dispositivo.</p>}
      </div>
      {!provider.enabled && <p className="wh-notice">Recebimento de eventos desativado. A conexão salva o gateway no painel. O processamento de vendas depende da configuração no servidor.</p>}
      {setup && <p>{setup}</p>}
      {guide && <a href={guide} target="_blank" rel="noopener noreferrer">Documentação da {name}<ExternalLink size={14}/></a>}
      {failed && <p role="alert">Não foi possível salvar. Tente novamente.</p>}
      <button className="wh-save" disabled={busy} onClick={save}>{busy?"Salvando…":provider.connected?"Desconectar gateway":"Conectar gateway"}</button>
    </DialogContent>
  </Dialog>;
}

export default function IntegracoesPage(){
  const [search,setSearch]=useState("");
  const [connected,setConnected]=useState(false);
  const [manage,setManage]=useState(false);
  const [filter,setFilter]=useState("all");
  const [selection,select]=useState<Id|null>(null);
  const [collapsed,collapse]=useState<string[]>([]);
  const [updated,setUpdated]=useState(false);
  const {data=[],isLoading,isError,isFetching,refetch}=useQuery<Provider[]>({
    queryKey:key,staleTime:0,refetchOnMount:"always"
  });
  const lookup=new Map(data.map(p=>[p.id,p]));
  const available=groups.flatMap(g=>[...g.ids]).filter(id=>lookup.has(id)&&!lookup.get(id)?.connected);
  const selected=selection && lookup.get(selection);
  const sections=groups.map(({title,ids},index)=>{
    const rows=ids.map(id=>lookup.get(id)).filter((p):p is Provider=>{
      if(!p || (connected&&!p.connected) || (filter==="new"&&index!==1) || (filter==="popular"&&index!==0))return false;
      const {name,summary}=platforms[p.id];
      return normalize(name+" "+summary).includes(normalize(search));
    });
    return {title,rows};
  });
  function view(onlyConnected:boolean,editing=false){
    setConnected(onlyConnected);setManage(editing);setFilter("all");setSearch("");collapse([]);
  }
  return <AdminLayout>
    <div className="wh-catalog">
      <div className="wh-top">
        <h1>Gateways</h1>
        <div className="wh-actions">
          <div className="wh-search">
            <Search size={15} aria-hidden="true"/>
            <input aria-label="Procurar gateways" placeholder="Procurar gateways" value={search}
              onChange={e=>{setSearch(e.target.value);collapse([])}} onKeyDown={e=>{if(e.key==="Escape")setSearch("")}}/>
            {search && <button aria-label="Limpar pesquisa" onClick={()=>setSearch("")}><X size={15}/></button>}
          </div>
          <button className="wh-refresh" aria-label="Atualizar gateways" title="Atualizar" disabled={isFetching}
            onClick={async()=>{setUpdated(false);const result=await refetch();if(!result.isError){setUpdated(true);setTimeout(()=>setUpdated(false),1800)}}}>
            {updated?<Check size={16}/>:<RefreshCw size={14} className={isFetching?"animate-spin":""}/>}
          </button>
          <label className="wh-add">Adicionar <ChevronDown size={13}/>
            <select aria-label="Adicionar gateway" value="" onChange={e=>select(e.target.value as Id)}>
              <option disabled value="">{available.length?"Escolha um gateway":"Nenhum disponível"}</option>
              {available.map(id=><option key={id} value={id}>{platforms[id].name}</option>)}
            </select>
          </label>
        </div>
      </div>
      <div className="wh-tools">
        <button aria-pressed={!connected} onClick={()=>view(false)}>Gateways</button>
        <button aria-pressed={connected} onClick={()=>view(true)}>Conectados</button>
        <button className="wh-manage" aria-pressed={manage} onClick={()=>view(false,!manage)}>
          {manage?"Concluir":"Gerenciar"}{manage?<Check size={14}/>:<ArrowUpRight size={14}/>}
        </button>
        <label className="wh-filter" title="Filtrar gateways" data-filtered={filter!=="all"}>
          <ListFilter size={16}/>
          <select aria-label="Filtrar gateways" value={filter} onChange={e=>{setFilter(e.target.value);collapse([])}}>
            <option value="all">Todas as seções</option>
            <option value="popular">Gateways populares</option>
            <option value="new">Novos e imperdíveis</option>
          </select>
        </label>
      </div>
      {isLoading?<p role="status">Carregando gateways…</p>:isError?<p role="alert">Falha ao carregar. <button onClick={()=>refetch()}>Tentar novamente</button></p>:
       !sections.some(s=>s.rows.length)?<div className="wh-empty" role="status">
         <SearchX/><strong>{connected&&!search&&filter==="all"?"Nenhum gateway conectado":"Nenhum gateway encontrado"}</strong>
         <button onClick={()=>view(false)}>Ver todos os gateways</button>
       </div>:sections.map(({title,rows})=>{
          if(!rows.length)return null;
          const hidden=collapsed.includes(title);
          return <section key={title}>
            <h2><button aria-expanded={!hidden} onClick={()=>collapse(hidden?collapsed.filter(t=>t!==title):[...collapsed,title])}>
              {title}<ChevronRight size={13} className={hidden?"-rotate-90":""}/>
            </button></h2>
            {!hidden && <div className="wh-grid">{rows.map(p=>
              <button className="wh-row" key={p.id} onClick={()=>select(p.id)} aria-haspopup="dialog">
                <Logo provider={p}/>
                <span><strong>{platforms[p.id].name}</strong><small>{manage?(p.connected?"Conectado ao painel":"Disponível para adicionar"):platforms[p.id].summary}</small></span>
                {manage?<span className="wh-edit">{p.connected?"Desconectar":"Conectar"}</span>:p.connected?<MoreHorizontal size={15}/>:<Plus size={15}/>}
              </button>)}</div>}
          </section>
       })}
      {selected && <Details provider={selected} close={()=>select(null)}/>}
    </div>
  </AdminLayout>;
}
