import type {Prisma} from '@prisma/client';
import {prisma} from '@/lib/prisma';
import {pageIdentity} from '@/lib/mentory/server';
import {validateServiceComposition} from './commercial-service-composition';
import {calculateCommercialQuote} from './commercial-quote';
import {isV1PaymentMethod} from './commercial-v1-policy';
export async function simulateCommercialQuote(code:string,version:number,entryCents:number,installments:number){
 const actor=await pageIdentity();if(!actor.admin||!Number.isSafeInteger(version)||version<1)return null;
 return prisma.$transaction(tx=>resolveQuote(tx,code,version,entryCents,installments),{isolationLevel:'RepeatableRead'});
}
async function resolveQuote(tx:Prisma.TransactionClient,code:string,version:number,entryCents:number,installments:number){
 const now=new Date();
 const c=await tx.mentoryCommercialCondition.findUnique({where:{code_version:{code,version}},include:{product:true,offer:{include:{price:true}}}});
 if(!c?.active||!isV1PaymentMethod(c.method)||!c.product.active||c.startsAt>now||c.endsAt&&c.endsAt<=now)return null;
 if(c.offer&&(!c.offer.active||c.offer.price.effectiveAt>now||c.offer.startsAt&&c.offer.startsAt>now||c.offer.endsAt&&c.offer.endsAt<=now))return null;
 const price=c.offer?.price??await tx.mentoryCommercialPrice.findFirst({where:{productCode:c.productCode,effectiveAt:{lte:now}},orderBy:{version:'desc'}});
 if(!price)return null;
 const composition=await tx.mentoryCommercialComposition.findFirst({where:{productCode:c.productCode},orderBy:{version:'desc'},include:{services:true}});
 const services=validateServiceComposition(composition?.services.map(s=>s.serviceCode));
 if(!composition||!services)return null;
 const serviceTerms=composition.services.map(s=>({serviceCode:s.serviceCode,durationMode:s.durationMode,durationMonths:s.durationMode==='FOLLOW_PRODUCT'?c.product.accessMonths:s.durationMonths}));
 if(serviceTerms.some(s=>!['FOLLOW_PRODUCT','FIXED_MONTHS'].includes(s.durationMode)||s.durationMonths===null||!Number.isInteger(s.durationMonths)||s.durationMonths<1||s.durationMonths>120))return null;
 const amountCents=c.offer?.amountCents??price.amountCents;
 if(amountCents>price.amountCents)return null;
 try{return {productName:c.product.name,productCode:c.productCode,compositionVersion:composition.version,services,serviceTerms,accessMonths:c.product.accessMonths,currency:c.product.currency,priceVersion:price.version,listCents:price.amountCents,offerCode:c.offerCode,offerVersion:c.offerVersion,conditionCode:c.code,conditionVersion:c.version,method:c.method,...calculateCommercialQuote({amountCents,entryCents,installments,minEntryCents:c.minEntryCents,maxInstallments:Math.min(c.maxInstallments,1),interestBps:c.interestBps})};}catch{return null;}

}

export async function createCommercialProposal(applicationId:string|null,code:string,version:number,entryCents:number,installments:number,validUntil:Date,customerId:string|null=null,renewalOfId:string|null=null,expected?:{totalCents:number;priceVersion:number;compositionVersion:number}){
 const actor=await pageIdentity();
 if(!actor.admin||!Number.isSafeInteger(version)||version<1||!Number.isFinite(validUntil.getTime())||validUntil<=new Date())return null;
 try{return await prisma.$transaction(async tx=>{
 if(Boolean(applicationId)===Boolean(customerId))return null;
 const application=applicationId?await tx.mentoryApplication.findUnique({where:{id:applicationId},select:{id:true,status:true}}):null;
 if(applicationId&&(!application||['REJECTED','WITHDRAWN','ENROLLED'].includes(application.status)))return null;
 if(customerId&&!await tx.user.findUnique({where:{id:customerId},select:{id:true}}))return null;
 const quote=await resolveQuote(tx,code,version,entryCents,installments);
 if(!quote)return null;
 if(expected&&(expected.totalCents!==quote.totalCents||expected.priceVersion!==quote.priceVersion||expected.compositionVersion!==quote.compositionVersion))return null;
 if((quote.offerCode==='MENTORY_RENEWAL')!==Boolean(renewalOfId))return null;
 if(renewalOfId){
 if(!customerId||applicationId||quote.productCode!=='MENTORY')return null;
 const previous=await tx.mentoryCommercialSubscription.findFirst({where:{id:renewalOfId,userId:customerId,productCode:quote.productCode,revokedAt:null,successor:null,contract:{status:'FORMALIZED'}},select:{id:true}});
 if(!previous)return null;
 }
 const proposal=await tx.mentoryCommercialProposal.create({data:{applicationId,customerId,renewalOfId,actorId:actor.id,snapshot:quote,totalCents:quote.totalCents,validUntil}});
 await tx.mentoryAuditLog.create({data:{actorId:actor.id,action:'COMMERCIAL_PROPOSAL_CREATED',entityId:proposal.id,metadata:{applicationId,customerId,renewalOfId,totalCents:quote.totalCents}}});
 return proposal.id;
 },{isolationLevel:'Serializable'});}catch(e){if(typeof e==='object'&&e!==null&&'code' in e&&e.code==='P2034')return null;throw e;}
}

import {canTransitionProposal} from './commercial-proposal-status';
export async function transitionCommercialProposal(id:string,revision:number,to:string){
 const actor=await pageIdentity();
 if(!actor.admin||!Number.isSafeInteger(revision)||revision<0)return false;
 try{return await prisma.$transaction(async tx=>{
 const p=await tx.mentoryCommercialProposal.findUnique({where:{id},include:{application:{select:{status:true}}}});
 if(!p||p.revision!==revision||!canTransitionProposal(p.status,to,p.validUntil,new Date()))return false;
 if(['SENT','ACCEPTED'].includes(to)&&p.application&&['REJECTED','WITHDRAWN','ENROLLED'].includes(p.application.status))return false;
 const changed=await tx.mentoryCommercialProposal.updateMany({where:{id,revision,status:p.status},data:{status:to,revision:{increment:1}}});
 if(changed.count!==1)return false;
 await tx.mentoryAuditLog.create({data:{actorId:actor.id,action:'COMMERCIAL_PROPOSAL_STATUS_CHANGED',entityId:id,metadata:{from:p.status,to,revision:revision+1}}});
 return true;
 },{isolationLevel:'Serializable'});}catch(e){if(typeof e==='object'&&e!==null&&'code' in e&&e.code==='P2034')return false;throw e;}
}
