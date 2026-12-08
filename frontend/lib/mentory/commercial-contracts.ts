import 'server-only';
import {prisma} from '@/lib/prisma';
import {pageIdentity} from '@/lib/mentory/server';
import {buildReceivables} from './commercial-receivables';
import type {Prisma} from '@prisma/client';
export async function formalizeCommercialContract(proposalId:string,revision:number,evidenceReference:string,confirmed:boolean,dueDates:readonly string[]){
 const actor=await pageIdentity();
 const evidence=evidenceReference.trim();
 if(!actor.admin||!confirmed||!Number.isSafeInteger(revision)||revision<0||evidence.length<3||evidence.length>500)return null;
 try{return await prisma.$transaction(async tx=>{
 const proposal=await tx.mentoryCommercialProposal.findUnique({where:{id:proposalId},include:{contract:true,application:{select:{status:true}}}});
 if(!proposal||proposal.status!=='ACCEPTED'||proposal.revision!==revision||proposal.contract||(proposal.application&&['REJECTED','WITHDRAWN'].includes(proposal.application.status)))return null;
 const snapshot=proposal.snapshot;
 if(!snapshot||typeof snapshot!=='object'||Array.isArray(snapshot)||snapshot.totalCents!==proposal.totalCents||proposal.totalCents<=0)return null;
 const receivables=buildReceivables(snapshot,proposal.totalCents,dueDates);
 if(!receivables)return null;
 const contract=await tx.mentoryCommercialContract.create({data:{proposalId,actorId:actor.id,snapshot:snapshot as Prisma.InputJsonObject,totalCents:proposal.totalCents,evidenceReference:evidence,receivables:{create:receivables}}});
 await tx.mentoryAuditLog.create({data:{actorId:actor.id,action:'COMMERCIAL_CONTRACT_FORMALIZED',entityId:contract.id,metadata:{proposalId,totalCents:contract.totalCents,receivableCount:receivables.length}}});
 return contract.id;
 },{isolationLevel:'Serializable'});}catch(e){if(typeof e==='object'&&e!==null&&'code' in e&&(e.code==='P2002'||e.code==='P2034'))return null;throw e;}
}
