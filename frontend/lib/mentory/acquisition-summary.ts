import 'server-only';
import {prisma} from '@/lib/prisma';
export async function acquisitionSummary(now:Date){
 const start=new Date(now.getTime()-30*86400000);
 const rows=await prisma.$queryRaw<{step:string;total:bigint}[]>`
 WITH cohort AS (SELECT DISTINCT "sessionId" FROM "FunnelEvent" WHERE source='mentory_navigation' AND step='landing_view' AND "createdAt">=${start} AND "createdAt"<=${now} AND "sessionId" IS NOT NULL)
 SELECT e.step,COUNT(DISTINCT e."sessionId") AS total FROM "FunnelEvent" e JOIN cohort c ON c."sessionId"=e."sessionId" WHERE e."createdAt">=${start} AND e."createdAt"<=${now} AND e.source IN ('mentory_navigation','mentory_application') GROUP BY e.step`;
 const counts=new Map(rows.map(r=>[r.step,Number(r.total)]));
 const count=(step:string)=>counts.get(step)??0;
 return {visitors:count('landing_view'),clicks:count('application_click'),started:count('application_start'),steps:[1,2,3,4,5].map(n=>count('application_step_'+n)),received:count('mentory_application_received')};
}
