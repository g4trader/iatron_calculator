import type {Prisma} from '@prisma/client';
/** Commercial access is independent of the account's legacy Mentory enrollment. */
export function eligibleApplicationAccountWhere(email:string,now:Date):Prisma.UserWhereInput{
 return {
  email:{equals:email,mode:'insensitive'},emailVerified:{not:null},
  OR:[
   {mentoryEnrollments:{some:{status:'ACTIVE',subscription:{status:'ACTIVE',startedAt:{lte:now},expiresAt:{gt:now},renewalTermsVersion:{startsWith:'manual-commercial-'}}}}},
   {commercialSubscriptions:{some:{revokedAt:null,startsAt:{lte:now},contract:{status:'FORMALIZED'},grants:{some:{serviceCode:'MENTORY',revokedAt:null,startsAt:{lte:now},endsAt:{gt:now}}}}}}
  ]
 };
}
