import {buildReceivables} from './commercial-receivables';
import {prisma} from '@/lib/prisma';
import {pageIdentity} from '@/lib/mentory/server';
export async function formalizeCommercialContract(proposalId:string,revision:number,evidenceReference:string,confirmed:boolean,dueDates:readonly string[]){
 const actor=await pageIdentity();
 const evidence=evidenceReference.trim();
 if(!actor.admin||!confirmed||!Number.isSafeInteger(revision)||revision<0||evidence.length<3||evidence.length>500)return null;
 try{return await prisma.$transaction(async tx=>{
 const p=await tx.mentoryCommercialProposal.findUnique({where:{id:proposalId},include:{contract:true,application:{select:{status:true}}}});
 if(!p||p.status!=='ACCEPTED'||p.revision!==revision||p.contract||(p.application&&['REJECTED','WITHDRAWN'].includes(p.application.status)))return null;
 const s=p.snapshot;
 if(!s||typeof s!=='object'||Array.isArray(s)||s.totalCents!==p.totalCents||p.totalCents<=0)return null;
 const receivables=buildReceivables(s,p.totalCents,dueDates);
 if(!receivables)return null;
 const contract=await tx.mentoryCommercialContract.create({data:{proposalId,actorId:actor.id,snapshot:s,totalCents:p.totalCents,evidenceReference:evidence,receivables:{create:receivables}}});
 await tx.mentoryAuditLog.create({data:{actorId:actor.id,action:'COMMERCIAL_CONTRACT_FORMALIZED',entityId:contract.id,metadata:{proposalId,totalCents:p.totalCents}}});
 return contract.id;
 },{isolationLevel:'Serializable'});}catch(e){if(typeof e==='object'&&e!==null&&'code' in e&&['P2002','P2034'].includes(String(e.code)))return null;throw e;}
}
