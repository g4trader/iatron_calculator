import 'server-only';
import {prisma} from '@/lib/prisma';
import type {CommercialService} from './commercial-service-composition';
export async function hasCommercialEntitlement(userId:string,service:CommercialService,now=new Date()){
 return !!await commercialEntitlementEnd(userId,service,now);
}
export async function commercialEntitlementEnd(userId:string,service:CommercialService,now=new Date()){
 const grant=await prisma.mentoryCommercialServiceGrant.findFirst({where:{serviceCode:service,startsAt:{lte:now},endsAt:{gt:now},revokedAt:null,subscription:{userId,startsAt:{lte:now},revokedAt:null,contract:{status:'FORMALIZED'}}},select:{endsAt:true},orderBy:{endsAt:'desc'}});
 return grant?.endsAt??null;
}

