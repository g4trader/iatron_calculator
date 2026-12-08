import 'server-only';
import {prisma} from '@/lib/prisma';
import {commercialHolder,legacyMentoryHolder} from './operational-access';
export async function operationalOnboarding(now:Date){
 const active={OR:[legacyMentoryHolder(now),commercialHolder('MENTORY',now)]};
 return prisma.$transaction(async tx=>{
  const version=await tx.mentoryFormVersion.findFirst({where:{formKey:'onboarding',status:'published'},orderBy:{version:'desc'},select:{id:true}});
  if(!version)return null;
  const completed={mentoryFormSubmissions:{some:{versionId:version.id,submittedAt:{not:null}}}};
  const started={mentoryFormSubmissions:{some:{versionId:version.id}}};
  const activity={mentoryProgress:{some:{OR:[{completedAt:{not:null}},{lastPositionSeconds:{gt:0}}]}}};
  const [total,drafts,finished,engaged]=await Promise.all([
   tx.user.count({where:active}),
   tx.user.count({where:{AND:[active,started,{NOT:completed}]}}),
   tx.user.count({where:{AND:[active,completed]}}),
   tx.user.count({where:{AND:[active,activity]}})
  ]);
  return {total,notStarted:total-drafts-finished,drafts,finished,engaged};
 },{isolationLevel:'RepeatableRead'});
}
