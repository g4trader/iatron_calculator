import {prisma} from '@/lib/prisma';
import {pageIdentity} from '@/lib/mentory/server';
import {calculateCommercialQuote} from './commercial-quote';
export async function simulateCommercialQuote(code:string,version:number,entryCents:number,installments:number){
 const actor=await pageIdentity();if(!actor.admin||!Number.isSafeInteger(version)||version<1)return null;
 return prisma.$transaction(async tx=>{
 const now=new Date();
 const c=await tx.mentoryCommercialCondition.findUnique({where:{code_version:{code,version}},include:{product:true,offer:{include:{price:true}}}});
 if(!c?.active||!c.product.active||c.startsAt>now||c.endsAt&&c.endsAt<=now)return null;
 if(c.offer&&(!c.offer.active||c.offer.price.effectiveAt>now||c.offer.startsAt&&c.offer.startsAt>now||c.offer.endsAt&&c.offer.endsAt<=now))return null;
 const price=c.offer?.price??await tx.mentoryCommercialPrice.findFirst({where:{productCode:c.productCode,effectiveAt:{lte:now}},orderBy:{version:'desc'}});
 if(!price)return null;
 const amountCents=c.offer?.amountCents??price.amountCents;
 if(amountCents>price.amountCents)return null;
 try{return {productName:c.product.name,productCode:c.productCode,priceVersion:price.version,listCents:price.amountCents,offerCode:c.offerCode,offerVersion:c.offerVersion,conditionCode:c.code,conditionVersion:c.version,method:c.method,...calculateCommercialQuote({amountCents,entryCents,installments,minEntryCents:c.minEntryCents,maxInstallments:c.maxInstallments,interestBps:c.interestBps})};}catch{return null;}
 },{isolationLevel:'RepeatableRead'});
}
