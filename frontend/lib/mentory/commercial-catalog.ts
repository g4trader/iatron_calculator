export type CommercialProduct = { code: string; name: string; accessMonths: number; currency: 'BRL' };
export type CommercialPrice = { productCode: string; version: number; amountCents: number };
export type CommercialOffer = { code: string; productCode: string; priceVersion: number; amountCents: number; startsAt: string | null; endsAt: string | null };
export const mentoryProduct: CommercialProduct = {code:'MENTORY',name:'Ped Expert Mentory',accessMonths:6,currency:'BRL'};
export const mentoryListPrice: CommercialPrice = {productCode:'MENTORY',version:1,amountCents:600000};
export const mentoryLaunchOffer: CommercialOffer = {code:'MENTORY_LAUNCH',productCode:'MENTORY',priceVersion:1,amountCents:360000,startsAt:null,endsAt:null};
export function commercialDiscount(listCents:number,saleCents:number){
 if(!Number.isSafeInteger(listCents)||!Number.isSafeInteger(saleCents)||listCents<=0||saleCents<0||saleCents>listCents) throw new Error('Invalid commercial amounts');
 return {discountCents:listCents-saleCents,discountPercent:(listCents-saleCents)/listCents*100};
}
// Initial approved catalog data only. Not a checkout, contract or payment authorization.
