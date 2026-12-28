import 'server-only';
import { Prisma, Role } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { hashPassword } from '@/lib/password';
import { createRawToken } from '@/lib/token';
import { validateAdminStepUp, AdminStepUpError } from '@/lib/admin-step-up';
import { checkRateLimit } from '@/lib/rate-limit';
import { sendAccountInvite } from './account-invite';
import { MentoryError } from './domain';
import { validateAdminUserInput, isStaffRole, staffRoles, staffTransitionAllowed } from './admin-user-input';

async function stepUp(actor:{id:string},password:string,action:string){
 const limit=await checkRateLimit('login','mentory-step-up',actor.id);
 if(!limit.allowed)throw new MentoryError(429,'Muitas tentativas de confirmação de senha. Tente novamente em alguns minutos.');
 try{await validateAdminStepUp({admin:actor,action,password,resourceType:'mentory_user'});}
 catch(e){if(e instanceof AdminStepUpError)throw new MentoryError(403,'Senha atual incorreta ou não informada.');throw e;}
}
async function confirmAdmin(tx:Prisma.TransactionClient,id:string){
 // Shared lock with legacy role mutation; check permission again inside the transaction.
 await tx.$executeRaw`SELECT pg_advisory_xact_lock(72419831)`;
 if(!await tx.mentoryRoleGrant.findUnique({where:{userId_role:{userId:id,role:'mentory_admin'}}}))throw new MentoryError(403,'Permissão administrativa necessária.');
}
async function deliverInvite(actorId:string,userId:string,email:string){
 let sent=false;
 try{sent=await sendAccountInvite(userId,email);}catch{}
 await prisma.mentoryAuditLog.create({data:{actorId,entityId:userId,action:sent?'user.invite.sent':'user.invite.pending'}}).catch(()=>null);
 return sent;
}
export async function createMentoryUser(actor:{id:string;admin:boolean},raw:unknown) {
  if(!actor.admin)throw new MentoryError(403,'Apenas administradores podem cadastrar usuários.');
  const parsed=validateAdminUserInput(raw);
  if(!parsed.ok)throw new MentoryError(400,parsed.message);
  const {name,email,whatsapp,profile='account',stepUpPassword}=parsed.data;
  if(isStaffRole(profile))await stepUp(actor,stepUpPassword!,'mentory.staff.invite');
  const duplicate='Este e-mail já possui uma conta. Busque o usuário e utilize Gerenciar permissões ou Matrícula e acessos.';
  if(await prisma.user.findFirst({where:{email:{equals:email,mode:'insensitive'}},select:{id:true}}))throw new MentoryError(409,duplicate);
  const passwordHash=await hashPassword(createRawToken());
  let user:{id:string};
  try {
    user=await prisma.$transaction(async tx=>{
      await confirmAdmin(tx,actor.id);
      const created=await tx.user.create({data:{name,email,role:Role.USER,whatsapp,passwordCredential:{create:{passwordHash}}},select:{id:true}});
      // Staff membership is independent of global admin roles and student entitlements.
      if(isStaffRole(profile))await tx.mentoryRoleGrant.create({data:{userId:created.id,role:profile}});
      if(profile==='student')await tx.funnelEvent.create({data:{userId:created.id,step:'account_created',source:'mentory_admin_registration'}});
      await tx.mentoryAuditLog.create({data:{actorId:actor.id,action:'user.created.by_admin',entityId:created.id,metadata:{source:'mentory_admin',profile,accessGranted:false}}});
      return created;
    });
  }catch(e){
    if(e instanceof Prisma.PrismaClientKnownRequestError&&e.code==='P2002')throw new MentoryError(409,duplicate);
    throw e;
  }
  const inviteSent=await deliverInvite(actor.id,user.id,email);
  return {id:user.id,profile,inviteSent,verificationSent:inviteSent,passwordSetupSent:inviteSent};
}

