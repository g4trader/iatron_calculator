import {NextRequest,NextResponse} from 'next/server';
import {Prisma} from '@prisma/client';
import {prisma} from '@/lib/prisma';
import {validateAnswers,type FormVersion} from '@/lib/mentory/form-engine';
import {validFunnelSession} from '@/lib/mentory/funnel-session';
export const dynamic='force-dynamic';
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'no-store'}});
const current=()=>prisma.mentoryFormVersion.findFirst({where:{formKey:'application',status:'published'},orderBy:{version:'desc'}});
export async function GET(){try{const v=await current();return v?reply({versionId:v.id,definition:v.definition}):reply({error:'Aplicações indisponíveis.'},404);}catch{return reply({error:'Serviço indisponível.'},503);}}
export async function POST(req:NextRequest){
 try{
  if(req.headers.get('origin')!==new URL(req.url).origin)return reply({error:'Origem inválida.'},403);
  if(!req.headers.get('content-type')?.startsWith('application/json'))return reply({error:'Formato inválido.'},415);
  if(!req.body)return reply({error:'Solicitação inválida.'},400);
  const reader=req.body.getReader();const decoder=new TextDecoder();let raw='',size=0;
  while(true){const chunk=await reader.read();if(chunk.done)break;size+=chunk.value.byteLength;if(size>64000){await reader.cancel();return reply({error:'Respostas muito extensas.'},413);}raw+=decoder.decode(chunk.value,{stream:true});}raw+=decoder.decode();
  let body;try{body=JSON.parse(raw);}catch{return reply({error:'Solicitação inválida.'},400);}
  if(!body||typeof body.versionId!=='string')return reply({error:'Solicitação inválida.'},400);
  const v=await current();if(!v)return reply({error:'Aplicações indisponíveis.'},404);
  if(v.id!==body.versionId)return reply({error:'Formulário atualizado. Recarregue a página.'},409);
  const def=v.definition as unknown as FormVersion;
  const result=validateAnswers({...def,key:v.formKey,version:v.version,status:'published'},body.answers,true);
  const email=typeof result.answers.email==='string'?result.answers.email.trim().toLowerCase():'';
  if(email.length>254||!/^\S+@[^\s@]+\.[^\s@]+$/.test(email)||email.split('@').length!==2)result.errors.email='Informe um e-mail válido.';
  if(typeof result.answers.name!=='string'||result.answers.name.length<2||result.answers.name.length>200)result.errors.name='Informe seu nome.';
  if(result.answers.authorization!==true)result.errors.authorization='Confirme a autorização para avaliação da candidatura.';
  if(Object.keys(result.errors).length)return reply({errors:result.errors},422);
  const applicationId=await prisma.$transaction(async tx=>{
   await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${'mentory-application:'+email}))::text`;
   const recent=await tx.mentoryApplication.findFirst({where:{email:{equals:email,mode:'insensitive'},OR:[{status:{in:['NEW','IN_REVIEW','INTERVIEW','NEGOTIATION','APPROVED']}},{createdAt:{gte:new Date(Date.now()-24*60*60*1000)}}]},select:{id:true}});
   if(!recent){const application=await tx.mentoryApplication.create({data:{versionId:v.id,email,answers:{...result.answers,email} as Prisma.InputJsonValue},select:{id:true}});return application.id;}
   return null;
  });
  if(applicationId)try{await prisma.funnelEvent.create({data:{step:'mentory_application_received',source:'mentory_application',sessionId:validFunnelSession(body.analyticsSession)?body.analyticsSession:null,dedupeKey:'mentory_application_received:'+applicationId}});}catch{console.warn('Mentory application analytics unavailable');}
  return reply({received:true},202);
 }catch{return reply({error:'Não foi possível receber a aplicação. Tente novamente.'},503);}
}

