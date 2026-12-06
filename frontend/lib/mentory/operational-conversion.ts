import 'server-only';
import {prisma} from '@/lib/prisma';
export async function operationalConversion(now:Date){
 const start=new Date(now.getTime()-30*86400000);
 const cohort={createdAt:{gte:start,lte:now}};
 const proposal={renewalOfId:null,createdAt:{lte:now}};
 const [applications,withProposal,converted]=await prisma.$transaction([
 prisma.mentoryApplication.count({where:cohort}),
 prisma.mentoryApplication.count({where:{...cohort,proposals:{some:proposal}}}),
 prisma.mentoryApplication.count({where:{...cohort,proposals:{some:{...proposal,contract:{is:{status:'FORMALIZED',formalizedAt:{lte:now}}}}}}})
 ],{isolationLevel:'RepeatableRead'});
 return {applications,withProposal,converted,rate:applications?Math.round(converted/applications*1000)/10:null};
}