export async function manageMentoryUser(actor:{id:string;admin:boolean},raw:unknown){
 if(!actor.admin)throw new MentoryError(403,'Apenas administradores podem gerenciar usuários.');
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new MentoryError(400,'Dados inválidos.');
 const b=raw as Record<string,unknown>;
 if(typeof b.userId!=='string'||!b.userId||b.userId.length>100)throw new MentoryError(400,'Usuário inválido.');
 const userId=b.userId;
 if(b.action==='profile'){
  if(Object.keys(b).some(k=>!['action','userId','name','whatsapp'].includes(k)))throw new MentoryError(400,'Dados inválidos.');
  const user=await prisma.user.findUnique({where:{id:userId},select:{email:true}});
  if(!user?.email)throw new MentoryError(404,'Conta sem e-mail cadastrado.');
  const parsed=validateAdminUserInput({name:b.name,email:user.email,whatsapp:b.whatsapp});
  if(!parsed.ok)throw new MentoryError(400,parsed.message);
  await prisma.$transaction(async tx=>{await confirmAdmin(tx,actor.id);await tx.user.update({where:{id:userId},data:{name:parsed.data.name,whatsapp:parsed.data.whatsapp??null}});await tx.mentoryAuditLog.create({data:{actorId:actor.id,entityId:userId,action:'user.profile.updated.by_admin'}});});
  return {id:userId};
 }
 if(b.action==='resend'){
  if(Object.keys(b).some(k=>!['action','userId'].includes(k)))throw new MentoryError(400,'Dados inválidos.');
  const user=await prisma.user.findUnique({where:{id:userId},select:{email:true,emailVerified:true}});
  if(!user?.email||user.emailVerified)throw new MentoryError(409,'O convite é destinado somente a contas ainda não verificadas.');
  const latest=await prisma.mentoryAuditLog.findFirst({where:{entityId:userId,action:{in:['user.invite.sent','user.invite.pending']}},orderBy:{timestamp:'desc'},select:{timestamp:true}});
  if(latest&&Date.now()-latest.timestamp.getTime()<60000)throw new MentoryError(429,'Aguarde um minuto para reenviar o convite.');
  return {id:userId,inviteSent:await deliverInvite(actor.id,userId,user.email)};
 }
 if(b.action!=='staff' || Object.keys(b).some(k=>!['action','userId','roles','stepUpPassword'].includes(k))||!Array.isArray(b.roles)||b.roles.length>3||!b.roles.every(isStaffRole)||new Set(b.roles).size!==b.roles.length||typeof b.stepUpPassword!=='string'||!b.stepUpPassword.trim()||b.stepUpPassword.length>128)throw new MentoryError(400,'Confira os perfis e confirme sua senha atual.');
 const next=staffRoles(b.roles);
 await stepUp(actor,b.stepUpPassword,'mentory.staff.permissions');
 await prisma.$transaction(async tx=>{
  await confirmAdmin(tx,actor.id);
  const user=await tx.user.findUnique({where:{id:userId},select:{id:true}});
  if(!user)throw new MentoryError(404,'Usuário não encontrado.');
  const previous=staffRoles((await tx.mentoryRoleGrant.findMany({where:{userId},select:{role:true}})).map(g=>g.role));
  const otherAdmins=await tx.mentoryRoleGrant.count({where:{role:'mentory_admin',userId:{not:userId},user:{emailVerified:{not:null}}}});
  if(!staffTransitionAllowed(actor.id,userId,previous,next,otherAdmins))throw new MentoryError(409,'Não é permitido retirar sua própria administração ou deixar a plataforma sem um administrador verificado.');
  if(previous.join()===next.join())return;
  await tx.mentoryRoleGrant.deleteMany({where:{userId,role:{in:previous.filter(r=>!next.includes(r))}}});
  for(const role of next)await tx.mentoryRoleGrant.upsert({where:{userId_role:{userId,role}},create:{userId,role},update:{}});
  await tx.mentoryAuditLog.create({data:{actorId:actor.id,entityId:userId,action:'user.staff.permissions_updated',metadata:{previousRoles:previous,roles:next}}});
 });
 return {id:userId,roles:next};
}
