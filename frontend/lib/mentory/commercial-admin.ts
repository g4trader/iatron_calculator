import {prisma} from '@/lib/prisma';
import {pageIdentity} from '@/lib/mentory/server';
import {isV1PaymentMethod, isCurrentWindow} from './commercial-v1-policy';
import {validateServiceComposition} from './commercial-service-composition';
import type {CompositionTerm} from './commercial-composition-admin';
export async function createCommercialPrice(productCode:string, amountCents:number){
 const actor=await pageIdentity();
 if(!actor.admin||!Number.isSafeInteger(amountCents)||amountCents<=0||amountCents>2147483647)return false;
 try {
 return await prisma.$transaction(async tx=>{
 const product=await tx.mentoryCommercialProduct.findUnique({where:{code:productCode}});
 if(!product?.active)return false;
 const latest=await tx.mentoryCommercialPrice.findFirst({where:{productCode},orderBy:{version:'desc'}});
 if(latest?.amountCents===amountCents)return false;
 const version=(latest?.version??0)+1;
 await tx.mentoryCommercialPrice.create({data:{productCode,version,amountCents}});
 await tx.mentoryAuditLog.create({data:{actorId:actor.id,action:'COMMERCIAL_PRICE_CREATED',entityId:productCode,metadata:{version,amountCents,previousAmountCents:latest?.amountCents??null}}});
 return true;
 },{isolationLevel:'Serializable'});
 }catch(e){if(typeof e==='object'&&e!==null&&'code' in e&&(e.code==='P2002'||e.code==='P2034'))return false;throw e;}
}

export async function createCommercialProduct(code:string,name:string,accessMonths:number,amountCents:number,terms:readonly CompositionTerm[]=[]){
 const actor=await pageIdentity();
 if(!actor.admin||!/^[A-Z][A-Z0-9_]{1,39}$/.test(code)||name.trim().length<3||name.length>150||!Number.isInteger(accessMonths)||accessMonths<1||accessMonths>120||!Number.isSafeInteger(amountCents)||amountCents<1||amountCents>2147483647)return false;
 if(!validateServiceComposition(terms.map(t=>t.serviceCode))||terms.some(t=>t.durationMode==='FOLLOW_PRODUCT'?t.durationMonths!==null:t.durationMode!=='FIXED_MONTHS'||t.durationMonths===null||!Number.isInteger(t.durationMonths)||t.durationMonths<1||t.durationMonths>120))return false;
 try{return await prisma.$transaction(async tx=>{
 await tx.mentoryCommercialProduct.create({data:{code,name:name.trim(),accessMonths,prices:{create:{version:1,amountCents}},compositions:{create:{version:1,services:{create:terms.map(t=>({...t}))}}}}});
 await tx.mentoryAuditLog.create({data:{actorId:actor.id,action:'COMMERCIAL_PRODUCT_CREATED',entityId:code,metadata:{name,accessMonths,amountCents,terms:terms.map(t=>({...t}))}}});return true;
 },{isolationLevel:'Serializable'});}catch(e){if(typeof e==='object'&&e!==null&&'code' in e&&(e.code==='P2002'||e.code==='P2034'))return false;throw e;}
}
export async function createCommercialOffer(productCode:string,code:string,amountCents:number,endsAt:Date|null){
 const actor=await pageIdentity();
 if(!actor.admin||!/^[A-Z][A-Z0-9_]{1,39}$/.test(code)||!Number.isSafeInteger(amountCents)||amountCents<1||endsAt&&(!Number.isFinite(endsAt.getTime())||endsAt<=new Date()))return false;
 try{return await prisma.$transaction(async tx=>{
 const product=await tx.mentoryCommercialProduct.findUnique({where:{code:productCode}});
 const price=await tx.mentoryCommercialPrice.findFirst({where:{productCode,effectiveAt:{lte:new Date()}},orderBy:{version:'desc'}});
 if(!product?.active||!price||amountCents>price.amountCents)return false;
 const previous=await tx.mentoryCommercialOffer.findFirst({where:{code},orderBy:{version:'desc'}});
 if(previous&&previous.productCode!==productCode)return false;
 const version=(previous?.version??0)+1;
 await tx.mentoryCommercialOffer.updateMany({where:{code,active:true},data:{active:false}});
 await tx.mentoryCommercialOffer.create({data:{code,version,productCode,priceVersion:price.version,amountCents,startsAt:new Date(),endsAt,active:true}});
 await tx.mentoryAuditLog.create({data:{actorId:actor.id,action:'COMMERCIAL_OFFER_CREATED',entityId:code,metadata:{version,productCode,priceVersion:price.version,amountCents,endsAt:endsAt?.toISOString()??null}}});return true;
 },{isolationLevel:'Serializable'});}catch(e){if(typeof e==='object'&&e!==null&&'code' in e&&(e.code==='P2002'||e.code==='P2034'))return false;throw e;}
}

