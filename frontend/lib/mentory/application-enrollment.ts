import 'server-only';
import {Prisma} from '@prisma/client';
import {prisma} from '@/lib/prisma';
import {identity} from '@/lib/mentory/server';
import {canTransitionApplication} from './application-status';
import {eligibleApplicationAccountWhere} from './application-enrollment-policy';
export {eligibleApplicationAccountWhere} from './application-enrollment-policy';

/** Confirm an already contracted enrollment; never creates or modifies access or payments. */
export async function enrollApprovedApplication(actorId:string,id:string,userId:string,revision:number):Promise<boolean>{
 const actor=await identity();
 if(!actor.admin||actor.id!==actorId||!Number.isSafeInteger(revision)||revision<0||!id||!userId)return false;
 try{return await prisma.$transaction(async tx=>{
  const current=await tx.mentoryApplication.findUnique({where:{id},select:{email:true,status:true,revision:true,userId:true}});
  if(!current||current.revision!==revision||!canTransitionApplication(current.status,'ENROLLED',true)||(current.userId&&current.userId!==userId))return false;
  const matches=await tx.user.findMany({where:eligibleApplicationAccountWhere(current.email,new Date()),select:{id:true},take:2});
  if(matches.length!==1||matches[0].id!==userId)return false;
  const previous=await tx.mentoryApplication.findFirst({where:{userId,status:'ENROLLED',id:{not:id}},select:{id:true}});
  if(previous)return false;
  const update=await tx.mentoryApplication.updateMany({where:{id,revision,status:'APPROVED'},data:{userId,status:'ENROLLED',revision:{increment:1}}});
  if(update.count!==1)return false;
  await tx.mentoryApplicationEvent.create({data:{applicationId:id,actorId:actor.id,fromStatus:'APPROVED',toStatus:'ENROLLED'}});
  return true;
 },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});}catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&e.code==='P2034')return false;throw e;}
}
