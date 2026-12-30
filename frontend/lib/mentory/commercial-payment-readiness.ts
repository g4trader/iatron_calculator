// Activation is separate from contract formalization and from legacy/courtesy access.
// A paid commercial contract can grant access only when every amount due is received
// and reconciled. Reversed receipts never contribute to the available payment.
type Receipt = {amountCents:number; reconciliation:unknown|null; reversal:unknown|null};
type Obligation = {amountCents:number; status:string; receipts:readonly Receipt[]};
export function commercialPaymentReadiness(totalCents:number,obligations:readonly Obligation[]){
 let receivedCents=0,reconciledCents=0;
 let valid=Number.isSafeInteger(totalCents)&&totalCents>0&&obligations.length>0;
 let expectedCents=0;
 for(const obligation of obligations){
  if(obligation.status!=='OPEN'||!Number.isSafeInteger(obligation.amountCents)||obligation.amountCents<=0)valid=false;
  expectedCents+=obligation.amountCents;
  let received=0,reconciled=0;
  for(const receipt of obligation.receipts){
   if(receipt.reversal!==null)continue;
   if(!Number.isSafeInteger(receipt.amountCents)||receipt.amountCents<=0){valid=false;continue;}
   received+=receipt.amountCents;
   if(receipt.reconciliation!==null)reconciled+=receipt.amountCents;
  }
  if(received>obligation.amountCents)valid=false;
  receivedCents+=received;
  reconciledCents+=reconciled;
 }
 if(expectedCents!==totalCents||!Number.isSafeInteger(receivedCents)||!Number.isSafeInteger(reconciledCents))valid=false;
 const outstandingCents=Math.max(0,totalCents-receivedCents);
 const unreconciledCents=Math.max(0,receivedCents-reconciledCents);
 const status=!valid?'INVALID':outstandingCents>0?'AWAITING_PAYMENT':unreconciledCents>0?'AWAITING_RECONCILIATION':'READY';
 return {status,ready:status==='READY',outstandingCents,unreconciledCents,receivedCents,reconciledCents} as const;
}
