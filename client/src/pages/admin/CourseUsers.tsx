import { useEffect, useState } from "react";
import { CheckCircle2, ChevronDown, CirclePlay, RefreshCw, Search, Star, Users } from "lucide-react";
import "./course-users.css";

type Lesson = {
  id:number; title:string; module:string; moduleId:number; section:string;
  played:string|null; completed:boolean; completedAt:string|null; rating:number|null;
};
type Member = {
  id:number; name:string; email:string; access:string; completed:number; played:number;
  rating:number|null; ratings:number; lastPlayed:string|null; lastTitle:string|null;
  details:Lesson[]|null;
};
type Report = {total:number; lessons:number; users:Member[]};

function useReport(url:string, refresh:number) {
  const [state,setState] = useState<{data?:Report;error?:boolean}>({});
  useEffect(()=>{
    const controller = new AbortController();
    setState({});
    fetch(url,{cache:"no-store",signal:controller.signal}).then(async response=>{
      if(!response.ok) throw Error();
      const data:Report = await response.json();
      if(!controller.signal.aborted) setState({data});
    }).catch(()=>{
      if(!controller.signal.aborted) setState({error:true});
    });
    return ()=>controller.abort();
  },[url,refresh]);
  return state;
}

const date = (value:string) => new Date(value).toLocaleString("pt-BR",{dateStyle:"short",timeStyle:"short"});
function Rating({value}:{value:number|null}) {
  return value===null ? <span className="cu-muted">Sem nota</span> :
    <span className="cu-stars"><Star aria-hidden="true"/>{value.toLocaleString("pt-BR",{maximumFractionDigits:1})} / 5</span>;
}

function UserDetails({url,refresh}:{url:string;refresh:number}) {
  const {data,error} = useReport(url,refresh);
  if(error) return <p role="alert" className="cu-message">Não foi possível consultar este usuário. Atualize a lista.</p>;
  if(!data) return <p role="status" className="cu-message">Carregando aulas…</p>;
  const member = data.users[0];
  const lessons = member.details || [];
  if(!lessons.length) return <p className="cu-message">Este curso ainda não tem aulas publicadas.</p>;
  const groups = new Map<number,Lesson[]>();
  for(const lesson of lessons){
    if(!groups.has(lesson.moduleId)) groups.set(lesson.moduleId,[]);
    groups.get(lesson.moduleId)!.push(lesson);
  }
  const modules = Array.from(groups.values());
  const started = modules.filter(list=>list.some(l=>l.played)).length;
  const latest = lessons.find(l=>l.played && l.played===member.lastPlayed);
  return <div className="cu-details">
    <div className="cu-stats">
      <span>Módulos iniciados <strong>{started} de {modules.length}</strong></span>
      <span>Aulas reproduzidas <strong>{member.played} de {lessons.length}</strong></span>
      <span>Aulas concluídas <strong>{member.completed} de {lessons.length}</strong></span>
      <span>Avaliações <strong>{member.ratings}</strong></span>
    </div>
    <p className="cu-note">A reprodução é registrada quando o vídeo começa a tocar. A conclusão é marcada pelo aluno. Aulas anteriores ao início do registro podem não ter dados de reprodução.</p>
    {modules.map((list,i)=>{
      const first = list[0];
      const plays = list.filter(l=>l.played).length;
      const completed = list.filter(l=>l.completed).length;
      const prefix = first.section==="trilhas"?"Trilhas • ":first.section==="adicional"?"Bônus • ":"";
      return <details key={first.moduleId} open={latest ? latest.moduleId===first.moduleId : i===0}>
        <summary><span className="cu-index">{String(i+1).padStart(2,"0")}</span>
          <span><strong>{prefix}{first.module}</strong>
            <small>{plays}/{list.length} com reprodução · {completed}/{list.length} com conclusão</small>
          </span><ChevronDown/>
        </summary>
        {list.map((lesson,index)=><div key={lesson.id} className="cu-lesson">
          <span className="cu-title"><span>{String(index+1).padStart(2,"0")}.</span> {lesson.title}
            {lesson.id===latest?.id && <small>Última aula reproduzida</small>}
          </span>
          <span className={lesson.played?"cu-seen":"cu-muted"}>
            {lesson.played ? <><CirclePlay/> {date(lesson.played)}</> : "Sem reprodução registrada"}
          </span>
          <span className={lesson.completed?"cu-completed":"cu-muted"} title={lesson.completedAt?date(lesson.completedAt):undefined}>
            {lesson.completed?<><CheckCircle2/> Concluída</>:"Não concluída"}
          </span>
          <Rating value={lesson.rating}/>
        </div>)}
      </details>;
    })}
  </div>;
}

