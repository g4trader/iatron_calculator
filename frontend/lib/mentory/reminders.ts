import 'server-only';
import { prisma } from '@/lib/prisma';
import { sendEmail } from '@/lib/email';
import {continuousAccessEnd} from './access-coverage';

import {reminderDays,type ReminderDay} from './reminder-policy';
const MS_DAY = 86400000;

function dayRange(now:Date, days:number){
  const start = new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate())+days*MS_DAY);
  return { gte:start, lt:new Date(start.getTime()+MS_DAY) };
}
function title(day:ReminderDay){
  return day===0?'Pediatron — vencimento da mentoria':day===1?'Pediatron — sua mentoria vence amanhã':`Pediatron — mentoria vence em ${day} dias`;
}
export async function runMentoryReminders(now=new Date()){
  const staff=await prisma.mentoryRoleGrant.findMany({where:{role:{in:['mentory_enrollment_manager','mentory_admin']}},select:{role:true,user:{select:{email:true}}}});
  const admins=Array.from(new Set(staff.filter(s=>s.role==='mentory_admin').map(s=>s.user.email).filter((v):v is string=>Boolean(v))));
  const commercial=Array.from(new Set(staff.filter(s=>s.role==='mentory_enrollment_manager').map(s=>s.user.email).filter((v):v is string=>Boolean(v))));
  const summary={evaluated:0,sent:0,pending:0,skipped:0,cancelled:0};
  const exhausted=await prisma.mentoryAccessReminderDelivery.updateMany({where:{status:{in:['PENDING','FAILED','SENDING']},attempts:{gte:6},nextAttemptAt:{lte:now}},data:{status:'EXHAUSTED'}});
  const expired=await prisma.mentoryAccessReminderDelivery.updateMany({where:{eventType:{in:['D30','D15','D7','D1']},status:{in:['PENDING','FAILED','SENDING']},expiresAt:{lte:now},nextAttemptAt:{lte:now}},data:{status:'CANCELLED'}});
  summary.cancelled+=expired.count;
  summary.skipped+=exhausted.count;
  for(const day of reminderDays){
    const retries=await prisma.mentoryAccessReminderDelivery.findMany({where:{eventType:`D${day}`,status:{in:['PENDING','FAILED','SENDING']},attempts:{lt:6},nextAttemptAt:{lte:now}},orderBy:{nextAttemptAt:'asc'},take:300});
    const retryExpiries=retries.map(r=>({userId:r.userId,expiresAt:r.expiresAt}));
    const legacySubs=await prisma.mentorySubscription.findMany({
      where:{status:'ACTIVE',renewalTermsVersion:{startsWith:'manual-commercial-'},OR:[{expiresAt:dayRange(now,day)},...retryExpiries],enrollment:{status:'ACTIVE'}},
      select:{id:true,userId:true,expiresAt:true,user:{select:{email:true,name:true}}},
    });
    const grants=await prisma.mentoryCommercialServiceGrant.findMany({
      where:{serviceCode:'MENTORY',revokedAt:null,OR:[{endsAt:dayRange(now,day)},...retries.map(r=>({endsAt:r.expiresAt,subscription:{userId:r.userId}}))],startsAt:{lte:now},subscription:{revokedAt:null,startsAt:{lte:now},contract:{status:'FORMALIZED'}}},
      select:{endsAt:true,subscription:{select:{id:true,userId:true,user:{select:{email:true,name:true}}}}}
    });
    const subs=[...legacySubs,...grants.map(g=>({...g.subscription,expiresAt:g.endsAt}))];
    const eligibleRetryIds=new Set<string>();
    for(const sub of subs){
      summary.evaluated++;
      // Evaluate uninterrupted coverage across both access engines at expiry.
      const [legacy,commercialGrants]=await Promise.all([
        prisma.mentorySubscription.findMany({where:{userId:sub.userId,status:'ACTIVE',expiresAt:{gt:sub.expiresAt},enrollment:{status:'ACTIVE'}},select:{startedAt:true,expiresAt:true}}),
        prisma.mentoryCommercialServiceGrant.findMany({where:{serviceCode:'MENTORY',revokedAt:null,endsAt:{gt:sub.expiresAt},subscription:{userId:sub.userId,revokedAt:null,contract:{status:'FORMALIZED'}}},select:{startsAt:true,endsAt:true,subscription:{select:{startsAt:true}}}})
      ]);
      const periods=[...legacy.map(s=>({startsAt:s.startedAt,endsAt:s.expiresAt})),...commercialGrants.map(g=>({startsAt:new Date(Math.max(g.startsAt.getTime(),g.subscription.startsAt.getTime())),endsAt:g.endsAt}))];
      const coverage=continuousAccessEnd(periods,sub.expiresAt)||(day===0&&sub.expiresAt<=now?continuousAccessEnd(periods,now):null);
      if(coverage){const cancelled=await prisma.mentoryAccessReminderDelivery.updateMany({where:{userId:sub.userId,expiresAt:sub.expiresAt,status:{in:['PENDING','FAILED','SENDING']},nextAttemptAt:{lte:now}},data:{status:'CANCELLED'}});summary.cancelled+=cancelled.count;summary.skipped++;continue;}
      const scheduled= sub.expiresAt>=dayRange(now,day).gte&&sub.expiresAt<dayRange(now,day).lt;
      const eligibleRecipients=day===0?admins:day===15?commercial:day===30?Array.from(new Set([sub.user.email,...commercial].filter((v):v is string=>Boolean(v)))):sub.user.email?[sub.user.email]:[];
      const recipients=scheduled?eligibleRecipients:eligibleRecipients.filter(email=>retries.some(r=>r.userId===sub.userId&&r.expiresAt.getTime()===sub.expiresAt.getTime()&&r.recipientEmail===email.trim().toLowerCase()));
      if(day!==0&&sub.expiresAt<=now){summary.skipped++;continue;}
      if(!recipients.length){summary.skipped++;continue;}
      for(const retry of retries){if(retry.userId===sub.userId&&retry.expiresAt.getTime()===sub.expiresAt.getTime()&&recipients.some(email=>email.trim().toLowerCase()===retry.recipientEmail))eligibleRetryIds.add(retry.id);}
      const eventType=`D${day}`;
      const date=sub.expiresAt.toLocaleDateString('pt-BR',{timeZone:'UTC'});
      const text=day===0?
        `A mentoria de ${sub.user.name||sub.user.email||sub.userId} tem vencimento em ${date}. Revise os direitos vigentes de cada serviço antes de qualquer alteração de acesso, inclusive WhatsApp e Folha PCR.`:
        day===15?
        `Entre em contato pelo fluxo consultivo com ${sub.user.name||sub.user.email||sub.userId}. A mentoria vence em ${date}. Consulte a central comercial da Pediatron.`:
        `Olá, ${sub.user.name||'assinante'}! Sua Ped Expert Mentory vence em ${date}. Para renovar, converse com nossa equipe na comunidade aberta. Acesse https://www.pediatron.com.br/minha-pediatron. Não há cobrança automática.`;

      for(const to of Array.from(new Set(recipients.map(email=>email.trim().toLowerCase()).filter(Boolean)))){
        const historical=await prisma.mentoryReminderDelivery.findFirst({where:{userId:sub.userId,eventType,recipientEmail:{equals:to,mode:'insensitive'},subscription:{expiresAt:sub.expiresAt},status:{in:['SENT','SENDING']}},select:{id:true}});
        if(historical){summary.skipped++;continue;}
        const record=await prisma.mentoryAccessReminderDelivery.upsert({
          where:{userId_expiresAt_eventType_recipientEmail:{userId:sub.userId,expiresAt:sub.expiresAt,eventType,recipientEmail:to}},
          create:{userId:sub.userId,expiresAt:sub.expiresAt,eventType,recipientEmail:to,nextAttemptAt:now},
          update:{}
        });
        if(!['PENDING','FAILED','SENDING'].includes(record.status)||record.attempts>=6||record.nextAttemptAt>now){summary.skipped++;continue;}
        const claim=await prisma.mentoryAccessReminderDelivery.updateMany({
          where:{id:record.id,status:{in:['PENDING','FAILED','SENDING']},attempts:{lt:6},nextAttemptAt:{lte:now}},
          data:{status:'SENDING',attempts:{increment:1},nextAttemptAt:new Date(now.getTime()+30*60000)}
        });
        if(!claim.count){summary.skipped++;continue;}
        try{
          const result=await sendEmail({to,subject:scheduled?title(day):'Pediatron — lembrete de vencimento da mentoria',text});
          if(!result.delivered)throw new Error('Email not delivered');
          await prisma.mentoryAccessReminderDelivery.update({where:{id:record.id},data:{status:'SENT',sentAt:new Date(),nextAttemptAt:new Date()}});
          summary.sent++;
        }catch{
          await prisma.mentoryAccessReminderDelivery.update({where:{id:record.id},data:{status:'FAILED',nextAttemptAt:new Date(now.getTime()+Math.min(24,2**record.attempts)*3600000)}});
          summary.pending++;
        }
      }
    }
    const obsolete=retries.filter(r=>!eligibleRetryIds.has(r.id)).map(r=>r.id);
    if(obsolete.length){
      const result=await prisma.mentoryAccessReminderDelivery.updateMany({where:{id:{in:obsolete},status:{in:['PENDING','FAILED','SENDING']},nextAttemptAt:{lte:now}},data:{status:'CANCELLED'}});
      summary.cancelled+=result.count;
    }
  }
  return summary;
}
