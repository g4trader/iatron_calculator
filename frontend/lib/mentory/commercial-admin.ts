import {prisma} from '@/lib/prisma';
import {pageIdentity} from '@/lib/mentory/server';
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

export async function createCommercialProduct(code:string,name:string,accessMonths:number,amountCents:number){
 const actor=await pageIdentity();
 if(!actor.admin||!/^[A-Z][A-Z0-9_]{1,39}$/.test(code)||name.trim().length<3||name.length>150||!Number.isInteger(accessMonths)||accessMonths<1||accessMonths>120||!Number.isSafeInteger(amountCents)||amountCents<1||amountCents>2147483647)return false;
 try{return await prisma.$transaction(async tx=>{
 await tx.mentoryCommercialProduct.create({data:{code,name:name.trim(),accessMonths,prices:{create:{version:1,amountCents}}}});
 await tx.mentoryAuditLog.create({data:{actorId:actor.id,action:'COMMERCIAL_PRODUCT_CREATED',entityId:code,metadata:{name,accessMonths,amountCents}}});return true;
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
