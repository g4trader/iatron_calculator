import Link from 'next/link';
import type { ReactNode } from 'react';
import { accessStatusLabels, enrollmentDisplayStatus, licenseDisplayStatus, groupAccessRows, type AccessDisplayStatus } from '@/lib/mentory/admin-access-display';
import GrantMentory from './GrantMentory';
import GrantAccess from './GrantAccess';
import {legacyMode,manualOptions} from '@/lib/mentory/manual-access-policy';
import { redirect } from 'next/navigation';
import Shell from '@/components/mentory/Shell';
import { pageIdentity } from '@/lib/mentory/server';

import { prisma } from '@/lib/prisma';
import { ACCESS_PRODUCTS } from '@/lib/clinical-products';
import { confirmCommunityMembership, extendLicenseAction, updateLicenseStatusAction } from './actions';
import { LICENSE_DURATION_PRESETS } from '@/lib/admin-licenses';
import type { Prisma } from '@prisma/client';
export const dynamic='force-dynamic';
const labels:Record<string,string>={'comunidade-fechada':'Comunidade fechada WhatsApp',pcr:'Folha PCR','modelo-prescricao':'Modelo de prescrição','doses-medicacoes':'Doses de medicações',soroterapia:'Soroterapia','intubacao-rapida':'Intubação rápida'};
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
export default async function AccessPage({searchParams}:{searchParams:Promise<{q?:string;user?:string;product?:string;status?:string;mode?:string;page?:string;message?:string;error?:string}>}){
 const actor=await pageIdentity();if(!actor.admin)redirect('/mentory/admin');
 const canClinical=actor.admin;
 const products=canClinical?ACCESS_PRODUCTS.map(value=>({value,label:labels[value]})):[];const presetOptions=Object.entries(LICENSE_DURATION_PRESETS).map(([value,v])=>({value,label:v.label}));
 const params=await searchParams;const q=(params.q||'').trim().slice(0,200);const product=params.product||'';const status=['active','expired','inactive'].includes(params.status||'')?params.status!:'';const page=Math.max(1,Math.min(100000,parseInt(params.page||'1',10)||1));const now=new Date();const mode=['commercial','trial','courtesy','manual'].includes(params.mode||'')?params.mode!:'';
 const clinicalFilter:Prisma.LicenseWhereInput={clinicalProduct:{in:[...ACCESS_PRODUCTS]},organizationId:null,subscriptionId:null};
 const subscriptionStatus:Prisma.MentorySubscriptionWhereInput=status==='active'?{status:'ACTIVE',startedAt:{lte:now},expiresAt:{gt:now}}:status==='expired'?{OR:[{status:'EXPIRED'},{status:'ACTIVE',expiresAt:{lte:now}}]}:{status:'CANCELED'};
 const licenseStatus:Prisma.LicenseWhereInput=status==='active'?{status:'ACTIVE',revokedAt:null,endsAt:{gt:now},OR:[{startsAt:null},{startsAt:{lte:now}}]}:status==='expired'?{revokedAt:null,OR:[{status:'EXPIRED'},{status:'ACTIVE',endsAt:{lte:now}}]}:{OR:[{status:{in:['INACTIVE','REVOKED']}},{revokedAt:{not:null}},{status:'ACTIVE',endsAt:null}]};
 const modeSubscription:Prisma.MentorySubscriptionWhereInput=mode&&mode!=='manual'?{renewalTermsVersion:{startsWith:'manual-'+mode+'-'}}:{};const modeLicense:Prisma.LicenseWhereInput=mode==='commercial'?{origin:'BILLING'}:mode==='manual'?{origin:{not:'BILLING'}}:{};
 const statusFilter:Prisma.UserWhereInput={OR:[...(mode==='manual'||(product&&product!=='mentory')?[]:[{mentoryEnrollments:{some:{subscription:{...(status?subscriptionStatus:{}),...modeSubscription}}}}]),...(canClinical&&product!=='mentory'&&mode!=='trial'&&mode!=='courtesy'?[{licenses:{some:{...clinicalFilter,...(status?licenseStatus:{}),...modeLicense,...(product?{clinicalProduct:product}:{})}}},...((!product||product==='pcr')&&status!=='inactive'&&!mode?[{folhaPcrBenefitUntil:status==='active'?{gt:now}:status==='expired'?{not:null,lte:now}:{not:null}}]:[])]:[])]};
 const where:Prisma.UserWhereInput=params.user?{id:params.user}:{AND:[...(status||mode?[statusFilter]:[]),{OR:[{mentoryEnrollments:{some:{}}},...(canClinical?[{licenses:{some:clinicalFilter}},{folhaPcrBenefitUntil:{not:null}}]:[])]},...(q?[{OR:[{name:{contains:q,mode:'insensitive' as const}},{email:{contains:q,mode:'insensitive' as const}}]}]:[]),...(product==='mentory'?[{mentoryEnrollments:{some:{}}}]:product&&canClinical?[{OR:[{licenses:{some:{...clinicalFilter,clinicalProduct:product}}},...(product==='pcr'?[{folhaPcrBenefitUntil:{not:null}}]:[])]}]:[])]};
 const [users,count]=await Promise.all([prisma.user.findMany({where,orderBy:[{name:'asc'},{id:'asc'}],skip:(page-1)*25,take:25,select:{id:true,name:true,email:true,mentoryEnrollments:{include:{subscription:true}},licenses:{where:canClinical?clinicalFilter:{id:'__denied__'},orderBy:{createdAt:'desc'}},folhaPcrBenefitUntil:true}}),prisma.user.count({where})]);
 const events=await prisma.mentoryAuditLog.findMany({where:{entityId:{in:users.map(u=>u.id)},action:{in:['community.membership.included','community.membership.removed']}},orderBy:{timestamp:'desc'}});
 return <Shell editor={actor.editor} admin={actor.admin} name={actor.name} email={actor.email}><div className="page-heading"><span className="eyebrow">ADMINISTRAÇÃO</span><h1>Gestão de acessos</h1><Link className="btn btn-outline" href="/mentory/admin/acessos/revisores">Permissões de revisão clínica</Link><p>{count} usuários encontrados · todos os acessos por pessoa</p></div>{params.message&&<p role="status">{params.message}</p>}{params.error&&<p role="alert">{params.error}</p>}<form className="students-toolbar"><label className="student-search"><input name="q" placeholder="Buscar por nome ou e-mail" defaultValue={q}/></label><select name="product" defaultValue={product}><option value="">Todos os produtos</option><option value="mentory">Ped Expert Mentory</option>{canClinical&&ACCESS_PRODUCTS.map(p=><option key={p} value={p}>{labels[p]}</option>)}</select><select name="status" defaultValue={status}><option value="">Todas as situações</option><option value="active">Ativo</option><option value="expired">Vencido</option><option value="inactive">Inativo / cancelado</option></select><select name="mode" defaultValue={mode}><option value="">Todas as modalidades</option><option value="commercial">Comercial</option><option value="trial">Experimental Mentory</option><option value="courtesy">Cortesia Mentory</option><option value="manual">Licença clínica não comercial</option></select><button className="btn btn-outline">Buscar</button></form>{!canClinical&&<p className="notice">A gestão clínica exige permissão comercial adicional.</p>}<details className="panel"><summary>+ Novo acesso</summary><GrantAccess products={products} presets={presetOptions}/></details><div className="access-user-list">{users.map(u=>{
  const items:AccessItem[]=[];
  for(const e of u.mentoryEnrollments){
   const record={...e.subscription,enrollment:{status:e.status}};
   const mode=legacyMode(record);
   const displayStatus=enrollmentDisplayStatus(e.status,record,now);
   const active=displayStatus==='active';
   const options=u.mentoryEnrollments.some(other=>other.id!==e.id&&other.status==='ACTIVE'&&other.subscription.status==='ACTIVE'&&other.subscription.expiresAt>now)?[]:manualOptions(record,now);
   const modality=mode==='commercial'?'Comercial':mode==='trial'?'Experimental':mode==='courtesy'?'Cortesia':'Outro acesso';
   items.push({id:'mentory-'+e.id,title:'Ped Expert Mentory',description:modality+' · '+(displayStatus==='scheduled'?'Início em '+date(record.startedAt)+' · ':'')+(displayStatus==='expired'?'Venceu em ':'Até ')+date(record.expiresAt),status:displayStatus,endsAt:record.expiresAt,actions:u.email&&options.length>0?<details><summary>{active?(mode==='commercial'?'Renovar assinatura comercial':'Prorrogar acesso'):'Renovar / conceder acesso'}</summary><GrantMentory key={record.expiresAt.toISOString()} email={u.email} userId={u.id} target={{id:record.id,expiresAt:record.expiresAt.toISOString(),active,options}}/></details>:undefined});
  }
  const bonus=u.mentoryEnrollments.filter(e=>enrollmentDisplayStatus(e.status,e.subscription,now)==='active'&&e.subscription.renewalTermsVersion.startsWith('manual-commercial-')).sort((a,b)=>b.subscription.expiresAt.getTime()-a.subscription.expiresAt.getTime())[0];
  if(bonus)for(const p of ACCESS_PRODUCTS.filter(p=>p!=='pcr'))items.push({id:'bonus-'+p,title:labels[p],description:'Bônus Mentory · Até '+date(bonus.subscription.expiresAt),status:'active',endsAt:bonus.subscription.expiresAt});
  if(canClinical&&u.folhaPcrBenefitUntil)items.push({id:'pcr-benefit',title:'Folha PCR — benefício existente',description:(u.folhaPcrBenefitUntil>now?'Até ':'Venceu em ')+date(u.folhaPcrBenefitUntil),status:u.folhaPcrBenefitUntil>now?'active':'expired',endsAt:u.folhaPcrBenefitUntil});
  for(const l of u.licenses){
   const displayStatus=licenseDisplayStatus(l,now);
   const origin=({BILLING:'Comercial',MANUAL_SUPPORT:'Concessão manual',CONTINGENCY:'Contingência',MIGRATION:'Migração',INSTITUTIONAL_GRANT:'Institucional'} as Record<string,string>)[l.origin]||l.origin;
   items.push({id:'license-'+l.id,title:labels[l.clinicalProduct||'']||'Licença clínica',description:(displayStatus==='scheduled'?'Início em '+date(l.startsAt)+' · ':'')+(l.endsAt?(displayStatus==='expired'?'Venceu em ':'Até ')+date(l.endsAt):'Sem data de vencimento')+' · '+origin,status:displayStatus,endsAt:l.endsAt,actions:<details><summary>Gerenciar</summary><form action={extendLicenseAction} className="form-grid"><input type="hidden" name="licenseId" value={l.id}/><label>Prorrogar<select name="preset" defaultValue="365d">{presets()}</select></label><SecurityFields/><button className="btn btn-primary">Renovar</button></form><form action={updateLicenseStatusAction} className="form-grid"><input type="hidden" name="licenseId" value={l.id}/><label>Ação<select name="action"><option value="suspend">Suspender</option><option value="reactivate">Reativar</option><option value="revoke">Revogar</option></select></label><label>Confirmação (SUSPENDER ou REVOGAR)<input name="confirmation"/></label><SecurityFields/><button className="btn btn-outline">Salvar situação</button></form></details>});
  }
  const {active,upcoming,history}=groupAccessRows(items);
  const event=events.find(e=>e.entityId===u.id);
  const included=event?.action==='community.membership.included';
  const allowed=!!bonus||u.licenses.some(l=>l.clinicalProduct==='comunidade-fechada'&&licenseDisplayStatus(l,now)==='active');
  return <section className="panel access-user" key={u.id}>
   <header className="access-user-heading"><div><h2>{u.name||'Usuário'}</h2><p>{u.email}</p></div>{active.length>0?<StatusBadge status="active" label={active.length===1?'1 registro ativo':active.length+' registros ativos'}/>:<StatusBadge status="inactive" label="Nenhum registro ativo listado"/>}</header>
   {items.length===0&&<p>Nenhum acesso vinculado. Utilize Adicionar acesso para começar.</p>}
   {active.length>0&&<section className="access-record-group" aria-label="Acessos ativos"><h3>Acessos ativos</h3>{active.map(item=><AccessRow key={item.id} item={item}/>)}</section>}
   {upcoming.length>0&&<section className="access-record-group" aria-label="Acessos pendentes e agendados"><h3>Pendentes e agendados</h3>{upcoming.map(item=><AccessRow key={item.id} item={item}/>)}</section>}
   {history.length>0&&<details className="access-history" open={active.length===0||status==='expired'||status==='inactive'}><summary>Histórico de acessos <span className="access-history-count">{history.length}</span></summary>{history.map(item=><AccessRow key={item.id} item={item}/>)}</details>}
   {(event||allowed)&&<div className="access-product access-record access-membership"><div className="access-record-info"><strong>Participação no grupo fechado</strong>{event&&<p>Último registro: {date(event.timestamp)}</p>}</div><StatusBadge status={allowed?(included?'active':'pending'):(included?'pending':'inactive')} label={allowed?(included?'Inclusão confirmada':'Inclusão pendente'):(included?'Remoção pendente':'Sem confirmação')}/><details><summary>Registrar operação manual</summary><form action={confirmCommunityMembership} className="form-grid"><input type="hidden" name="userId" value={u.id}/><label>Operação<select name="membership"><option value="included">Confirmar inclusão</option><option value="removed">Confirmar remoção</option></select></label><SecurityFields/><button className="btn btn-outline">Registrar</button></form></details></div>}
   {u.email&&<details className="access-add"><summary>+ Adicionar acesso</summary><GrantAccess email={u.email} userId={u.id} products={products} presets={presetOptions}/></details>}
  </section>;
 })}</div><div className="row-actions">{page>1&&<Link href={'?'+new URLSearchParams({q,product,status,mode,page:String(page-1)})}>Anterior</Link>}<span>Página {page}</span>{page*25<count&&<Link href={'?'+new URLSearchParams({q,product,status,mode,page:String(page+1)})}>Próxima</Link>}</div></Shell>;
}
