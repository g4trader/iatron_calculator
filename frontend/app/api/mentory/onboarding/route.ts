import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { identity, premium } from '@/lib/mentory/server';
import { MentoryError } from '@/lib/mentory/domain';
import {applicationPrefill} from '@/lib/mentory/application-prefill';
import { validateAnswers, type Answer, type FormVersion } from '@/lib/mentory/form-engine';
export const dynamic = 'force-dynamic';
const reply = (body: unknown, status = 200) => NextResponse.json(body, {status, headers:{'Cache-Control':'no-store'}});
function failure(e: unknown) {
  if (e instanceof MentoryError) return reply({error:e.message},e.status);
  if (e instanceof Prisma.PrismaClientKnownRequestError && ['P2002','P2034'].includes(e.code)) return reply({error:'Respostas alteradas. Recarregue o formulário.'},409);
  return reply({error:'Não foi possível acessar o onboarding.'},500);
}
async function current() {
  const actor = await identity();
  await premium(actor);
  const version = await prisma.mentoryFormVersion.findFirst({where:{formKey:'onboarding',status:'published'},orderBy:{version:'desc'}});
  if (!version) throw new MentoryError(404,'Onboarding ainda indisponível.');
  return {actor,version};
}
export async function GET() {
  try {
    const {actor,version}=await current();
    const submission=await prisma.mentoryFormSubmission.findUnique({where:{versionId_userId:{versionId:version.id,userId:actor.id}},select:{answers:true,revision:true,submittedAt:true}});
    const profile=submission?null:await prisma.user.findUnique({where:{id:actor.id},select:{name:true,email:true,whatsapp:true}});
    const questions=(version.definition as unknown as FormVersion).questions;
    const application=submission?null:await prisma.mentoryApplication.findFirst({where:{userId:actor.id,status:'ENROLLED',version:{formKey:'application'}},orderBy:[{createdAt:'desc'},{id:'desc'}],select:{answers:true,version:{select:{definition:true}}}});
    const source=(application?.version.definition as unknown as FormVersion|undefined)?.questions;
    const defaults:Record<string,Answer>=application&&Array.isArray(source)?applicationPrefill(application.answers,source,questions):{};
    if(profile)for(const key of ['name','email','whatsapp'] as const){const value=profile[key];if(typeof value==='string'&&value.trim()&&questions.some(q=>q.id===key&&q.kind==='text'))defaults[key]=value;}
    return reply({versionId:version.id,version:version.version,definition:version.definition,submission,defaults});
  } catch(e) {return failure(e);}
}
export async function POST(req: NextRequest) {
  try {
    if (req.headers.get('origin') !== new URL(req.url).origin) return reply({error:'Origem inválida.'},403);
    if (!req.headers.get('content-type')?.startsWith('application/json')) return reply({error:'Formato inválido.'},415);
    const raw=await req.text();
    if(raw.length>100000) return reply({error:'Respostas muito extensas.'},413);
    let body; try {body=JSON.parse(raw);} catch {return reply({error:'JSON inválido.'},400);}
    if(!body || typeof body.versionId!=='string' || !Number.isSafeInteger(body.revision) || body.revision<0 || typeof body.submit!=='boolean') return reply({error:'Solicitação inválida.'},400);
    const {actor,version}=await current();
    if(body.versionId!==version.id) return reply({error:'Versão alterada. Recarregue o formulário.'},409);
    const definition=version.definition as unknown as FormVersion;
    const validated=validateAnswers({...definition,key:version.formKey,version:version.version,status:'published'},body.answers,body.submit);
    if(Object.keys(validated.errors).length) return reply({errors:validated.errors},422);
    const result=await prisma.$transaction(async tx=>{
      const existing=await tx.mentoryFormSubmission.findUnique({where:{versionId_userId:{versionId:version.id,userId:actor.id}}});
      if(existing?.submittedAt || (existing?.revision??0)!==body.revision) return null;
      const data={answers:validated.answers as Prisma.InputJsonValue,revision:body.revision+1,submittedAt:body.submit?new Date():null};
      if(!existing) return tx.mentoryFormSubmission.create({data:{...data,versionId:version.id,userId:actor.id},select:{revision:true,submittedAt:true}});
      const changed=await tx.mentoryFormSubmission.updateMany({where:{id:existing.id,revision:body.revision,submittedAt:null},data});
      return changed.count===1?{revision:data.revision,submittedAt:data.submittedAt}:null;
    });
    return result?reply(result):reply({error:'Preenchimento concluído ou alterado. Recarregue.'},409);
  } catch(e) {return failure(e);}
}
