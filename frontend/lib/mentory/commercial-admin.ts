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
