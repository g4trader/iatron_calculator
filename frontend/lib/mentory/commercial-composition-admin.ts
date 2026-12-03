import 'server-only';
import {prisma} from '@/lib/prisma';
import {pageIdentity} from '@/lib/mentory/server';
import {validateServiceComposition} from './commercial-service-composition';

export type CompositionTerm={serviceCode:string;durationMode:string;durationMonths:number|null};
export async function createCommercialComposition(productCode:string,expectedVersion:number,terms:readonly CompositionTerm[]){
 const actor=await pageIdentity();
 if(!actor.admin||!Number.isSafeInteger(expectedVersion)||expectedVersion<0||!Array.isArray(terms))return false;
 const services=validateServiceComposition(terms.map(t=>t.serviceCode));
 if(!services||terms.some(t=>t.durationMode==='FOLLOW_PRODUCT'?t.durationMonths!==null:t.durationMode!=='FIXED_MONTHS'||t.durationMonths===null||!Number.isInteger(t.durationMonths)||t.durationMonths<1||t.durationMonths>120))return false;
 try{return await prisma.$transaction(async tx=>{
 const product=await tx.mentoryCommercialProduct.findUnique({where:{code:productCode}});
 if(!product)return false;
 const latest=await tx.mentoryCommercialComposition.findFirst({where:{productCode},orderBy:{version:'desc'}});
 if((latest?.version??0)!==expectedVersion)return false;
 const version=expectedVersion+1;
 await tx.mentoryCommercialComposition.create({data:{productCode,version,services:{create:terms.map(t=>({serviceCode:t.serviceCode,durationMode:t.durationMode,durationMonths:t.durationMonths}))}}});
 await tx.mentoryAuditLog.create({data:{actorId:actor.id,action:'COMMERCIAL_COMPOSITION_CREATED',entityId:productCode,metadata:{version,previousVersion:expectedVersion,terms:terms.map(t=>({...t}))}}});
 return true;
 },{isolationLevel:'Serializable'});}catch(e){if(typeof e==='object'&&e!==null&&'code' in e&&['P2002','P2034'].includes(String(e.code)))return false;throw e;}
}
