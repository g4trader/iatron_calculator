import { readHlsDuration } from './hls';
import { verifiedMedia } from './gcs-video';
import 'server-only';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { exactOrder, MentoryError } from './domain';
import type { Identity } from './server';
import { lessonMediaReady } from './learning-progress';
import { videoPlayback } from './assets';
const text = z.string().trim().min(1).max(200);
const id = z.string().min(1).max(100);
const schema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('module.save'), id: id.optional(), expectedUpdatedAt: z.string().datetime().optional(), title: text, description: z.string().max(5000) }),
  z.object({ action: z.literal('lesson.save'), id: id.optional(), expectedUpdatedAt: z.string().datetime().optional(), moduleId: id, title: text, description: z.string().max(10000), duration: z.number().int().min(0).max(86400), videoAssetId: z.string().regex(/^[a-zA-Z0-9_-]*$/).max(200), captionsAssetId: z.string().regex(/^[a-zA-Z0-9_-]*$/).max(200) }),
  z.object({ action: z.literal('material.save'), id: id.optional(), lessonId: id, title: text, type: z.enum(['TEXT', 'PDF', 'SLIDES']), body: z.string().max(30000), storageKey: id.optional() }),
  z.object({ action: z.literal('delete'), kind: z.enum(['module', 'lesson', 'material']), id }),
  z.object({ action: z.literal('reorder'), kind: z.enum(['module', 'lesson', 'material']), parentId: id.optional(), ids: z.array(id).max(500) }),
  z.object({ action: z.literal('publication'), kind: z.enum(['module', 'lesson']), id, publish: z.boolean() }),
  z.object({ action: z.literal('review'), id, reference: text }),
  z.object({ action: z.literal('role'), userId: id, role: z.enum(['mentory_admin', 'mentory_editor', 'mentory_student', 'mentory_enrollment_manager']), grant: z.boolean() })
]);
export async function mutate(actor: Identity, input: unknown) {
  if (!actor.editor) throw new MentoryError(403, 'Permissão Ped Expert Mentory necessária.');
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new MentoryError(400, 'Dados inválidos. Verifique os campos.');
  const v = parsed.data;
  if (v.action === 'role') throw new MentoryError(409, 'Gerencie as permissões na Gestão de usuários.');
  if (v.action === 'lesson.save') {
    if (v.videoAssetId.startsWith('hls_')) v.duration=await readHlsDuration(v.videoAssetId);
    if (v.videoAssetId.startsWith('gcs_')) await verifiedMedia(v.videoAssetId, 'video');
    if (v.captionsAssetId.startsWith('gcs_')) await verifiedMedia(v.captionsAssetId, 'captions');
  }
  if (['review', 'publication', 'role'].includes(v.action) && !actor.admin) throw new MentoryError(403, 'Ação restrita ao administrador Ped Expert Mentory.');
  let checkedPublicationVersion: string | null = null;
  let verifiedDuration: number | undefined;
  if(v.action==='publication' && v.publish && v.kind==='lesson'){
    if(!process.env.MENTORY_PUBLICATION_APPROVAL?.trim())throw new MentoryError(423,'Publicação bloqueada até homologação clínica e autorização operacional.');
    const lesson=await prisma.mentoryLesson.findUnique({where:{id:v.id}});
    if(!lesson||!lessonMediaReady(lesson))throw new MentoryError(423,'Vincule um vídeo válido e informe a duração antes de publicar.');
    if(!lesson.reviewReference||!lesson.reviewedAt)throw new MentoryError(423,'Registre a revisão médica desta versão antes de publicar.');
    const asset=lesson.videoAssetId!;
    if(asset.startsWith('hls_'))verifiedDuration=await readHlsDuration(asset);
    else if(asset.startsWith('gcs_'))await verifiedMedia(asset,'video');
    else await videoPlayback(asset,new Date(Date.now()+300000));
    if(lesson.captionsAssetId?.startsWith('gcs_'))await verifiedMedia(lesson.captionsAssetId,'captions');
    checkedPublicationVersion=lesson.updatedAt.toISOString();
  }
  return prisma.$transaction(async tx => {
    // Serialize editorial writes, including complete-list reorder and review invalidation.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(72419831)`;
    if ((v.action === 'module.save' || v.action === 'lesson.save') && v.id && v.expectedUpdatedAt) {
      const current = v.action === 'module.save' ? await tx.mentoryModule.findUnique({ where: { id: v.id }, select: { updatedAt: true } }) : await tx.mentoryLesson.findUnique({ where: { id: v.id }, select: { updatedAt: true } });
      if (!current || current.updatedAt.toISOString() !== v.expectedUpdatedAt) throw new MentoryError(409, 'Este conteúdo mudou em outra edição. Recarregue a versão atual antes de salvar; suas alterações continuam no formulário.');
    }
    let entityId = 'id' in v && v.id ? v.id : 'mentory';
    const invalidate = async (lessonId: string) => tx.mentoryLesson.update({ where: { id: lessonId }, data: { status: 'DRAFT', reviewedAt: null, reviewedBy: null, reviewReference: null } });
    if (v.action === 'module.save') {
      const current=v.id?await tx.mentoryModule.findUniqueOrThrow({where:{id:v.id}}):null;
      if(current&&current.title===v.title&&current.description===v.description)return {id:current.id};
      // Module metadata does not alter the clinical content of its lessons.
      const data = { title: v.title, description: v.description, status: current?.status??('DRAFT' as const) };
      const row = v.id ? await tx.mentoryModule.update({ where: { id: v.id }, data }) : await tx.mentoryModule.create({ data: { ...data, position: await tx.mentoryModule.count() } }); entityId = row.id;
    } else if (v.action === 'lesson.save') {
      const data = { moduleId: v.moduleId, title: v.title, description: v.description, duration: v.duration, videoAssetId: v.videoAssetId || null, captionsAssetId: v.captionsAssetId || null, status: 'DRAFT' as const, reviewedAt: null, reviewedBy: null, reviewReference: null };
      const current=v.id?await tx.mentoryLesson.findUniqueOrThrow({where:{id:v.id}}):null;
      if(current&&current.moduleId===data.moduleId&&current.title===data.title&&current.description===data.description&&current.duration===data.duration&&current.videoAssetId===data.videoAssetId&&current.captionsAssetId===data.captionsAssetId)return {id:current.id};
      const row = v.id ? await tx.mentoryLesson.update({ where: { id: v.id }, data }) : await tx.mentoryLesson.create({ data: { ...data, position: await tx.mentoryLesson.count({ where: { moduleId: v.moduleId } }) } }); entityId = row.id;
    } else if (v.action === 'material.save') {
      const old = v.id ? await tx.mentoryMaterial.findUniqueOrThrow({ where: { id: v.id } }) : null;
      if (old && old.lessonId !== v.lessonId) throw new MentoryError(400, 'Não é permitido transferir materiais entre aulas.');
      const storageKey = v.storageKey || old?.storageKey || null;
      if(v.type==='TEXT'&&!v.body.trim())throw new MentoryError(400,'Informe o conteúdo do material de texto.');
      if(v.type!=='TEXT'){
        if(!storageKey)throw new MentoryError(400,'Envie o PDF antes de salvar.');
        const [asset,upload]=await Promise.all([
          tx.mentoryPrivateAsset.findUnique({where:{id:storageKey},select:{contentType:true,byteSize:true}}),
          tx.mentoryAuditLog.findFirst({where:{action:'asset.upload',entityId:storageKey},select:{id:true}})
        ]);
        if(!asset||asset.contentType!=='application/pdf'||asset.byteSize<5||!upload)throw new MentoryError(400,'Envie um PDF válido pelo formulário de materiais.');
      }
      const data = { lessonId: v.lessonId, title: v.title, type: v.type, body: v.type === 'TEXT' ? v.body : '', storageKey: v.type === 'TEXT' ? null : storageKey };
      if(old&&old.title===data.title&&old.type===data.type&&old.body===data.body&&old.storageKey===data.storageKey)return {id:old.id};
      const row = v.id ? await tx.mentoryMaterial.update({ where: { id: v.id }, data }) : await tx.mentoryMaterial.create({ data: { ...data, position: await tx.mentoryMaterial.count({ where: { lessonId: v.lessonId } }) } });
      await invalidate(v.lessonId); entityId = row.id;
    } else if (v.action === 'delete') {
      if (v.kind === 'module') await tx.mentoryModule.delete({ where: { id: v.id } });
      if (v.kind === 'lesson') await tx.mentoryLesson.delete({ where: { id: v.id } });
      if (v.kind === 'material') { const m = await tx.mentoryMaterial.delete({ where: { id: v.id } }); await invalidate(m.lessonId); }
    } else if (v.action === 'reorder') {
      if (v.kind !== 'module' && !v.parentId) throw new MentoryError(400, 'Selecione o grupo.');
      const current = v.kind === 'module' ? await tx.mentoryModule.findMany({ select: { id: true } }) : v.kind === 'lesson' ? await tx.mentoryLesson.findMany({ where: { moduleId: v.parentId }, select: { id: true } }) : await tx.mentoryMaterial.findMany({ where: { lessonId: v.parentId }, select: { id: true } });
      if (!exactOrder(v.ids, current.map(r => r.id))) throw new MentoryError(409, 'A lista mudou. Atualize antes de reordenar.');
      for (let position = 0; position < v.ids.length; position++) {
        const rowId = v.ids[position];
        if (v.kind === 'module') await tx.mentoryModule.update({ where: { id: rowId }, data: { position } });
        else if (v.kind === 'lesson') await tx.mentoryLesson.update({ where: { id: rowId }, data: { position } });
        else await tx.mentoryMaterial.update({ where: { id: rowId }, data: { position } });
      }
    } else if (v.action === 'review') {
      await tx.mentoryLesson.update({ where: { id: v.id }, data: { reviewReference: v.reference, reviewedBy: actor.id, reviewedAt: new Date(), status: 'DRAFT' } });
    } else if (v.action === 'publication') {
      if (v.publish && !process.env.MENTORY_PUBLICATION_APPROVAL?.trim()) throw new MentoryError(423, 'Publicação bloqueada até homologação clínica e autorização operacional.');
      if (v.kind === 'lesson') {
        const lesson = await tx.mentoryLesson.findUniqueOrThrow({ where: { id: v.id } });
        if(v.publish&&(!lessonMediaReady(lesson)||lesson.updatedAt.toISOString()!==checkedPublicationVersion))throw new MentoryError(409,'A aula foi alterada ou está sem mídia válida. Atualize e tente publicar novamente.');
        if(v.publish){
          const materials=await tx.mentoryMaterial.findMany({where:{lessonId:lesson.id},select:{type:true,body:true,storageKey:true,asset:{select:{contentType:true,byteSize:true}}}});
          if(materials.some(m=>m.type==='TEXT'?!m.body.trim():!m.storageKey||m.asset?.contentType!=='application/pdf'||m.asset.byteSize<5))throw new MentoryError(423,'Corrija os materiais vazios ou sem PDF válido antes de publicar.');
        }
        if (v.publish && (!lesson.reviewReference || !lesson.reviewedAt)) throw new MentoryError(423, 'Registre a revisão médica desta versão antes de publicar.');
        await tx.mentoryLesson.update({ where: { id: v.id }, data: { status: v.publish ? 'PUBLISHED' : 'DRAFT', ...(v.publish&&verifiedDuration!==undefined?{duration:verifiedDuration}:{}) } });
      } else {
        const lessons = await tx.mentoryLesson.findMany({ where: { moduleId: v.id } });
        if (v.publish && (!lessons.some(l => l.status === 'PUBLISHED' && lessonMediaReady(l)))) throw new MentoryError(423, 'Publique ao menos uma aula revisada antes de liberar o módulo.');
        await tx.mentoryModule.update({ where: { id: v.id }, data: { status: v.publish ? 'PUBLISHED' : 'DRAFT' } });
      }
    }
    await tx.mentoryAuditLog.create({ data: { actorId: actor.id, action: v.action, entityId, metadata: { kind: 'kind' in v ? v.kind : v.action, ...(v.action === 'publication' ? { publish: v.publish } : {}) } } });
    return { id: entityId };
  });
}


