import 'server-only';
import {prisma} from '@/lib/prisma';
import {pageIdentity} from '@/lib/mentory/server';
import {validateServiceComposition,type CommercialService} from './commercial-service-composition';

export async function activateCommercialSubscription(contractId:string,userId:string,confirmed:boolean){
 const actor=await pageIdentity();
 if(!actor.admin||!confirmed)return null;
 try{return await prisma.$transaction(async tx=>{
 const contract=await tx.mentoryCommercialContract.findUnique({where:{id:contractId},include:{commercialSubscription:true,proposal:{include:{application:true}}}});
 if(!contract||contract.status!=='FORMALIZED'||contract.commercialSubscription)return null;
 const user=await tx.user.findUnique({where:{id:userId},select:{email:true,emailVerified:true}});
 if(!user?.emailVerified||!user.email||user.email.trim().toLowerCase()!==contract.proposal.application.email.trim().toLowerCase())return null;
 const s=contract.snapshot;
 if(!s||typeof s!=='object'||Array.isArray(s)||typeof s.productCode!=='string'||typeof s.compositionVersion!=='number'||!Number.isSafeInteger(s.compositionVersion)||s.compositionVersion<1||typeof s.accessMonths!=='number'||!Number.isSafeInteger(s.accessMonths)||s.accessMonths<1||s.accessMonths>120)return null;
 const services=validateServiceComposition(s.services);
 const composition=await tx.mentoryCommercialComposition.findUnique({where:{productCode_version:{productCode:s.productCode,version:s.compositionVersion}},include:{services:true}});
 const stored=validateServiceComposition(composition?.services.map(x=>x.serviceCode));
 if(!services||!stored||services.join(',')!==stored.join(','))return null;
 // Included service durations are not yet approved; activation is deliberately disabled until configured.
 return null;
 },{isolationLevel:'Serializable'});}catch(e){if(typeof e==='object'&&e!==null&&'code' in e&&['P2002','P2034'].includes(String(e.code)))return null;throw e;}
}

export async function hasCommercialService(userId:string,service:CommercialService,now=new Date()){
 return !!await prisma.mentoryCommercialServiceGrant.findFirst({where:{serviceCode:service,startsAt:{lte:now},endsAt:{gt:now},revokedAt:null,subscription:{userId,startsAt:{lte:now},endsAt:{gt:now},revokedAt:null,contract:{status:'FORMALIZED'}}},select:{subscriptionId:true}});
}
