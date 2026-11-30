import Shell from '@/components/mentory/Shell';
import OnboardingForm from '@/components/mentory/OnboardingForm';
import {redirect} from 'next/navigation';
import {MentoryError} from '@/lib/mentory/domain';
import {pageIdentity,premium} from '@/lib/mentory/server';
export const dynamic='force-dynamic';
export default async function OnboardingPage(){
 const actor=await pageIdentity();
 try { await premium(actor); } catch(e) { if(e instanceof MentoryError) redirect('/mentory/aprender?access=denied'); throw e; }
 return <Shell editor={actor.editor} admin={actor.admin} name={actor.name} email={actor.email}><div className="page-heading"><span className="eyebrow">PED EXPERT MENTORY</span><h1>Vamos conhecer você melhor.</h1><p>Suas respostas ajudam a personalizar os conteúdos e encontros da mentoria.</p></div><OnboardingForm/></Shell>;
}
