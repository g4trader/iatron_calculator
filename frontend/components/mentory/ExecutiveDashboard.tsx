import Link from 'next/link';
import { Users, ClipboardList, CalendarClock, MessageCircle, BookOpen, FileVideo, ArrowRight, Plus, CheckCircle2, AlertCircle, GraduationCap } from 'lucide-react';
import { prisma } from '@/lib/prisma';
import type { Identity } from '@/lib/mentory/server';
import styles from './ExecutiveDashboard.module.css';

export default async function ExecutiveDashboard({actor}:{actor:Identity}){
 const now=new Date(), horizon=new Date(now.getTime()+30*86400000);
 const active={status:'ACTIVE' as const,subscription:{status:'ACTIVE' as const,startedAt:{lte:now},expiresAt:{gt:now}}};
 const open={status:{in:['PENDING','IN_PROGRESS']}}; // Open operational tasks only.
 const [modules,lessons,published]=await Promise.all([prisma.mentoryModule.count(),prisma.mentoryLesson.count(),prisma.mentoryLesson.count({where:{status:'PUBLISHED'}})]);
 const ops=actor.admin?await Promise.all([
 prisma.user.count({where:{mentoryRoles:{some:{role:'mentory_student'}},mentoryEnrollments:{some:active}}}),
 prisma.mentoryApplication.count({where:{status:{in:['NEW','IN_REVIEW','INTERVIEW','NEGOTIATION','APPROVED']}}}),
 prisma.mentoryStudentTask.count({where:open}),
 prisma.mentoryStudentTask.count({where:{...open,dueAt:{lt:now}}}),
 prisma.user.count({where:{mentoryRoles:{some:{role:'mentory_student'}},mentoryEnrollments:{some:{...active,subscription:{...active.subscription,expiresAt:{gt:now,lte:horizon}}}}}}),
 prisma.supportTicket.count({where:{source:'mentory',status:{in:['OPEN','PENDING','ESCALATED']}}}),
 prisma.mentoryStudentTask.findMany({where:{...open,assigneeId:actor.id},orderBy:[{dueAt:'asc'},{id:'asc'}],take:5,select:{id:true,title:true,dueAt:true,userId:true,user:{select:{name:true}}}})
 ]):null;
 const metrics=ops?[{label:'Alunos ativos',value:ops[0],detail:'Com acesso vigente',href:'/mentory/admin/usuarios',Icon:Users},{label:'Candidaturas em curso',value:ops[1],detail:'Funil de admissão',href:'/mentory/admin/candidaturas',Icon:GraduationCap},{label:'Tarefas em aberto',value:ops[2],detail:ops[3]+' vencidas',href:'/mentory/admin/tarefas',Icon:ClipboardList},{label:'Acessos a vencer',value:ops[4],detail:'Próximos 30 dias',href:'/mentory/admin/acessos',Icon:CalendarClock}]:[];
 const actions=[...(actor.admin?[{label:'Gerenciar alunos',href:'/mentory/admin/usuarios',Icon:Users},{label:'Candidaturas',href:'/mentory/admin/candidaturas',Icon:GraduationCap},{label:'Central de tarefas',href:'/mentory/admin/tarefas',Icon:ClipboardList},{label:'Atendimento',href:'/mentory/admin/suporte',Icon:MessageCircle}]:[]),{label:'Novo módulo',href:'/mentory/admin/conteudo?new=module',Icon:Plus},{label:'Nova aula',href:'/mentory/admin/conteudo?new=lesson',Icon:FileVideo}];
 return <div className={styles.dashboard}>
 <header className={styles.hero}><div><span className={styles.eyebrow}>PED EXPERT MENTORY / GESTÃO</span><h1>Visão geral</h1><p>Acompanhe os indicadores da mentoria e as prioridades da equipe.</p></div><div className={styles.date}>{now.toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'long',year:'numeric'})}<small>Dados atuais do sistema</small></div></header>
 {ops&&<><h2 className={styles.sectionTitle}>Indicadores da operação</h2><div className={styles.metrics}>{metrics.map(({label,value,detail,href,Icon})=><Link key={label} href={href} className={styles.metric}><div className={styles.metricHead}><span>{label}</span><Icon size={20}/></div><strong>{value}</strong><div className={styles.metricFoot}><span>{detail}</span><ArrowRight size={16}/></div></Link>)}</div>
 <div className={styles.columns}><section className={styles.panel}><header><h2>Prioridades da equipe</h2><span>Demandas que exigem acompanhamento</span></header>{[{label:'Tarefas vencidas',value:ops[3],href:'/mentory/admin/tarefas?due=overdue',Icon:AlertCircle},{label:'Acessos a vencer em 30 dias',value:ops[4],href:'/mentory/admin/acessos',Icon:CalendarClock},{label:'Chamados não resolvidos',value:ops[5],href:'/mentory/admin/suporte',Icon:MessageCircle}].map(({label,value,href,Icon})=><Link key={label} href={href} className={styles.line}><Icon size={19}/><span>{label}</span><strong className={value>0?styles.attention:''}>{value}</strong><ArrowRight size={15}/></Link>)}</section>
 <section className={styles.panel}><header><h2>Minhas próximas tarefas</h2><span>Até cinco tarefas abertas, por prazo</span></header>{ops[6].length?ops[6].map(t=><Link className={styles.line} key={t.id} href={'/mentory/admin/usuarios/'+encodeURIComponent(t.userId)+'#tarefas'}><ClipboardList size={18}/><span>{t.title}<small>{t.user.name||'Aluno'} · {t.dueAt.toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'})}</small></span><ArrowRight size={15}/></Link>):<div className={styles.empty}><CheckCircle2 size={26}/><strong>Nenhuma tarefa em aberto</strong><span>As tarefas atribuídas a você aparecerão aqui.</span></div>}<Link className={styles.textLink} href="/mentory/admin/tarefas?scope=mine">Ver minhas tarefas <ArrowRight size={16}/></Link></section></div></>}
 <section className={styles.panel}><header><h2>Produção educacional</h2><span>Biblioteca e publicação de aulas</span></header><div className={styles.education}><div><BookOpen size={20}/><strong>{modules}</strong><span>Módulos cadastrados</span></div><div><FileVideo size={20}/><strong>{published} / {lessons}</strong><span>Aulas com status publicado</span></div><div><strong>{lessons?Math.round(published/lessons*100):0}%</strong><span>Aulas publicadas</span><progress aria-label="Percentual de aulas publicadas" value={published} max={lessons||1}/></div></div><Link className={styles.textLink} href="/mentory/admin/conteudo">Gerenciar conteúdo <ArrowRight size={16}/></Link></section>
 <section><h2 className={styles.sectionTitle}>Acesso rápido</h2><div className={styles.actions}>{actions.map(({label,href,Icon})=><Link key={label} href={href}><Icon size={20}/><span>{label}</span><ArrowRight size={15}/></Link>)}</div></section>
 </div>;
}
