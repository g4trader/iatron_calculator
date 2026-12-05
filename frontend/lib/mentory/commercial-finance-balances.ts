export function summarizeReceivables(obligations:readonly {amountCents:number;dueAt:Date;receipts:readonly {amountCents:number}[]}[],now:Date){
 let outstanding=0,overdue=0,openCount=0,overdueCount=0,settledCount=0;
 for(const o of obligations){const balance=o.amountCents-o.receipts.reduce((s,r)=>s+r.amountCents,0);if(balance<=0){settledCount++;continue;}openCount++;outstanding+=balance;if(o.dueAt<now){overdue+=balance;overdueCount++;}}
 return {outstanding,overdue,openCount,overdueCount,settledCount,overdueRateBps:outstanding?Math.round(overdue/outstanding*10000):0,upcoming:outstanding-overdue};
}
