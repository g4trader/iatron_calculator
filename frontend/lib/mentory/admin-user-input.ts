export const STAFF_ROLES = ['mentory_admin','mentory_editor','mentory_enrollment_manager'] as const;
export type StaffRole = typeof STAFF_ROLES[number];
export const USER_PROFILES = [...STAFF_ROLES,'student','account'] as const;
export type UserProfile = typeof USER_PROFILES[number];
export const profileLabels: Record<UserProfile,string> = {
  mentory_admin:'Administrador',mentory_editor:'Editor de conteúdo',mentory_enrollment_manager:'Responsável por matrículas',student:'Aluno',account:'Conta Pediatron'
};
export const profileDescriptions: Record<UserProfile,string> = {
  mentory_admin:'Gestão administrativa completa da Mentory, incluindo usuários e permissões.',
  mentory_editor:'Gestão editorial de módulos, aulas e materiais, sem administração de usuários.',
  mentory_enrollment_manager:'Consulta de matrículas e concessão experimental ou de cortesia; sem contratação comercial.',
  student:'Conta destinada à aprendizagem. Matrícula e licença são concedidas separadamente.',
  account:'Conta Pediatron sem matrícula ou permissões administrativas.'
};
export function isStaffRole(value:unknown):value is StaffRole {return typeof value==='string'&&STAFF_ROLES.some(r=>r===value);}
export function staffRoles(values:readonly string[]):StaffRole[]{return STAFF_ROLES.filter(r=>values.includes(r));}
export function isProfile(value:unknown):value is UserProfile {return typeof value==='string'&&USER_PROFILES.some(r=>r===value);}
export function staffTransitionAllowed(actorId:string,targetId:string,previous:readonly StaffRole[],next:readonly StaffRole[],otherAdmins:number){
 return !(previous.includes('mentory_admin')&&!next.includes('mentory_admin')&&(actorId===targetId||otherAdmins<1));
}
export function isStaffSuspended(active:readonly StaffRole[],previous:unknown):boolean {
 return active.length===0&&Array.isArray(previous)&&previous.some(isStaffRole);
}

export type AdminUserInput = { name:string; email:string; whatsapp?:string; profile?:UserProfile; stepUpPassword?:string };
type Validation = {ok:true;data:AdminUserInput}|{ok:false;message:string};

export function validateAdminUserInput(raw:unknown):Validation {
  if(!raw || typeof raw!=='object' || Array.isArray(raw))return {ok:false,message:'Informe os dados do usuário.'};
  const data=raw as Record<string,unknown>;
  if(Object.keys(data).some(k=>!['name','email','whatsapp','profile','stepUpPassword'].includes(k)))return {ok:false,message:'Campos de cadastro inválidos.'};
  const name=typeof data.name==='string'?data.name.trim():'';
  const email=typeof data.email==='string'?data.email.trim().toLowerCase():'';
  if(name.length<2||name.length>120||/[\x00-\x1f\x7f]/.test(name))return {ok:false,message:'Informe um nome válido (2 a 120 caracteres).'};
  if(email.length>254||! /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email))return {ok:false,message:'Informe um e-mail válido.'};
  if(data.profile!==undefined&&!isProfile(data.profile))return {ok:false,message:'Selecione um perfil válido.'};
  const result:AdminUserInput={name,email,...(isProfile(data.profile)?{profile:data.profile}:{})};
  if(isStaffRole(data.profile)){
    if(typeof data.stepUpPassword!=='string'||!data.stepUpPassword.trim()||data.stepUpPassword.length>128)return {ok:false,message:'Confirme sua senha atual para conceder permissões administrativas.'};
    result.stepUpPassword=data.stepUpPassword;
  }else if(data.stepUpPassword!==undefined)return {ok:false,message:'Campo de segurança inválido.'};
  if(data.whatsapp!==undefined && typeof data.whatsapp!=='string')return {ok:false,message:'Informe um WhatsApp válido.'};
  const phone=typeof data.whatsapp==='string'?data.whatsapp.trim():'';
  if(!phone)return {ok:true,data:result};
  if(phone.length>30||!/^\+?[\d() .-]+$/.test(phone))return {ok:false,message:'Informe um WhatsApp válido.'};
  let digits=phone.replace(/\D/g,'');
  if(digits.length===10||digits.length===11)digits='55'+digits;
  if(!/^55[1-9]\d{9,10}$/.test(digits))return {ok:false,message:'Informe o WhatsApp com DDD, ou com +55 e DDD.'};
  return {ok:true,data:{...result,whatsapp:'+'+digits}};
}
