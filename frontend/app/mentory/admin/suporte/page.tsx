import Shell from '@/components/mentory/Shell';
import {pageIdentity,identity} from '@/lib/mentory/server';
import {prisma} from '@/lib/prisma';
import {redirect} from 'next/navigation';
import Link from 'next/link';
import {SupportTicketStatus,SupportTicketPriority} from '@prisma/client';
export const dynamic='force-dynamic';
const labels:Record<SupportTicketStatus,string>={OPEN:'Aberto',PENDING:'Pendente',ESCALATED:'Escalado',RESOLVED:'Resolvido',CLOSED:'Encerrado'};
async function updateTicket(form:FormData){
 'use server';
 const actor=await identity();if(!actor.admin)redirect('/mentory/aprender?access=denied');
 const id=String(form.get('id')??'');
 const status=String(form.get('status')??'') as SupportTicketStatus;
 const priority=String(form.get('priority')??'') as SupportTicketPriority;
 if(!Object.values(SupportTicketStatus).includes(status)||!Object.values(SupportTicketPriority).includes(priority))redirect('/mentory/admin/suporte?error=invalid');
 await prisma.$transaction(async tx=>{
 const ticket=await tx.supportTicket.findFirst({where:{id,source:'mentory'},select:{id:true,status:true,priority:true,updatedAt:true}});
 if(!ticket)return;
 const changed=await tx.supportTicket.updateMany({where:{id,source:'mentory',updatedAt:ticket.updatedAt},data:{status,priority,closedAt:status==='CLOSED'||status==='RESOLVED'?new Date():null}});
 if(changed.count)await tx.supportTicketComment.create({data:{ticketId:id,authorUserId:actor.id,body:'Status: '+ticket.status+' → '+status+'; prioridade: '+ticket.priority+' → '+priority,metadata:{internal:true,kind:'status_change'}}});
 });
 redirect('/mentory/admin/suporte');
}
export default async function Support({searchParams}:{searchParams:Promise<{status?:string}>}){
 const actor=await pageIdentity();if(!actor.admin)redirect('/mentory/aprender?access=denied');
 const p=await searchParams;const status=Object.values(SupportTicketStatus).find(s=>s===p.status);
 const tickets=await prisma.supportTicket.findMany({where:{source:'mentory',...(status?{status}:{})},orderBy:{createdAt:'desc'},take:100,select:{id:true,subject:true,description:true,category:true,status:true,priority:true,createdAt:true,user:{select:{id:true,name:true,email:true}}}});
 return <Shell editor={actor.editor} admin={actor.admin} name={actor.name} email={actor.email}><div className="page-heading"><span className="eyebrow">RELACIONAMENTO</span><h1>Chamados de suporte</h1><p>Últimos 100 chamados da mentoria conforme o filtro.</p></div><form className="row-actions"><select name="status" defaultValue={status??''} aria-label="Filtrar status"><option value="">Todos</option>{Object.entries(labels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select><button className="btn btn-outline">Filtrar</button></form>{tickets.map(t=><section className="panel" key={t.id}><a className="btn btn-outline" href={'/mentory/ajuda/'+encodeURIComponent(t.id)}>{t.subject} — Ver conversa</a><p>{t.category} · {labels[t.status]} · {t.createdAt.toLocaleDateString('pt-BR')}</p>{t.user&&<Link href={'/mentory/admin/usuarios/'+encodeURIComponent(t.user.id)}>{t.user.name||t.user.email||'Usuário'}</Link>}<details><summary>Descrição do chamado</summary><p style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{t.description}</p></details><form action={updateTicket} className="row-actions"><input type="hidden" name="id" value={t.id}/><label>Status<select name="status" defaultValue={t.status}>{Object.entries(labels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label><label>Prioridade<select name="priority" defaultValue={t.priority}>{Object.values(SupportTicketPriority).map(v=><option key={v}>{v}</option>)}</select></label><button className="btn btn-primary">Salvar</button></form></section>)}{!tickets.length&&<p>Nenhum chamado encontrado.</p>}</Shell>;
}
