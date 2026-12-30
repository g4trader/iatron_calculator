'use server';
import {prisma} from '@/lib/prisma';
import {identity} from '@/lib/mentory/server';
import {eligibleApplicationAccountWhere} from './application-enrollment-policy';
import {commercialPaymentReadiness} from './commercial-payment-readiness';

export async function applicationEnrollmentChecklist(id:string){
 const actor=await identity();if(!actor.admin||!id)return null;
 const a = await prisma.mentoryApplication.findUnique({
   where: { id },
   select: {
     status: true, email: true, userId: true,
     proposals: {
       orderBy: { createdAt: 'desc' },
       select: {
         id: true, status: true, snapshot: true,
         contract: {
           select: {
             status: true, totalCents: true,
             receivables: {
               include: {
                 receipts: {
                   select: {
                     amountCents: true,
                     reconciliation: { select: { receiptId: true } },
                     reversal: { select: { receiptId: true } },
                   },
                 },
               },
             },
           },
         },
       },
     },
   },
 });
 if(!a)return null;
 const [matches,eligible]=await Promise.all([
  prisma.user.findMany({where:{email:{equals:a.email,mode:'insensitive'}},select:{id:true,emailVerified:true},take:2}),
  prisma.user.findMany({where:eligibleApplicationAccountWhere(a.email,new Date()),select:{id:true},take:2})
 ]);
 const account=matches.length===1?matches[0]:null;
 const matched=!!account&&(!a.userId||a.userId===account.id);
 const verified=matched&&!!account?.emailVerified;
 const paid=eligible.length===1&&eligible[0].id===account?.id&&verified;
 const prior=account?await prisma.mentoryApplication.findFirst({where:{id:{not:id},userId:account.id,status:'ENROLLED'},select:{id:true}}):null;
 const proposals=a.proposals.filter(p=>p.snapshot&&typeof p.snapshot==='object'&&!Array.isArray(p.snapshot)&&p.snapshot.productCode==='MENTORY');
 const accepted=proposals.filter(p=>p.status==='ACCEPTED');
 const formalized=accepted.filter(p=>p.contract?.status==='FORMALIZED');
 const reconciled=formalized.some(p=>p.contract&&commercialPaymentReadiness(p.contract.totalCents,p.contract.receivables).ready);
 const best=formalized[0]??accepted[0]??proposals.find(p=>['DRAFT','SENT'].includes(p.status));
 const candidateUrl='/mentory/admin/candidaturas/'+encodeURIComponent(id);
 const proposalUrl=best?'/mentory/admin/comercial/propostas?proposal='+encodeURIComponent(best.id):'/mentory/admin/comercial/simulador?product=MENTORY&application='+encodeURIComponent(id);
 const accountUrl=account?'/mentory/admin/usuarios/'+encodeURIComponent(account.id):'/mentory/admin/usuarios?q='+encodeURIComponent(a.email);
 const approved=a.status==='APPROVED'||a.status==='ENROLLED';
 const rows=[
  {label:'Candidatura aprovada',done:approved,detail:approved?'Etapa concluída':'A candidatura deve estar aprovada.',href:candidateUrl,action:'Revisar status'},
  {label:'Conta correspondente e verificada',done:verified,detail:!account?'Conta única não encontrada pelo e-mail.':!matched?'Conta vinculada não corresponde ao e-mail.':!verified?'Confirme o e-mail do titular.':a.userId?'Conta vinculada e verificada.':'Conta identificada; o vínculo será confirmado na matrícula.',href:accountUrl,action:'Conferir cadastro'},
  {label:'Proposta aceita / contratação',done:paid||accepted.length>0,detail:paid?'Contratação ativa já identificada.':accepted.length?'Aceite registrado.':'Registre o aceite da proposta.',href:proposalUrl,action:'Gerenciar proposta'},
  {label:'Contrato formalizado',done:paid||formalized.length>0,detail:paid?'Contratação ativa já identificada.':formalized.length?'Contrato formalizado.':'Formalize o contrato após o aceite.',href:proposalUrl,action:'Gerenciar contrato'},
  {label:'Pagamento quitado e conciliado',done:paid||reconciled,detail:paid?'Contratação comercial ativa identificada.':reconciled?'Quitação e conciliação registradas.':'Registre e concilie os recebimentos na Central Financeira.',href:proposalUrl,action:'Conferir recebimentos'},
  {label:'Acesso comercial ativo à Mentoria',done:paid,detail:paid?'Acesso comercial elegível.':'Acesso experimental ou cortesia não habilitam a matrícula. Ative a assinatura após a quitação.',href:proposalUrl,action:'Contratar ou ativar assinatura'},
  {label:'Matrícula sem duplicidade',done:!prior,detail:prior?'Esta conta já está matriculada em outra candidatura.':'Nenhuma outra matrícula localizada.',href:prior?'/mentory/admin/candidaturas/'+encodeURIComponent(prior.id):candidateUrl,action:'Conferir matrícula existente'}
 ];
 return {ready:a.status==='APPROVED'&&paid&&!prior,rows};
}
