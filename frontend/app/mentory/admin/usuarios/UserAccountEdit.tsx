'use client';
import {useState,useRef} from 'react';
import {useRouter} from 'next/navigation';
import EditorDialog from '@/components/mentory/EditorDialog';
export default function UserAccountEdit({id,name,email,whatsapp}:{id:string;name:string|null;email:string|null;whatsapp:string|null}){
 const [open,setOpen]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[saved,setSaved]=useState(false);
 const lock=useRef(false),router=useRouter();
 if(!email)return null;
 return <><button type="button" className="btn btn-outline" onClick={()=>{setError('');setSaved(false);setOpen(true);}}>Editar cadastro</button>{saved&&<p role="status">Cadastro atualizado.</p>}{open&&<EditorDialog title="Editar cadastro" close={()=>{if(!lock.current)setOpen(false);}}>
  <form className="editor-form" onSubmit={async e=>{e.preventDefault();if(lock.current)return;const form=new FormData(e.currentTarget);lock.current=true;setBusy(true);setError('');try{const r=await fetch('/api/mentory/admin/users/manage',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'profile',userId:id,name:form.get('name'),whatsapp:form.get('whatsapp')})});const d=await r.json();if(!r.ok)throw new Error(d.error||'Não foi possível salvar.');setSaved(true);setOpen(false);router.refresh();}catch(e){setError(e instanceof Error?e.message:'Não foi possível salvar.');}finally{lock.current=false;setBusy(false);}}}>
   <label>Nome completo<input name="name" defaultValue={name??''} minLength={2} maxLength={120} required disabled={busy}/></label>
   <label>E-mail<input value={email} readOnly/><small>O e-mail identifica a conta e não é alterado neste formulário.</small></label>
   <label>WhatsApp (opcional)<input name="whatsapp" type="tel" defaultValue={whatsapp??''} maxLength={30} disabled={busy}/></label>
   {error&&<p role="alert" className="field-error">{error}</p>}
   <footer className="editor-actions"><button type="button" className="btn btn-outline" onClick={()=>setOpen(false)} disabled={busy}>Cancelar</button><button type="submit" className="btn btn-primary" disabled={busy}>{busy?'Salvando…':'Salvar cadastro'}</button></footer>
  </form></EditorDialog>}</>;
}
