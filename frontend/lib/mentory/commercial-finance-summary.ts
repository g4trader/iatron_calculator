import {summarizeProducts} from './commercial-finance-products';
import {prisma} from '@/lib/prisma';
import {pageIdentity} from '@/lib/mentory/server';
export async function commercialFinanceSummary(){
 const actor=await pageIdentity();if(!actor.admin)return null;
 const now=new Date();const local=new Date(now.getTime()-3*3600000);
 const start=new Date(Date.UTC(local.getUTCFullYear(),local.getUTCMonth(),1,3));
 const end=new Date(Date.UTC(local.getUTCFullYear(),local.getUTCMonth()+1,1,3));
 return prisma.$transaction(async tx=>{
 const period={gte:start,lt:end,lte:now};
 const [sales,receipts,reversals,obligations,unreconciled,renewals,expiring,productSales,productReceipts]=await Promise.all([
 tx.mentoryCommercialContract.aggregate({where:{status:'FORMALIZED',formalizedAt:period},_sum:{totalCents:true},_count:true}),
 tx.mentoryCommercialReceipt.aggregate({where:{paidAt:period},_sum:{amountCents:true}}),
 tx.mentoryCommercialReceipt.aggregate({where:{reversal:{is:{reversedAt:period}}},_sum:{amountCents:true}}),
 tx.mentoryCommercialReceivable.findMany({where:{status:'OPEN',contract:{status:'FORMALIZED'}},select:{contract:{select:{snapshot:true}},amountCents:true,dueAt:true,receipts:{where:{reversal:null},select:{amountCents:true}}}}),
 tx.mentoryCommercialReceipt.aggregate({where:{reconciliation:null,reversal:null},_sum:{amountCents:true}}),
 tx.mentoryCommercialContract.aggregate({where:{status:'FORMALIZED',formalizedAt:period,proposal:{renewalOfId:{not:null}}},_sum:{totalCents:true},_count:true}),
 tx.mentoryCommercialSubscription.count({where:{startsAt:{lte:now},endsAt:{gt:now,lte:new Date(now.getTime()+30*86400000)},revokedAt:null,successor:null,contract:{status:'FORMALIZED'}}}),
 tx.mentoryCommercialContract.findMany({where:{status:'FORMALIZED',formalizedAt:period},select:{snapshot:true,totalCents:true,proposal:{select:{renewalOfId:true}}}}),
 tx.mentoryCommercialReceipt.findMany({where:{OR:[{paidAt:period},{reversal:{is:{reversedAt:period}}}]},select:{amountCents:true,paidAt:true,reversal:{select:{reversedAt:true}},receivable:{select:{contract:{select:{snapshot:true}}}}}})
 ]);
 let outstanding=0,overdue=0,openCount=0,overdueCount=0,settledCount=0;
 for(const o of obligations){const balance=o.amountCents-o.receipts.reduce((s,r)=>s+r.amountCents,0);if(balance<=0){settledCount++;continue;}openCount++;outstanding+=balance;if(o.dueAt<now){overdue+=balance;overdueCount++;}}
 const gross=receipts._sum.amountCents??0, reversed=(reversals._sum.amountCents??0), contracted=sales._sum.totalCents??0;
 return {byProduct:summarizeProducts(productSales,productReceipts,obligations,start,end,now),start,end,contracted,renewalContracted:renewals._sum.totalCents??0,renewalCount:renewals._count,newContracted:contracted-(renewals._sum.totalCents??0),newCount:sales._count-renewals._count,expiring,salesCount:sales._count,averageTicket:sales._count?Math.round(contracted/sales._count):0,gross,reversed,net:gross-reversed,outstanding,overdue,openCount,overdueCount,settledCount,overdueRateBps:outstanding?Math.round(overdue/outstanding*10000):0,upcoming:outstanding-overdue,unreconciled:unreconciled._sum.amountCents??0};
 },{isolationLevel:'RepeatableRead'});
}
