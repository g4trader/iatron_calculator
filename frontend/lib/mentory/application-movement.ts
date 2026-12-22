import 'server-only';
import {Prisma} from '@prisma/client';
import {prisma} from '@/lib/prisma';
import {identity} from '@/lib/mentory/server';
import {MentoryError} from './domain';
import {isApplicationStatus,canTransitionApplication,type ApplicationStatus} from './application-status';

export type ApplicationMoveResult=
 |{ok:true;status:ApplicationStatus;revision:number;updatedAt:string}
 |{ok:false;code:'invalid'|'forbidden'|'conflict'|'error'};

/** Shared CRM/detail movement; verified enrollment remains in the existing enrollment workflow. */
export async function moveApplication(id:unknown,revision:unknown,target:unknown):Promise<ApplicationMoveResult>{
 let actor:Awaited<ReturnType<typeof identity>>;
 try{actor=await identity();}
 catch(error){if(error instanceof MentoryError)return {ok:false,code:'forbidden'};return {ok:false,code:'error'};}
 if(!actor.admin)return {ok:false,code:'forbidden'};
 if(typeof id!=='string'||!id||id.length>128||typeof revision!=='number'||!Number.isSafeInteger(revision)||revision<0||!isApplicationStatus(target)||target==='ENROLLED')return {ok:false,code:'invalid'};
 try{
  const result=await prisma.$transaction(async tx=>{
   const current=await tx.mentoryApplication.findUnique({where:{id},select:{status:true,revision:true}});
   if(!current||current.revision!==revision)return {ok:false,code:'conflict'} as const;
   if(!canTransitionApplication(current.status,target))return {ok:false,code:'invalid'} as const;
   const update=await tx.mentoryApplication.updateMany({where:{id,revision,status:current.status},data:{status:target,revision:{increment:1}}});
   if(update.count!==1)return {ok:false,code:'conflict'} as const;
   await tx.mentoryApplicationEvent.create({data:{applicationId:id,actorId:actor.id,fromStatus:current.status,toStatus:target}});
   const saved=await tx.mentoryApplication.findUniqueOrThrow({where:{id},select:{revision:true,updatedAt:true}});
   return {ok:true,status:target,revision:saved.revision,updatedAt:saved.updatedAt.toISOString()} as const;
  },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
  return result;
 }catch(error){
  if(error instanceof Prisma.PrismaClientKnownRequestError&&error.code==='P2034')return {ok:false,code:'conflict'};
  return {ok:false,code:'error'};
 }
}
