import Shell from '@/components/mentory/Shell';
import {pageIdentity,identity} from '@/lib/mentory/server';
import {prisma} from '@/lib/prisma';
import {redirect} from 'next/navigation';
export const dynamic='force-dynamic';
const categories=['Conta e acesso','Aulas e materiais','Ferramentas clínicas','Assinatura e pagamento','Comunidade','Problema técnico','Dúvida educacional'];
const faq=[['Como altero minha senha?','Acesse Minha conta e escolha Segurança e senha.'],['Onde encontro minhas aulas?','Acesse Meus módulos no menu da mentoria.'],['Onde consulto minha assinatura?','Abra Minha conta e escolha Minha assinatura.'],['Onde encontro as ferramentas clínicas?','Consulte o menu Ferramentas. A disponibilidade depende das suas licenças.'],['Como solicito ajuda?','Abra um chamado nesta página. Não envie informações que identifiquem pacientes.']];
async function createTicket(form:FormData){
 'use server';
 const actor=await identity();
 const category=String(form.get('category')??'');
 const subject=String(form.get('subject')??'').trim();
 const description=String(form.get('description')??'').trim();
 if(!categories.includes(category)||subject.length<5||subject.length>150||description.length<10||description.length>4000)redirect('/mentory/ajuda?error=invalid');
 const recent=await prisma.supportTicket.count({where:{userId:actor.id,source:'mentory',createdAt:{gte:new Date(Date.now()-3600000)}}});
 if(recent>=5)redirect('/mentory/ajuda?error=limit');
 await prisma.supportTicket.create({data:{userId:actor.id,source:'mentory',category,subject,description}});
 redirect('/mentory/ajuda?sent=1');
}
export default async function Help({searchParams}:{searchParams:Promise<{q?:string;sent?:string;error?:string;category?:string}>}){
 const actor=await pageIdentity();
 const p=await searchParams;const q=(p.q??'').slice(0,100).toLocaleLowerCase('pt-BR');
 const tickets=await prisma.supportTicket.findMany({where:{userId:actor.id,source:'mentory'},orderBy:{createdAt:'desc'},take:50,select:{id:true,subject:true,status:true,createdAt:true}});
 return <Shell editor={actor.editor} admin={actor.admin} name={actor.name} email={actor.email}><div className="page-heading"><span className="eyebrow">RELACIONAMENTO</span><h1>Central de ajuda</h1><p>Encontre respostas e acompanhe suas solicitações.</p></div><section className="panel"><h2>Perguntas frequentes</h2><form className="row-actions"><input name="q" aria-label="Buscar dúvidas" defaultValue={q} placeholder="Buscar dúvidas"/><button className="btn btn-outline">Buscar</button></form>{faq.filter(x=>x.join(' ').toLocaleLowerCase('pt-BR').includes(q)).map(([title,answer])=><details key={title}><summary>{title}</summary><p>{answer}</p></details>)}</section><section className="panel" id="abrir-chamado"><h2>Abrir chamado</h2><p>Não envie dados identificáveis de pacientes. Este canal não atende emergências clínicas.</p>{p.sent&&<p role="status">Chamado registrado.</p>}{p.error&&<p role="alert">{p.error==='limit'?'Limite temporário atingido. Tente novamente mais tarde.':'Confira os campos do chamado.'}</p>}<form action={createTicket} style={{display:'grid',gap:12}}><label>Categoria<select name="category" required defaultValue={p.category==="commercial"?"Assinatura e pagamento":categories[0]}>{categories.map(c=><option key={c}>{c}</option>)}</select></label><label>Assunto<input name="subject" required minLength={5} maxLength={150}/></label><label>Descrição<textarea name="description" required minLength={10} maxLength={4000} rows={5}/></label><button className="btn btn-primary">Enviar chamado</button></form></section><section className="panel"><h2>Meus chamados</h2>{tickets.length?tickets.map(t=><div key={t.id}><a className="btn btn-outline" href={'/mentory/ajuda/'+encodeURIComponent(t.id)}>{t.subject} — Ver conversa</a><p>Protocolo: {t.id} · {t.status} · {t.createdAt.toLocaleDateString('pt-BR')}</p></div>):<p>Nenhum chamado registrado.</p>}</section></Shell>;
}
