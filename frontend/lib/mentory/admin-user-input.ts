export type AdminUserInput = { name:string; email:string; whatsapp?:string };
type Validation = {ok:true;data:AdminUserInput}|{ok:false;message:string};

export function validateAdminUserInput(raw:unknown):Validation {
  if(!raw || typeof raw!=='object' || Array.isArray(raw))return {ok:false,message:'Informe os dados do usuário.'};
  const data=raw as Record<string,unknown>;
  if(Object.keys(data).some(k=>!['name','email','whatsapp'].includes(k)))return {ok:false,message:'Campos de cadastro inválidos.'};
  const name=typeof data.name==='string'?data.name.trim():'';
  const email=typeof data.email==='string'?data.email.trim().toLowerCase():'';
  if(name.length<2||name.length>120||/[\x00-\x1f\x7f]/.test(name))return {ok:false,message:'Informe um nome válido (2 a 120 caracteres).'};
  if(email.length>254||! /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email))return {ok:false,message:'Informe um e-mail válido.'};
  if(data.whatsapp!==undefined && typeof data.whatsapp!=='string')return {ok:false,message:'Informe um WhatsApp válido.'};
  const phone=typeof data.whatsapp==='string'?data.whatsapp.trim():'';
  if(!phone)return {ok:true,data:{name,email}};
  if(phone.length>30||!/^\+?[\d() .-]+$/.test(phone))return {ok:false,message:'Informe um WhatsApp válido.'};
  let digits=phone.replace(/\D/g,'');
  if(digits.length===10||digits.length===11)digits='55'+digits;
  if(!/^55[1-9]\d{9,10}$/.test(digits))return {ok:false,message:'Informe o WhatsApp com DDD, ou com +55 e DDD.'};
  return {ok:true,data:{name,email,whatsapp:'+'+digits}};
}
