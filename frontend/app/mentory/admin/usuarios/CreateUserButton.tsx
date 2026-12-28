'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { UserPlus, CheckCircle2, ShieldCheck, FilePen, ClipboardList, GraduationCap, UserRound, ChevronRight, ArrowLeft } from 'lucide-react';
import EditorDialog from '@/components/mentory/EditorDialog';
import { USER_PROFILES,profileLabels,profileDescriptions,isStaffRole,type UserProfile } from '@/lib/mentory/admin-user-input';

const icons={mentory_admin:ShieldCheck,mentory_editor:FilePen,mentory_enrollment_manager:ClipboardList,student:GraduationCap,account:UserRound};
type Created={id:string;profile:UserProfile;inviteSent:boolean};
export default function CreateUserButton(){
 const router=useRouter();
 const [open,setOpen]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[created,setCreated]=useState<Created|null>(null),[profile,setProfile]=useState<UserProfile|null>(null);
 const submitting=useRef(false);
 function show(){setError('');setCreated(null);setProfile(null);setOpen(true);}
 function close(){if(!submitting.current)setOpen(false);}
 return <>
  <button type="button" className="btn btn-primary" onClick={show}><UserPlus size={18} aria-hidden="true"/>Novo usuário</button>
  {open&&<EditorDialog title={created?'Usuário cadastrado':profile?'Novo usuário · '+profileLabels[profile]:'Novo usuário'} close={close}>
   {created?<div className="user-create-success">
    <p role="status" className="notice"><CheckCircle2 size={20} aria-hidden="true"/> {profileLabels[created.profile]} cadastrado com sucesso.</p>
    <p>{created.inviteSent?'Convite enviado para confirmar o e-mail e definir a senha em uma única etapa.':'A conta foi criada, mas o convite não pôde ser enviado. Use Reenviar convite no cadastro.'}</p>
    <p>{isStaffRole(created.profile)?'As permissões da equipe estão registradas. O usuário poderá acessar a administração após ativar a conta. Nenhuma matrícula ou licença foi criada.':created.profile==='student'?'A conta está criada. A matrícula e a vigência devem ser liberadas pelo fluxo de acessos ou contratação.':'A conta não tem matrícula nem permissões administrativas.'}</p>
    <div className="row-actions"><Link className="btn btn-primary" href={'/mentory/admin/usuarios/'+encodeURIComponent(created.id)}>Ver cadastro</Link>{!isStaffRole(created.profile)&&<Link className="btn btn-outline" href={'/mentory/admin/acessos?user='+encodeURIComponent(created.id)}>Matrícula e acessos</Link>}<button type="button" className="btn btn-outline" onClick={close}>Fechar</button></div>
   </div>:!profile?<div className="user-profile-picker"><p>Selecione o perfil que deseja cadastrar.</p>{USER_PROFILES.map(p=>{const Icon=icons[p];return <button key={p} type="button" className="user-profile-option" onClick={()=>{setProfile(p);setError('');}}><Icon size={24} aria-hidden="true"/><span><strong>{profileLabels[p]}</strong><small>{profileDescriptions[p]}</small></span><ChevronRight size={18} aria-hidden="true"/></button>;})}</div>:<form className="editor-form" onSubmit={async e=>{
    e.preventDefault();if(submitting.current)return;
    const data=new FormData(e.currentTarget);
    submitting.current=true;setBusy(true);setError('');
    try{
     const response=await fetch('/api/mentory/admin/users',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:data.get('name'),email:data.get('email'),whatsapp:data.get('whatsapp'),profile,...(isStaffRole(profile)?{stepUpPassword:data.get('stepUpPassword')}:{})})});
     const body=await response.json();if(!response.ok||!body.id)throw new Error(body.error||'Não foi possível cadastrar o usuário.');
     setCreated(body);router.refresh();
    }catch(e){setError(e instanceof Error?e.message:'Não foi possível cadastrar o usuário.');}
    finally{submitting.current=false;setBusy(false);}
   }}>
    <button type="button" className="btn btn-outline user-profile-back" onClick={()=>{setProfile(null);setError('');}} disabled={busy}><ArrowLeft size={16}/>Alterar perfil</button>
    <p className="notice">{profileDescriptions[profile]} O convite de ativação será enviado ao e-mail informado.</p>
    <label>Nome completo<input name="name" autoComplete="name" required minLength={2} maxLength={120} disabled={busy} autoFocus/></label>
    <label>E-mail<input name="email" type="email" autoComplete="email" required maxLength={254} disabled={busy}/></label>
    <label>WhatsApp (opcional)<input name="whatsapp" type="tel" autoComplete="tel" placeholder="(51) 99999-9999" maxLength={30} disabled={busy}/></label>
    {isStaffRole(profile)&&<label>Confirme sua senha atual<input name="stepUpPassword" type="password" autoComplete="current-password" required maxLength={128} disabled={busy}/><small>Esta operação concede privilégios à equipe. A senha solicitada é a sua, não a do novo usuário.</small></label>}
    {error&&<p role="alert" className="field-error">{error}</p>}
    <footer className="editor-actions"><button type="button" className="btn btn-outline" onClick={close} disabled={busy}>Cancelar</button><button type="submit" className="btn btn-primary" disabled={busy}>{busy?'Cadastrando…':isStaffRole(profile)?'Cadastrar e convidar':'Cadastrar usuário'}</button></footer>
   </form>}
  </EditorDialog>}
 </>;
}
