import 'server-only';
import {prisma} from '@/lib/prisma';
import {pageIdentity} from './server';
import {commercialServices,type CommercialService} from './commercial-service-composition';

export async function revokeCommercialAccess(userId:string,subscriptionId:string,service:CommercialService|null,reason:string,confirmed:boolean){
 const actor=await pageIdentity();
 const note=reason.trim();
 if(!actor.admin||!confirmed||note.length<3||note.length>2000||(service!==null&&!commercialServices.includes(service)))return false;
 try{return await prisma.$transaction(async tx=>{
 const subscription=await tx.mentoryCommercialSubscription.findFirst({where:{id:subscriptionId,userId,revokedAt:null},select:{id:true}});
 if(!subscription)return false;
 const now=new Date();
 const changed=service===null
 ?await tx.mentoryCommercialSubscription.updateMany({where:{id:subscriptionId,userId,revokedAt:null},data:{revokedAt:now}})
 :await tx.mentoryCommercialServiceGrant.updateMany({where:{subscriptionId,serviceCode:service,revokedAt:null},data:{revokedAt:now}});
 if(changed.count!==1)return false;
 await tx.mentoryAuditLog.create({data:{actorId:actor.id,action:service===null?'COMMERCIAL_SUBSCRIPTION_REVOKED':'COMMERCIAL_SERVICE_REVOKED',entityId:subscriptionId,metadata:{userId,service,reason:note}}});
 return true;
 },{isolationLevel:'Serializable'});}catch(e){if(typeof e==='object'&&e!==null&&'code' in e&&e.code==='P2034')return false;throw e;}
}
