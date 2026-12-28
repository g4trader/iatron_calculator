import 'server-only';
import { redirect } from 'next/navigation';
import type { Prisma } from '@prisma/client';
import { cache } from 'react';
import { auth } from '@/auth';
import { validateCurrentUserSession } from '@/lib/session-control';
import { prisma } from '@/lib/prisma';
import { activeAccess, MentoryError } from './domain';
import { hasCommercialEntitlement } from './commercial-entitlements';

// Deduplicate within one RSC request only. Every navigation rechecks revocation
// and current role grants; no cross-request cache of authorization or contracts.
async function loadIdentity() {
  const session = await auth();
  if (!session?.user?.id) throw new MentoryError(401, 'Entre para acessar a Ped Expert Mentory.');
  const userId = session.user.id;
  const [validSession, user, grants] = await Promise.all([
    validateCurrentUserSession(userId, session.user.sessionId).catch(() => null),
    prisma.user.findUnique({ where: { id: userId }, select: { id: true, name: true, email: true } }),
    prisma.mentoryRoleGrant.findMany({ where: { userId }, select: { role: true } })
  ]);
  if (!validSession || !user) throw new MentoryError(401, 'Entre para acessar a Ped Expert Mentory.');
  const roles = grants.map(g => g.role);
  return { id: user.id, name: user.name, email: user.email, roles, admin: roles.includes('mentory_admin'), editor: roles.includes('mentory_admin') || roles.includes('mentory_editor'), enrollmentManager: roles.includes('mentory_enrollment_manager') || roles.includes('mentory_admin'), student: roles.includes('mentory_student') };
}
export const identity = typeof cache === 'function' ? cache(loadIdentity) : loadIdentity;
export type Identity = Awaited<ReturnType<typeof identity>>;
export async function pageIdentity(admin = false) {
  let actor: Identity;
  try { actor = await identity(); } catch (error) { if (error instanceof MentoryError && error.status === 401) redirect('/mentory/login'); throw error; }
  if (admin && !actor.editor) redirect('/mentory/aprender?access=denied');
  return actor;
}
export async function subscriptionFor(userId: string) {
  return prisma.mentorySubscription.findFirst({ where: { userId }, orderBy: { expiresAt: 'desc' } });
}
export async function premium(actor: Identity) {
  if (await hasCommercialEntitlement(actor.id, 'MENTORY')) return;
  if (!actor.student) throw new MentoryError(403, 'Sua conta ainda não possui matrícula Ped Expert Mentory.');
  const enrollment = await prisma.mentoryEnrollment.findFirst({ where: { userId: actor.id, status: 'ACTIVE', subscription: { status: 'ACTIVE', startedAt: { lte: new Date() }, expiresAt: { gt: new Date() } } }, include: { subscription: true } });
  if (!enrollment || !activeAccess(enrollment.subscription)) throw new MentoryError(403, 'Acesso indisponível ou expirado. Consulte sua assinatura para renovar.');
}
async function authorizedLessonWhere(actor: Identity, id: string, preview: boolean): Promise<Prisma.MentoryLessonWhereInput> {
  if (preview) { if (!actor.editor) throw new MentoryError(403, 'Preview restrita à equipe Ped Expert Mentory.'); }
  else await premium(actor);
  return { id, ...(preview ? {} : { status: 'PUBLISHED', module: { status: 'PUBLISHED' } }) };
}
// Media/progress endpoints need scalar lesson fields, not the full material library.
export async function lessonAccess(actor: Identity, id: string, preview = false) {
  const lesson = await prisma.mentoryLesson.findFirst({ where: await authorizedLessonWhere(actor, id, preview), select: { id: true, duration: true, videoAssetId: true, captionsAssetId: true } });
  if (!lesson) throw new MentoryError(404, 'Aula indisponível.');
  return lesson;
}
export async function lessonFor(actor: Identity, id: string, preview = false) {
  const lesson = await prisma.mentoryLesson.findFirst({
    where: await authorizedLessonWhere(actor, id, preview),
    include: { module: { select: { title: true } }, materials: {
      orderBy: [{ position: 'asc' }, { id: 'asc' }],
      select: { id: true, title: true, type: true, asset: { select: { byteSize: true } } }
    } }
  });
  if (!lesson) throw new MentoryError(404, 'Aula indisponível.');
  return lesson;
}
export async function studentData(actor: Identity) {
  const [modules, progress, hasAccess] = await Promise.all([
    prisma.mentoryModule.findMany({ orderBy: [{ position: 'asc' }, { id: 'asc' }], select: { id: true, title: true, description: true, status: true, lessons: { orderBy: [{ position: 'asc' }, { id: 'asc' }], select: { id: true, title: true, duration: true, status: true } } } }),
    prisma.mentoryLessonProgress.findMany({ where: { userId: actor.id }, select: { lessonId: true, completedAt: true, lastPositionSeconds: true, updatedAt: true }, orderBy: { updatedAt: 'desc' } }),
    premium(actor).then(() => true).catch(e => { if (!(e instanceof MentoryError)) throw e; return false; })
  ]);
  return { modules, progress, hasAccess };
}
export async function adminData(actor: Identity, filter: { query: string; status: string; page: number } = { query: '', status: '', page: 1 }, section = '') {
  const userFilter: Prisma.UserWhereInput = filter.query ? { OR: [{ name: { contains: filter.query, mode: 'insensitive' } }, { email: { contains: filter.query, mode: 'insensitive' } }] } : {};
  const statusFilter: Prisma.MentorySubscriptionWhereInput = filter.status === 'EXPIRED' ? { OR: [{ status: 'EXPIRED' }, { status: 'ACTIVE', expiresAt: { lte: new Date() } }] } : filter.status === 'ACTIVE' ? { status: 'ACTIVE', expiresAt: { gt: new Date() }, startedAt: { lte: new Date() } } : ['PENDING', 'CANCELED'].includes(filter.status) ? { status: filter.status as 'PENDING' | 'CANCELED' } : {};
  const now = new Date();
  const grantBase: Prisma.MentoryCommercialServiceGrantWhereInput = {serviceCode:'MENTORY',subscription:{contract:{status:'FORMALIZED'}}};
  const grantFilter: Prisma.MentoryCommercialServiceGrantWhereInput = {...grantBase,...(filter.status==='ACTIVE'?{revokedAt:null,startsAt:{lte:now},endsAt:{gt:now},subscription:{revokedAt:null,startsAt:{lte:now},contract:{status:'FORMALIZED'}}}:filter.status==='EXPIRED'?{revokedAt:null,endsAt:{lte:now},subscription:{revokedAt:null,contract:{status:'FORMALIZED'}}}:filter.status==='PENDING'?{revokedAt:null,endsAt:{gt:now},subscription:{revokedAt:null,contract:{status:'FORMALIZED'}},OR:[{startsAt:{gt:now}},{subscription:{startsAt:{gt:now}}}]}:filter.status==='CANCELED'?{OR:[{revokedAt:{not:null}},{subscription:{revokedAt:{not:null}}}]}:{})};
  const commercialStudent: Prisma.UserWhereInput = {commercialSubscriptions:{some:{grants:{some:grantBase}}}};
  const studentWhere: Prisma.UserWhereInput = {AND:[userFilter,{OR:[{mentoryRoles:{some:{role:'mentory_student'}},...(filter.status?{mentoryEnrollments:{some:{...(filter.status==='ACTIVE'?{status:'ACTIVE' as const}:{}),subscription:statusFilter}}}:{})},{commercialSubscriptions:{some:{grants:{some:grantFilter}}}}]}]};
  if (filter.status && filter.status !== 'ACTIVE') {
    studentWhere.AND = [...(studentWhere.AND as Prisma.UserWhereInput[]), {NOT:{OR:[
      {mentoryEnrollments:{some:{status:'ACTIVE',subscription:{status:'ACTIVE',startedAt:{lte:now},expiresAt:{gt:now}}}}},
      {commercialSubscriptions:{some:{revokedAt:null,startsAt:{lte:now},contract:{status:'FORMALIZED'},grants:{some:{serviceCode:'MENTORY',revokedAt:null,startsAt:{lte:now},endsAt:{gt:now}}}}}}
    ]}}];
  }
  const subscriptionWhere: Prisma.MentorySubscriptionWhereInput = { ...statusFilter, user: userFilter };
  const skip = (filter.page - 1) * 50;
  if (section === 'alunos' ? !actor.enrollmentManager : section === 'conteudo' ? !actor.editor : !actor.admin) throw new MentoryError(403, 'Permissão Ped Expert Mentory necessária.');
  const [modules, students, subscriptions, audit, studentCount, subscriptionCount, moduleCount, publishedLessonCount] = await Promise.all([
    section === 'conteudo' ? prisma.mentoryModule.findMany({ orderBy: [{ position: 'asc' }, { id: 'asc' }], include: { lessons: { orderBy: [{ position: 'asc' }, { id: 'asc' }], include: { materials: { orderBy: [{ position: 'asc' }, { id: 'asc' }] } } } } }) : Promise.resolve([]),
    actor.enrollmentManager && section === 'alunos' ? prisma.user.findMany({where:studentWhere,orderBy:{id:'asc'},skip,take:50,select:{id:true,name:true,email:true,mentoryEnrollments:{select:{status:true,subscription:{select:{startedAt:true,expiresAt:true,status:true,renewalTermsVersion:true}}}},commercialSubscriptions:{select:{startsAt:true,revokedAt:true,grants:{where:grantBase,select:{startsAt:true,endsAt:true,revokedAt:true}}}}}}).then(rows=>rows.map(({commercialSubscriptions,...user})=>({user:{...user,commercialAccess:commercialSubscriptions.flatMap(s=>s.grants.map(g=>({startsAt:new Date(Math.max(g.startsAt.getTime(),s.startsAt.getTime())),endsAt:g.endsAt,revoked:!!(s.revokedAt||g.revokedAt)})))}}))) : Promise.resolve([]),
    actor.admin && section === 'assinaturas' ? prisma.mentorySubscription.findMany({ where: subscriptionWhere, skip, orderBy: { expiresAt: 'desc' }, take: 50, select: { id:true, userId:true, status:true, startedAt:true, expiresAt:true, priceCents:true, currency:true, renewalPriceCents:true, renewalTermsVersion:true, user: { select: { name: true, email: true } } } }) : Promise.resolve([]),
    actor.admin && !section ? prisma.mentoryAuditLog.findMany({ orderBy: { timestamp: 'desc' }, take: 100, select: { id: true, action: true, entityId: true, timestamp: true } }) : Promise.resolve([]),
    (actor.admin || actor.enrollmentManager && section === 'alunos') && (!section || section === 'alunos') ? prisma.user.count({ where: studentWhere }) : Promise.resolve(0),
    actor.admin && section === 'assinaturas' ? prisma.mentorySubscription.count({ where: subscriptionWhere }) : Promise.resolve(0),
    !section ? prisma.mentoryModule.count() : Promise.resolve(0),
    !section ? prisma.mentoryLesson.count({ where: { status: 'PUBLISHED' } }) : Promise.resolve(0)
  ]);
  // Eligible existing accounts, not evidence of payment. Admin must confirm it.
  const pendingRegistrations = actor.enrollmentManager && section === 'alunos'
    ? await prisma.user.findMany({
        where: {
          emailVerified: { not: null },
          passwordCredential: { isNot: null },
          mentoryRoles: { none: { role: {in:['mentory_student','mentory_admin','mentory_editor','mentory_enrollment_manager']} } },
          NOT: commercialStudent,
          funnelEvents: { some: { step: 'account_created', source: {in:['mentory_registration','mentory_admin_registration']} } },
          ...(filter.query ? userFilter : {})
        },
        select: { id: true, name: true, email: true, emailVerified: true, commercialStage: true, commercialPaymentReference: true },
        orderBy: [{ commercialStage: 'asc' }, { emailVerified: 'desc' }],
        take: 50
      })
    : [];
  return { modules, students, subscriptions, audit, filter, studentCount, subscriptionCount, moduleCount, publishedLessonCount, pendingRegistrations };
}

