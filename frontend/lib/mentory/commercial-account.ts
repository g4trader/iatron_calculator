import 'server-only';
import {prisma} from '@/lib/prisma';
import type {Prisma} from '@prisma/client';

// Financial history belongs to the authenticated account. A linked application
// requires the same verified email until an immutable subscription exists.
export async function commercialAccountContracts(actorId:string,page:number){
 const user=await prisma.user.findUnique({where:{id:actorId},select:{email:true,emailVerified:true}});
 if(!user)return {items:[],total:0};
 const where:Prisma.MentoryCommercialContractWhereInput={
  OR:[
   {commercialSubscription:{is:{userId:actorId}}},
   {commercialSubscription:{is:null},proposal:{customerId:actorId}},
   ...(user.email&&user.emailVerified?[{commercialSubscription:{is:null},proposal:{customerId:null,application:{is:{userId:actorId,email:{equals:user.email,mode:'insensitive' as const}}}}}]:[])
  ]
 };
 const select={id:true,status:true,totalCents:true,formalizedAt:true,snapshot:true,
  commercialSubscription:{select:{startsAt:true,endsAt:true,revokedAt:true,grants:{select:{serviceCode:true,startsAt:true,endsAt:true,revokedAt:true},orderBy:{serviceCode:'asc' as const}}}},
  receivables:{select:{amountCents:true,dueAt:true,status:true,receipts:{select:{amountCents:true,method:true,paidAt:true,reversal:{select:{reversedAt:true}}}}},orderBy:{sequence:'asc' as const}}
 } satisfies Prisma.MentoryCommercialContractSelect;
 const [total,items]=await prisma.$transaction([
  prisma.mentoryCommercialContract.count({where}),
  prisma.mentoryCommercialContract.findMany({where,select,orderBy:[{formalizedAt:'desc'},{id:'desc'}],skip:(page-1)*10,take:10})
 ]);
 return {total,items};
}
