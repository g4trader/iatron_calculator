import Link from 'next/link';
import {redirect,notFound} from 'next/navigation';
import Shell from '@/components/mentory/Shell';
import {pageIdentity} from '@/lib/mentory/server';
import {prisma} from '@/lib/prisma';
export const dynamic='force-dynamic';
export default async function StudentProfile({params}:{params:Promise<{id:string}>}){
 const actor=await pageIdentity();
 if(!actor.admin) redirect('/mentory/aprender?access=denied');
 const {id}=await params;
 const user=await prisma.user.findUnique({where:{id},select:{id:true,name:true,email:true,createdAt:true,mentoryRoles:{select:{role:true}},mentoryEnrollments:{select:{status:true,subscription:{select:{status:true,startedAt:true,expiresAt:true}}}},mentoryFormSubmissions:{where:{version:{formKey:'onboarding'}},orderBy:{createdAt:'desc'},select:{submittedAt:true,updatedAt:true,version:{select:{version:true}}},take:20},_count:{select:{licenses:true}}}});
 if(!user)notFound();
 const date=(d:Date|null)=>d?d.toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'}):'—';
 return <Shell editor={actor.editor} admin={actor.admin} name={actor.name} email={actor.email}><div className="page-heading"><Link href="/mentory/admin/usuarios">Voltar para usuários</Link><h1>{user.name||'Usuário'}</h1><p>{user.email}</p></div><section className="panel"><h2>Cadastro</h2><p>Conta criada em {date(user.createdAt)}</p><p>{user.mentoryRoles.map(r=>r.role).join(' · ')||'Conta Pediatron'}</p><p>{user._count.licenses} licenças registradas</p><Link className="btn btn-outline" href={'/mentory/admin/acessos?user='+encodeURIComponent(id)}>Gerenciar acessos</Link></section><section className="panel"><h2>Matrículas e vigências</h2>{user.mentoryEnrollments.length?user.mentoryEnrollments.map((e,i)=><div key={i}><p>{e.status} · {e.subscription.status}</p><p>{date(e.subscription.startedAt)} até {date(e.subscription.expiresAt)}</p></div>):<p>Sem matrícula registrada.</p>}</section><section className="panel"><h2>Onboarding</h2>{user.mentoryFormSubmissions.length?user.mentoryFormSubmissions.map((s,i)=><div key={i}><strong>Versão {s.version.version} · {s.submittedAt?'Concluído':'Rascunho'}</strong><p>Última atualização: {date(s.updatedAt)}</p></div>):<p>Nenhum preenchimento registrado.</p>}<p>Respostas individuais serão disponibilizadas após a homologação das permissões específicas.</p></section></Shell>;
}
