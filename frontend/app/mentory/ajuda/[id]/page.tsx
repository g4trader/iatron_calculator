import Shell from '@/components/mentory/Shell';
import {identity,pageIdentity} from '@/lib/mentory/server';
import {prisma} from '@/lib/prisma';
import {notFound,redirect} from 'next/navigation';
import Link from 'next/link';
export const dynamic='force-dynamic';
async function send(form:FormData){
 'use server';
 const actor=await identity();
 const id=String(form.get('id')??'');
 const body=String(form.get('body')??'').trim();
 const internal=actor.admin&&form.get('internal')==='yes';
 const url='/mentory/ajuda/'+encodeURIComponent(id);
 if(body.length<2||body.length>4000)redirect(url+'?error=invalid');
 const result=await prisma.$transaction(async tx=>{
 const t=await tx.supportTicket.findFirst({where:{id,source:'mentory',...(actor.admin?{}:{userId:actor.id})},select:{id:true,status:true}});
 if(!t||['CLOSED','RESOLVED'].includes(t.status))return false;
 const locked=await tx.supportTicket.updateMany({where:{id,source:'mentory',...(actor.admin?{}:{userId:actor.id}),status:{notIn:['CLOSED','RESOLVED']}},data:{updatedAt:new Date()}});
 if(locked.count!==1)return false;
 const recent=await tx.supportTicketComment.count({where:{ticketId:id,authorUserId:actor.id,createdAt:{gte:new Date(Date.now()-60000)}}});
 if(recent>=5)return false;
 await tx.supportTicketComment.create({data:{ticketId:id,authorUserId:actor.id,body,metadata:{internal,kind:'message',visibility:internal?'internal':'public'}}});
 return true;
 });
 redirect(url+(result?'':'?error=unavailable'));
}
export default async function Conversation({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{error?:string}>}){
 const actor=await pageIdentity();const {id}=await params;const p=await searchParams;
 const ticket=await prisma.supportTicket.findFirst({where:{id,source:'mentory',...(actor.admin?{}:{userId:actor.id})},select:{id:true,subject:true,description:true,status:true,category:true,comments:{where:actor.admin?{}:{metadata:{path:['visibility'],equals:'public'}},orderBy:[{createdAt:'desc'},{id:'desc'}],take:200,select:{id:true,body:true,metadata:true,createdAt:true,authorUserId:true}}}});
 if(!ticket)notFound();
 return <Shell editor={actor.editor} admin={actor.admin} name={actor.name} email={actor.email}><div className="page-heading"><Link href={actor.admin?'/mentory/admin/suporte':'/mentory/ajuda'}>Voltar aos chamados</Link><h1>{ticket.subject}</h1><p>{ticket.category} · {ticket.status} · Protocolo {ticket.id}</p></div><section className="panel"><h2>Solicitação original</h2><p style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{ticket.description}</p></section><section className="panel"><h2>Histórico de mensagens</h2>{ticket.comments.length===200&&<p>Exibindo as 200 mensagens mais recentes.</p>}{ticket.comments.slice().reverse().map(c=><article key={c.id} style={{padding:'12px 0',borderBottom:'1px solid currentColor'}}><strong>{c.authorUserId===actor.id?'Você':'Participante do atendimento'}</strong>{actor.admin&&(c.metadata as {visibility?:string}|null)?.visibility!=='public'&&<span> · Registro interno</span>}<p style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{c.body}</p><small>{c.createdAt.toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})}</small></article>)}{!ticket.comments.length&&<p>Nenhuma mensagem adicional.</p>}{p.error&&<p role="alert">Não foi possível enviar a mensagem. Confira o conteúdo e a situação do chamado.</p>}{!['CLOSED','RESOLVED'].includes(ticket.status)&&<form action={send} style={{display:'grid',gap:12}}><input type="hidden" name="id" value={id}/><label>Mensagem<textarea name="body" required minLength={2} maxLength={4000} rows={5}/></label>{actor.admin&&<label><input type="checkbox" name="internal" value="yes"/> Anotação interna (não visível ao aluno)</label>}<p>Não inclua dados identificáveis de pacientes.</p><button className="btn btn-primary">Enviar mensagem</button></form>}</section></Shell>;
}
