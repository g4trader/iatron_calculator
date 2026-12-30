import Link from 'next/link';
import type { ReactNode } from 'react';
import { accessStatusLabels, enrollmentDisplayStatus, licenseDisplayStatus, groupAccessRows, type AccessDisplayStatus } from '@/lib/mentory/admin-access-display';
import GrantMentory from '../../acessos/GrantMentory';
import GrantAccess from '../../acessos/GrantAccess';
import {legacyMode,manualOptions} from '@/lib/mentory/manual-access-policy';
import { redirect } from 'next/navigation';
import { pageIdentity } from '@/lib/mentory/server';

import { prisma } from '@/lib/prisma';
import { ACCESS_PRODUCTS } from '@/lib/clinical-products';
import { confirmCommunityMembership, extendLicenseAction, updateLicenseStatusAction } from '../../acessos/actions';
import { LICENSE_DURATION_PRESETS } from '@/lib/admin-licenses';
import { revokeCommercialAccess } from '@/lib/mentory/commercial-revocation';
import { commercialServices, type CommercialService } from '@/lib/mentory/commercial-service-composition';
import { userProfileHref } from '@/lib/mentory/admin-user-navigation';
import { commercialAccessDisplayStatus } from '@/lib/mentory/admin-access-display';
const labels:Record<string,string>={'comunidade-fechada':'Comunidade fechada WhatsApp',pcr:'Folha PCR','modelo-prescricao':'Prescrições de Emergência','doses-medicacoes':'Doses de medicações',soroterapia:'Infusão contínua','intubacao-rapida':'Intubação rápida (legado)'};
const date=(d:Date|null)=>d?d.toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'}):'Sem data';
const presets=()=>Object.entries(LICENSE_DURATION_PRESETS).map(([k,v])=><option key={k} value={k}>{v.label}</option>);
function SecurityFields(){return <><label>Motivo<input name="reason" required minLength={8}/></label><label>Senha atual<input name="stepUpPassword" type="password" required autoComplete="current-password"/></label></>}
type AccessItem={id:string;title:string;description:string;status:AccessDisplayStatus;endsAt:Date|null;actions?:ReactNode};
function StatusBadge({status,label}:{status:AccessDisplayStatus;label?:string}){
 return <span className={'access-status-badge access-status-'+status}><span className="access-status-dot" aria-hidden="true"/>{label??accessStatusLabels[status]}</span>;
}
function AccessRow({item}:{item:AccessItem}){
 return <div className="access-product access-record"><div className="access-record-info"><strong>{item.title}</strong><p>{item.description}</p></div><StatusBadge status={item.status}/>{item.actions}</div>;
}
export default async function UserAccessPanel({ id, message, error, revocation }: { id: string; message?: string; error?: string; revocation?: string }) {
 const actor=await pageIdentity();
 if(!actor.admin) redirect('/mentory/admin');
 
 const products=ACCESS_PRODUCTS.map(value=>({value,label:labels[value]}));
 const presetOptions=Object.entries(LICENSE_DURATION_PRESETS).map(([value,v])=>({value,label:v.label}));
 const [u,event]=await Promise.all([
  prisma.user.findUnique({where:{id},select:{
   id:true,email:true,mentoryEnrollments:{include:{subscription:true}},
   licenses:{orderBy:{createdAt:'desc'},select:{id:true,clinicalProduct:true,organizationId:true,subscriptionId:true,status:true,origin:true,startsAt:true,endsAt:true,revokedAt:true}},folhaPcrBenefitUntil:true,
   commercialSubscriptions:{orderBy:{createdAt:'desc'},include:{grants:true,successor:{select:{id:true}},contract:{select:{status:true,totalCents:true,currency:true}}}}
  }}),
  prisma.mentoryAuditLog.findFirst({where:{entityId:id,action:{in:['community.membership.included','community.membership.removed']}},orderBy:[{timestamp:'desc'},{id:'desc'}]})
 ]);
 if(!u) return null;
 const now=new Date();
 const individualLicenses=u.licenses.filter(l=>!l.organizationId&&!l.subscriptionId&&ACCESS_PRODUCTS.some(p=>p===l.clinicalProduct));
 const commercialLabels:Record<string,string>={MENTORY:'Ped Expert Mentory',PCR:'Folha PCR',WHATSAPP_CLOSED:'WhatsApp fechado'};
 type CommercialRecord=NonNullable<typeof u>['commercialSubscriptions'][number];
 const commercialStatus=(s:CommercialRecord,g:CommercialRecord['grants'][number])=>commercialAccessDisplayStatus({startsAt:g.startsAt,endsAt:g.endsAt,revokedAt:g.revokedAt,subscription:{startsAt:s.startsAt,revokedAt:s.revokedAt,contract:s.contract}},now);
 async function revokeAccess(form:FormData){
  'use server';
  const service=String(form.get('service')??'');
  const ok=(service==='ALL'||commercialServices.includes(service as CommercialService))&&await revokeCommercialAccess(id,String(form.get('subscriptionId')??''),service==='ALL'?null:service as CommercialService,String(form.get('reason')??''),form.get('confirmed')==='on');
  redirect(userProfileHref(id,'acessos',{revocation:ok?'saved':'invalid'}));
 }
  const items:AccessItem[]=[];
  for(const e of u.mentoryEnrollments){
   const record={...e.subscription,enrollment:{status:e.status}};
   const mode=legacyMode(record);
   const displayStatus=enrollmentDisplayStatus(e.status,record,now);
   const active=displayStatus==='active';
   const options=u.commercialSubscriptions.some(s=>s.grants.some(g=>g.serviceCode==='MENTORY'&&['active','scheduled'].includes(commercialStatus(s,g))))||u.mentoryEnrollments.some(other=>other.id!==e.id&&other.status==='ACTIVE'&&other.subscription.status==='ACTIVE'&&other.subscription.expiresAt>now)?[]:manualOptions(record,now);
   const modality=mode==='commercial'?'Comercial':mode==='trial'?'Experimental':mode==='courtesy'?'Cortesia':'Outro acesso';
   items.push({id:'mentory-'+e.id,title:'Ped Expert Mentory',description:modality+' · '+(displayStatus==='scheduled'?'Início em '+date(record.startedAt)+' · ':'')+(displayStatus==='expired'?'Venceu em ':'Até ')+date(record.expiresAt),status:displayStatus,endsAt:record.expiresAt,actions:u.email&&options.length>0?<details><summary>{active?(mode==='commercial'?'Renovar assinatura comercial':'Prorrogar acesso'):'Renovar / conceder acesso'}</summary><GrantMentory key={record.expiresAt.toISOString()} email={u.email} userId={u.id} target={{id:record.id,expiresAt:record.expiresAt.toISOString(),active,options}}/></details>:undefined});
  }
  const bonus=u.mentoryEnrollments.filter(e=>enrollmentDisplayStatus(e.status,e.subscription,now)==='active'&&e.subscription.renewalTermsVersion.startsWith('manual-commercial-')).sort((a,b)=>b.subscription.expiresAt.getTime()-a.subscription.expiresAt.getTime())[0];
  if(bonus)for(const p of ACCESS_PRODUCTS.filter(p=>p!=='pcr'))items.push({id:'bonus-'+p,title:labels[p],description:'Bônus Mentory · Até '+date(bonus.subscription.expiresAt),status:'active',endsAt:bonus.subscription.expiresAt});
  if(u.folhaPcrBenefitUntil)items.push({id:'pcr-benefit',title:'Folha PCR — benefício existente',description:(u.folhaPcrBenefitUntil>now?'Até ':'Venceu em ')+date(u.folhaPcrBenefitUntil),status:u.folhaPcrBenefitUntil>now?'active':'expired',endsAt:u.folhaPcrBenefitUntil});
  for(const l of individualLicenses){
   const displayStatus=licenseDisplayStatus(l,now);
   const origin=({BILLING:'Comercial',MANUAL_SUPPORT:'Concessão manual',CONTINGENCY:'Contingência',MIGRATION:'Migração',INSTITUTIONAL_GRANT:'Institucional'} as Record<string,string>)[l.origin]||l.origin;
   items.push({id:'license-'+l.id,title:labels[l.clinicalProduct||'']||'Licença clínica',description:(displayStatus==='scheduled'?'Início em '+date(l.startsAt)+' · ':'')+(l.endsAt?(displayStatus==='expired'?'Venceu em ':'Até ')+date(l.endsAt):'Sem data de vencimento')+' · '+origin,status:displayStatus,endsAt:l.endsAt,actions:<details><summary>Gerenciar</summary>{l.status==='ACTIVE'&&!l.revokedAt&&<form action={extendLicenseAction} className="form-grid"><input type="hidden" name="licenseId" value={l.id}/><input type="hidden" name="userId" value={u.id}/><label>Prorrogar<select name="preset" defaultValue="365d">{presets()}</select></label><SecurityFields/><button className="btn btn-primary">Renovar</button></form>}<form action={updateLicenseStatusAction} className="form-grid"><input type="hidden" name="licenseId" value={l.id}/><input type="hidden" name="userId" value={u.id}/><label>Ação<select name="action"><option value="suspend">Suspender</option><option value="reactivate">Reativar</option><option value="revoke">Revogar</option></select></label><label>Confirmação (SUSPENDER ou REVOGAR)<input name="confirmation"/></label><SecurityFields/><button className="btn btn-outline">Salvar situação</button></form></details>});
  }
  for(const l of u.licenses.filter(l=>!individualLicenses.some(i=>i.id===l.id))){
   items.push({id:'other-'+l.id,title:labels[l.clinicalProduct||'']||'Licença Pediatron',description:(l.organizationId?'Institucional':l.subscriptionId?'Assinatura': 'Registro legado')+' · '+(l.endsAt?'Até '+date(l.endsAt):'Sem data de vencimento')+' · Consulta',status:licenseDisplayStatus(l,now),endsAt:l.endsAt});
  }
  for(const s of u.commercialSubscriptions)for(const g of s.grants){
   const status=commercialStatus(s,g);
   const start=new Date(Math.max(s.startsAt.getTime(),g.startsAt.getTime()));
   items.push({id:'commercial-'+s.id+'-'+g.serviceCode,title:commercialLabels[g.serviceCode]??g.serviceCode,description:'Comercial · '+(status==='scheduled'?'Início em '+date(start)+' · ':'')+(status==='expired'?'Venceu em ':'Até ')+date(g.endsAt),status,endsAt:g.endsAt});
  }
  const {active,upcoming,history}=groupAccessRows(items);
  const included=event?.action==='community.membership.included';
  const allowed=!!bonus||individualLicenses.some(l=>l.clinicalProduct==='comunidade-fechada'&&licenseDisplayStatus(l,now)==='active')||u.commercialSubscriptions.some(s=>s.grants.some(g=>g.serviceCode==='WHATSAPP_CLOSED'&&commercialStatus(s,g)==='active'));
  const activeMentory=items.some(item=>item.title==='Ped Expert Mentory'&&item.status==='active');
  const scheduledMentory=items.some(item=>item.title==='Ped Expert Mentory'&&item.status==='scheduled');
  const trial=u.mentoryEnrollments.some(e=>e.subscription.renewalTermsVersion.startsWith('manual-trial-'));
  const legacyPaid=u.mentoryEnrollments.some(e=>e.subscription.renewalTermsVersion.startsWith('manual-commercial-')&&['active','scheduled'].includes(enrollmentDisplayStatus(e.status,e.subscription,now)));
  const commercialCoverage=u.commercialSubscriptions.some(s=>s.grants.some(g=>g.serviceCode==='MENTORY'&&['active','scheduled'].includes(commercialStatus(s,g))));
  const applications= u.email?await prisma.mentoryApplication.findMany({where:{status:{in:['NEW','IN_REVIEW','INTERVIEW','NEGOTIATION','APPROVED']},OR:[{userId:id},{userId:null,email:{equals:u.email,mode:'insensitive'}}]},select:{id:true},orderBy:{createdAt:'desc'},take:2}):[];
  const existing=await prisma.mentoryCommercialProposal.findFirst({where:{OR:[{customerId:id},{applicationId:{in:applications.map(a=>a.id)}}],snapshot:{path:['productCode'],equals:'MENTORY'},AND:[{OR:[{status:{in:['DRAFT','SENT']},validUntil:{gt:now}},{status:'ACCEPTED',contract:{is:null}},{status:'ACCEPTED',contract:{is:{status:'FORMALIZED',commercialSubscription:{is:null}}}}]}]},select:{id:true},orderBy:{createdAt:'desc'}});
  const commercialUrl=existing?'/mentory/admin/comercial/propostas?proposal='+encodeURIComponent(existing.id):'/mentory/admin/comercial/simulador?'+new URLSearchParams(applications.length===1?{application:applications[0].id,product:'MENTORY'}:{customer:id,product:'MENTORY'});
  return <>
   <section className="panel access-user" id="acessos">
    <header className="access-user-heading"><div><h2>Acessos e licenças</h2><p>Concessões, vigências e histórico deste usuário.</p></div>{active.length>0?<StatusBadge status="active" label={active.length===1?'1 registro ativo':active.length+' registros ativos'}/>:<StatusBadge status="inactive" label="Nenhum registro ativo"/>}</header>
    {message&&<p className="user-access-feedback success" role="status">{message}</p>}
    {error&&<p className="user-access-feedback error" role="alert">{error}</p>}
    {revocation==='saved'&&<p className="user-access-feedback success" role="status">Revogação registrada.</p>}
    {revocation==='invalid'&&<p className="user-access-feedback error" role="alert">Não foi possível revogar. Confira a confirmação e o estado atual.</p>}
    <div className="user-access-summary">
      <div><span>Ativos</span><strong>{active.length}</strong></div>
      <div><span>Pendentes / agendados</span><strong>{upcoming.length}</strong></div>
      <div><span>Histórico</span><strong>{history.length}</strong></div>
    </div>
    <div className="user-access-primary">
      {u.email&&<details className="access-add"><summary>+ Adicionar acesso</summary><GrantAccess key={String(activeMentory||scheduledMentory)} email={u.email} userId={u.id} commercialUrl={commercialUrl} products={products} presets={presetOptions} mentoryAllowed={!activeMentory&&!scheduledMentory}/></details>}
      {!commercialCoverage&&!legacyPaid&&<Link className="btn btn-primary" href={commercialUrl}>{existing?"Continuar contratação":trial?"Converter acesso experimental":"Contratar Mentoria"}</Link>}
    </div>
    {!commercialCoverage&&!legacyPaid&&<p>Para liberar acesso pago, registre a proposta, formalize a contratação e confirme a quitação e a conciliação. Adicionar acesso permite somente concessões sem cobrança à Mentoria.</p>}{!items.length&&<p>Nenhum acesso vinculado. Adicione um acesso ou inicie uma contratação comercial.</p>}
    {active.length>0&&<section className="access-record-group" aria-label="Acessos ativos"><h3>Acessos ativos</h3>{active.map(item=><AccessRow key={item.id} item={item}/>)}</section>}
    {upcoming.length>0&&<section className="access-record-group" aria-label="Acessos pendentes e agendados"><h3>Pendentes e agendados</h3>{upcoming.map(item=><AccessRow key={item.id} item={item}/>)}</section>}
    {history.length>0&&<details className="access-history" open={active.length===0}><summary>Histórico de acessos <span className="access-history-count">{history.length}</span></summary>{history.map(item=><AccessRow key={item.id} item={item}/>)}</details>}
    {(event||allowed)&&<div className="access-product access-record access-membership"><div className="access-record-info"><strong>Participação no grupo fechado</strong>{event&&<p>Último registro: {date(event.timestamp)}</p>}</div><StatusBadge status={allowed?(included?'active':'pending'):(included?'pending':'inactive')} label={allowed?(included?'Inclusão confirmada':'Inclusão pendente'):(included?'Remoção pendente':'Sem confirmação')}/><details><summary>Registrar operação manual</summary><form action={confirmCommunityMembership} className="form-grid"><input type="hidden" name="userId" value={u.id}/><label>Operação<select name="membership"><option value="included">Confirmar inclusão</option><option value="removed">Confirmar remoção</option></select></label><SecurityFields/><button className="btn btn-outline">Registrar</button></form></details></div>}
   </section>
   {u.commercialSubscriptions.length>0&&<section className="panel access-user" id="servicos"><h2>Contratos e serviços comerciais</h2><p>Renovações e revogações do novo catálogo. Revogar um acesso não cancela o contrato financeiro.</p>
    {u.commercialSubscriptions.map(s=><article className="user-commercial-record" key={s.id}>
      <div className="access-user-heading"><div><h3>{commercialLabels[s.productCode]??s.productCode}</h3><p>Vigência do produto: {date(s.startsAt)} até {date(s.endsAt)}</p></div><StatusBadge status={s.revokedAt?'revoked':s.contract.status!=='FORMALIZED'?'inactive':s.startsAt>now?'scheduled':s.endsAt<=now?'expired':'active'}/></div>
      <p>{new Intl.NumberFormat('pt-BR',{style:'currency',currency:s.contract.currency}).format(s.contract.totalCents/100)} · Contrato {s.contract.status==='FORMALIZED'?'formalizado':s.contract.status}</p>
      <div className="row-actions">{s.productCode==='MENTORY'&&!s.revokedAt&&!s.successor&&s.contract.status==='FORMALIZED'&&<Link className="btn btn-outline" href={'/mentory/admin/comercial/simulador?renewal='+encodeURIComponent(s.id)}>Renovar assinatura</Link>}
      {!s.revokedAt&&<details><summary>Revogar acesso</summary><form action={revokeAccess} className="form-grid"><input type="hidden" name="subscriptionId" value={s.id}/><label>Escopo<select name="service" required defaultValue=""><option value="" disabled>Selecione o acesso</option><option value="ALL">Assinatura completa</option>{s.grants.filter(g=>!g.revokedAt).map(g=><option key={g.serviceCode} value={g.serviceCode}>{commercialLabels[g.serviceCode]??g.serviceCode}</option>)}</select></label><label>Justificativa<textarea name="reason" required minLength={3} maxLength={2000}/></label><label className="user-access-confirm"><input type="checkbox" name="confirmed" required/> Confirmo a revogação deste acesso, sem cancelamento financeiro.</label><button className="btn btn-outline" type="submit">Confirmar revogação</button></form></details>}</div>
    </article>)}
   </section>}
  </>;
}

