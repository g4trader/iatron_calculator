type Snapshot=unknown;
type Sale={snapshot:Snapshot;totalCents:number;proposal:{renewalOfId:string|null}};
type Receipt={amountCents:number;paidAt:Date;reversal:{reversedAt:Date}|null;receivable:{contract:{snapshot:Snapshot}}};
type Obligation={contract:{snapshot:Snapshot};amountCents:number;dueAt:Date;receipts:{amountCents:number}[]};
export function summarizeProducts(productSales:Sale[],productReceipts:Receipt[],obligations:Obligation[],start:Date,end:Date,now:Date){
 const byProduct=new Map<string,{code:string;name:string;contracted:number;count:number;renewals:number;renewalContracted:number;gross:number;reversed:number;net:number;outstanding:number;overdue:number}>();
 function productRow(snapshot:unknown){
 const obj=snapshot&&typeof snapshot==='object'&&!Array.isArray(snapshot)?snapshot as Record<string,unknown>:null;
 const code=typeof obj?.productCode==='string'?obj.productCode:'UNCLASSIFIED';
 const name=typeof obj?.productName==='string'?obj.productName:'Produto não identificado';
 const row=byProduct.get(code)??{code,name,contracted:0,count:0,renewals:0,renewalContracted:0,gross:0,reversed:0,net:0,outstanding:0,overdue:0};
 byProduct.set(code,row);return row;
 }
 for(const sale of productSales){const row=productRow(sale.snapshot);row.contracted+=sale.totalCents;row.count++;if(sale.proposal.renewalOfId){row.renewals++;row.renewalContracted+=sale.totalCents;}}
 const inPeriod=(date:Date)=>date>=start&&date<end&&date<=now;
 for(const receipt of productReceipts){const row=productRow(receipt.receivable.contract.snapshot);if(inPeriod(receipt.paidAt))row.gross+=receipt.amountCents;if(receipt.reversal&&inPeriod(receipt.reversal.reversedAt))row.reversed+=receipt.amountCents;row.net=row.gross-row.reversed;}
 for(const o of obligations){const row=productRow(o.contract.snapshot);const balance=o.amountCents-o.receipts.reduce((sum,r)=>sum+r.amountCents,0);row.outstanding+=balance;if(o.dueAt<now)row.overdue+=balance;}

 return Array.from(byProduct.values()).sort((a,b)=>b.contracted-a.contracted||a.code.localeCompare(b.code));
}
