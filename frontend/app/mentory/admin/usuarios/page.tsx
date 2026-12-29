import Link from 'next/link';
import {redirect} from 'next/navigation';
import {Users as UsersIcon,ShieldCheck,GraduationCap,UserRound} from 'lucide-react';
import CreateUserButton from './CreateUserButton';
import StaffPermissions from './StaffPermissions';
import Shell from '@/components/mentory/Shell';
import {pageIdentity} from '@/lib/mentory/server';
import {prisma} from '@/lib/prisma';
import {STAFF_ROLES,staffRoles,profileLabels,isStaffSuspended} from '@/lib/mentory/admin-user-input';
import {portalMentoryState} from '@/lib/mentory/portal-access-state';
import type {Prisma} from '@prisma/client';
export const dynamic='force-dynamic';
const filters=[{key:'all',label:'Todos os usuários',icon:UsersIcon},{key:'team',label:'Equipe administrativa',icon:ShieldCheck},{key:'students',label:'Alunos',icon:GraduationCap},{key:'accounts',label:'Contas sem matrícula',icon:UserRound}] as const;
const date=(d:Date)=>d.toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'});
export default async function Users({searchParams}:{searchParams:Promise<{q?:string;page?:string;view?:string}>}){
 const actor=await pageIdentity();if(!actor.admin)redirect('/mentory/admin/alunos');
 const params=await searchParams;const q=(params.q||'').trim().slice(0,200);const page=Math.max(1,Math.min(100000,parseInt(params.page||'1',10)||1));const view=filters.find(f=>f.key===params.view)?.key??'all';
 const search:Prisma.UserWhereInput=q?{OR:[{name:{contains:q,mode:'insensitive'}},{email:{contains:q,mode:'insensitive'}}]}:{};
 const changes=await prisma.mentoryAuditLog.findMany({where:{action:'user.staff.permissions_updated'},distinct:['entityId'],orderBy:[{timestamp:'desc'},{id:'desc'}],select:{entityId:true,metadata:true}});
 const restored=new Map(changes.flatMap(e=>{const m=e.metadata as {roles?:string[];previousRoles?:string[]}|null;return m&&Array.isArray(m.roles)&&!m.roles.length&&Array.isArray(m.previousRoles)?[[e.entityId,staffRoles(m.previousRoles)] as const]:[];}));
 const staff:Prisma.UserWhereInput={OR:[{mentoryRoles:{some:{role:{in:[...STAFF_ROLES]}}}},{id:{in:Array.from(restored.keys())}}]};
 const student:Prisma.UserWhereInput={OR:[{mentoryRoles:{some:{role:'mentory_student'}}},{mentoryEnrollments:{some:{}}},{commercialSubscriptions:{some:{contract:{status:'FORMALIZED'},grants:{some:{serviceCode:'MENTORY'}}}}}]};
 const whereByView:Record<typeof view,Prisma.UserWhereInput>={all:{},team:staff,students:student,accounts:{NOT:{OR:[staff,student]}}};
 const where:Prisma.UserWhereInput={AND:[search,whereByView[view]]};
 const [users,counts]=await Promise.all([
  prisma.user.findMany({where,orderBy:[{createdAt:'desc'},{id:'asc'}],skip:(page-1)*25,take:25,select:{id:true,name:true,email:true,emailVerified:true,mentoryRoles:{select:{role:true}},_count:{select:{mentoryEnrollments:true}},mentorySubscriptions:{select:{status:true,startedAt:true,expiresAt:true,renewalTermsVersion:true,enrollment:{select:{status:true}}}},commercialSubscriptions:{where:{grants:{some:{serviceCode:'MENTORY'}}},select:{startsAt:true,revokedAt:true,contract:{select:{status:true}},grants:{where:{serviceCode:'MENTORY'},select:{startsAt:true,endsAt:true,revokedAt:true}}}},funnelEvents:{where:{step:'account_created',source:{in:['mentory_registration','mentory_admin_registration']}},take:1,select:{id:true}},userSessions:{orderBy:{lastSeenAt:'desc'},take:1,select:{lastSeenAt:true}}}}),
  Promise.all(filters.map(f=>prisma.user.count({where:{AND:[search,whereByView[f.key]]}})))
 ]);
 const total=counts[filters.findIndex(f=>f.key===view)];
 const directoryPath='/mentory/admin/usuarios';
 // Use document navigation for filters: this authenticated, dynamic list must never reuse a stale client-router result.
 const href=(v:string,p=1,query=q)=>directoryPath+'?'+new URLSearchParams({view:v,q:query,page:String(p)});
 const now=new Date();
 const items=users.map(u=>{
  const roles=staffRoles(u.mentoryRoles.map(r=>r.role));
  const restorable=restored.get(u.id)??[];
  const suspended=isStaffSuspended(roles,restorable);
  const isStudent=u.mentoryRoles.some(r=>r.role==='mentory_student')||u._count.mentoryEnrollments>0||u.commercialSubscriptions.some(s=>s.contract.status==='FORMALIZED');
  const access=isStudent?portalMentoryState(u.mentoryRoles.some(r=>r.role==='mentory_student'),u.mentorySubscriptions,u.commercialSubscriptions.flatMap(s=>s.grants.map(g=>({...g,subscription:{startsAt:s.startsAt,revokedAt:s.revokedAt,contract:s.contract}}))),now):null;
  const studentStatus=access?.kind==='active'?'Matrícula ativa':access?.kind==='expired'?'Licença vencida':access?.kind==='scheduled'?'Matrícula programada':access?.kind==='pending'?'Matrícula pendente':isStudent?'Sem acesso vigente':u.funnelEvents.length&&!roles.length&&!suspended?'Aguardando matrícula':null;
  return {u,roles,restorable,suspended,isStudent,studentStatus,active:access?.kind==='active'};
 });
 return <Shell editor={actor.editor} admin={actor.admin} name={actor.name} email={actor.email}>
  <div className="user-list-heading"><div className="page-heading"><span className="eyebrow">ADMINISTRAÇÃO</span><h1>Gestão de usuários</h1><p>Gerencie a equipe, contas Pediatron e matrículas.</p></div><CreateUserButton/></div>
  <nav className="user-filter-grid" aria-label="Filtrar por tipo de usuário">{filters.map(({key,label,icon:Icon},i)=><a key={key} href={href(key)} aria-current={key===view?'page':undefined} className={'user-filter-card'+(key===view?' active':'')}><Icon size={23}/><span>{label}<strong>{counts[i]}</strong></span></a>)}</nav>
  <form className="user-search-toolbar" action={directoryPath} method="get"><input type="hidden" name="view" value={view}/><input name="q" aria-label="Buscar por nome ou e-mail" defaultValue={q} placeholder="Buscar por nome ou e-mail"/><button className="btn btn-outline">Buscar</button>{q&&<a href={href(view,1,'')} className="btn btn-outline">Limpar</a>}<Link className="btn btn-outline" href="/mentory/admin/alunos">Gestão de matrículas</Link></form>
  <div className="access-user-list">{items.length?items.map(({u,roles,restorable,suspended,isStudent,studentStatus,active})=><section className="panel user-directory-card" key={u.id}>
   <div className="user-directory-identity"><span className="student-avatar"><UserRound size={22}/></span><div><strong>{u.name||'Usuário'}</strong><p>{u.email||'Sem e-mail'}</p><div className="user-role-badges">{roles.map(r=><span key={r} className="user-role-badge">{profileLabels[r]}</span>)}{isStudent&&<span className="user-role-badge">Aluno</span>}{!roles.length&&!isStudent&&<span className="user-role-badge">{suspended?'Equipe administrativa':'Conta Pediatron'}</span>}</div></div></div>
   <div className="user-directory-status">{(roles.length>0||suspended)&&<span className={'student-status '+(suspended?'canceled':u.emailVerified?'active':'pending')}>{suspended?'Acesso administrativo suspenso':u.emailVerified?'Equipe ativa':'Convite pendente'}</span>}{studentStatus&&<span className={'student-status '+(active?'active':'pending')}>{studentStatus}</span>}<small>{u.emailVerified?'E-mail verificado':'E-mail pendente de confirmação'}</small><small>Último acesso: {u.userSessions[0]?date(u.userSessions[0].lastSeenAt):'Ainda não registrado'}</small></div>
   <div className="user-directory-actions"><div className="row-actions"><Link className="btn btn-primary" href={'/mentory/admin/usuarios/'+encodeURIComponent(u.id)}>Ver cadastro</Link>{(isStudent||!roles.length&&!suspended)&&<Link className="btn btn-outline" href={'/mentory/admin/acessos?user='+encodeURIComponent(u.id)}>Matrícula e acessos</Link>}</div><StaffPermissions id={u.id} name={u.name||'Usuário'} email={u.email} roles={roles} self={u.id===actor.id} verified={!!u.emailVerified} restorable={suspended?restorable:[]}/></div>
  </section>):<div className="panel students-empty"><UsersIcon size={32}/><h2>Nenhum usuário encontrado</h2><p>Altere a busca ou selecione outro perfil.</p></div>}</div>
  <div className="row-actions">{page>1&&<a className="btn btn-outline" href={href(view,page-1)}>Anterior</a>}<span>Página {page} · {total} resultados</span>{page*25<total&&<a className="btn btn-outline" href={href(view,page+1)}>Próxima</a>}</div>
 </Shell>;
}