export async function createCommercialCondition(productCode:string,code:string,method:string,maxInstallments:number,minEntryCents:number,interestBps:number,offerCode:string|null=null,offerVersion:number|null=null,activate=false){
 const actor=await pageIdentity();
 if(!actor.admin||!/^[A-Z][A-Z0-9_]{1,39}$/.test(code)||!isV1PaymentMethod(method)||maxInstallments!==1||!Number.isSafeInteger(minEntryCents)||minEntryCents<0||minEntryCents>2147483647||interestBps!==0)return false;
 try{return await prisma.$transaction(async tx=>{
 const product=await tx.mentoryCommercialProduct.findUnique({where:{code:productCode}});
 const previous=await tx.mentoryCommercialCondition.findFirst({where:{code},orderBy:{version:'desc'}});
 if(!product?.active||previous&&previous.productCode!==productCode)return false;
 if((offerCode===null)!==(offerVersion===null))return false;
 const now=new Date();
 const offer=offerCode!==null?await tx.mentoryCommercialOffer.findFirst({where:{code:offerCode,version:offerVersion!,productCode},include:{price:true}}):null;
 if(offerCode!==null&&(!offer?.active||!isCurrentWindow(offer,now)||offer.price.effectiveAt>now))return false;
 const amount=offer?.amountCents??(await tx.mentoryCommercialPrice.findFirst({where:{productCode,effectiveAt:{lte:now}},orderBy:{version:'desc'}}))?.amountCents;
 if(amount===undefined||minEntryCents>amount)return false;
 if(activate)await tx.mentoryCommercialCondition.updateMany({where:{code,active:true},data:{active:false}});
 const version=(previous?.version??0)+1;
 await tx.mentoryCommercialCondition.create({data:{code,version,productCode,offerCode,offerVersion,method,maxInstallments,minEntryCents,interestBps,active:activate}});
 await tx.mentoryAuditLog.create({data:{actorId:actor.id,action:'COMMERCIAL_CONDITION_CREATED',entityId:code,metadata:{version,productCode,offerCode,offerVersion,method,maxInstallments,minEntryCents,interestBps,active:activate}}});return true;
 },{isolationLevel:'Serializable'});}catch(e){if(typeof e==='object'&&e!==null&&'code' in e&&(e.code==='P2002'||e.code==='P2034'))return false;throw e;}
}
export async function deactivateCommercialCondition(code:string,version:number){
 const actor=await pageIdentity();if(!actor.admin||!Number.isSafeInteger(version)||version<1)return false;
 return prisma.$transaction(async tx=>{
 const changed=await tx.mentoryCommercialCondition.updateMany({where:{code,version,active:true},data:{active:false}});
 if(changed.count!==1)return false;
 await tx.mentoryAuditLog.create({data:{actorId:actor.id,action:'COMMERCIAL_CONDITION_DEACTIVATED',entityId:code,metadata:{version}}});return true;
 });
}

export async function activateCommercialCondition(code:string,version:number){
 const actor=await pageIdentity();if(!actor.admin||!Number.isSafeInteger(version)||version<1)return false;
 try{return await prisma.$transaction(async tx=>{
 const condition=await tx.mentoryCommercialCondition.findFirst({where:{code,version},include:{product:true,offer:{include:{price:true}}}});
 const now=new Date();
 if(!condition||condition.active||!condition.product.active||condition.startsAt>now||condition.endsAt&&condition.endsAt<=now||condition.interestBps!==0||!isV1PaymentMethod(condition.method))return false;
 if(condition.offer&&(!condition.offer.active||condition.offer.price.effectiveAt>now||condition.offer.startsAt&&condition.offer.startsAt>now||condition.offer.endsAt&&condition.offer.endsAt<=now))return false;
 const price=condition.offer?.amountCents??(await tx.mentoryCommercialPrice.findFirst({where:{productCode:condition.productCode,effectiveAt:{lte:now}},orderBy:{version:'desc'}}))?.amountCents;
 if(price===undefined||condition.minEntryCents>price)return false;
 await tx.mentoryCommercialCondition.updateMany({where:{code,active:true},data:{active:false}});
 await tx.mentoryCommercialCondition.update({where:{code_version:{code,version}},data:{active:true}});
 await tx.mentoryAuditLog.create({data:{actorId:actor.id,action:'COMMERCIAL_CONDITION_ACTIVATED',entityId:code,metadata:{version}}});return true;
 },{isolationLevel:'Serializable'});}catch(e){if(typeof e==='object'&&e!==null&&'code' in e&&e.code==='P2034')return false;throw e;}
}

export async function deactivateCommercialOffer(code:string,version:number){
 const actor=await pageIdentity();
 if(!actor.admin||!Number.isSafeInteger(version)||version<1)return false;
 return prisma.$transaction(async tx=>{
  const changed=await tx.mentoryCommercialOffer.updateMany({where:{code,version,active:true},data:{active:false}});
  if(changed.count!==1)return false;
  await tx.mentoryAuditLog.create({data:{actorId:actor.id,action:'COMMERCIAL_OFFER_DEACTIVATED',entityId:code,metadata:{version}}});
  return true;
 });
}
