import {prisma} from '@/lib/prisma';
import {pageIdentity} from '@/lib/mentory/server';
export async function commercialFinanceSummary(){
 const actor=await pageIdentity();if(!actor.admin)return null;
 const now=new Date();const local=new Date(now.getTime()-3*3600000);
 const start=new Date(Date.UTC(local.getUTCFullYear(),local.getUTCMonth(),1,3));
 const end=new Date(Date.UTC(local.getUTCFullYear(),local.getUTCMonth()+1,1,3));
 return prisma.$transaction(async tx=>{
 const period={gte:start,lt:end,lte:now};
 const [sales,receipts,reversals,obligations,unreconciled]=await Promise.all([
 tx.mentoryCommercialContract.aggregate({where:{status:'FORMALIZED',formalizedAt:period},_sum:{totalCents:true},_count:true}),
 tx.mentoryCommercialReceipt.aggregate({where:{paidAt:period},_sum:{amountCents:true}}),
 tx.mentoryCommercialReversal.findMany({where:{reversedAt:period},select:{receipt:{select:{amountCents:true}}}}),
 tx.mentoryCommercialReceivable.findMany({where:{status:'OPEN',contract:{status:'FORMALIZED'}},select:{amountCents:true,dueAt:true,receipts:{where:{reversal:null},select:{amountCents:true}}}}),
 tx.mentoryCommercialReceipt.aggregate({where:{reconciliation:null,reversal:null},_sum:{amountCents:true}})
 ]);
 let outstanding=0,overdue=0;
 for(const o of obligations){const balance=o.amountCents-o.receipts.reduce((s,r)=>s+r.amountCents,0);outstanding+=balance;if(o.dueAt<now)overdue+=balance;}
 const gross=receipts._sum.amountCents??0, reversed=reversals.reduce((s,r)=>s+r.receipt.amountCents,0), contracted=sales._sum.totalCents??0;
 return {start,end,contracted,salesCount:sales._count,averageTicket:sales._count?Math.round(contracted/sales._count):0,gross,reversed,net:gross-reversed,outstanding,overdue,upcoming:outstanding-overdue,unreconciled:unreconciled._sum.amountCents??0};
 },{isolationLevel:'RepeatableRead'});
}
