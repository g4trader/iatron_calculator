'use client';
import {useState,useRef} from 'react';
import {useRouter} from 'next/navigation';
import type {ManualMode} from '@/lib/mentory/manual-access-policy';
type Target={id:string;expiresAt:string;active:boolean;options:ManualMode[]};
export default function GrantMentory({email='',userId='',target,commercialHref}:{email?:string;userId?:string;target?:Target;commercialHref?:string}){
 const router=useRouter();
 const [duration,setDuration]=useState("30");
 const options:ManualMode[]=target?.options??['trial','courtesy'];
 const [type,setType]=useState<ManualMode>(options[0]??'courtesy');
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState('');
 const [error,setError]=useState(false);
 const lock=useRef(false);
 const commercial=type==='commercial';
 const startMessage=target?.active?'Os dias serão acrescentados à vigência atual.':'A nova vigência começa no momento da liberação.';
 const commercialUrl=commercialHref??('/mentory/admin/comercial/simulador?'+new URLSearchParams(userId?{customer:userId,product:'MENTORY'}:{customerSearch:email,product:'MENTORY'}));
 return <form className="form-grid" onSubmit={async e=>{
  e.preventDefault();if(lock.current)return;
  const form=new FormData(e.currentTarget);lock.current=true;setBusy(true);setError(false);setMessage('');
  try{
   const r=await fetch('/api/mentory/admin/student-access',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:form.get('email'),type,days:Number(form.get('days')||30),renew:!!target,subscriptionId:target?.id,expectedExpiresAt:target?.expiresAt,reason:form.get('reason'),paymentReference:form.get('paymentReference'),paymentConfirmed:form.get('paymentConfirmed')==='on'})});
   const data=await r.json();if(!r.ok)throw Error(data.error||'Não foi possível liberar acesso.');
   setMessage('Acesso salvo até '+new Date(data.expiresAt).toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'})+(data.notificationPending?'; notificação pendente.':'.'));router.refresh();
  }catch(e){setError(true);setMessage(e instanceof Error?e.message:'Falha ao salvar.');}
  finally{lock.current=false;setBusy(false);}
 }}>
 <label>E-mail da conta<input type="email" name="email" defaultValue={email} readOnly={!!email} required/></label>
 <label>Modalidade<select value={type} onChange={e=>{setType(e.target.value as ManualMode);setMessage('');}}>{options.map(mode=><option key={mode} value={mode}>{mode==='trial'?'Experimental — sem cobrança':mode==='courtesy'?'Cortesia — sem cobrança':'Renovação comercial (contrato legado)'}</option>)}</select></label>
 {commercial?<><p>Mentory: 6 meses. Folha PCR: benefício independente de 12 meses. Somente para renovação de assinatura comercial legada ativa.</p><label>Referência do pagamento<input name="paymentReference" required minLength={3} maxLength={200}/></label><label style={{display:'flex',alignItems:'center',gap:10}}><input name="paymentConfirmed" type="checkbox" required style={{width:18,minHeight:18,height:18,flexShrink:0}}/> Confirmo o pagamento externo.</label></>:<>
 <p>{startMessage} A concessão libera apenas a Mentoria, sem cobrança ou registro de pagamento. Outros serviços têm licenças independentes.</p><label>Prazo de acesso<select value={duration} onChange={e=>setDuration(e.target.value)}><option value="30">30 dias</option><option value="60">60 dias</option><option value="90">90 dias</option><option value="183">183 dias (aprox. 6 meses)</option><option value="365">365 dias</option><option value="custom">Personalizado</option></select></label>{duration==='custom'?<label>Dias de acesso<input type="number" name="days" min={1} max={730} defaultValue={30} required/></label>:<input type="hidden" name="days" value={duration}/>}<p>Prazo comercial de 6 meses é definido pelo contrato; este campo serve apenas para concessão sem cobrança.</p><label>Motivo da concessão<input name="reason" minLength={8} maxLength={500} required placeholder="Ex.: cortesia autorizada pela administração"/></label></>}
 <button className="btn btn-primary" disabled={busy}>{busy?'Salvando…':commercial?'Renovar assinatura comercial':target?.active?'Prorrogar acesso':type==='courtesy'?'Conceder cortesia':'Liberar acesso experimental'}</button>
 {!commercial&&<a className="btn btn-outline" href={commercialUrl}>Contratar Mentoria pelo simulador comercial</a>}
 <p role={error?'alert':'status'} aria-live="polite">{message}</p>
 </form>;
}

