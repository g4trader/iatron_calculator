import type {Answer,Question} from './form-engine';
export function applicationPrefill(answers:unknown,source:readonly Question[],target:readonly Question[]):Record<string,Answer>{
 const out:Record<string,Answer>={};
 if(!answers||typeof answers!=='object'||Array.isArray(answers))return out;
 const values=answers as Record<string,unknown>;
 for(const id of ['name','whatsapp','city','crm','graduation','occupation','shifts','workplace','hours']){
  const from=source.find(q=>q.id===id),to=target.find(q=>q.id===id),v=values[id];
  if(!from||!to||from.sensitive||to.sensitive||typeof v!=='string'||!v.trim())continue;
  if(from.kind==='text'&&to.kind==='text'&&['name','whatsapp','city','crm'].includes(id)&&v.length<=200){out[id]=v;continue;}
  if(from.kind!=='single'||!from.options?.includes(v))continue;
  const mapped=id==='shifts'&&v==='Nenhum'?'Nenhum no momento':v;
  if(!to.options?.includes(mapped))continue;
  if(to.kind==='single')out[id]=mapped;
  else if(id==='workplace'&&to.kind==='multiple')out[id]=[mapped];
 }
 return out;
}
