import Link from 'next/link';
import {redirect} from 'next/navigation';
import Shell from '@/components/mentory/Shell';
import {pageIdentity} from '@/lib/mentory/server';
import {prisma} from '@/lib/prisma';
import {transitionCommercialProposal} from '@/lib/mentory/commercial-quote-server';
import {canTransitionProposal} from '@/lib/mentory/commercial-proposal-status';
export const dynamic='force-dynamic';
const labels:Record<string,string>={DRAFT:'Rascunho',SENT:'Enviada',ACCEPTED:'Aceita',REJECTED:'Recusada',CANCELLED:'Cancelada'};
const money=(n:number)=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(n/100);
export default async function Proposals({searchParams}:{searchParams:Promise<{application?:string;status?:string;page?:string;saved?:string}>}){
 const actor=await pageIdentity();if(!actor.admin)redirect('/mentory/aprender?access=denied');
 const q=await searchParams;const page=Math.max(1,Math.min(10000,parseInt(q.page??'1',10)||1));const now=new Date();
 const where={...(q.application?{applicationId:q.application}:{}),...(Object.hasOwn(labels,q.status??'')?{status:q.status}:{})};
 const [total,items]=await Promise.all([prisma.mentoryCommercialProposal.count({where}),prisma.mentoryCommercialProposal.findMany({where,include:{application:{select:{email:true,status:true}},customer:{select:{name:true,email:true}}},orderBy:[{createdAt:'desc'},{id:'desc'}],skip:(page-1)*30,take:30})]);
 async function change(form:FormData){'use server';const ok=await transitionCommercialProposal(String(form.get('id')??''),Number(form.get('revision')),String(form.get('to')??''));redirect('/mentory/admin/comercial/propostas?saved='+(ok?'yes':'no'));}
 const url=(p:number)=>'/mentory/admin/comercial/propostas?'+new URLSearchParams({page:String(p),...(q.application?{application:q.application}:{}),...(q.status?{status:q.status}:{})}).toString();
 return <Shell editor={actor.editor} admin={actor.admin} name={actor.name} email={actor.email}><div className="page-heading"><span className="eyebrow">GESTÃO COMERCIAL</span><h1>Propostas comerciais</h1><p>{total} registros</p><Link href="/mentory/admin/comercial/simulador">Nova simulação</Link></div>
 <section className="panel" style={{padding:16,display:'grid',gap:12}}><form method="get"><input type="hidden" name="application" value={q.application??''}/><label>Status<select name="status" defaultValue={q.status??''}><option value="">Todos</option>{Object.entries(labels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label><button className="btn">Filtrar</button></form>
 {q.saved&&<p role="status">{q.saved==='yes'?'Status atualizado.':'Alteração não permitida ou registro desatualizado.'}</p>}
 {items.length===0&&<p>Nenhuma proposta encontrada.</p>}
 {items.map(p=><article key={p.id} style={{padding:14,border:'1px solid rgba(128,145,165,.25)',borderRadius:12}}><strong>{p.application?.email??p.customer?.email??'Titular indisponível'}</strong><p>{labels[p.status]??p.status} · {money(p.totalCents)}</p><p>Validade: {p.validUntil.toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'})}{p.validUntil<=now&&['DRAFT','SENT'].includes(p.status)?' · Vencida':''}</p>{p.applicationId?<Link href={'/mentory/admin/candidaturas/'+p.applicationId}>Ver candidatura</Link>:<span>Venda direta · {p.customer?.name??'Cliente cadastrado'}</span>}<form action={change} style={{display:'flex',flexWrap:'wrap',gap:8,marginTop:12}}><input type="hidden" name="id" value={p.id}/><input type="hidden" name="revision" value={p.revision}/>{Object.keys(labels).filter(to=>canTransitionProposal(p.status,to,p.validUntil,now)&&(!['SENT','ACCEPTED'].includes(to)||!p.application||!['REJECTED','WITHDRAWN','ENROLLED'].includes(p.application.status))).map(to=><button className="btn" key={to} name="to" value={to}>{to==='SENT'?'Registrar envio':to==='ACCEPTED'?'Registrar aceite':to==='REJECTED'?'Registrar recusa':'Cancelar'}</button>)}</form></article>)}
 <nav style={{display:'flex',gap:16}}>{page>1&&<Link href={url(page-1)}>Anterior</Link>}{page*30<total&&<Link href={url(page+1)}>Próxima</Link>}</nav></section></Shell>;
}
