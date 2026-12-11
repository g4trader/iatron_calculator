import 'server-only';
import {prisma} from '@/lib/prisma';
export async function acquisitionSummary(now:Date){
 const start=new Date(now.getTime()-30*86400000);
 const rows=await prisma.$queryRaw<{variant:string;step:string;total:bigint}[]>`
 WITH views AS (
 SELECT DISTINCT ON ("sessionId") "sessionId", CASE WHEN step='launch_view' THEN 'V2' ELSE 'V1' END AS variant, "createdAt" AS entered
 FROM "FunnelEvent" WHERE source='mentory_navigation' AND step IN ('landing_view','launch_view') AND "createdAt">=${start} AND "createdAt"<=${now} AND "sessionId" IS NOT NULL
 ORDER BY "sessionId","createdAt",id
 )
 SELECT v.variant,e.step,COUNT(DISTINCT e."sessionId") AS total FROM "FunnelEvent" e JOIN views v ON v."sessionId"=e."sessionId" WHERE e."createdAt">=v.entered AND e."createdAt"<=${now} AND e.source IN ('mentory_navigation','mentory_application') GROUP BY v.variant,e.step`;
 const summarize=(variant:string)=>{
 const counts=new Map(rows.filter(r=>r.variant===variant).map(r=>[r.step,Number(r.total)]));
 const count=(step:string)=>counts.get(step)??0;
 return {visitors:count(variant==='V2'?'launch_view':'landing_view'),clicks:count(variant==='V2'?'launch_click':'application_click'),started:count('application_start'),steps:[1,2,3,4,5].map(n=>count('application_step_'+n)),received:count('mentory_application_received')};
 };
 const v1=summarize('V1'),v2=summarize('V2');
 return {visitors:v1.visitors+v2.visitors,clicks:v1.clicks+v2.clicks,started:v1.started+v2.started,steps:v1.steps.map((n,i)=>n+v2.steps[i]),received:v1.received+v2.received,v1,v2};
}
