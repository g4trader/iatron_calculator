import {applicationStatuses,canTransitionApplication,isApplicationStatus,type ApplicationStatus} from './application-status';

export type BoardCandidate={
 id:string;
 name:string;
 email:string;
 status:string;
 revision:number;
 createdAt:string;
 updatedAt:string;
 hasAccount:boolean;
 matchingAccount?:boolean;
};

export const unknownBoardStatus='UNKNOWN' as const;
export type BoardStatus=ApplicationStatus|typeof unknownBoardStatus;
export type BoardColumn={status:BoardStatus;cards:BoardCandidate[]};

export function boardStatus(status:string):BoardStatus {
 return isApplicationStatus(status)?status:unknownBoardStatus;
}
export function boardTransition(from:unknown,to:unknown):'move'|'enrollment'|'blocked' {
 if(to==='ENROLLED')return canTransitionApplication(from,to,true)?'enrollment':'blocked';
 return canTransitionApplication(from,to)?'move':'blocked';
}
export function groupBoardCandidates(cards:readonly BoardCandidate[]):BoardColumn[]{
 const columns:BoardColumn[]=applicationStatuses.map(status=>({status,cards:[]}));
 const unknown:BoardColumn={status:unknownBoardStatus,cards:[]};
 const byStatus=new Map<BoardStatus,BoardColumn>(columns.map(c=>[c.status,c] as const));
 for(const card of cards)(byStatus.get(boardStatus(card.status))??unknown).cards.push(card);
 if(unknown.cards.length)columns.push(unknown);
 return columns;
}
export function normalizeBoardSearch(value:string){
 return value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').trim();
}
export function filterBoardCandidates(cards:readonly BoardCandidate[],query:string):BoardCandidate[]{
 const words=normalizeBoardSearch(query).split(/\s+/).filter(Boolean);
 if(!words.length)return [...cards];
 return cards.filter(card=>{
  const haystack=normalizeBoardSearch(card.name+' '+card.email);
  return words.every(word=>haystack.includes(word));
 });
}
export function updateBoardCandidate(cards:readonly BoardCandidate[],id:string,update:{status:ApplicationStatus;revision:number;updatedAt:string}):BoardCandidate[]{
 return cards.map(c=>c.id===id&&update.revision>=c.revision?{...c,...update}:c).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)||b.id.localeCompare(a.id));
}
