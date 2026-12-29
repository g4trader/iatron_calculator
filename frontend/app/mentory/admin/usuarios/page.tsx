import {operationalAccessSummary,legacyMentoryHolder,commercialHolder} from '@/lib/mentory/operational-access';
import {upcomingCommercialRenewals} from '@/lib/mentory/commercial-finance-summary';
import Link from 'next/link';
import {redirect} from 'next/navigation';
import {Users as UsersIcon,ShieldCheck,GraduationCap,UserRound} from 'lucide-react';
import CreateUserButton from './CreateUserButton';
import { userProfileHref } from '@/lib/mentory/admin-user-navigation';
import { accessProductLabels, accessStatusOptions, accessModeOptions, parseAccessFilters, userAccessFilter } from '@/lib/mentory/admin-user-access-filter';
import Shell from '@/components/mentory/Shell';
import {pageIdentity} from '@/lib/mentory/server';
import {prisma} from '@/lib/prisma';
import {STAFF_ROLES,staffRoles,profileLabels,isStaffSuspended} from '@/lib/mentory/admin-user-input';
import {portalMentoryState} from '@/lib/mentory/portal-access-state';
import type {Prisma} from '@prisma/client';
export const dynamic='force-dynamic';
const filters=[{key:'all',label:'Todos os usuários',icon:UsersIcon},{key:'team',label:'Equipe administrativa',icon:ShieldCheck},{key:'students',label:'Alunos',icon:GraduationCap},{key:'accounts',label:'Contas sem matrícula',icon:UserRound}] as const;
const date=(d:Date)=>d.toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'});
export default async function Users({searchParams}:{searchParams:Promise<{q?:string;page?:string;view?:string;access?:string;product?:string;status?:string;mode?:string;scope?:string;message?:string;error?:string}>}){
 const actor=await pageIdentity();if(!actor.admin)redirect('/mentory/admin/alunos');
 const params=await searchParams;const accessFilters=parseAccessFilters(params);const scope=["expiring","financial-expiring","active-students"].includes(params.scope||"")?params.scope!:"";const accessFiltered=Object.values(accessFilters).some(Boolean)||!!scope;const filterNow=new Date();const scopeWhere:Prisma.UserWhereInput=scope==="expiring"?{id:{in:(await operationalAccessSummary(filterNow)).expiringIds}}:scope==="financial-expiring"?{commercialSubscriptions:{some:upcomingCommercialRenewals(filterNow)}}:scope==="active-students"?{OR:[legacyMentoryHolder(filterNow),commercialHolder("MENTORY",filterNow)]}:{};const accessWhere:Prisma.UserWhereInput={AND:[userAccessFilter(accessFilters,filterNow),scopeWhere]};const q=(params.q||'').trim().slice(0,200);const page=Math.max(1,Math.min(100000,parseInt(params.page||'1',10)||1));const view=filters.find(f=>f.key===params.view)?.key??'all';
 const search:Prisma.UserWhereInput=q?{OR:[{name:{contains:q,mode:'insensitive'}},{email:{contains:q,mode:'insensitive'}}]}:{};
 const changes=await prisma.mentoryAuditLog.findMany({where:{action:'user.staff.permissions_updated'},distinct:['entityId'],orderBy:[{timestamp:'desc'},{id:'desc'}],select:{entityId:true,metadata:true}});
 const restored=new Map(changes.flatMap(e=>{const m=e.metadata as {roles?:string[];previousRoles?:string[]}|null;return m&&Array.isArray(m.roles)&&!m.roles.length&&Array.isArray(m.previousRoles)?[[e.entityId,staffRoles(m.previousRoles)] as const]:[];}));
 const staff:Prisma.UserWhereInput={OR:[{mentoryRoles:{some:{role:{in:[...STAFF_ROLES]}}}},{id:{in:Array.from(restored.keys())}}]};
 const student:Prisma.UserWhereInput={OR:[{mentoryRoles:{some:{role:'mentory_student'}}},{mentoryEnrollments:{some:{}}},{commercialSubscriptions:{some:{contract:{status:'FORMALIZED'},grants:{some:{serviceCode:'MENTORY'}}}}}]};
 const whereByView:Record<typeof view,Prisma.UserWhereInput>={all:{},team:staff,students:student,accounts:{NOT:{OR:[staff,student]}}};
 const where:Prisma.UserWhereInput={AND:[search,accessWhere,whereByView[view]]};
 const [users,counts]=await Promise.all([
  prisma.user.findMany({where,orderBy:[{createdAt:'desc'},{id:'asc'}],skip:(page-1)*25,take:25,select:{id:true,name:true,email:true,emailVerified:true,mentoryRoles:{select:{role:true}},_count:{select:{mentoryEnrollments:true,licenses:true,commercialSubscriptions:true}},folhaPcrBenefitUntil:true,mentorySubscriptions:{select:{status:true,startedAt:true,expiresAt:true,renewalTermsVersion:true,enrollment:{select:{status:true}}}},commercialSubscriptions:{where:{grants:{some:{serviceCode:'MENTORY'}}},select:{startsAt:true,revokedAt:true,contract:{select:{status:true}},grants:{where:{serviceCode:'MENTORY'},select:{startsAt:true,endsAt:true,revokedAt:true}}}},funnelEvents:{where:{step:'account_created',source:{in:['mentory_registration','mentory_admin_registration']}},take:1,select:{id:true}},userSessions:{orderBy:{lastSeenAt:'desc'},take:1,select:{lastSeenAt:true}}}}),
  Promise.all(filters.map(f=>prisma.user.count({where:{AND:[search,accessWhere,whereByView[f.key]]}})))
 ]);
 const total=counts[filters.findIndex(f=>f.key===view)];
 const directoryPath='/mentory/admin/usuarios';
 // Use document navigation for filters: this authenticated, dynamic list must never reuse a stale client-router result.
 const href=(v:string,p=1,query=q)=>directoryPath+'?'+new URLSearchParams({view:v,q:query,page:String(p),...accessFilters,scope});
 const now=new Date();
 const items=users.map(u=>{
  const roles=staffRoles(u.mentoryRoles.map(r=>r.role));
  const restorable=restored.get(u.id)??[];
  const suspended=isStaffSuspended(roles,restorable);
  const isStudent=u.mentoryRoles.some(r=>r.role==='mentory_student')||u._count.mentoryEnrollments>0||u.commercialSubscriptions.some(s=>s.contract.status==='FORMALIZED');
  const access=isStudent?portalMentoryState(u.mentoryRoles.some(r=>r.role==='mentory_student'),u.mentorySubscriptions,u.commercialSubscriptions.flatMap(s=>s.grants.map(g=>({...g,subscription:{startsAt:s.startsAt,revokedAt:s.revokedAt,contract:s.contract}}))),now):null;
  const studentStatus=access?.kind==='active'?'Matrícula ativa':access?.kind==='expired'?'Licença vencida':access?.kind==='scheduled'?'Matrícula programada':access?.kind==='pending'?'Matrícula pendente':isStudent?'Sem acesso vigente':u.funnelEvents.length&&!roles.length&&!suspended?'Aguardando matrícula':null;
  return {u,roles,suspended,isStudent,studentStatus,active:access?.kind==='active'};
 });
 return <Shell editor={actor.editor} admin={actor.admin} name={actor.name} email={actor.email}>
  <div className="user-list-heading"><div className="page-heading"><span className="eyebrow">ADMINISTRAÇÃO</span><h1>Gestão de usuários</h1><p>Gerencie contas, equipe, matrículas e licenças em um único lugar.</p></div><CreateUserButton/></div>
  <nav className="user-filter-grid" aria-label="Filtrar por tipo de usuário">{filters.map(({key,label,icon:Icon},i)=><a key={key} href={href(key)} aria-current={key===view?'page':undefined} className={'user-filter-card'+(key===view?' active':'')}><Icon size={23}/><span>{label}<strong>{counts[i]}</strong></span></a>)}</nav>
  {params.message&&<p role="status" className="user-access-feedback success">{params.message}</p>}{params.error&&<p role="alert" className="user-access-feedback error">{params.error}</p>}
  <form className="user-directory-filters" action={directoryPath} method="get">
    <input type="hidden" name="view" value={view}/><input type="hidden" name="scope" value={scope}/>{scope&&<p className="notice">{scope==="expiring"?"Mentoria: usuários ativos cujo acesso contínuo termina nos próximos 30 dias.":scope==="financial-expiring"?"Contratos comerciais a vencer nos próximos 30 dias, sem assinatura sucessora. A lista agrupa contratos por usuário.":"Alunos com acesso à Mentoria vigente."}</p>}
    <div className="user-search-toolbar"><input name="q" aria-label="Buscar por nome ou e-mail" defaultValue={q} placeholder="Buscar por nome ou e-mail"/><button className="btn btn-outline">Buscar</button>{(q||accessFiltered)&&<a href={directoryPath+'?view='+view} className="btn btn-outline">Limpar filtros</a>}</div>
    <details className="user-access-filter-panel" open={accessFiltered}>
      <summary>Filtrar acessos e licenças{accessFiltered?' · filtros ativos':''}</summary>
      <div className="user-access-filter-grid">
        <label>Produto<select name="product" defaultValue={accessFilters.product}><option value="">Todos os produtos</option>{Object.entries(accessProductLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
        <label>Situação<select name="status" defaultValue={accessFilters.status}><option value="">Todas as situações</option>{Object.entries(accessStatusOptions).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
        <label>Modalidade<select name="mode" defaultValue={accessFilters.mode}><option value="">Todas as modalidades</option>{Object.entries(accessModeOptions).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
        <label className="user-access-confirm"><input type="checkbox" name="access" value="1" defaultChecked={accessFilters.access==='1'}/>Somente contas com acessos registrados</label>
        <button className="btn btn-outline">Aplicar filtros</button>
      </div>
    </details>
  </form>
  <div className="user-directory-secondary"><Link className="btn btn-outline" href="/mentory/admin/acessos/revisores">Permissões de revisão clínica</Link></div>
  <div className="access-user-list">{items.length?items.map(({u,roles,suspended,isStudent,studentStatus,active})=><section className="panel user-directory-card" key={u.id}>
   <div className="user-directory-identity"><span className="student-avatar"><UserRound size={22}/></span><div><strong>{u.name||'Usuário'}</strong><p>{u.email||'Sem e-mail'}</p><div className="user-role-badges">{roles.map(r=><span key={r} className="user-role-badge">{profileLabels[r]}</span>)}{isStudent&&<span className="user-role-badge">Aluno</span>}{!roles.length&&!isStudent&&<span className="user-role-badge">{suspended?'Equipe administrativa':'Conta Pediatron'}</span>}</div></div></div>
   <div className="user-directory-status">{(roles.length>0||suspended)&&<span className={'student-status '+(suspended?'canceled':u.emailVerified?'active':'pending')}>{suspended?'Acesso administrativo suspenso':u.emailVerified?'Equipe ativa':'Convite pendente'}</span>}{studentStatus&&<span className={'student-status '+(active?'active':studentStatus==='Licença vencida'?'canceled':'pending')}>{studentStatus}</span>}<small>{u._count.licenses+u._count.commercialSubscriptions+u._count.mentoryEnrollments+(u.folhaPcrBenefitUntil?1:0)} registro(s) de acesso</small><small>{u.emailVerified?'E-mail verificado':'E-mail pendente de confirmação'}</small><small>Último acesso: {u.userSessions[0]?date(u.userSessions[0].lastSeenAt):'Ainda não registrado'}</small></div>
   <div className="user-directory-actions"><div className="row-actions"><Link className="btn btn-primary" href={userProfileHref(u.id,isStudent?'visao-geral':'cadastro')}>Abrir cadastro</Link><Link className="btn btn-outline" href={userProfileHref(u.id,'acessos')}>Acessos e licenças</Link>{(roles.length>0||suspended)&&<Link className="btn btn-outline" href={userProfileHref(u.id,'permissoes')}>Permissões</Link>}</div></div>
  </section>):<div className="panel students-empty"><UsersIcon size={32}/><h2>Nenhum usuário encontrado</h2><p>Altere a busca ou selecione outro perfil.</p></div>}</div>
  <div className="row-actions">{page>1&&<a className="btn btn-outline" href={href(view,page-1)}>Anterior</a>}<span>Página {page} · {total} resultados</span>{page*25<total&&<a className="btn btn-outline" href={href(view,page+1)}>Próxima</a>}</div>
 </Shell>;
}

