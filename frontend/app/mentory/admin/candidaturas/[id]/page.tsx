import Shell from '@/components/mentory/Shell';
import {pageIdentity,identity} from '@/lib/mentory/server';
import {Prisma} from '@prisma/client';
import {prisma} from '@/lib/prisma';
import {redirect,notFound} from 'next/navigation';
import {applicationLabels,isApplicationStatus,allowedApplicationTransitions} from '@/lib/mentory/application-status';
import {moveApplication} from '@/lib/mentory/application-movement';
import {eligibleApplicationAccountWhere,enrollApprovedApplication} from '@/lib/mentory/application-enrollment';
import {applicationEnrollmentChecklist} from '@/lib/mentory/application-checklist';
import {proposalTitle} from '@/lib/mentory/commercial-proposal-view';
import type {Question} from '@/lib/mentory/form-engine';
export const dynamic='force-dynamic';
const label=(s:string)=>isApplicationStatus(s)?applicationLabels[s]:s;
const date=(d:Date)=>d.toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'});
const contactKinds={WHATSAPP:'WhatsApp',INTERVIEW:'Entrevista',PROPOSAL:'Proposta comercial',OBJECTION:'Objeção',NOTE:'Anotação interna',FOLLOW_UP:'Retorno previsto'} as const;
const titles=['Identificação e contato','Perfil profissional','Desafios e disponibilidade','Motivação e conclusão'];
export default async function Candidate({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{result?:string}>}){
 const actor=await pageIdentity();if(!actor.admin)redirect('/mentory/aprender?access=denied');
 const {id}=await params;const feedback=(await searchParams).result;
 const row=await prisma.mentoryApplication.findUnique({where:{id},select:{id:true,email:true,status:true,revision:true,createdAt:true,updatedAt:true,answers:true,userId:true,proposals:{orderBy:[{createdAt:'desc'},{id:'desc'}],take:10,select:{id:true,status:true,totalCents:true,validUntil:true,createdAt:true,snapshot:true}},version:{select:{version:true,definition:true}},contacts:{orderBy:[{createdAt:'desc'},{id:'desc'}],take:100},events:{orderBy:[{createdAt:'desc'},{id:'desc'}],take:100,select:{id:true,actorId:true,fromStatus:true,toStatus:true,createdAt:true}}}});
 if(!row)notFound();
 async function addContact(form:FormData){
  'use server';
  const admin=await identity();if(!admin.admin)redirect('/mentory/aprender?access=denied');
  const base='/mentory/admin/candidaturas/'+encodeURIComponent(id);
  const kind=form.get('kind'),body=String(form.get('body')??'').trim(),follow=String(form.get('followUp')??'');
  const followUpAt=follow?new Date(follow+'T12:00:00-03:00'):null;
  if(typeof kind!=='string'||!Object.prototype.hasOwnProperty.call(contactKinds,kind)||body.length<2||body.length>4000||(followUpAt&&(!/^\d{4}-\d{2}-\d{2}$/.test(follow)||!Number.isFinite(followUpAt.getTime())||followUpAt.toISOString().slice(0,10)!==follow)))redirect(base+'?result=contact-invalid');
  await prisma.mentoryApplicationContact.create({data:{applicationId:id,actorId:admin.id,kind,body,followUpAt}});
  redirect(base+'?result=contact-saved');
 }
 const matching=row.userId?[]:await prisma.user.findMany({where:{email:{equals:row.email,mode:'insensitive'}},select:{id:true,name:true,email:true,emailVerified:true},take:2});
 async function linkAccount(form:FormData){
  'use server';
  const admin=await identity();if(!admin.admin)redirect('/mentory/aprender?access=denied');
  const base='/mentory/admin/candidaturas/'+encodeURIComponent(id);
  const revision=Number(form.get('revision')),userId=form.get('userId');
  if(typeof userId!=='string'||!Number.isSafeInteger(revision)||revision<0||form.get('confirmed')!=='yes')redirect(base+'?result=link-invalid');
  let changed=false;
  try{changed=await prisma.$transaction(async tx=>{
   const current=await tx.mentoryApplication.findUnique({where:{id},select:{email:true,revision:true,userId:true}});
   if(!current||current.revision!==revision||current.userId)return false;
   const accounts=await tx.user.findMany({where:{email:{equals:current.email,mode:'insensitive'}},select:{id:true,emailVerified:true},take:2});
   if(accounts.length!==1||accounts[0].id!==userId||!accounts[0].emailVerified)return false;
   const updated=await tx.mentoryApplication.updateMany({where:{id,revision,userId:null},data:{userId,revision:{increment:1}}});
   if(updated.count!==1)return false;
   await tx.mentoryAuditLog.create({data:{actorId:admin.id,action:'application.account_linked',entityId:id,metadata:{userId}}});
   return true;
  },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});}catch(e){if(!(e instanceof Prisma.PrismaClientKnownRequestError)||e.code!=='P2034')throw e;}
  redirect(base+'?result='+(changed?'link-saved':'link-invalid'));
 }
 const eligible=row.status==='APPROVED'?await prisma.user.findMany({where:eligibleApplicationAccountWhere(row.email,new Date()),select:{id:true,name:true,email:true},take:2}):[];
 async function enroll(form:FormData){
  'use server';
  const admin=await identity();if(!admin.admin)redirect('/mentory/aprender?access=denied');
  const base='/mentory/admin/candidaturas/'+encodeURIComponent(id);
  const userId=form.get('userId'),revision=Number(form.get('revision'));
  if(typeof userId!=='string'||!Number.isSafeInteger(revision)||revision<0||form.get('confirmed')!=='yes')redirect(base+'?result=enroll-invalid');
  const changed=await enrollApprovedApplication(admin.id,id,userId,revision);
  redirect(base+'?result='+(changed?'enroll-saved':'enroll-invalid'));
 }
 const checklist=await applicationEnrollmentChecklist(id);
 const actors=await prisma.user.findMany({where:{id:{in:Array.from(new Set([...row.contacts.map(c=>c.actorId),...row.events.map(e=>e.actorId)]))}},select:{id:true,name:true,email:true}});
 const actorNames=new Map(actors.map(a=>[a.id,a.name||a.email||'Responsável não disponível']));
 const related=await prisma.mentoryApplication.findMany({where:{id:{not:id},email:{equals:row.email,mode:'insensitive'},status:{in:['NEW','IN_REVIEW','INTERVIEW','NEGOTIATION','APPROVED']}},select:{id:true,status:true,createdAt:true},orderBy:{createdAt:'desc'}});
 const currentProposal=row.proposals.find(p=>['DRAFT','SENT','ACCEPTED'].includes(p.status)&&p.snapshot&&typeof p.snapshot==='object'&&!Array.isArray(p.snapshot)&&p.snapshot.productCode==='MENTORY'&&(p.status==='ACCEPTED'||p.validUntil>new Date()));
 const options=allowedApplicationTransitions(row.status).filter(s=>s!=='ENROLLED');
 async function move(form:FormData){
  'use server';
  const base='/mentory/admin/candidaturas/'+encodeURIComponent(id);
  const result=await moveApplication(id,Number(form.get('revision')),form.get('status'));
  if(!result.ok&&result.code==='forbidden')redirect('/mentory/aprender?access=denied');
  redirect(base+'?result='+(result.ok?'saved':result.code));
 }
 const def=row.version.definition as {questions?:(Question&{section?:number})[]};
 const questions=Array.isArray(def?.questions)?def.questions.filter(q=>q&&typeof q.id==='string'&&typeof q.label==='string'&&q.sensitive!==true&&q.id!=='case'):[];
 const answers=row.answers as Record<string,unknown>;
 const render=(q:Question)=>{const v=answers[q.id];if(q.kind==='consent')return v===true?'Confirmado':v===false?'Não confirmado':'Não informado';if(q.kind==='single')return typeof v==='string'&&q.options?.includes(v)?v:'Não informado';if(q.kind==='multiple')return Array.isArray(v)?v.filter(x=>typeof x==='string'&&q.options?.includes(x)).join('; ')||'Não informado':'Não informado';if(q.kind==='scale')return typeof v==='number'&&Number.isInteger(v)&&v>=0&&v<=5?String(v):'Não informado';return q.kind==='text'&&typeof v==='string'?v:'Não informado';};
 const groups=titles.map((title,i)=>({title,questions:questions.filter(q=>q.section===i+1)}));const other=questions.filter(q=>!Number.isInteger(q.section)||Number(q.section)<1||Number(q.section)>4);if(other.length)groups.push({title:'Outras respostas',questions:other});
 return <Shell editor={actor.editor} admin={actor.admin} name={actor.name} email={actor.email}><div className="page-heading"><a href="/mentory/admin/candidaturas" style={{display:"block",marginBottom:12,width:"fit-content"}}>← Voltar às candidaturas</a><span className="eyebrow">GESTÃO COMERCIAL</span><h1>{proposalTitle(answers,null,row.email)}</h1><p>{row.email} · {label(row.status)}</p></div><section className="panel"><h2>Visão geral</h2>{related.length>0&&<div className="notice"><strong>Outras candidaturas em andamento para este e-mail</strong>{related.map(a=><p key={a.id}><a href={"/mentory/admin/candidaturas/"+encodeURIComponent(a.id)}>{label(a.status)} · {date(a.createdAt)}</a></p>)}</div>}<p>Recebida em {date(row.createdAt)}</p><p>Atualizada em {date(row.updatedAt)}</p><p>Questionário versão {row.version.version}</p><p>Protocolo: {row.id}</p>{row.userId?<a href={'/mentory/admin/usuarios/'+encodeURIComponent(row.userId)}>Ver cadastro vinculado</a>:<><p>Sem conta vinculada.</p>{matching.length===1?<div className="notice"><strong>Conta encontrada pelo e-mail</strong><p>{matching[0].name||matching[0].email} · {matching[0].emailVerified?"E-mail verificado":"E-mail ainda não verificado"}</p><a className="btn btn-outline" href={"/mentory/admin/usuarios/"+encodeURIComponent(matching[0].id)}>Conferir cadastro</a>{matching[0].emailVerified&&<form action={linkAccount}><input type="hidden" name="userId" value={matching[0].id}/><input type="hidden" name="revision" value={row.revision}/><label><input type="checkbox" name="confirmed" value="yes" required/> Confirmei que esta conta pertence ao candidato.</label><button className="btn btn-primary">Vincular conta existente</button><p>Não altera a candidatura, matrícula, permissões ou contratação.</p></form>}</div>:matching.length>1?<p>Mais de uma conta corresponde ao e-mail. Confira os cadastros antes de vincular.</p>:null}</>}{feedback?.startsWith("link-")&&<p role="status">{feedback==="link-saved"?"Conta vinculada com sucesso.":"Não foi possível vincular. Confira a conta e tente novamente."}</p>}</section><div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,320px),1fr))',gap:16}}>{groups.filter(g=>g.questions.length).map(g=><section className="panel" key={g.title}><h2>{g.title}</h2><dl>{g.questions.map(q=><div key={q.id} style={{margin:'12px 0'}}><dt style={{fontWeight:600}}>{q.label}</dt><dd style={{margin:0,whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{render(q)}</dd></div>)}</dl></section>)}</div><section className="panel"><p>Relatos clínicos sensíveis não são exibidos nesta visão comercial.</p></section><section className="panel"><h2>Propostas comerciais</h2><div style={{display:'flex',flexWrap:'wrap',gap:12}}>{!['REJECTED','WITHDRAWN','ENROLLED'].includes(row.status)&&<a className="btn btn-primary" href={currentProposal?"/mentory/admin/comercial/propostas?proposal="+encodeURIComponent(currentProposal.id):"/mentory/admin/comercial/simulador?product=MENTORY&application="+encodeURIComponent(id)}>{currentProposal?"Continuar contratação":"Contratar Mentoria"}</a>}<a href={'/mentory/admin/comercial/propostas?application='+encodeURIComponent(id)}>Ver todas as propostas</a></div>{row.proposals.length===0?<p>Nenhuma proposta registrada.</p>:row.proposals.map(p=><article key={p.id} style={{padding:"12px 0",borderBottom:"1px solid #36546a"}}><a href={"/mentory/admin/comercial/propostas?proposal="+encodeURIComponent(p.id)} style={{fontWeight:650}}>Proposta {p.id}</a><p>{({DRAFT:'Rascunho',SENT:'Enviada',ACCEPTED:'Aceita',REJECTED:'Recusada',CANCELLED:'Cancelada'} as Record<string,string>)[p.status]??p.status} · {(p.totalCents/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})} · Validade: {date(p.validUntil)}</p><p>Gerada em {date(p.createdAt)}</p></article>)}</section><section id="matricula" className="panel"><h2>Movimentação comercial</h2>{feedback?.startsWith("enroll-")&&<p role="status">{feedback==="enroll-saved"?"Matrícula vinculada.":"Não foi possível vincular. Confira os requisitos e tente novamente."}</p>}{feedback&&!feedback.startsWith('contact-')&&!feedback.startsWith('enroll-')&&!feedback.startsWith('link-')&&<p role="status">{feedback==='saved'?'Status atualizado.':'Movimentação não realizada. Confira o status atual.'}</p>}{options.length>0?<form action={move}><input type="hidden" name="revision" value={row.revision}/><label>Próximo status<select name="status" required defaultValue=""><option value="" disabled>Selecione</option>{options.map(s=><option key={s} value={s}>{applicationLabels[s]}</option>)}</select></label><button className="btn btn-primary" type="submit">Registrar movimentação</button></form>:<p>Nenhuma movimentação disponível.</p>}{row.status==='APPROVED'&&<div><h3>Checklist de matrícula</h3>{checklist?.rows.map(item=><div key={item.label} style={{display:'flex',flexWrap:'wrap',gap:10,justifyContent:'space-between',padding:'12px 0',borderBottom:'1px solid #36546a'}}><div><strong style={{color:item.done?'#99f1cf':'#f4d595'}}>{item.done?'✓':'○'} {item.label}</strong><p>{item.detail}</p></div>{!item.done&&<a className="btn btn-outline" href={item.href}>{item.action}</a>}</div>)}<p>A matrícula exige uma contratação da Mentoria ativa e uma conta com e-mail verificado. Licenças experimentais e cortesias não contam como contratação.</p>{eligible.length===1&&checklist?.ready?<form action={enroll}><input type="hidden" name="userId" value={eligible[0].id}/><input type="hidden" name="revision" value={row.revision}/><p>Conta elegível: {eligible[0].name} · {eligible[0].email}</p><label><input type="checkbox" name="confirmed" value="yes" required/> Confirmo que conferi a contratação e a identidade do candidato.</label><button className="btn btn-primary">Confirmar matrícula</button></form>:<p>Resolva as pendências do checklist para confirmar a matrícula.</p>}<a href={"/mentory/admin/usuarios?q="+encodeURIComponent(row.email)}>Conferir cadastro e acessos</a> · <a href={'/mentory/admin/comercial/propostas?application='+encodeURIComponent(id)}>Conferir propostas e contratos</a></div>}</section><section className="panel"><h2>Relacionamento comercial</h2>{feedback?.startsWith('contact-')&&<p role="status">{feedback==='contact-saved'?'Contato registrado.':'Confira os campos do contato.'}</p>}<form action={addContact} style={{display:'grid',gap:12}}><label>Tipo<select name="kind" required>{Object.entries(contactKinds).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label><label>Anotação<textarea name="body" required minLength={2} maxLength={4000} rows={4}/></label><p>Não registre dados de pacientes, senhas ou informações de cartão.</p><label>Próximo contato (opcional)<input type="date" name="followUp"/></label><button className="btn btn-primary">Registrar contato</button></form>{row.contacts.map(c=><article key={c.id} style={{padding:'16px 0',borderBottom:'1px solid #587A9E'}}><strong>{contactKinds[c.kind as keyof typeof contactKinds]??c.kind}</strong><p>{date(c.createdAt)} · Responsável: {actorNames.get(c.actorId)??'Responsável não disponível'}</p><p style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{c.body}</p>{c.followUpAt&&<p>Retorno previsto: {c.followUpAt.toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'})}</p>}</article>)}{!row.contacts.length&&<p>Nenhum contato registrado.</p>}{row.contacts.length===100&&<p>Exibindo os 100 contatos mais recentes.</p>}</section><section className="panel"><h2>Histórico de status</h2>{!row.events.length&&<p>Nenhuma movimentação registrada.</p>}{row.events.map(e=><div key={e.id} style={{padding:'12px 0'}}><strong>{label(e.fromStatus)} → {label(e.toStatus)}</strong><p>{date(e.createdAt)} · Responsável: {actorNames.get(e.actorId)??'Responsável não disponível'}</p></div>)}{row.events.length===100&&<p>Exibindo as 100 movimentações mais recentes.</p>}</section></Shell>;
}

