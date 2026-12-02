const transitions:Record<string,readonly string[]>={DRAFT:['SENT','CANCELLED'],SENT:['ACCEPTED','REJECTED','CANCELLED'],ACCEPTED:[],REJECTED:[],CANCELLED:[]};
export function canTransitionProposal(from:string,to:string,validUntil:Date,now:Date){
 return Object.prototype.hasOwnProperty.call(transitions,from)&&transitions[from].includes(to)&&(to==='CANCELLED'||to==='REJECTED'||validUntil>now);
}
