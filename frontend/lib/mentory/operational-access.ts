import 'server-only';
import type {Prisma} from '@prisma/client';
import {prisma} from '@/lib/prisma';
import {expiresWithin} from './access-coverage';
import type {CommercialService} from './commercial-service-composition';
export function commercialActiveGrant(serviceCode:CommercialService,now:Date):Prisma.MentoryCommercialServiceGrantWhereInput{
 return {serviceCode,revokedAt:null,startsAt:{lte:now},endsAt:{gt:now},subscription:{revokedAt:null,startsAt:{lte:now},contract:{status:'FORMALIZED'}}};
}
export function commercialHolder(serviceCode:CommercialService,now:Date):Prisma.UserWhereInput{
 return {commercialSubscriptions:{some:{grants:{some:commercialActiveGrant(serviceCode,now)}}}};
}
export function legacyMentoryHolder(now:Date,versionPrefix?:string):Prisma.UserWhereInput{
 return {mentoryRoles:{some:{role:'mentory_student'}},mentoryEnrollments:{some:{status:'ACTIVE',subscription:{status:'ACTIVE',startedAt:{lte:now},expiresAt:{gt:now},...(versionPrefix?{renewalTermsVersion:{startsWith:versionPrefix}}:{})}}}};
}
export async function operationalAccessSummary(now:Date){
 const legacy=legacyMentoryHolder(now),commercial=commercialHolder('MENTORY',now);
 const paid:Prisma.UserWhereInput={OR:[legacyMentoryHolder(now,'manual-commercial-'),commercial]};
 const [active,commercialHolders,experimentalOnly,pcr,whatsapp,holders]=await prisma.$transaction([
 prisma.user.count({where:{OR:[legacy,commercial]}}),
 prisma.user.count({where:paid}),
 prisma.user.count({where:{AND:[legacyMentoryHolder(now,'manual-trial'),{NOT:paid}]}}),
 prisma.user.count({where:{OR:[commercialHolder('PCR',now),{folhaPcrBenefitUntil:{gt:now}}]}}),
 prisma.user.count({where:commercialHolder('WHATSAPP_CLOSED',now)}),
 prisma.user.findMany({where:{OR:[legacy,commercial]},select:{id:true,mentoryRoles:{where:{role:'mentory_student'},select:{role:true}},mentoryEnrollments:{where:{status:'ACTIVE',subscription:{status:'ACTIVE',expiresAt:{gt:now}}},select:{subscription:{select:{startedAt:true,expiresAt:true}}}},commercialSubscriptions:{where:{revokedAt:null,contract:{status:'FORMALIZED'}},select:{startsAt:true,grants:{where:{serviceCode:'MENTORY',revokedAt:null,endsAt:{gt:now}},select:{startsAt:true,endsAt:true}}}}}})
 ],{isolationLevel:'RepeatableRead'});
 const horizon=new Date(now.getTime()+30*86400000);
 const expiringIds=holders.filter(u=>expiresWithin([...(u.mentoryRoles.length?u.mentoryEnrollments.map(e=>({startsAt:e.subscription.startedAt,endsAt:e.subscription.expiresAt})):[]),...u.commercialSubscriptions.flatMap(s=>s.grants.map(g=>({startsAt:new Date(Math.max(s.startsAt.getTime(),g.startsAt.getTime())),endsAt:g.endsAt})))],now,horizon)).map(u=>u.id);
 return {active,commercialHolders,experimentalOnly,pcr,whatsapp,expiring:expiringIds.length,expiringIds};
}
