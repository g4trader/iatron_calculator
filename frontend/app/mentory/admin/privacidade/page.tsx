import Shell from '@/components/mentory/Shell';
import {pageIdentity} from '@/lib/mentory/server';
import {prisma} from '@/lib/prisma';
import {redirect} from 'next/navigation';
import {eligibleForRetentionReview} from '@/lib/mentory/retention-policy';
export const dynamic='force-dynamic';
export default async function PrivacyInventory(){
 const actor=await pageIdentity();
 if(!actor.admin)redirect('/mentory/aprender?access=denied');
 const now=new Date();
 const [applications,onboarding,tickets,closed]=await Promise.all([
 prisma.mentoryApplication.count(),prisma.mentoryFormSubmission.count(),prisma.supportTicket.count({where:{source:'mentory'}}),
 prisma.supportTicket.findMany({where:{source:'mentory',status:{in:['CLOSED','RESOLVED']},closedAt:{not:null}},select:{closedAt:true}})
 ]);
 const review=closed.filter(t=>eligibleForRetentionReview('support',t.closedAt,now,false)).length;
 return <Shell editor={actor.editor} admin={actor.admin} name={actor.name} email={actor.email}><div className="page-heading"><span className="eyebrow">GOVERNANÇA DE DADOS</span><h1>Privacidade e retenção</h1><p>Inventário somente leitura. Nenhum dado é excluído ou anonimizado por esta página.</p></div><section className="panel"><h2>Inventário</h2><p>Candidaturas: {applications}</p><p>Respostas de formulários: {onboarding}</p><p>Chamados da mentoria: {tickets}</p><p>Chamados com encerramento registrado: {closed.length}</p><p>Chamados com prazo de 24 meses atingido: {review}</p><p>Contagem preliminar: bloqueios legais ainda não integrados. Nenhum registro está autorizado para exclusão.</p></section><section className="panel"><h2>Próximas validações</h2><p>Datas de encerramento das demais categorias, bloqueios legais, dependências, backups e revisão jurídica.</p></section></Shell>;
}
