import Link from '@/components/mentory/NavigationLink';
import { notFound } from 'next/navigation';
import Shell from '@/components/mentory/Shell';
import { ProfileForm, PasswordForm, PreferencesForm } from '@/components/mentory/AccountForms';
import { pageIdentity, subscriptionFor } from '@/lib/mentory/server';
import { prisma } from '@/lib/prisma';
import { mentoryPortalAccess } from '@/lib/mentory/portal-access';
import { activeAccess, money, renewalQuote } from '@/lib/mentory/domain';
export const dynamic='force-dynamic';
const sections=[['perfil','Dados pessoais'],['seguranca','Segurança'],['preferencias','Preferências'],['assinatura','Assinatura']];
const date=(d:Date)=>new Intl.DateTimeFormat('pt-BR',{dateStyle:'long',timeStyle:'short',timeZone:'America/Sao_Paulo'}).format(d);
export default async function Account({params,searchParams}:{params:Promise<{section?:string[]}>;searchParams:Promise<{context?:string}>}){
 const actor=await pageIdentity();const adminContext=actor.editor&&(await searchParams).context==='admin';const suffix=adminContext?'?context=admin':'';const section=(await params).section?.join('/')||'';
 if(section&&!['perfil','seguranca','preferencias','assinatura','pagamentos'].includes(section))notFound();
 const [profile,security,subscription]=await Promise.all([
  section==='perfil'?prisma.user.findUniqueOrThrow({where:{id:actor.id},select:{name:true,email:true,updatedAt:true}}):null,
  section==='seguranca'?prisma.user.findUniqueOrThrow({where:{id:actor.id},select:{passwordCredential:{select:{id:true}},accounts:{select:{provider:true}}}}):null,
  section==='assinatura'?subscriptionFor(actor.id):null
 ]);
 const user=profile||actor;
 const access=section==='assinatura'?await mentoryPortalAccess(actor.id):null;
 const trial=subscription?.renewalTermsVersion.startsWith('manual-trial')??false;
 const courtesy=subscription?.renewalTermsVersion.startsWith('manual-courtesy')??false;
 const free=trial||courtesy;
 const legacyStatus=subscription?(activeAccess(subscription)?'Ativa':subscription.status==='ACTIVE'?(subscription.expiresAt<=new Date()?'Expirada':'Aguardando início'):({PENDING:'Pendente',EXPIRED:'Expirada',CANCELED:'Cancelada'} as Record<string,string>)[subscription.status]||subscription.status):'Nenhuma assinatura cadastrada';
 const status=access?({active:"Ativo",expired:"Expirado",scheduled:"Aguardando início",pending:"Pendente",inactive:"Inativo",new:"Não contratado"})[access.kind]:legacyStatus;
 const titles:Record<string,string>={perfil:'Dados pessoais',seguranca:'Segurança e senha',preferencias:'Preferências',assinatura:'Minha assinatura',pagamentos:'Pagamentos'};
 return <Shell editor={actor.editor} admin={actor.admin} accountAdmin={adminContext} name={user.name} email={user.email}><Link className="account-back" href={section?'/mentory/conta'+suffix:adminContext?'/mentory/admin':'/mentory/aprender'}>← {section?'Minha conta':adminContext?'Voltar à administração':'Voltar aos estudos'}</Link><header className="page-heading"><span className="eyebrow">MINHA CONTA</span><h1>{titles[section]||'Minha conta'}</h1><p>Seus dados e seu acesso à Ped Expert Mentory.</p></header><div className={`account-layout ${section?'account-child':''}`}><nav className="account-nav" aria-label="Configurações da conta">{sections.map(([path,label])=><Link href={`/mentory/conta/${path}${suffix}`} key={path} aria-current={section===path?'page':undefined}>{label}</Link>)}</nav><section className="panel account-content">
 {!section&&<><h2>{user.name||'Sua conta'}</h2><dl className="account-summary"><dt>Email</dt><dd>{user.email||'Não informado'}</dd></dl><p>Gerencie seus dados, sua segurança e as condições do seu acesso.</p></>}
 {section==='perfil'&&profile&&<ProfileForm name={profile.name} email={profile.email} version={profile.updatedAt.toISOString()}/>}
 {section==='seguranca'&&security&&(security.passwordCredential?<PasswordForm/>:<><h2>Acesso por provedor externo</h2><p>Sua conta não possui senha local. Gerencie sua credencial com o provedor utilizado no login.</p>{security.accounts.some(a=>a.provider==='google')&&<a className="btn btn-outline" href="https://myaccount.google.com/security" rel="noreferrer">Segurança da conta Google</a>}{security.accounts.some(a=>a.provider==='facebook')&&<a className="btn btn-outline" href="https://accountscenter.facebook.com/password_and_security" rel="noreferrer">Segurança da conta Facebook</a>}</>)}
 {section==='preferencias'&&<PreferencesForm/>}
 {section==='assinatura'&&<><h2>Seu acesso à Mentoria</h2><span className="status">{status}</span>{access&&"date" in access&&<p>{access.kind==="scheduled"?"Início previsto":access.kind==="active"?"Acesso até":"Vencimento"} · {date(access.date)}</p>}{subscription?<><h3>{free?"Registro de concessão":"Registro de contratação"}</h3><p>Status do registro: {legacyStatus}</p><div className="subscription-grid"><div><span>{free?"Modalidade":"Valor contratado"}</span><strong>{free?(courtesy?"Cortesia — sem cobrança":"Experimental — sem cobrança"):money(subscription.priceCents)}</strong></div><div><span>Vigência contratual</span><strong>{trial?"Período de experiência":courtesy?"Período de cortesia":"6 meses"}</strong></div><div><span>Início · horário de Brasília</span><strong>{date(subscription.startedAt)}</strong></div><div><span>Acesso até · horário de Brasília</span><strong>{date(subscription.expiresAt)}</strong></div>{!free&&<div><span>Preço individual de renovação</span><strong>{money(renewalQuote(subscription).priceCents)}</strong></div>}<div><span>Versão dos termos</span><strong>{subscription.renewalTermsVersion}</strong></div></div>{!free&&<p>O preço de renovação acima é o valor individual registrado no seu contrato. A garantia de preço segue os termos dessa contratação; não significa cobrança automática.</p>}{free&&<p>Acesso concedido sem cobrança. As condições de uma eventual contratação são apresentadas pela equipe comercial.</p>}{!free&&subscription.priceCents===0&&<p>Contrato sem valor de cobrança registrado. Consulte as condições concedidas à sua conta.</p>}</>:<p>{access?.kind==="new"?"Não há contrato registrado para esta conta. Nenhuma compra ou pagamento é presumido.":"Consulte a equipe comercial para os detalhes da contratação."}</p>}<div className="notice">A contratação e a renovação são realizadas com a equipe comercial. Não há cobrança automática.</div>{access&&access.kind!=="new"&&access.kind!=="active"&&<Link className="btn btn-primary" href="/minha-pediatron#contratar-mentoria">{access.kind==="expired"?(access.trial?"Contratar acesso à Mentoria":"Renovar acesso à Mentoria"):"Consultar meu acesso"}</Link>}<p><Link href="/mentory/termos">Termos da plataforma</Link> · <Link href="/mentory/privacidade">Privacidade</Link></p></>}
 {section==='pagamentos'&&<><h2>Histórico indisponível</h2><p>O provedor de pagamentos da Ped Expert Mentory ainda não foi integrado. Não há histórico ou comprovantes disponíveis nesta área.</p></>}
 </section></div></Shell>;
}
