import Shell from '@/components/mentory/Shell';
import OnboardingForm from '@/components/mentory/OnboardingForm';
import {pageIdentity} from '@/lib/mentory/server';
export const dynamic='force-dynamic';
export default async function OnboardingPage(){
 const actor=await pageIdentity();
 return <Shell editor={actor.editor} admin={actor.admin} name={actor.name} email={actor.email}><div className="page-heading"><span className="eyebrow">PED EXPERT MENTORY</span><h1>Vamos conhecer você melhor.</h1><p>Suas respostas ajudam a personalizar os conteúdos e encontros da mentoria.</p></div><OnboardingForm/></Shell>;
}
