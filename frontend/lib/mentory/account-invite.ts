import 'server-only';
import {prisma} from '@/lib/prisma';
import {createRawToken,hashToken,addMinutes} from '@/lib/token';
import {accountPublicOrigin} from '@/lib/account-public-origin';
import {sendEmail} from '@/lib/email';
import {hashPassword} from '@/lib/password';


// Both existing token types must belong to the same account. No raw tokens are stored.
export async function sendAccountInvite(userId:string,email:string){
 const token=createRawToken(),verification=createRawToken();
 const now=new Date(),expiresAt=addMinutes(now,24*60);
 await prisma.$transaction(async tx=>{
  // Serialize issuance/acceptance for a given user, including concurrent resends.
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${userId}))`;
  const user=await tx.user.findUnique({where:{id:userId},select:{email:true,emailVerified:true}});
  if(!user||user.email!==email||user.emailVerified)throw new Error('Conta já ativada ou indisponível.');
  await tx.emailVerificationToken.updateMany({where:{userId,usedAt:null},data:{usedAt:now}});
  await tx.passwordResetToken.updateMany({where:{userId,usedAt:null},data:{usedAt:now}});
  await tx.emailVerificationToken.create({data:{userId,tokenHash:hashToken(verification),expiresAt}});
  await tx.passwordResetToken.create({data:{userId,tokenHash:hashToken(token),expiresAt}});
 });
 const url=new URL('/reset-password',accountPublicOrigin());
 url.searchParams.set('token',token);url.searchParams.set('invite',verification);
 const delivery=await sendEmail({to:email,subject:'Seu convite para a Pediatron',text:'Você recebeu um convite para acessar a Pediatron. Confirme seu e-mail e defina sua senha pelo link de uso único, válido por 24 horas: '+url.toString()+'\nSe não reconhece este convite, ignore a mensagem.'});
 return delivery.delivered;
}
export async function acceptAccountInvite(input:{token:string;invite:string;password:string}){
 const passwordHash=await hashPassword(input.password);
 const resetHash=hashToken(input.token),verificationHash=hashToken(input.invite);
 const initial=await prisma.passwordResetToken.findUnique({where:{tokenHash:resetHash},select:{userId:true}});
 if(!initial)return {ok:false as const};
 const result=await prisma.$transaction(async tx=>{
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${initial.userId}))`;
  const now=new Date();
  const [reset,verification]=await Promise.all([tx.passwordResetToken.findUnique({where:{tokenHash:resetHash}}),tx.emailVerificationToken.findUnique({where:{tokenHash:verificationHash}})]);
  if(!reset||!verification||reset.userId!==verification.userId||reset.usedAt||verification.usedAt||reset.expiresAt<=now||verification.expiresAt<=now)return null;
  const user=await tx.user.findUnique({where:{id:reset.userId},select:{id:true,emailVerified:true}});
  if(!user||user.emailVerified)return null;
  // Conditional consumption protects against concurrent password-reset/verification endpoints.
  const r=await tx.passwordResetToken.updateMany({where:{id:reset.id,usedAt:null,expiresAt:{gt:now}},data:{usedAt:now}});
  if(r.count!==1)return null;
  const v=await tx.emailVerificationToken.updateMany({where:{id:verification.id,usedAt:null,expiresAt:{gt:now}},data:{usedAt:now}});
  if(v.count!==1)throw new Error('Convite inválido ou expirado.');
  await tx.user.update({where:{id:user.id},data:{emailVerified:now,passwordCredential:{upsert:{create:{passwordHash},update:{passwordHash}}}}});
  await tx.passwordResetToken.updateMany({where:{userId:user.id,usedAt:null},data:{usedAt:now}});
  await tx.emailVerificationToken.updateMany({where:{userId:user.id,usedAt:null},data:{usedAt:now}});
  await tx.userSession.updateMany({where:{userId:user.id,status:'ACTIVE',revokedAt:null},data:{status:'REVOKED',revokedAt:now,revokeReason:'account_invite_accepted'}});
  await tx.mentoryAuditLog.create({data:{actorId:user.id,entityId:user.id,action:'user.invite.accepted'}});
  return user.id;
 });
 if(!result)return {ok:false as const};
 return {ok:true as const};
}

