'use client';
import {useRef,useState} from 'react';
import {useRouter} from 'next/navigation';
import {ShieldCheck, Mail, CheckCircle2} from 'lucide-react';
import EditorDialog from '@/components/mentory/EditorDialog';
import {STAFF_ROLES,profileLabels,profileDescriptions,type StaffRole} from '@/lib/mentory/admin-user-input';
type Props={id:string;name:string;email:string|null;roles:StaffRole[];self:boolean;verified:boolean;restorable?:StaffRole[]};
export default function StaffPermissions({id,name,email,roles,self,verified,restorable=[]}:Props){
 const router=useRouter();
 const [open,setOpen]=useState(false),[selected,setSelected]=useState<StaffRole[]>(roles),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 const lock=useRef(false);
 async function submit(body:Record<string,unknown>){
  if(lock.current)return false;lock.current=true;setBusy(true);setError('');setMessage('');
  try{
   const r=await fetch('/api/mentory/admin/users/manage',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({userId:id,...body})});
   const d=await r.json();if(!r.ok)throw new Error(d.error||'Não foi possível concluir a operação.');
   setMessage(body.action==='resend'?(d.inviteSent?'Convite reenviado.':'Não foi possível enviar o convite. Tente novamente em instantes.'):'Permissões atualizadas.');
   router.refresh();return true;
  }catch(e){setError(e instanceof Error?e.message:'Não foi possível concluir a operação.');return false;}
  finally{lock.current=false;setBusy(false);}
 }
 function begin(){setSelected(roles.length?roles:restorable);setError('');setMessage('');setOpen(true);}
 return <div className="staff-permission-actions">
  <div className="row-actions">
   <button type="button" className="btn btn-outline" onClick={begin}><ShieldCheck size={17}/>{roles.length?'Gerenciar permissões':restorable.length?'Reativar equipe':'Conceder perfil administrativo'}</button>
   {!verified&&email&&<button type="button" className="btn btn-outline" disabled={busy} onClick={()=>void submit({action:'resend'})}><Mail size={17}/>Reenviar convite</button>}
  </div>
  {!open&&message&&<p role="status" className="user-action-feedback"><CheckCircle2 size={16}/>{message}</p>}
  {!open&&error&&<p role="alert" className="field-error">{error}</p>}
  {open&&<EditorDialog title="Permissões administrativas" close={()=>{if(!lock.current)setOpen(false);}}>
   <form className="editor-form" onSubmit={async e=>{e.preventDefault();const form=new FormData(e.currentTarget);if(await submit({action:'staff',roles:selected,stepUpPassword:form.get('stepUpPassword')}))setOpen(false);}}>
    <div><strong>{name}</strong><p>{email}</p></div>
    <p className="notice">Selecione as permissões da equipe. Matrículas, licenças e permissões de outros produtos não serão alteradas.</p>
    <div className="staff-role-options">{STAFF_ROLES.map(role=><label key={role} className="staff-role-option"><input type="checkbox" checked={selected.includes(role)} disabled={busy||(self&&role==='mentory_admin'&&roles.includes(role))} onChange={e=>setSelected(s=>e.target.checked?[...s,role]:s.filter(r=>r!==role))}/><span><strong>{profileLabels[role]}</strong><small>{profileDescriptions[role]}</small></span></label>)}</div>
    {roles.length>0&&selected.length===0&&<p role="status" className="notice">Todos os acessos administrativos desta conta serão suspensos. A conta e os acessos de aluno, se existentes, serão preservados.</p>}
    {self&&<p className="notice">Sua permissão de administrador não pode ser removida por você mesmo.</p>}
    <label>Confirme sua senha atual<input name="stepUpPassword" type="password" autoComplete="current-password" required maxLength={128} disabled={busy}/></label>
    {error&&<p role="alert" className="field-error">{error}</p>}
    <footer className="editor-actions"><button type="button" className="btn btn-outline" onClick={()=>setOpen(false)} disabled={busy}>Cancelar</button><button type="submit" className="btn btn-primary" disabled={busy}>{busy?'Salvando…':roles.length&&!selected.length?'Suspender acesso administrativo':'Salvar permissões'}</button></footer>
   </form>
  </EditorDialog>}
 </div>;
}