export function CourseUsers({courseId}:{courseId:number}) {
  const base = "/api/admin/courses/"+courseId+"/users";
  const [input,setInput] = useState("");
  const [search,setSearch] = useState("");
  const [page,setPage] = useState(1);
  const [selected,setSelected] = useState<number>();
  const [refresh,setRefresh] = useState(0);
  useEffect(()=>{
    if(input.trim()===search) return;
    const handle=setTimeout(()=>{
      setSearch(input.trim());
      setSelected(undefined);
      setPage(1);
    },250);
    return ()=>clearTimeout(handle);
  },[input,search]);
  const params = new URLSearchParams({q:search,page:String(page)});
  const {data,error} = useReport(base+"?"+params,refresh);
  const pages = Math.ceil((data?.total||0)/20);
  useEffect(()=>{if(data && page>1 && page>pages) setPage(Math.max(1,pages))},[data,page,pages]);

  return <section className="cu" aria-label="Usuários do curso">
    <div className="cu-head">
      <h2>Usuários com acesso {data && <span>{data.total}</span>}</h2>
      <label className="ce-search ce-push"><Search/>
        <input type="search" placeholder="Buscar por nome ou e-mail" aria-label="Buscar por nome ou e-mail" maxLength={160}
          value={input} onChange={e=>setInput(e.target.value)}/>
      </label>
      <button className="ce-pill" disabled={!data&&!error} onClick={()=>setRefresh(n=>n+1)}><RefreshCw/>Atualizar</button>
    </div>
    {error ? <p role="alert" className="cu-message">Não foi possível carregar os usuários. Clique em Atualizar para tentar novamente.</p> :
      !data ? <p role="status" className="cu-message">Carregando usuários…</p> :
      !data.users.length ? <div className="cu-message"><Users/>{search?"Nenhum usuário encontrado.":"Nenhum usuário com acesso a este curso."}</div> :
      <>
        <div className="cu-columns cu-labels" aria-hidden="true">
          <span>Usuário</span><span>Acesso</span><span>Progresso</span><span>Última reprodução</span><span>Nota média</span>
        </div>
        {data.users.map(member=>{
          const open=selected===member.id;
          const percent=data.lessons?Math.round(100*member.completed/data.lessons):0;
          const name=member.name?.trim() || member.email;
          const initials=name.split(/\s+/).slice(0,2).map(n=>n[0]).join("").toUpperCase();
          return <article className="cu-member" key={member.id}>
            <button className="cu-columns cu-row" aria-expanded={open} onClick={()=>setSelected(open?undefined:member.id)}>
              <span className="cu-person"><span className="cu-avatar">{initials}</span>
                <span><strong>{name}</strong><small>{member.email}</small></span>
              </span>
              <span className="cu-access">{member.access}</span>
              <span className="cu-progress">
                <span><strong>{percent}%</strong> <small>{member.completed} de {data.lessons} {data.lessons===1?"aula":"aulas"}</small></span>
                <span className="cu-bar"><span style={{width:percent+"%"}}/></span>
              </span>
              <span className="cu-latest">
                {member.lastPlayed ? <><strong>{member.lastTitle}</strong><small>{date(member.lastPlayed)}</small></> : "Sem reprodução registrada"}
              </span>
              <span className="cu-average"><Rating value={member.rating}/></span>
              <ChevronDown/>
            </button>
            {open && <UserDetails url={base+"?userId="+member.id} refresh={refresh}/>}
          </article>;
        })}
        {pages>1 && <div className="cu-pages">
          <button className="ce-pill" disabled={page===1} onClick={()=>{setSelected(undefined);setPage(page-1)}}>Anterior</button>
          {page} de {pages}
          <button className="ce-pill" disabled={page>=pages} onClick={()=>{setSelected(undefined);setPage(page+1)}}>Próxima</button>
        </div>}
      </>}
  </section>
}
