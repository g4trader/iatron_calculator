import {NextRequest,NextResponse} from 'next/server';
import {createHmac} from 'node:crypto';
import {prisma} from '@/lib/prisma';
import {validFunnelSession,validNavigationStep} from '@/lib/mentory/funnel-session';
export async function POST(req:NextRequest){
 const reply=(status:number)=>new NextResponse(null,{status,headers:{'Cache-Control':'no-store'}});
 if(req.headers.get('origin')!==new URL(req.url).origin)return reply(403);
 if(!req.headers.get('content-type')?.startsWith('application/json')||!req.body)return reply(415);
 try{
 const reader=req.body.getReader();const decoder=new TextDecoder();let raw='',size=0;
 while(true){const chunk=await reader.read();if(chunk.done)break;size+=chunk.value.byteLength;if(size>512){await reader.cancel();return reply(413);}raw+=decoder.decode(chunk.value,{stream:true});}raw+=decoder.decode();
 const body=JSON.parse(raw);
 if(!body||body.consent!==true||!validFunnelSession(body.sessionId)||!validNavigationStep(body.step))return reply(400);
 const dedupeKey='mentory_navigation:'+body.sessionId+':'+body.step;
 const ip=req.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim();
 if(!ip)return reply(429);
 const secret=process.env.MENTORY_FUNNEL_RATE_SECRET||process.env.AUTH_SECRET||process.env.NEXTAUTH_SECRET;
 if(!secret)return reply(503);
 const bucket=Math.floor(Date.now()/60000);
 const key='mentory_rate:'+createHmac('sha256',secret).update(ip+':'+bucket).digest('hex');
 const accepted=await prisma.$transaction(async tx=>{
 await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))::text`;
 const existing=await tx.funnelEvent.findUnique({where:{dedupeKey},select:{id:true}});
 if(existing)return true;
 const total=await tx.funnelEvent.count({where:{source:'mentory_navigation',campaign:key}});
 if(total>=60)return false;
 await tx.funnelEvent.create({data:{dedupeKey,sessionId:body.sessionId,step:body.step,source:'mentory_navigation',campaign:key}});
 return true;
 });
 return reply(accepted?204:429);
 }catch{return reply(503);}
}
