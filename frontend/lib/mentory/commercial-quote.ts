export type QuoteInput={amountCents:number;entryCents:number;minEntryCents:number;installments:number;maxInstallments:number;interestBps:number};
export function calculateCommercialQuote(input:QuoteInput){
 const {amountCents,entryCents,minEntryCents,installments,maxInstallments,interestBps}=input;
 if(!Object.values(input).every(Number.isSafeInteger)||amountCents<=0||amountCents>2147483647||minEntryCents<0||entryCents<minEntryCents||entryCents>amountCents||maxInstallments<1||maxInstallments>120||interestBps!==0)throw new Error('Condição comercial inválida');
 const balance=amountCents-entryCents;
 if(balance===0?installments!==0:installments<1||installments>maxInstallments||installments>balance)throw new Error('Parcelamento inválido');
 const base=installments?Math.floor(balance/installments):0;
 const remainder=installments?balance%installments:0;
 const payments=Array.from({length:installments},(_,i)=>({number:i+1,amountCents:base+(i<remainder?1:0)}));
 return {totalCents:amountCents,entryCents,balanceCents:balance,payments};
}
