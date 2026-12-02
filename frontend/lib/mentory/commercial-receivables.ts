export function buildReceivables(snapshot:unknown,totalCents:number,dueDates:readonly string[]){
 if(!snapshot||typeof snapshot!=='object'||Array.isArray(snapshot)||!Number.isSafeInteger(totalCents)||totalCents<=0)return null;
 const s=snapshot as Record<string,unknown>;
 if(s.totalCents!==totalCents||typeof s.entryCents!=='number'||!Number.isSafeInteger(s.entryCents)||s.entryCents<0||!Array.isArray(s.payments)||s.payments.length>120)return null;
 const amounts:{sequence:number;amountCents:number}[]=[];
 if(s.entryCents>0)amounts.push({sequence:0,amountCents:s.entryCents});
 for(let i=0;i<s.payments.length;i++){const p=s.payments[i];if(!p||p.number!==i+1||!Number.isSafeInteger(p.amountCents)||p.amountCents<=0)return null;amounts.push({sequence:i+1,amountCents:p.amountCents});}
 if(amounts.length!==dueDates.length||amounts.reduce((sum,p)=>sum+p.amountCents,0)!==totalCents)return null;
 const result=[];
 for(let i=0;i<amounts.length;i++){const raw=dueDates[i];if(!/^\d{4}-\d{2}-\d{2}$/.test(raw)||i>0&&raw<dueDates[i-1])return null;const day=new Date(raw+'T00:00:00Z');if(!Number.isFinite(day.getTime())||day.toISOString().slice(0,10)!==raw)return null;result.push({...amounts[i],dueAt:new Date(raw+'T23:59:59-03:00')});}
 return result;
}
