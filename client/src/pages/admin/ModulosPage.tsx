import { useEffect, useRef, useState } from "react";
import { useParams } from "wouter";
import { DragDropContext, Draggable, Droppable, type DropResult } from "react-beautiful-dnd";
import { Check, ChevronDown, ChevronsUpDown, CirclePlay, Eye, FileText, FileUp, GripVertical, Link2, Paperclip, Pencil, Play, Plus, Search, Trash2, X, Youtube } from "lucide-react";
import { AdminLayout } from "@/components/admin/layout/AdminLayout";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogContent, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import { CourseUsers } from './CourseUsers';
import { CourseComments } from './CourseComments';
import { youtubeId, duration, loadYoutubePoster } from "@shared/course-video";
import "./course-editor.css";

type Material = {id:number; name:string; size:number};
type Lesson = {id:number; title:string; description:string; active:boolean; content:string; duration:number|null; materials:Material[]};
type Group = {id:number; title:string; section:string; lessons:Lesson[]};
type Course = {id:number; title:string; version:number; active:boolean; modules:Group[]; savedId?:number};
const sections = {principal:"Principal", trilhas:"Trilhas"};
const blank:Lesson = {id:0,title:"",description:"",active:false,content:"",duration:null,materials:[]};
const num = (n:number) => String(n).padStart(2,"0");
const size = (bytes:number) => bytes>=1048576 ? (bytes/1048576).toFixed(1)+" MB" : Math.ceil(bytes/1024)+" KB";

export default function ModulosPage() {
  const {courseId} = useParams();
  return <AdminLayout><Editor key={courseId} endpoint={"/api/admin/courses/"+courseId+"/content"}/></AdminLayout>
}

