import type { Prisma } from '@prisma/client';
import { ACCESS_PRODUCTS } from '@/lib/clinical-products';

export const accessProductLabels: Record<string,string> = {
  mentory:'Ped Expert Mentory', pcr:'Folha PCR', 'comunidade-fechada':'WhatsApp fechado',
  'modelo-prescricao':'Prescrições de Emergência','doses-medicacoes':'Doses de medicações',
  soroterapia:'Infusão contínua','intubacao-rapida':'Intubação rápida (legado)',
};
export const accessStatusOptions = {active:'Ativo',expired:'Vencido',upcoming:'Pendente / agendado',inactive:'Inativo / cancelado / revogado'} as const;
export const accessModeOptions = {commercial:'Comercial',trial:'Experimental Mentory',courtesy:'Cortesia Mentory',manual:'Licença clínica não comercial'} as const;

export function parseAccessFilters(params:{access?:string;product?:string;status?:string;mode?:string}) {
  return {
    access:params.access==='1'?'1':'',
    product:typeof params.product==='string'&&Object.prototype.hasOwnProperty.call(accessProductLabels,params.product)?params.product:'',
    status:typeof params.status==='string'&&Object.prototype.hasOwnProperty.call(accessStatusOptions,params.status)?params.status:'',
    mode:typeof params.mode==='string'&&Object.prototype.hasOwnProperty.call(accessModeOptions,params.mode)?params.mode:'',
  };
}

export function userAccessFilter({access,product,status,mode}:ReturnType<typeof parseAccessFilters>,now:Date):Prisma.UserWhereInput {
  if(!access&&!product&&!status&&!mode)return {};
  const alternatives:Prisma.UserWhereInput[]=[];
  const enrollment:Prisma.MentoryEnrollmentWhereInput=status==='active'?{status:'ACTIVE',subscription:{status:'ACTIVE',startedAt:{lte:now},expiresAt:{gt:now}}}:status==='expired'?{AND:[{status:{not:'CANCELED'}},{subscription:{status:{not:'CANCELED'}}},{OR:[{status:'EXPIRED'},{subscription:{OR:[{status:'EXPIRED'},{status:'ACTIVE',expiresAt:{lte:now}}]}}]}]}:status==='upcoming'?{OR:[{status:'PENDING'},{subscription:{status:'PENDING'}},{status:'ACTIVE',subscription:{status:'ACTIVE',startedAt:{gt:now},expiresAt:{gt:now}}}]}:status==='inactive'?{OR:[{status:'CANCELED'},{subscription:{status:'CANCELED'}}]}:{};
  if((!product||product==='mentory')&&mode!=='manual'){
    alternatives.push({mentoryEnrollments:{some:{AND:[enrollment,...(mode?[{subscription:{renewalTermsVersion:{startsWith:'manual-'+mode+'-'}}}]:[])]}}});
  }
  if((!product||product!=='mentory')&&mode!=='trial'&&mode!=='courtesy'){
    const license:Prisma.LicenseWhereInput=status==='active'?{status:'ACTIVE',revokedAt:null,endsAt:{gt:now},OR:[{startsAt:null},{startsAt:{lte:now}}]}:status==='expired'?{revokedAt:null,OR:[{status:'EXPIRED'},{status:'ACTIVE',endsAt:{lte:now}}]}:status==='upcoming'?{revokedAt:null,OR:[{status:'PENDING'},{status:'ACTIVE',startsAt:{gt:now},endsAt:{gt:now}}]}:status==='inactive'?{OR:[{status:{in:['INACTIVE','REVOKED']}},{revokedAt:{not:null}},{status:'ACTIVE',endsAt:null}]}:{};
    alternatives.push({licenses:{some:{AND:[license,...(product?[{clinicalProduct:product}]:[]),...(mode==='commercial'?[{origin:'BILLING' as const}]:mode==='manual'?[{origin:{not:'BILLING' as const}}]:[])]}}});
    // Existing Folha PCR benefit is independent of the Mentory enrollment.
    if((!product||product==='pcr')&&(!mode||mode==='commercial')&&(!status||status==='active'||status==='expired')){
      alternatives.push({folhaPcrBenefitUntil:status==='active'?{gt:now}:status==='expired'?{not:null,lte:now}:{not:null}});
    }
    // Legacy commercial Mentory bundled the other clinical products and WhatsApp.
    if(product&&product!=='pcr'&&ACCESS_PRODUCTS.some(p=>p===product)&&(!mode||mode==='commercial')&&(!status||status==='active')){
      alternatives.push({mentoryEnrollments:{some:{status:'ACTIVE',subscription:{status:'ACTIVE',startedAt:{lte:now},expiresAt:{gt:now},renewalTermsVersion:{startsWith:'manual-commercial-'}}}}});
    }
  }
  const service=product==='mentory'?'MENTORY':product==='pcr'?'PCR':product==='comunidade-fechada'?'WHATSAPP_CLOSED':null;
  if((!product||service)&&(!mode||mode==='commercial')){
    const grant:Prisma.MentoryCommercialServiceGrantWhereInput=status==='active'?{revokedAt:null,startsAt:{lte:now},endsAt:{gt:now}}:status==='expired'?{revokedAt:null,endsAt:{lte:now}}:status==='upcoming'?{revokedAt:null,endsAt:{gt:now}}:status==='inactive'?{revokedAt:{not:null}}:{};
    const scope:Prisma.MentoryCommercialServiceGrantWhereInput=service?{serviceCode:service}:{};
    const subscription:Prisma.MentoryCommercialSubscriptionWhereInput=status==='active'?{revokedAt:null,startsAt:{lte:now},contract:{status:'FORMALIZED'},grants:{some:{...scope,...grant}}}:status==='expired'?{revokedAt:null,contract:{status:'FORMALIZED'},grants:{some:{...scope,...grant}}}:status==='upcoming'?{revokedAt:null,contract:{status:'FORMALIZED'},OR:[{startsAt:{gt:now},grants:{some:{...scope,...grant}}},{grants:{some:{...scope,...grant,startsAt:{gt:now}}}}]}:status==='inactive'?{OR:[{revokedAt:{not:null},grants:{some:scope}},{contract:{status:{not:'FORMALIZED'}},grants:{some:scope}},{grants:{some:{...scope,...grant}}}]}:{grants:{some:scope}};
    alternatives.push({commercialSubscriptions:{some:subscription}});
  }
  return {OR:alternatives};
}
