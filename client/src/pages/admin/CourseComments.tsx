import { useEffect, useState } from "react";
import { Check, MessageSquare, RefreshCw, Reply, Search, Trash2, X } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";

const labels = {pending:"Pendente",approved:"Aprovado",rejected:"Reprovado"};
const filters = {all:"Todos",pending:"Pendentes",approved:"Aprovados",rejected:"Reprovados"};
type Status = keyof typeof labels;
type Filter = keyof typeof filters;
type Item = {
  id:number; revision:number; status:Status; username:string; comment:string;
  module:string; lesson:string; created_at:string; reply:string|null; reply_author:string|null;
};
type Result = {items:Item[]; total:number; pending:number; approved:number; rejected:number};
const messages = {
  approve:"Comentário aprovado",reject:"Comentário reprovado",delete:"Comentário excluído",
  reply:"Resposta salva",removeReply:"Resposta removida"
};
type Action = keyof typeof messages;
type Modal = {item:Item; action:"reply"|"delete"|"removeReply"};

export function CourseComments({courseId,onBusy}:{courseId:number;onBusy:(busy:boolean)=>void}) {
  const base = "/api/admin/courses/"+courseId+"/comments";
  const {toast} = useToast();
  const [status,setStatus] = useState<Filter>("all");
  const [search,setSearch] = useState("");
  const [page,setPage] = useState(1);
  const [reload,setReload] = useState(0);
  const [result,setResult] = useState<Result>();
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState(false);
  const [busy,setBusy] = useState(false);
  const [modal,setModal] = useState<Modal>();
  const [reply,setReply] = useState("");
  const total = result?.[status==="all"?"total":status] ?? 0;
  const pages = Math.max(1,Math.ceil(total/20));
  useEffect(()=>{
    const controller = new AbortController();
    setError(false);
    setLoading(true);
    const handle = setTimeout(async()=>{
      try {
        const params = new URLSearchParams({status,page:String(page),q:search.trim()});
        const response = await fetch(base+"?"+params,{cache:"no-store",signal:controller.signal});
        if(!response.ok) throw Error();
        const data:Result = await response.json();
        if(controller.signal.aborted) return;
        if(!data.items.length && page>1) setPage(page-1);
        setResult(data);
      } catch {
        if(!controller.signal.aborted) setError(true);
      } finally { if(!controller.signal.aborted) setLoading(false) }
    },search?240:0);
    return ()=>{controller.abort();clearTimeout(handle)};
  },[base,status,page,search,reload]);

  async function change(item:Item,action:Action) {
    if(busy || loading) return;
    setBusy(true);
    onBusy(true);
    try {
      const response = await fetch(base+"/"+item.id,{
        method:"PATCH",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({action,revision:item.revision,reply:action==="reply"?reply.trim():undefined})
      });
      if(response.status===409) {
        toast({title:"Esse comentário mudou. Confira a versão atualizada.",variant:"destructive"});
      } else {
        if(!response.ok) throw Error();
        toast({title:messages[action]});
      }
      setModal(undefined);
      setReload(n=>n+1);
    } catch {
      toast({title:"Não foi possível salvar. Tente novamente.",variant:"destructive"});
    } finally {setBusy(false);onBusy(false)}
  }
  return <section className="cc" aria-label="Comentários do curso">
    <div className="cc-head">
      <h2>Comentários</h2>
      <label className="ce-search ce-push"><Search/>
        <input type="search" maxLength={160} placeholder="Buscar por aluno, aula ou texto" aria-label="Buscar comentários"
          disabled={busy} value={search} onChange={e=>{setSearch(e.target.value);setPage(1)}}/>
      </label>
      <button className="ce-pill" title="Atualizar comentários" disabled={loading||busy} onClick={()=>setReload(n=>n+1)}><RefreshCw/>Atualizar</button>
    </div>
    <div className="cc-filters">
      {(Object.keys(filters) as Filter[]).map(k=><button key={k} disabled={busy}
        aria-pressed={status===k} onClick={()=>{setStatus(k);setPage(1)}}>
        {filters[k]} <span>{result?.[k==="all"?"total":k]??"…"}</span>
      </button>)}
    </div>
    {error ? <p role="alert">Não foi possível carregar os comentários. Clique em Atualizar para tentar novamente.</p> :
      loading ? <p role="status">Carregando comentários…</p> :
      !result?.items.length ? <div className="cc-empty"><MessageSquare/>Nenhum comentário encontrado.</div> :
      result.items.map(item=>
        <article className="cc-item" key={item.id}>
          <div className="cc-row">
            <strong>{item.username}</strong>
            <time dateTime={item.created_at}>{new Date(item.created_at).toLocaleString("pt-BR",{dateStyle:"short",timeStyle:"short"})}</time>
            <span className={"cc-status "+item.status}>{labels[item.status]}</span>
          </div>
          <div className="cc-source">{item.module} • {item.lesson}</div>
          <p>{item.comment}</p>
          {item.reply && <div className="cc-response">
            <strong>{item.reply_author || "Equipe Bereshit"} • {item.status==="approved"?"Resposta publicada":"Resposta privada"}</strong>
            <p>{item.reply}</p>
            <button disabled={busy} onClick={()=>setModal({item,action:"removeReply"})}>Remover resposta</button>
          </div>}
          <div className="cc-actions">
            {item.status!=="approved" && <button className="ce-pill cc-approve" disabled={busy} onClick={()=>change(item,"approve")}><Check/>Aprovar</button>}
            <button className="ce-pill" disabled={busy} onClick={()=>{setReply(item.reply||"");setModal({item,action:"reply"})}}>
              <Reply/>{item.reply?"Editar resposta":"Responder"}
            </button>
            {item.status!=="rejected" && <button className="ce-pill" disabled={busy} onClick={()=>change(item,"reject")}><X/>Reprovar</button>}
            <button className="cc-delete ce-push" disabled={busy} onClick={()=>setModal({item,action:"delete"})}><Trash2/>Excluir</button>
          </div>
        </article>)}
    {pages>1 && <div className="cc-pages">
      <button className="ce-pill" disabled={page<=1||busy||loading} onClick={()=>setPage(page-1)}>Anterior</button>
      <span>{page} de {pages}</span>
      <button className="ce-pill" disabled={page>=pages||busy||loading} onClick={()=>setPage(page+1)}>Próxima</button>
    </div>}
    <Dialog open={!!modal} onOpenChange={v=>{if(!v&&!busy)setModal(undefined)}}>
      {modal && <DialogContent className="bd-admin ce-dialog cc-dialog">
        <DialogTitle>{modal.action==="reply"?"Responder a "+modal.item.username:modal.action==="delete"?"Excluir comentário?":"Remover resposta?"}</DialogTitle>
        <DialogDescription>{modal.action==="reply"
          ? modal.item.status==="approved"?"A resposta ficará visível na aula ao salvar.":"A resposta só ficará visível quando você aprovar o comentário."
          : modal.action==="delete"?"O comentário e sua resposta serão excluídos permanentemente.":"A resposta será excluída. O comentário será mantido."}</DialogDescription>
        <blockquote>{modal.item.comment}</blockquote>
        <form onSubmit={event=>{event.preventDefault();change(modal.item,modal.action)}}>
          {modal.action==="reply" && <textarea autoFocus required aria-label="Sua resposta" placeholder="Escreva sua resposta…" rows={5} maxLength={2000}
            disabled={busy} value={reply} onChange={event=>setReply(event.target.value)}/>}
          <footer>
            <button type="button" disabled={busy} onClick={()=>setModal(undefined)}>Cancelar</button>
            <button type="submit" className={"ce-pill ce-push "+(modal.action==="reply"?"ce-blue":"cc-danger")} disabled={busy||(modal.action==="reply"&&!reply.trim())}>
              {busy?"Salvando…":modal.action==="reply"?"Salvar resposta":"Confirmar exclusão"}
            </button>
          </footer>
        </form>
      </DialogContent>}
    </Dialog>
  </section>
}
