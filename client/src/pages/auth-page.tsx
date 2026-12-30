import { memo, useEffect, useState, type FormEvent } from "react";
import { Link, useLocation } from "wouter";
import { z } from "zod";
import { Eye, EyeOff } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import "./auth-page.css";

// The three Stitch screens share the same 32 tiles, including the embedded PNGs.
const storage = "https://jzcucpjgtezxsqiwufsq.supabase.co/storage/v1/object/public/images/catalogo/v2/";
const artworks = [
  "5498100c19abfc49131b3a38616ef73b1d8c66a8771788948ff357f843e2d31d",
  "d3346a5ba422dfb1c7e142af34f26e413fa2b32e78690ae493aab56f6ef3617b",
  "039ab132cdc06758777dafb8d687cd9c41abbb8118087f2275656005d7e83fc5",
  "9a3513afe63b7644570ea38ca2d7f86e508a178a26cb5dc9dedb8e3c9c4056c6",
  "a15577ffea814c8d6cf2fa5361448dded7abd975b606709913e90c157b08965d",
  "fc32e1d7d941c3973ed8f6e38c3323da371de72199ff1ef903ec30e4115ae952",
  "f4a37eb7d070e52dbab7a2a36ebd821d7461671cf79161e6b963fcfe62b4df38",
  "aece546b19885723383cd485fcd0e17dd1e33963010baf9da265b7e069730831",
  "c4912a2ffcf567ea621dc75a18213b5966bc83c4b2d6a8c04414bcf20c43af1f",
  "ad49c3217c8005e60a3c7e9728c4c05da4c3db373c4cdcf73ea7499f3a04c591",
  "db386f780d03ca4a0eacfe6c09380c5bedde30748f8f48950c7a8bbddae85b92",
  "398520125b6a8743e595e9f1b193465f18c9c837c75b3513bed645268449991a",
  "6c5c327f629f4d3f2f4e785e4972465e9528c4209a33d8fd7ee5554345494995",
  "7bf121a853cdc286807c68f11d452289d5fc084162f1fb94d75d121db67be5b7",
  "6f512f189b16f6fb6ad8ad71fdcadbd8e3361721a9112859eb5c8f5855998a66",
];
const mosaic = [
  0, 1, 2, 3, 4, 5, 6, 7,
  8, 9, 10, 11, 12, 13, 14, 0,
  5, 2, 6, 1, 7, 3, 8, 4,
  11, 9, 12, 10, 14, 13, 2, 5,
];

const ArtworkBackground = memo(function ArtworkBackground(){
  return <div className="ba-wall" aria-hidden="true">
    <div className="ba-grid">
      {mosaic.map((art,index)=>{
        const prefix = storage + artworks[art];
        return <img key={index} alt="" decoding="async" draggable={false}
          src={prefix+"-480.webp"} srcSet={prefix+"-160.webp 160w, "+prefix+"-480.webp 480w"}
          sizes="(max-width: 480px) 32vw, (max-width: 639px) 30vw, (max-width: 767px) 21vw, 16vw" />;
      })}
    </div>
  </div>;
});

const credentials = z.object({
  email: z.string().trim().email("Informe um e-mail válido."),
  password: z.string().min(1,"Informe sua senha."),
});
const registration = credentials.extend({
  username: z.string().trim().min(3,"O nome deve ter pelo menos 3 caracteres."),
  password: z.string().min(6,"A senha deve ter pelo menos 6 caracteres."),
  passwordConfirm: z.string(),
}).refine(data=>data.password===data.passwordConfirm,{
  message:"As senhas não coincidem.",path:["passwordConfirm"]
});

function PasswordField({confirm=false,signup}:{confirm?:boolean;signup:boolean}) {
  const [visible,setVisible] = useState(false);
  const id = confirm ? "auth-confirm-password" : "auth-password";
  const label = (visible ? "Ocultar" : "Mostrar") + (confirm ? " confirmação de senha" : " senha");
  return <div className="ba-field">
    <label htmlFor={id}>{confirm ? "Confirmar senha" : "Senha"}</label>
    <div className="ba-secret">
      <input id={id} name={confirm ? "passwordConfirm" : "password"} type={visible?"text":"password"}
        required placeholder="••••••••" autoComplete={signup?"new-password":"current-password"}/>
      <button aria-label={label} aria-controls={id} type="button" onClick={()=>setVisible(!visible)}>
        {visible ? <EyeOff size={15}/> : <Eye size={15}/>}
      </button>
    </div>
  </div>;
}

