import 'server-only';
import {prisma} from '@/lib/prisma';
import {pageIdentity} from '@/lib/mentory/server';
import {validateServiceComposition,type CommercialService} from './commercial-service-composition';

function addMonths(start:Date,months:number){
 const end=new Date(start);const day=end.getUTCDate();end.setUTCDate(1);end.setUTCMonth(end.getUTCMonth()+months);const last=new Date(end);last.setUTCMonth(last.getUTCMonth()+1,0);end.setUTCDate(Math.min(day,last.getUTCDate()));return end;
}
export async function activateCommercialSubscription(contractId:string,userId:string,confirmed:boolean){
 const actor=await pageIdentity();
 if(!actor.admin||!confirmed)return null;
 try{return await prisma.$transaction(async tx=>{
 const contract=await tx.mentoryCommercialContract.findUnique({where:{id:contractId},include:{commercialSubscription:true,proposal:{include:{application:true}}}});
 if(!contract||contract.status!=='FORMALIZED'||contract.commercialSubscription)return null;
 const user=await tx.user.findUnique({where:{id:userId},select:{email:true,emailVerified:true}});
 if(!user?.emailVerified||!user.email)return null;
 const p=contract.proposal;
 if(p.customerId?p.customerId!==userId:!p.application||(p.application.userId!==null&&p.application.userId!==userId)||user.email.trim().toLowerCase()!==p.application.email.trim().toLowerCase())return null;
 const s=contract.snapshot;
 if(!s||typeof s!=='object'||Array.isArray(s)||typeof s.productCode!=='string'||typeof s.compositionVersion!=='number'||!Number.isSafeInteger(s.compositionVersion)||s.compositionVersion<1||typeof s.accessMonths!=='number'||!Number.isSafeInteger(s.accessMonths)||s.accessMonths<1||s.accessMonths>120)return null;
 const services=validateServiceComposition(s.services);
 const composition=await tx.mentoryCommercialComposition.findUnique({where:{productCode_version:{productCode:s.productCode,version:s.compositionVersion}},include:{services:true}});
 const stored=validateServiceComposition(composition?.services.map(x=>x.serviceCode));
 if(!services||!stored||services.join(',')!==stored.join(','))return null;
 if(!composition||!Array.isArray(s.serviceTerms)||s.serviceTerms.length!==services.length)return null;
 const start=new Date();
 const grants=[];
 for(const term of composition.services){
 const months=term.durationMode==='FOLLOW_PRODUCT'?s.accessMonths:term.durationMode==='FIXED_MONTHS'?term.durationMonths:null;
 if(months===null||!Number.isInteger(months)||months<1||months>120)return null;
 const matching=s.serviceTerms.filter(t=>t&&typeof t==='object'&&!Array.isArray(t)&&t.serviceCode===term.serviceCode&&t.durationMode===term.durationMode&&t.durationMonths===months);
 if(matching.length!==1)return null;
 grants.push({serviceCode:term.serviceCode,productCode:s.productCode,compositionVersion:s.compositionVersion,startsAt:start,endsAt:addMonths(start,months)});
 }
 const subscription=await tx.mentoryCommercialSubscription.create({data:{userId,contractId,productCode:s.productCode,compositionVersion:s.compositionVersion,startsAt:start,endsAt:addMonths(start,s.accessMonths)}});
 await tx.mentoryCommercialServiceGrant.createMany({data:grants.map(g=>({...g,subscriptionId:subscription.id}))});
 await tx.mentoryAuditLog.create({data:{actorId:actor.id,action:'COMMERCIAL_SUBSCRIPTION_ACTIVATED',entityId:subscription.id,metadata:{contractId,userId,services,compositionVersion:s.compositionVersion}}});
 return subscription.id;
 },{isolationLevel:'Serializable'});}catch(e){if(typeof e==='object'&&e!==null&&'code' in e&&['P2002','P2034'].includes(String(e.code)))return null;throw e;}
}

export async function hasCommercialService(userId:string,service:CommercialService,now=new Date()){
 return !!await prisma.mentoryCommercialServiceGrant.findFirst({where:{serviceCode:service,startsAt:{lte:now},endsAt:{gt:now},revokedAt:null,subscription:{userId,startsAt:{lte:now},revokedAt:null,contract:{status:'FORMALIZED'}}},select:{subscriptionId:true}});
}
