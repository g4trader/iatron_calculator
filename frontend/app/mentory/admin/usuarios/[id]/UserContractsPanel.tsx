import Link from 'next/link';
import { redirect } from 'next/navigation';
import { pageIdentity } from '@/lib/mentory/server';
import { prisma } from '@/lib/prisma';
import { userProfileHref } from '@/lib/mentory/admin-user-navigation';

const date=(d:Date)=>d.toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'});
function money(cents:number,currency:string) {
 try {return new Intl.NumberFormat('pt-BR',{style:'currency',currency}).format(cents/100);}
 catch {return (cents/100).toFixed(2)+' '+currency;}
}
const labels:Record<string,string>={MENTORY:'Ped Expert Mentory',PCR:'Folha PCR',WHATSAPP_CLOSED:'WhatsApp fechado'};
const states:Record<string,string>={ACTIVE:'Ativo',EXPIRED:'Vencido',PENDING:'Pendente',CANCELED:'Cancelado',FORMALIZED:'Formalizado'};

export default async function UserContractsPanel({id}:{id:string}){
 const actor=await pageIdentity();if(!actor.admin)redirect('/mentory/admin');
 const [legacy,commercial]=await Promise.all([
  prisma.mentorySubscription.findMany({where:{userId:id},orderBy:{expiresAt:'desc'},take:50,select:{id:true,status:true,startedAt:true,expiresAt:true,priceCents:true,renewalPriceCents:true,currency:true,renewalTermsVersion:true}}),
  prisma.mentoryCommercialSubscription.findMany({where:{userId:id},orderBy:{createdAt:'desc'},take:50,select:{id:true,productCode:true,startsAt:true,endsAt:true,revokedAt:true,contract:{select:{status:true,totalCents:true,currency:true}}}})
 ]);
 const now=new Date();
 return <section className="panel" id="comercial">
  <div className="access-user-heading"><div><h2>Histórico comercial</h2><p>Valores contratuais registrados; não representam confirmação de pagamento.</p></div><Link className="btn btn-outline" href={userProfileHref(id,'acessos')}>Gerenciar acessos</Link></div>
  {!legacy.length&&!commercial.length&&<p>Nenhum contrato ou matrícula registrado.</p>}
  {commercial.length>0&&<><h3>Contratos do catálogo comercial</h3>{commercial.map(s=><article className="user-commercial-record" key={s.id}><strong>{labels[s.productCode]??s.productCode}</strong><p>{states[s.contract.status]??s.contract.status} · {date(s.startsAt)} até {date(s.endsAt)}</p><p>Valor contratado: {money(s.contract.totalCents,s.contract.currency)}{s.revokedAt?' · Acesso revogado':''}</p></article>)}</>}
  {legacy.length>0&&<><h3>Histórico de matrículas</h3>{legacy.map(s=><article className="user-commercial-record" key={s.id}><strong>{s.status==='ACTIVE'&&s.expiresAt<=now?'Vencido':s.status==='ACTIVE'&&s.startedAt>now?'Agendado':states[s.status]??s.status}</strong><p>{date(s.startedAt)} até {date(s.expiresAt)}</p><p>Valor registrado: {money(s.priceCents,s.currency)} · Renovação prevista: {money(s.renewalPriceCents,s.currency)}</p><small>Termos: {s.renewalTermsVersion}</small></article>)}</>}
  {(legacy.length===50||commercial.length===50)&&<p className="detail-note">Até 50 registros mais recentes de cada modalidade.</p>}
 </section>;
}
