'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { UserPlus, CheckCircle2 } from 'lucide-react';
import EditorDialog from '@/components/mentory/EditorDialog';

type Created = {id:string;verificationSent:boolean;passwordSetupSent:boolean};
export default function CreateUserButton(){
  const router=useRouter();
  const [open,setOpen]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [created,setCreated]=useState<Created|null>(null);
  const submitting=useRef(false);
  function show(){setError('');setCreated(null);setOpen(true);}
  function close(){if(!submitting.current)setOpen(false);}
  return <>
    <button type="button" className="btn btn-primary" onClick={show}><UserPlus size={18} aria-hidden="true"/>Novo usuário</button>
    {open&&<EditorDialog title={created?'Usuário cadastrado':'Novo usuário'} close={close}>
      {created?<div className="user-create-success">
        <p role="status" className="notice"><CheckCircle2 size={20} aria-hidden="true"/> Conta Pediatron criada com sucesso.</p>
        <p>{created.verificationSent?'Solicitação de confirmação do e-mail enviada.':'Não foi possível enviar a confirmação do e-mail. O usuário pode solicitar um novo envio na tela de login.'}</p>
        <p>{created.passwordSetupSent?'Solicitação de definição de senha enviada.':'Não foi possível enviar a definição de senha. O usuário pode selecionar “Esqueci minha senha” na tela de login.'}</p>
        <p>Nenhuma licença foi liberada. Para conceder acesso, utilize a gestão de acessos.</p>
        <div className="row-actions"><Link className="btn btn-primary" href={'/mentory/admin/usuarios/'+encodeURIComponent(created.id)}>Ver cadastro</Link><Link className="btn btn-outline" href={'/mentory/admin/acessos?user='+encodeURIComponent(created.id)}>Gerenciar acessos</Link><button type="button" className="btn btn-outline" onClick={close}>Fechar</button></div>
      </div>:<form className="editor-form" onSubmit={async e=>{
        e.preventDefault();if(submitting.current)return;
        const data=new FormData(e.currentTarget);
        submitting.current=true;setBusy(true);setError('');
        try{
          const response=await fetch('/api/mentory/admin/users',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:data.get('name'),email:data.get('email'),whatsapp:data.get('whatsapp')})});
          const body=await response.json();
          if(!response.ok||!body.id)throw new Error(body.error||'Não foi possível cadastrar o usuário.');
          setCreated(body);router.refresh();
        }catch(e){setError(e instanceof Error?e.message:'Não foi possível cadastrar o usuário.');}
        finally{submitting.current=false;setBusy(false);}
      }}>
        <p className="notice">Crie uma conta para o usuário. Ele receberá instruções para confirmar o e-mail e definir a própria senha. O acesso à Mentory será gerenciado separadamente.</p>
        <label>Nome completo<input name="name" autoComplete="name" required minLength={2} maxLength={120} disabled={busy} autoFocus/></label>
        <label>E-mail<input name="email" type="email" autoComplete="email" required maxLength={254} disabled={busy}/></label>
        <label>WhatsApp (opcional)<input name="whatsapp" type="tel" autoComplete="tel" placeholder="(51) 99999-9999" maxLength={30} disabled={busy}/></label>
        {error&&<p role="alert" className="field-error">{error}</p>}
        <footer className="editor-actions"><button type="button" className="btn btn-outline" onClick={close} disabled={busy}>Cancelar</button><button type="submit" className="btn btn-primary" disabled={busy}>{busy?'Cadastrando…':'Cadastrar usuário'}</button></footer>
      </form>}
    </EditorDialog>}
  </>;
}
