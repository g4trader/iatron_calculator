import 'server-only';
import type {Prisma} from '@prisma/client';
import {prisma} from '@/lib/prisma';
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
 const [active,commercialHolders,experimentalOnly,pcr,whatsapp]=await prisma.$transaction([
 prisma.user.count({where:{OR:[legacy,commercial]}}),
 prisma.user.count({where:paid}),
 prisma.user.count({where:{AND:[legacyMentoryHolder(now,'manual-trial'),{NOT:paid}]}}),
 prisma.user.count({where:commercialHolder('PCR',now)}),
 prisma.user.count({where:commercialHolder('WHATSAPP_CLOSED',now)})
 ],{isolationLevel:'RepeatableRead'});
 return {active,commercialHolders,experimentalOnly,pcr,whatsapp};
}
