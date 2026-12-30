import 'server-only';
import type {Prisma} from '@prisma/client';
import {prisma} from '@/lib/prisma';
import {MentoryError} from './domain';
import {commercialEntitlementEnd} from './commercial-entitlements';
import {lessonMediaReady,parseLessonProgress} from './learning-progress';

type LearningActor={id:string;student:boolean;editor:boolean};
export async function premiumAccessEnd(actor:LearningActor,now=new Date()){
 const [commercial,legacy]=await Promise.all([
  commercialEntitlementEnd(actor.id,'MENTORY',now),
  actor.student?prisma.mentorySubscription.findFirst({where:{userId:actor.id,status:'ACTIVE',startedAt:{lte:now},expiresAt:{gt:now},enrollment:{status:'ACTIVE'}},select:{expiresAt:true},orderBy:{expiresAt:'desc'}}):null
 ]);
 const end=Math.max(commercial?.getTime()??0,legacy?.expiresAt.getTime()??0);
 if(end>now.getTime())return new Date(end);
 if(!actor.student)throw new MentoryError(403,'Sua conta ainda não possui matrícula Ped Expert Mentory.');
 throw new MentoryError(403,'Acesso indisponível ou expirado. Consulte sua assinatura para renovar.');
}
export async function authorizedLesson(actor:LearningActor,id:string,preview:boolean):Promise<{where:Prisma.MentoryLessonWhereInput;accessExpiresAt:Date}>{
 if(preview&&!actor.editor)throw new MentoryError(403,'Prévia restrita à equipe Ped Expert Mentory.');
 const accessExpiresAt=preview?new Date(Date.now()+300000):await premiumAccessEnd(actor);
 return {where:{id,...(preview?{}:{status:'PUBLISHED',module:{status:'PUBLISHED'},duration:{gt:0},videoAssetId:{not:null}})},accessExpiresAt};
}
export async function lessonAccessFor(actor:LearningActor,id:string,preview=false){
 const {where,accessExpiresAt}=await authorizedLesson(actor,id,preview);
 const lesson=await prisma.mentoryLesson.findFirst({where,select:{id:true,duration:true,videoAssetId:true,captionsAssetId:true}});
 if(!lesson||!preview&&!lessonMediaReady(lesson))throw new MentoryError(404,'Aula indisponível.');
 return {...lesson,accessExpiresAt};
}
export async function saveLessonProgress(actor:LearningActor,id:string,preview:boolean,input:unknown){
 if(preview)throw new MentoryError(403,'Prévia não altera progresso.');
 const lesson=await lessonAccessFor(actor,id);
 const body=parseLessonProgress(input,lesson.duration);
 if(!body)throw new MentoryError(400,'Progresso inválido.');
 // Automatic position-only updates never overwrite manual completion.
 const completedAt=body.completed===undefined?undefined:body.completed?new Date():null;
 return prisma.mentoryLessonProgress.upsert({where:{userId_lessonId:{userId:actor.id,lessonId:id}},create:{userId:actor.id,lessonId:id,lastPositionSeconds:body.lastPositionSeconds,completedAt},update:{lastPositionSeconds:body.lastPositionSeconds,completedAt}});
}
export async function materialAccessFor(actor:LearningActor,id:string,preview:boolean){
 const material=await prisma.mentoryMaterial.findUnique({where:{id}});
 if(!material)throw new MentoryError(404,'Material indisponível.');
 await lessonAccessFor(actor,material.lessonId,preview);
 return material;
}