function Editor({endpoint}:{endpoint:string}) {
  const {toast} = useToast();
  const [course,setCourse] = useState<Course>();
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [section,setSection] = useState("principal");
  const [tab,setTab] = useState(["#comentarios","#usuarios"].includes(location.hash)?location.hash:"");
  const [moderating,setModerating] = useState(false);
  function showTab(hash:string) {
    setTab(hash);
    history.replaceState(history.state,"",location.pathname+location.search+hash);
  }
  const [open,setOpen] = useState<number[]>([]);
  const [checked,setChecked] = useState<number[]>([]);
  const [search,setSearch] = useState("");
  const [modal,setModal] = useState<Group|null>();
  const [deleting,setDeleting] = useState<{module:Group; lesson:Lesson}>();
  const [groupId,setGroupId] = useState(0);
  const [lesson,setLesson] = useState<Lesson>();
  const [time,setTime] = useState("");
  const [file,setFile] = useState<File>();
  const [playing,setPlaying] = useState("");
  const [dirty,setDirty] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const newRow = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const groups = course?.modules.filter(m=>m.section===section) || [];
  const group = groups.find(m=>m.id===groupId);
  const query = search.toLocaleLowerCase().trim();
  const visible = groups.filter(m=>!query || m.title.toLowerCase().includes(query) || m.lessons.some(l=>l.title.toLowerCase().includes(query)));
  const expanded = visible.every(m=>open.includes(m.id));
  const selected = visible.length>0 && visible.every(m=>checked.includes(m.id));
  const video = youtubeId(lesson?.content.trim() || "");
  const preview = useRef<HTMLImageElement>(null);
  useEffect(()=>{
    if(video && preview.current) loadYoutubePoster(preview.current,video);
  },[video,playing,tab]);
  const position = group?.lessons.findIndex(l=>l.id===lesson?.id) ?? -1;
  const lessonLabel = group && lesson
    ? num(position<0?group.lessons.length+1:position+1)+". "+(lesson.title.trim() || "Nova aula")
    : "";
  const fail = (message:string) => toast({variant:"destructive",title:"Confira o conteúdo",description:message});
  const discard = () => !dirty || confirm("Descartar as alterações ainda não salvas nesta aula?");

  function select(m?:Group,l?:Lesson,scroll=false) {
    setGroupId(m?.id||0);
    setLesson(l);
    setTime(l?.duration ? duration(l.duration) : "");
    setFile(undefined);
    setPlaying("");
    setDirty(false);
    if(m) setOpen(ids=>ids.includes(m.id)?ids:[...ids,m.id]);
    if(scroll && window.innerWidth<1100) requestAnimationFrame(()=>panel.current?.scrollIntoView({behavior:"smooth"}));
  }
  function startLesson(m:Group) {
    // A second click on the same module keeps the fields and attachment intact.
    if(groupId===m.id && lesson?.id===0) {
      setOpen(ids=>ids.includes(m.id)?ids:[...ids,m.id]);
    } else {
      if(!discard()) return;
      select(m,blank);
    }
    setSearch("");
    requestAnimationFrame(()=>newRow.current?.scrollIntoView({block:"nearest"}));
  }
  function switchSection(data:Course,key:string) {
    setSection(key);
    setSearch("");
    setOpen([]);
    setChecked([]);
    const list = data.modules.filter(m=>m.section===key);
    const first = list.find(m=>m.lessons.length) || list[0];
    select(first,first?.lessons[0]);
  }
  useEffect(()=>{
    const controller = new AbortController();
    fetch(endpoint,{signal:controller.signal,cache:"no-store"}).then(async res=>{
      if(!res.ok) throw Error();
      const data = await res.json();
      setCourse(data);
      switchSection(data,"principal");
      document.title = data.title+" • Conteúdo | Bereshit Designer";
    }).catch(()=>{if(!controller.signal.aborted) setError("Não foi possível carregar este curso.")});
    return ()=>controller.abort();
  },[endpoint]);
  useEffect(()=>{
    if(!dirty && !busy) return;
    const warn = (event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue=""};
    window.addEventListener("beforeunload",warn);
    return ()=>window.removeEventListener("beforeunload",warn);
  },[dirty,busy]);

  async function commit(action:object,success:string,pdf?:File) {
    if(!course || busy) return;
    setBusy(true);
    const data = JSON.stringify({version:course.version,action});
    const form = new FormData();
    if(pdf){form.append("data",data);form.append("pdf",pdf)}
    try {
      const response = await fetch(endpoint,{method:"POST",headers:pdf?{}:{"Content-Type":"application/json"},body:pdf?form:data});
      const result = await response.json();
      if(!response.ok) throw new Error(result.message||"Não foi possível salvar.");
      setCourse(result);
      toast({title:success});
      return result as Course;
    } catch(e) {
      fail(e instanceof Error && !(e instanceof SyntaxError) && !(e instanceof TypeError) ? e.message : "Falha ao salvar. Confira sua conexão e tente novamente.");
    } finally {setBusy(false)}
  }
  function edit(change:Partial<Lesson>) {
    if(lesson){setLesson({...lesson,...change});setDirty(true)}
  }
  async function save(active:boolean) {
    if(!lesson || !group) return;
    if(!lesson.title.trim()) return fail("Digite o título da aula.");
    if(!video && (active || lesson.content.trim())) return fail("Cole um link válido do YouTube.");
    if(time && !/^\d{1,4}:[0-5]\d$/.test(time)) return fail("Use minutos e segundos, como 06:18.");
    if(!active && lesson.active && !confirm("Salvar como rascunho vai ocultar esta aula dos alunos. Continuar?")) return;
    const [min,sec] = time.split(":").map(Number);
    const result = await commit({kind:"lesson",id:lesson.id||undefined,moduleId:group.id,title:lesson.title,
      content:lesson.content,description:lesson.description,active,duration:time?min*60+sec:null,
      keep:lesson.materials.map(f=>f.id)},active?"Aula publicada":"Rascunho salvo",file);
    if(result){
      const m = result.modules.find(m=>m.id===group.id);
      select(m,m?.lessons.find(l=>l.id===result.savedId));
    }
  }
  async function removeModule(m:Group) {
    if(!discard() || !confirm("Excluir este módulo com todas as aulas e materiais?")) return;
    const data = await commit({kind:"deleteModule",id:m.id},"Módulo excluído");
    if(data) switchSection(data,section);
  }

  async function removeLesson() {
    if(!deleting || busy) return;
    const {module:m,lesson:target} = deleting;
    if(!target.id) {
      select(m,m.lessons[0]);
    } else {
      const data = await commit({kind:"deleteLesson",id:target.id},"Aula excluída");
      if(!data) return;
      // Preserve unsaved edits when a different row is deleted.
      if(lesson?.id===target.id) {
        const updated = data.modules.find(item=>item.id===m.id);
        const index = m.lessons.findIndex(item=>item.id===target.id);
        select(updated,updated?.lessons[index] ?? updated?.lessons[index-1]);
      }
    }
    setDeleting(undefined);
  }

  function deleteButton(module:Group, item:Lesson) {
    const label = item.id ? "Excluir aula" : "Descartar nova aula";
    return <button type="button" className="ce-delete-lesson" title={label}
      aria-label={label+" — "+(item.title.trim() || "Nova aula")}
      onClick={()=>setDeleting({module,lesson:item})}>
      <Trash2 aria-hidden="true"/>
    </button>;
  }

  async function reorder({source,destination,type}:DropResult) {
    if(!destination || !course || query || busy ||
       (source.droppableId===destination.droppableId && source.index===destination.index)) return;
    const ordered = groups.map(m=>({...m,lessons:[...m.lessons]}));
    if(type==="MODULE"){
      ordered.splice(destination.index,0,ordered.splice(source.index,1)[0]);
    } else {
      const from = ordered.find(m=>String(m.id)===source.droppableId)!;
      const to = ordered.find(m=>String(m.id)===destination.droppableId)!;
      const [moved] = from.lessons.splice(source.index,1);
      to.lessons.splice(destination.index,0,moved);
      if(moved.id===lesson?.id) setGroupId(to.id);
    }
    setCourse({...course,modules:[...course.modules.filter(m=>m.section!==section),...ordered]});
    const data = await commit({kind:"order",section,modules:ordered.map(m=>({id:m.id,lessons:m.lessons.map(l=>l.id)}))},"Ordem salva");
    if(!data){setCourse(course);setGroupId(groupId)}
  }

  if(!course) return <p role="status">{error || "Carregando conteúdo…"} {error && <a href="/admin/cursos">Voltar aos cursos</a>}</p>;
  return <div className="ce" aria-busy={busy}>
    <div className="ce-path"><a href="/admin/cursos">Cursos</a> / <b>{course.title}</b> / Conteúdo</div>
    <header>
      <span className="ce-icon"><FileText size={22}/></span>
      <div><h1>{course.title}</h1><div className="ce-row">Curso online <code>ID {course.id}</code><span className="ce-chip">● {course.active?"Ativo":"Inativo"}</span></div></div>
      <a className="ce-pill ce-push" target="_blank" rel="noopener" href={"/cursos/"+course.id+(lesson?.active?"?aula="+lesson.id:"")}><Eye/>Visualizar</a>
    </header>
    <nav><span>Conteúdo</span><a href={"/admin/cursos?editar="+course.id}>Configurações do curso</a></nav>
    <fieldset disabled={busy}>
    <div className="ce-toolbar">
      <small>Vitrine</small>
      {Object.entries(sections).map(([key,label])=><button key={key} disabled={moderating} aria-pressed={!tab && section===key}
        className={"ce-pill "+(!tab && section===key?"ce-blue":"")} onClick={()=>{
          if(tab && key===section) return showTab("");
          if(discard()){showTab("");switchSection(course,key)}
        }}>{label}</button>)}
      <button className={"ce-pill "+(tab==="#comentarios"?"ce-blue":"")} aria-pressed={tab==="#comentarios"}
        onClick={()=>showTab("#comentarios")}>Comentários</button>
      <button className={"ce-pill "+(tab==="#usuarios"?"ce-blue":"")} aria-pressed={tab==="#usuarios"}
        disabled={moderating} onClick={()=>showTab("#usuarios")}>Usuários</button>
      {!tab && <>
      <label className="ce-search ce-push"><Search/><input aria-label="Buscar módulos ou aulas" type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Buscar módulos ou aulas…"/></label>
      <button className="ce-pill" disabled={!lesson} onClick={()=>input.current?.click()}><FileUp/>Enviar arquivos</button>
      <DropdownMenu><DropdownMenuTrigger className="ce-pill ce-blue">Criar <ChevronDown/></DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={()=>{if(discard())setModal(null)}}>Novo módulo</DropdownMenuItem>
          <DropdownMenuItem disabled={!groups.length} onSelect={()=>startLesson(group||groups[0])}>Nova aula</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu></>}
    </div>
    {tab==="#usuarios" ? <CourseUsers courseId={course.id}/> : tab==="#comentarios" ? <CourseComments courseId={course.id} onBusy={setModerating}/> : <>
    {!groups.length ? <div className="ce-empty">
      <h2>Nenhum módulo nesta seção</h2>
      <p>Use <strong>Criar → Novo módulo</strong> para começar.</p>
    </div> : <>
    <div className="ce-options">
      <label><input type="checkbox" checked={selected} disabled={!visible.length} onChange={()=>setChecked(selected?[]:visible.map(m=>m.id))}/>Selecionar todos</label>
      {checked.length>0 && <DropdownMenu><DropdownMenuTrigger>Mover ({checked.length}) <ChevronDown/></DropdownMenuTrigger>
        <DropdownMenuContent>{Object.entries(sections).filter(([k])=>k!==section).map(([k,name])=>
          <DropdownMenuItem key={k} onSelect={async()=>{if(discard()){
            const result = await commit({kind:"move",ids:checked,section:k},"Módulos movidos");
            if(result) switchSection(result,k);
          }}}>Mover para {name}</DropdownMenuItem>)}</DropdownMenuContent></DropdownMenu>}
      <button className="ce-push" disabled={!visible.length||!!query} onClick={()=>setOpen(expanded?[]:groups.map(m=>m.id))}><ChevronsUpDown/>{expanded?"Recolher todos":"Expandir todos"}</button>
    </div>
    <div className="ce-grid">
      <DragDropContext onDragEnd={reorder}>
        <Droppable droppableId="modules" type="MODULE">{drop=>
          <div ref={drop.innerRef} {...drop.droppableProps}>
          {visible.map((m,i)=>{
            const expanded = open.includes(m.id)||!!query;
            const creating = groupId===m.id && lesson?.id===0;
            const total = m.lessons.reduce((s,l)=>s+(l.duration||0),0);
            const lessons = m.title.toLowerCase().includes(query)?m.lessons:m.lessons.filter(l=>l.title.toLowerCase().includes(query));
            return <Draggable key={m.id} draggableId={"m"+m.id} index={i} isDragDisabled={!!query||busy}>{drag=>
              <article className="ce-group" ref={drag.innerRef} {...drag.draggableProps}>
                <div className="ce-heading">
                  <span {...drag.dragHandleProps} aria-label={"Arrastar módulo "+m.title}><GripVertical/></span>
                  <button className="ce-number" title="Selecionar módulo" aria-pressed={checked.includes(m.id)} onClick={()=>setChecked(checked.includes(m.id)?checked.filter(id=>id!==m.id):[...checked,m.id])}>{checked.includes(m.id)?<Check/>:num(groups.indexOf(m)+1)}</button>
                  <button className="ce-toggle" aria-expanded={expanded} onClick={()=>{
                    if(query) setSearch("");
                    setOpen(expanded?open.filter(x=>x!==m.id):[...open,m.id]);
                  }}><span><strong>{m.title}</strong><small>{m.lessons.length} {m.lessons.length===1?"aula":"aulas"}{total>0 && m.lessons.every(l=>l.duration)?" • "+Math.ceil(total/60)+" min":""}</small></span><ChevronDown/></button>
                  <button title="Editar módulo" onClick={()=>setModal(m)}><Pencil/></button>
                  <button title="Adicionar aula" aria-label={"Adicionar aula em "+m.title} onClick={()=>startLesson(m)}><Plus/></button>
                </div>
                {expanded && <Droppable droppableId={String(m.id)} type="LESSON">{area=>
                  <div className="ce-rows" ref={area.innerRef} {...area.droppableProps}>
                  {lessons.map((l,j)=><Draggable key={l.id} draggableId={"l"+l.id} index={j} isDragDisabled={!!query||busy}>{row=>
                    <div className="ce-lesson" aria-current={lesson?.id===l.id} ref={row.innerRef} {...row.draggableProps}>
                      <span {...row.dragHandleProps} aria-label={"Arrastar "+l.title}><GripVertical/></span>
                      <button onClick={()=>{if(discard())select(m,l,true)}}><CirclePlay/><span>{num(m.lessons.indexOf(l)+1)}. {l.title}</span><code>{!l.active?"Rascunho":l.duration?duration(l.duration):""}</code></button>
                      {deleteButton(m,l)}
                    </div>}</Draggable>)}
                  {area.placeholder}
                  {creating ? (
                    <div ref={newRow} className="ce-lesson ce-new-lesson" aria-current="true">
                      <button onClick={()=>panel.current?.scrollIntoView({block:"start"})}>
                        <CirclePlay/><span>{lessonLabel}</span><code>Não salva</code>
                      </button>
                      {deleteButton(m,lesson)}
                    </div>
                  ) : !lessons.length && <p className="ce-no-lessons">Nenhuma aula neste módulo.</p>}
                  </div>}</Droppable>}
              </article>}</Draggable>
          })}
          {drop.placeholder}
          {!visible.length && <p>Nenhum resultado encontrado.</p>}
          </div>}
        </Droppable>
      </DragDropContext>
      <div ref={panel} className="ce-panel">
      {lesson && group ? <>
        <div className="ce-top"><div><b>Módulo {num(groups.indexOf(group)+1)} • {group.title}</b>
          <h2>{lessonLabel}</h2></div>
          <span className="ce-chip ce-push">● {!lesson.id || dirty?"Não salva":lesson.active?"Publicada":"Rascunho"}</span>
        </div>
        <div className="ce-player">
          {video && playing===video?
            <iframe title={lesson.title||"Prévia da aula"} src={"https://www.youtube-nocookie.com/embed/"+video+"?autoplay=1"} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen/>:
            <>{video && <img key={video} ref={preview} className="ce-cover" alt="" onClick={()=>setPlaying(video)}/>}
              <span><Youtube/>Pré-visualização • YouTube</span>
              <button disabled={!video} title="Reproduzir prévia" onClick={()=>setPlaying(video||"")}><Play size={22}/></button>
              {!video && <p>Cole um link do YouTube para assistir à prévia</p>}</>}
        </div>
        <label>Link do vídeo (YouTube) {video && <b>Link vinculado</b>}
          <span className="ce-url"><Link2/><input type="text" placeholder="https://www.youtube.com/watch?v=…" value={lesson.content} onChange={e=>{setPlaying("");edit({content:e.target.value})}}/></span>
        </label>
        <small>{lesson.content&&!video?"Confira o endereço do vídeo.":"Aceita links do YouTube, youtu.be, Shorts e vídeos incorporados."}</small>
        <div className="ce-fields">
          <label>Título da videoaula<input maxLength={240} value={lesson.title} placeholder="Nome da aula" onChange={e=>edit({title:e.target.value})}/></label>
          <label>Duração<input value={time} placeholder="mm:ss" maxLength={7} onChange={e=>{setTime(e.target.value);setDirty(true)}}/></label>
        </div>
        <label>Descrição e orientações<textarea rows={3} maxLength={20000} value={lesson.description} placeholder="O que o aluno vai aprender?" onChange={e=>edit({description:e.target.value})}/></label>
        <input ref={input} hidden type="file" accept="application/pdf,.pdf" onChange={e=>{
          const pdf=e.target.files?.[0];e.target.value="";
          if(!pdf) return;
          if(pdf.size>4194304 || !/\.pdf$/i.test(pdf.name)) return fail("Escolha um PDF de até 4 MB.");
          setFile(pdf);setDirty(true);
        }}/>
        {lesson.materials.map(f=><div className="ce-file" key={f.id}><Paperclip/><a href={"/api/course-materials/"+f.id}>{f.name}</a><code>{size(f.size)}</code>
          <button title="Remover material" onClick={()=>edit({materials:lesson.materials.filter(x=>x.id!==f.id)})}><X/></button></div>)}
        {file?<div className="ce-file"><Paperclip/>{file.name}<code>{size(file.size)}</code><button title="Cancelar anexo" onClick={()=>setFile(undefined)}><X/></button></div>:
          <button className="ce-attach" onClick={()=>input.current?.click()}><Paperclip/>Anexar PDF de até 4 MB</button>}
        <footer>
          <button onClick={()=>lesson.id || dirty ? setDeleting({module:group,lesson}) : select(group,group.lessons[0])}><Trash2/>{lesson.id?"Excluir aula":"Cancelar"}</button>
          <button className="ce-pill ce-push" onClick={()=>save(false)}>Salvar rascunho</button>
          <button className="ce-pill ce-blue" onClick={()=>save(true)}><Check/>{busy?"Salvando…":lesson.active?"Salvar alterações":"Publicar aula"}</button>
        </footer>
      </>:<>
        <h2>{group?.title || "Conteúdo do curso"}</h2>
        <p className="mt-3">Selecione uma aula ou use o <strong>+</strong> do módulo para adicionar uma nova.</p>
      </>}
      </div>
    </div>
    </>}
    </>}
    </fieldset>
    <AlertDialog open={!!deleting} onOpenChange={value=>{if(!value && !busy)setDeleting(undefined)}}>
      {deleting && <AlertDialogContent className="bd-admin ce-delete-dialog">
        <AlertDialogTitle>{deleting.lesson.id?"Excluir aula?":"Descartar nova aula?"}</AlertDialogTitle>
        <AlertDialogDescription>
          <strong>{deleting.module.title} • {deleting.lesson.title.trim() || "Nova aula"}</strong>
          {deleting.lesson.id
            ? "A aula, seus materiais, comentários, avaliações e o progresso dos alunos serão excluídos permanentemente."
            : "As alterações desta aula ainda não foram salvas e serão perdidas."}
        </AlertDialogDescription>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Cancelar</AlertDialogCancel>
          <AlertDialogAction disabled={busy} className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            onClick={event=>{event.preventDefault();removeLesson()}}>
            {busy?"Excluindo…":deleting.lesson.id?"Excluir aula":"Descartar"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>}
    </AlertDialog>
    <Dialog open={modal!==undefined} onOpenChange={value=>{if(!value&&!busy)setModal(undefined)}}>
      <DialogContent className="bd-admin ce-dialog">
        <DialogTitle>{modal?"Editar módulo":"Novo módulo"}</DialogTitle>
        <form onSubmit={async e=>{
          e.preventDefault();
          const title=String(new FormData(e.currentTarget).get("title")).trim();
          if(!title) return fail("Digite o nome do módulo.");
          const data=await commit({kind:"module",title,id:modal?.id,section},"Módulo salvo");
          if(data){
            if(!modal){
              const created = data.modules.find(m=>m.id===data.savedId);
              if(created){
                setSearch("");
                select(created,blank);
                requestAnimationFrame(()=>newRow.current?.scrollIntoView({block:"nearest"}));
              }
            }
            setModal(undefined);
          }
        }}>
          <label>Título do módulo<input name="title" maxLength={240} required defaultValue={modal?.title} placeholder="Ex. Primeiros passos no Canva"/></label>
          <footer>{modal && <button type="button" disabled={busy} onClick={async()=>{await removeModule(modal);setModal(undefined)}}><Trash2/>Excluir módulo</button>}
          <button type="submit" disabled={busy} className="ce-pill ce-blue ce-push">{modal?"Salvar módulo":"Criar módulo"}</button></footer>
        </form>
      </DialogContent>
    </Dialog>
  </div>
}
