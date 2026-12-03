import 'server-only';
import {prisma} from '@/lib/prisma';
import type {CommercialService} from './commercial-service-composition';
export async function hasCommercialEntitlement(userId:string,service:CommercialService,now=new Date()){
 return !!await prisma.mentoryCommercialServiceGrant.findFirst({where:{serviceCode:service,startsAt:{lte:now},endsAt:{gt:now},revokedAt:null,subscription:{userId,startsAt:{lte:now},revokedAt:null,contract:{status:'FORMALIZED'}}},select:{subscriptionId:true}});
}