function AuthForm({signup}:{signup:boolean}) {
  const {loginMutation,registerMutation} = useAuth();
  const [error,setError] = useState("");
  const pending = loginMutation.isPending || registerMutation.isPending;
  function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(pending) return;
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    const parsed = (signup ? registration : credentials).safeParse(fields);
    if(!parsed.success){
      const issue = parsed.error.issues[0];
      setError(issue.message);
      const field = form.elements.namedItem(String(issue.path[0]));
      if(field instanceof HTMLInputElement) field.focus();
      return;
    }
    setError("");
    const values = parsed.data;
    if("username" in values && typeof values.username==="string"){
      const {username,email,password} = values;
      registerMutation.mutate({username,email,password},{onError:err=>setError(err.message)});
    } else {
      loginMutation.mutate(values,{onError:err=>setError(err.message)});
    }
  }

  return <form className="ba-form" noValidate onSubmit={submit} onInput={()=>setError("")}>
    {error && <div className="ba-error" role="alert">{error}</div>}
    {signup && <div className="ba-field">
      <label htmlFor="auth-name">Nome</label>
      <input id="auth-name" name="username" type="text" required autoComplete="name" placeholder="Seu nome"/>
    </div>}
    <div className="ba-field">
      <label htmlFor="auth-email">Email</label>
      <input id="auth-email" name="email" type="email" required autoComplete="email" placeholder="seu@email.com"/>
    </div>
    <PasswordField signup={signup}/>
    {signup && <PasswordField signup confirm/>}
    <button className="ba-submit" type="submit" disabled={pending}>
      {signup ? (pending?"Cadastrando…":"Cadastrar") : (pending?"Entrando…":"Entrar")}
    </button>
  </form>;
}

export default function AuthPage() {
  return <AuthScreen/>;
}

export function AuthScreen({recovery}:{recovery?:React.ReactNode}) {
  const [path] = useLocation();
  const legacy = path.startsWith("/loguin");
  const signup = /\/(register|cadastro)\/?$/.test(path);
  const {user,isLoading} = useAuth();
  const query = window.location.search;
  const loginUrl = (legacy?"/loguin":"/auth/login")+query;
  const registerUrl = (legacy?"/loguin/cadastro":"/auth/register")+query;
  useEffect(()=>{
    document.title = "Bereshit Designer — "+(signup?"Cadastro":"Login");
  },[signup]);
  useEffect(()=>{
    if(!user || isLoading) return;
    const returnTo = new URLSearchParams(query).get("returnTo");
    // The course room and the home page have their own entry modules.
    const course = returnTo && /^\/cursos(?:\/\d+)?\/?(?:\?aula=\d+)?$/.test(returnTo);
    window.location.replace(course && returnTo ? returnTo : user.isAdmin && !legacy ? "/admin" : "/");
  },[user,isLoading,query,legacy]);

  return <div className="ba-auth">
    <ArtworkBackground/>
    {!user && <section className="ba-panel" aria-labelledby="auth-heading">
      <div className="ba-brand">
        <span className="material-symbols-outlined" aria-hidden="true">auto_awesome</span>
        Bereshit Designer
      </div>
      <nav className="ba-tabs" aria-label="Modo de autenticação">
        <Link href={loginUrl} aria-current={!signup?"page":undefined}>Login</Link>
        <Link href={registerUrl} aria-current={signup?"page":undefined}>Cadastre-se</Link>
      </nav>
      <h1 id="auth-heading">{signup?"Criar conta":"Login"}</h1>
      <AuthForm key={signup?"register":"login"} signup={signup}/>
      {!signup && recovery}
    </section>}
  </div>;
}
