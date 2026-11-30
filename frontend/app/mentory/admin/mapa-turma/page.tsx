import Shell from '@/components/mentory/Shell';
import {pageIdentity} from '@/lib/mentory/server';
import {prisma} from '@/lib/prisma';
import {redirect} from 'next/navigation';
import draft from '@/lib/mentory/onboarding-v1.draft.json';
export const dynamic='force-dynamic';
export default async function CohortMap(){
 const actor=await pageIdentity();
 if(!actor.admin)redirect('/mentory/aprender?access=denied');
 const where={version:{formKey:'onboarding',version:1},submittedAt:{not:null},user:{mentoryEnrollments:{some:{status:'ACTIVE' as const,subscription:{status:'ACTIVE' as const,startedAt:{lte:new Date()},expiresAt:{gt:new Date()}}}}}};
 const rows=await prisma.mentoryFormSubmission.findMany({where,select:{answers:true}});
 const n=rows.length;
 const ids=['occupation','shifts','workplace','insecurity','barriers','format','hours','live','live_time'];
 return <Shell editor={actor.editor} admin={actor.admin} name={actor.name} email={actor.email}><div className="page-heading"><span className="eyebrow">INTELIGÊNCIA EDUCACIONAL</span><h1>Mapa da turma</h1><p>Mentorados com matrícula ativa e onboarding versão 1 concluído.</p></div><section className="panel"><h2>Participantes</h2><p>{n} formulários concluídos</p></section>{n<5?<section className="panel"><p>Os indicadores serão exibidos a partir de cinco participantes, para reduzir o risco de identificação individual.</p></section>:<div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,320px),1fr))',gap:16}}>{ids.map(id=>{const q=draft.questions.find(q=>q.id===id);if(!q||!('options' in q)||!q.options)return null;const counts=q.options.map(option=>({option,count:rows.filter(r=>{const v=(r.answers as Record<string,unknown>)[id];return v===option||Array.isArray(v)&&v.includes(option)}).length})).sort((a,b)=>b.count-a.count);return <section className="panel" key={id}><h2>{q.label}</h2><p>Percentual sobre {n} formulários concluídos. Seleções múltiplas podem superar 100%.</p>{counts.map(({option,count})=><div key={option} style={{margin:'12px 0'}}><p>{option} — {count>=5?Math.round(count/n*100)+'%':'Dados insuficientes'}</p>{count>=5&&<progress aria-label={option} value={count} max={n} style={{width:'100%'}}/>}</div>)}</section>})}</div>}</Shell>;
}
