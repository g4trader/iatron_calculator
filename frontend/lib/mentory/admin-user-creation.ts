import 'server-only';
import { Prisma, Role } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { hashPassword } from '@/lib/password';
import { createRawToken } from '@/lib/token';
import { createEmailVerificationToken, sendVerificationEmail, requestPasswordReset } from '@/lib/account-auth';
import { MentoryError } from './domain';
import { validateAdminUserInput } from './admin-user-input';

export async function createMentoryUser(actor:{id:string;admin:boolean},raw:unknown) {
  if(!actor.admin)throw new MentoryError(403,'Apenas administradores podem cadastrar usuários.');
  const parsed=validateAdminUserInput(raw);
  if(!parsed.ok)throw new MentoryError(400,parsed.message);
  const {name,email,whatsapp}=parsed.data;
  const duplicate='Este e-mail já possui uma conta. Consulte o cadastro existente.';
  if(await prisma.user.findFirst({where:{email:{equals:email,mode:'insensitive'}},select:{id:true}}))throw new MentoryError(409,duplicate);
  const passwordHash=await hashPassword(createRawToken());
  let user:{id:string};
  try {
    user=await prisma.$transaction(async tx=>{
      const created=await tx.user.create({data:{name,email,role:Role.USER,whatsapp,passwordCredential:{create:{passwordHash}}},select:{id:true}});
      await tx.mentoryAuditLog.create({data:{actorId:actor.id,action:'user.created.by_admin',entityId:created.id,metadata:{source:'mentory_admin',accessGranted:false}}});
      return created;
    });
  }catch(e){
    if(e instanceof Prisma.PrismaClientKnownRequestError&&e.code==='P2002')throw new MentoryError(409,duplicate);
    throw e;
  }
  // Account creation is committed first. A temporary mail outage must not
  // remove the account or make retrying the form create duplicate identities.
  const [verification,reset]=await Promise.allSettled([
    (async()=>{const token=await createEmailVerificationToken(user.id);await sendVerificationEmail(email,token);})(),
    requestPasswordReset(email)
  ]);
  return {id:user.id,verificationSent:verification.status==='fulfilled',passwordSetupSent:reset.status==='fulfilled'};
}
