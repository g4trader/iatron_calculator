import 'server-only';
import {prisma} from '@/lib/prisma';
import {pageIdentity} from '@/lib/mentory/server';
export async function recordCommercialReceipt(receivableId:string,revision:number,amountCents:number,method:string,reference:string,paidAt:Date,confirmed:boolean){
 const actor=await pageIdentity();const ref=reference.trim();
 if(!actor.admin||!confirmed||!Number.isSafeInteger(revision)||revision<0||!Number.isSafeInteger(amountCents)||amountCents<=0||amountCents>2147483647||!['PIX','CREDIT_CARD','BOLETO','BANK_TRANSFER'].includes(method)||ref.length<3||ref.length>500||!Number.isFinite(paidAt.getTime())||paidAt>new Date())return null;
 try{return await prisma.$transaction(async tx=>{
 const obligation=await tx.mentoryCommercialReceivable.findUnique({where:{id:receivableId},include:{contract:{select:{status:true}}}});
 if(!obligation||obligation.status!=='OPEN'||obligation.contract.status!=='FORMALIZED'||obligation.revision!==revision)return null;
 const sum=await tx.mentoryCommercialReceipt.aggregate({where:{receivableId,reversal:null},_sum:{amountCents:true}});
 const balance=obligation.amountCents-(sum._sum.amountCents??0);
 if(amountCents>balance)return null;
 const changed=await tx.mentoryCommercialReceivable.updateMany({where:{id:receivableId,revision,status:'OPEN'},data:{revision:{increment:1}}});
 if(changed.count!==1)return null;
 const receipt=await tx.mentoryCommercialReceipt.create({data:{receivableId,actorId:actor.id,amountCents,method,reference:ref,paidAt}});
 await tx.mentoryAuditLog.create({data:{actorId:actor.id,action:'COMMERCIAL_RECEIPT_RECORDED',entityId:receipt.id,metadata:{receivableId,amountCents,remainingCents:balance-amountCents}}});
 return receipt.id;
 },{isolationLevel:'Serializable'});}catch(e){if(typeof e==='object'&&e!==null&&'code' in e&&['P2002','P2034'].includes(String(e.code)))return null;throw e;}
}

export async function reconcileCommercialReceipt(receiptId:string,reference:string,confirmed:boolean){
 const actor=await pageIdentity();const ref=reference.trim();
 if(!actor.admin||!confirmed||ref.length<3||ref.length>500)return false;
 try{return await prisma.$transaction(async tx=>{
 const receipt=await tx.mentoryCommercialReceipt.findUnique({where:{id:receiptId},include:{reconciliation:true,reversal:true,receivable:{include:{contract:{select:{status:true}}}}}}});
 if(!receipt||receipt.reconciliation||receipt.reversal||receipt.receivable.status!=='OPEN'||receipt.receivable.contract.status!=='FORMALIZED')return false;
 await tx.mentoryCommercialReconciliation.create({data:{receiptId,actorId:actor.id,reference:ref}});
 await tx.mentoryAuditLog.create({data:{actorId:actor.id,action:'COMMERCIAL_RECEIPT_RECONCILED',entityId:receiptId}});
 return true;
 },{isolationLevel:'Serializable'});}catch(e){if(typeof e==='object'&&e!==null&&'code' in e&&['P2002','P2034'].includes(String(e.code)))return false;throw e;}
}
export async function reverseCommercialReceipt(receiptId:string,reference:string,reason:string,reversedAt:Date,confirmed:boolean){
 const actor=await pageIdentity();const ref=reference.trim(),why=reason.trim();
 if(!actor.admin||!confirmed||ref.length<3||ref.length>500||why.length<3||why.length>2000||!Number.isFinite(reversedAt.getTime())||reversedAt>new Date())return false;
 try{return await prisma.$transaction(async tx=>{
 const receipt=await tx.mentoryCommercialReceipt.findUnique({where:{id:receiptId},include:{reversal:true,receivable:true}});
 if(!receipt||receipt.reversal||reversedAt<receipt.paidAt||receipt.receivable.status!=='OPEN')return false;
 const changed=await tx.mentoryCommercialReceivable.updateMany({where:{id:receipt.receivableId,revision:receipt.receivable.revision,status:'OPEN'},data:{revision:{increment:1}}});
 if(changed.count!==1)return false;
 await tx.mentoryCommercialReversal.create({data:{receiptId,actorId:actor.id,reference:ref,reason:why,reversedAt}});
 await tx.mentoryAuditLog.create({data:{actorId:actor.id,action:'COMMERCIAL_RECEIPT_REVERSED',entityId:receiptId,metadata:{amountCents:receipt.amountCents,receivableId:receipt.receivableId}}});
 return true;
 },{isolationLevel:'Serializable'});}catch(e){if(typeof e==='object'&&e!==null&&'code' in e&&['P2002','P2034'].includes(String(e.code)))return false;throw e;}
}
