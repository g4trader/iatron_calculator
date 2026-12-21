import 'server-only';
import {prisma} from '@/lib/prisma';
import {portalMentoryState} from './portal-access-state';

export async function mentoryPortalAccess(userId:string, now=new Date()){
 const [grant, legacy, commercial]=await Promise.all([
  prisma.mentoryRoleGrant.findFirst({where:{userId,role:"mentory_student"},select:{role:true}}),
  prisma.mentorySubscription.findMany({where:{userId},select:{status:true,startedAt:true,expiresAt:true,renewalTermsVersion:true,enrollment:{select:{status:true}}}}),
  prisma.mentoryCommercialServiceGrant.findMany({where:{serviceCode:"MENTORY",subscription:{userId}},select:{startsAt:true,endsAt:true,revokedAt:true,subscription:{select:{startsAt:true,revokedAt:true,contract:{select:{status:true}}}}}})
 ]);
 return portalMentoryState(Boolean(grant),legacy,commercial,now);
}
