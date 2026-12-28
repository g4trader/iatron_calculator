import {allowsLegacyCommercialAccess} from '@/lib/mentory/commercial-legacy-policy';
import {planManualAccess,legacyMode} from '@/lib/mentory/manual-access-policy';
import { startHlsImport, listDriveVideos } from '@/lib/mentory/hls-jobs';
import { readHlsObject } from '@/lib/mentory/hls';
import { beginMediaUpload, finishMediaUpload, readCaptions } from '@/lib/mentory/gcs-video';
import { NextRequest, NextResponse } from 'next/server';
import { createHash } from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { sendEmail } from '@/lib/email';
import { identity, lessonAccess, subscriptionFor, adminData } from '@/lib/mentory/server';
import { MentoryError, mentoryPayment, sixMonthsAfter, MENTORY_PRICE_CENTS } from '@/lib/mentory/domain';
import { openCommunity, saveCommunity } from '@/lib/mentory/community';
import { mutate } from '@/lib/mentory/mutations';
import { createMentoryUser, manageMentoryUser } from '@/lib/mentory/admin-user-creation';
import { assetSignature, verifyAssetSignature, videoPlayback } from '@/lib/mentory/assets';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers });
async function limited(userId: string, write: boolean) {
  const window = Math.floor(Date.now() / 60000);
  const key = `mentory:${userId}:${write ? 'write' : 'read'}:${window}`;
  const bucket = await prisma.mentoryRateBucket.upsert({ where: { key }, create: { key, count: 1, resetAt: new Date((window + 1) * 60000) }, update: { count: { increment: 1 } } });
  if (bucket.count > (write ? 60 : 120)) throw new MentoryError(429, 'Muitas solicitações. Tente em um minuto.');
  if (bucket.count === 1) await prisma.mentoryRateBucket.deleteMany({ where: { resetAt: { lt: new Date(Date.now() - 86400000) } } });
}
async function run(req: NextRequest, context: { params: Promise<{ path?: string[] }> }, write: boolean) {
  try {
    const actor = await identity();
    if (write) {
      const origin = req.headers.get('origin');
      const host = req.headers.get('host');
      const local = host === '127.0.0.1:3000' || host === 'localhost:3000';
      if (!origin || origin !== `${local ? 'http' : 'https'}://${host}`) throw new MentoryError(403, 'Origem inválida. Atualize a página.');
    }
    await limited(actor.id, write);
    const path = (await context.params).path || [];
    const preview = path[2] === 'hls' ? path[3] === 'staff' : req.nextUrl.searchParams.get('preview') === '1';
    if (req.nextUrl.searchParams.has('userId')) throw new MentoryError(403, 'Consulta restrita ao titular autenticado.');
    if (write && path.join('/') === 'community/settings') return json(await saveCommunity(actor, await req.json()));
    if (write && path.join('/') === 'community/join') return json(await openCommunity(actor, await req.json()));
    if (!write && path.join('/') === 'admin/content') return json(await adminData(actor, undefined, 'conteudo'));
    if (write && path.join('/') === 'admin/users/manage') return json(await manageMentoryUser(actor, await req.json()));
    if (write && path.join('/') === 'admin/users') return json(await createMentoryUser(actor, await req.json()), 201);
    if (write && path.join('/') === 'admin/student-access') {
      if(!actor.enrollmentManager) throw new MentoryError(403,'Permissão de matrícula necessária.');
      const body=await req.json();
      const email=typeof body.email==='string'?body.email.trim().toLowerCase():'';
      const type=body.type;
      if(!actor.admin&&type==='commercial')throw new MentoryError(403,'Contratação comercial restrita à administração.');
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||!['trial','courtesy','commercial'].includes(type))throw new MentoryError(400,'Informe email e tipo de acesso válidos.');
      const days=Number(body.days);
      if(type!=='commercial'&&(!Number.isInteger(days)||days<1||days>730))throw new MentoryError(400,'Informe de 1 a 730 dias.');
      if(type==='trial'||type==='courtesy'){
        const reason=typeof body.reason==='string'?body.reason.trim():'';
        const outcome=await prisma.$transaction(async tx=>{
          const now=new Date();
          const user=await tx.user.findFirst({where:{email:{equals:email,mode:'insensitive'}},select:{id:true}});
          if(!user)throw new MentoryError(404,'O aluno precisa criar sua conta Pediatron antes da liberação.');
          const selected=body.renew===true&&typeof body.subscriptionId==='string'?await tx.mentorySubscription.findFirst({where:{id:body.subscriptionId,userId:user.id},include:{enrollment:{select:{status:true}}}}):null;
          const current=await tx.mentorySubscription.findMany({where:{userId:user.id,status:'ACTIVE',expiresAt:{gt:now}},include:{enrollment:{select:{status:true}}}});
          const commercial=await tx.mentoryCommercialServiceGrant.findFirst({where:{serviceCode:'MENTORY',endsAt:{gt:now},revokedAt:null,subscription:{userId:user.id,revokedAt:null,contract:{status:'FORMALIZED'}}},select:{subscriptionId:true}});
          const plan=planManualAccess({mode:type,days,reason,renew:body.renew===true,expectedExpiresAt:typeof body.expectedExpiresAt==='string'?body.expectedExpiresAt:undefined,selected,current,commercialCoverage:!!commercial,now});
          if(!plan.ok)throw new MentoryError(409,plan.error);
          await tx.mentoryRoleGrant.upsert({where:{userId_role:{userId:user.id,role:'mentory_student'}},create:{userId:user.id,role:'mentory_student'},update:{}});
          let subscriptionId:string;
          if(plan.operation==='extend'&&selected){
            const updated=await tx.mentorySubscription.updateMany({where:{id:selected.id,userId:user.id,status:'ACTIVE',expiresAt:selected.expiresAt},data:{expiresAt:plan.expiresAt}});
            if(updated.count!==1)throw new MentoryError(409,'A vigência mudou. Atualize a página.');
            subscriptionId=selected.id;
          }else{
            const subscription=await tx.mentorySubscription.create({data:{userId:user.id,startedAt:plan.startsAt,expiresAt:plan.expiresAt,status:'ACTIVE',priceCents:0,renewalPriceCents:MENTORY_PRICE_CENTS,renewalTermsVersion:'manual-'+type+'-v1'}});
            await tx.mentoryEnrollment.create({data:{userId:user.id,subscriptionId:subscription.id,status:'ACTIVE'}});
            subscriptionId=subscription.id;
          }
          await tx.mentoryAuditLog.create({data:{actorId:actor.id,entityId:user.id,action:plan.operation==='extend'?'student.renew':'student.grant',metadata:{type,operation:plan.operation,reason,days,subscriptionId,previousSubscriptionId:selected?.id??null,previousExpiresAt:selected?.expiresAt.toISOString()??null,startsAt:plan.startsAt.toISOString(),expiresAt:plan.expiresAt.toISOString(),payment:'none'}}});
          return {expiresAt:plan.expiresAt};
        },{isolationLevel:'Serializable'});
        return json({expiresAt:outcome.expiresAt,notificationPending:false});
      }
      if(body.paymentConfirmed!==true)throw new MentoryError(400,'Confirme o pagamento externo somente se ele tiver sido realizado.');
      const result=await prisma.$transaction(async tx=>{
        const user=await tx.user.findFirst({where:{email:{equals:email,mode:'insensitive'}},select:{id:true,emailVerified:true,folhaPcrBenefitUntil:true,commercialStage:true,commercialPaymentReference:true}});
        if(!user)throw new MentoryError(404,'O aluno precisa criar sua conta Pediatron antes da liberação.');
        if(type==='commercial'){
          const legacyPaid=body.renew===true&&typeof body.subscriptionId==='string'?await tx.mentorySubscription.findFirst({where:{id:body.subscriptionId,userId:user.id,status:'ACTIVE',startedAt:{lte:new Date()},expiresAt:{gt:new Date()},priceCents:{gt:0},renewalTermsVersion:{startsWith:'manual-commercial-'},enrollment:{status:'ACTIVE'}},select:{id:true,expiresAt:true}}):null;
          if(!allowsLegacyCommercialAccess(body.renew,Boolean(legacyPaid)))throw new MentoryError(409,'Utilize Gestão Comercial > Simulador para contratar ou converter o acesso experimental.');
          if(legacyPaid?.expiresAt.toISOString()!==body.expectedExpiresAt)throw new MentoryError(409,'A vigência mudou. Atualize a página.');
        }
        if(type==='commercial'&&!user.emailVerified)throw new MentoryError(409,'O aluno precisa confirmar o e-mail antes da aprovação do pagamento.');
        if(type==='commercial'){
          const proofId='mentory_payment_'+createHash('sha256').update(user.id).digest('hex');
          const proof=await tx.mentoryPrivateAsset.findUnique({where:{id:proofId},select:{checksum:true}});
          if(body.renew===true && !(typeof body.paymentReference==='string' && body.paymentReference.trim().length>=3 && body.paymentReference.length<=200 && !/^(isento|cortesia|gratuito|sem pagamento|sem cobran[cç]a)$/i.test(body.paymentReference.trim())))throw new MentoryError(409,'Informe uma nova referência de pagamento para renovar.');
          if(!proof && !(user.commercialStage==='PAYMENT_CONFIRMED' && user.commercialPaymentReference) && !(typeof body.paymentReference==='string' && body.paymentReference.trim().length>=3 && body.paymentReference.length<=200))throw new MentoryError(409,'Informe a referência do pagamento confirmado ou anexe o comprovante.');
        }
        const now=new Date();
        const current=await tx.mentorySubscription.findFirst({where:{userId:user.id,status:'ACTIVE',expiresAt:{gt:now}},orderBy:{expiresAt:'desc'}});
        if(!current||current.id!==body.subscriptionId||legacyMode(current)!=='commercial')throw new MentoryError(409,'Gerencie a assinatura comercial ativa antes de renovar.');
        if(body.renew===true&&type!=='commercial')throw new MentoryError(400,'Renovação disponível para acesso comercial.');
        const start=current?current.expiresAt:now;
        const end=type==='commercial'?sixMonthsAfter(start):new Date(start.getTime()+days*86400000);
        await tx.mentoryRoleGrant.upsert({where:{userId_role:{userId:user.id,role:'mentory_student'}},create:{userId:user.id,role:'mentory_student'},update:{}});
        if(current){await tx.mentorySubscription.update({where:{id:current.id},data:{status:'CANCELED'}});await tx.mentoryEnrollment.updateMany({where:{subscriptionId:current.id},data:{status:'CANCELED'}});}
        const subscription=await tx.mentorySubscription.create({data:{userId:user.id,startedAt:current?current.startedAt:now,expiresAt:end,status:'ACTIVE',priceCents:type==='commercial'?MENTORY_PRICE_CENTS:0,renewalPriceCents:MENTORY_PRICE_CENTS,renewalTermsVersion:'manual-'+type+'-v1'}});
        await tx.mentoryEnrollment.create({data:{userId:user.id,subscriptionId:subscription.id,status:'ACTIVE'}});
        if(type==='commercial'){
          const base=user.folhaPcrBenefitUntil && user.folhaPcrBenefitUntil>now ? user.folhaPcrBenefitUntil : now;
          await tx.user.update({where:{id:user.id},data:{folhaPcrBenefitUntil:sixMonthsAfter(sixMonthsAfter(base)),commercialStage:'ACTIVATED',commercialUpdatedAt:now}});
        }
        await tx.mentoryAuditLog.create({data:{actorId:actor.id,entityId:user.id,action:body.renew===true?'student.renew':'student.grant',metadata:{type,subscriptionId:subscription.id,expiresAt:end.toISOString(),payment:'external',paymentReference:typeof body.paymentReference==='string'&&body.paymentReference.trim()?body.paymentReference.trim().slice(0,200):user.commercialPaymentReference}}});
        return {expiresAt:end,userId:user.id};
      },{isolationLevel:'Serializable'});
      let notificationPending=false;
      if(type==='commercial'){
        try{
          const delivery=await sendEmail({to:email,subject:body.renew===true?'Pediatron — sua mentoria foi renovada':'Bem-vindo à Ped Expert Mentory!',text:'Seu acesso à mentoria está ativo até '+result.expiresAt.toLocaleDateString('pt-BR',{timeZone:'UTC'})+'. Acesse https://www.pediatron.com.br/minha-pediatron para consultar seus benefícios, aulas e comunidade exclusiva. A Folha PCR possui vigência independente.'});
          notificationPending=!delivery.delivered;
        }catch{notificationPending=true;}
        if(notificationPending)await prisma.mentoryAuditLog.create({data:{actorId:actor.id,entityId:result.userId,action:'activation.email.pending',metadata:{expiresAt:result.expiresAt.toISOString()}}}).catch(()=>null);
      }
      return json({expiresAt:result.expiresAt,notificationPending});
    }
    if(path[0]==='modules'&&path[1]&&path[2]==='cover'&&path.length===3){
      if(write&&!actor.editor)throw new MentoryError(403,'Permissão editorial necessária.');
      const module=await prisma.mentoryModule.findUnique({where:{id:path[1]},select:{id:true}});
      if(!module)throw new MentoryError(404,'Módulo indisponível.');
      const key='cover_'+createHash('sha256').update(module.id).digest('hex');
      if(write){
        const restore=req.nextUrl.searchParams.get('restore')==='1';
        const bytes=restore?Buffer.alloc(0):Buffer.from(await req.arrayBuffer());
        if(!restore&&(req.headers.get('content-type')!=='image/jpeg'||bytes.length<100||bytes.length>1000000||bytes[0]!==255||bytes[1]!==216||bytes[bytes.length-2]!==255||bytes[bytes.length-1]!==217))throw new MentoryError(400,'Envie uma imagem JPEG válida de até 1 MB.');
        await prisma.$transaction(async tx=>{
          if(restore)await tx.mentoryPrivateAsset.deleteMany({where:{id:key}});
          else{const data={content:bytes,contentType:'image/jpeg',checksum:createHash('sha256').update(bytes).digest('hex'),byteSize:bytes.length};await tx.mentoryPrivateAsset.upsert({where:{id:key},create:{id:key,...data},update:data});}
          await tx.mentoryAuditLog.create({data:{actorId:actor.id,entityId:module.id,action:restore?'cover.restore':'cover.save'}});
        });
        return json({custom:!restore});
      }
      const asset=await prisma.mentoryPrivateAsset.findUnique({where:{id:key}});
      if(asset)return new NextResponse(new Uint8Array(asset.content),{headers:{...headers,'Content-Type':'image/jpeg','Cross-Origin-Resource-Policy':'same-origin','Content-Security-Policy':"default-src 'none'"}});
      const covers=['fundamentos','emergencias','terapia-intensiva','neonatologia','capa-generica'];
      const index=Math.max(0,Number.parseInt(req.nextUrl.searchParams.get('index')||'0',10)||0)%covers.length;
      return NextResponse.redirect(new URL('/mentory/covers/'+covers[index]+'.svg',req.url),{headers});
    }
    if (write && path.join('/') === 'admin') return json(await mutate(actor, await req.json()));
    if (write && path.join('/') === 'checkout') return json(await mentoryPayment.checkout());
    if (!write && path.join('/') === 'media/drive') {
      if (!actor.editor) throw new MentoryError(403, 'Permissão editorial necessária.');
      return json(await listDriveVideos());
    }
    if (path.join('/') === 'media/hls') {
      if (!actor.editor) throw new MentoryError(403, 'Permissão editorial necessária.');
      if (write) {
        const result = await startHlsImport((await req.json()).fileId);
        await prisma.mentoryAuditLog.create({ data: { actorId: actor.id, action: 'media.hls.start', entityId: result.id, metadata: {} } });
        return json(result, 202);
      }
      const id = req.nextUrl.searchParams.get('id') || '';
      try { const r = await readHlsObject(id, 'index.m3u8'); await r.body?.cancel(); return json({ ready: true }); }
      catch(e) { if (e instanceof MentoryError && e.status === 404) return json({ ready: false }); throw e; }
    }
    if (write && ['media/start', 'media/finish'].includes(path.join('/'))) {
      if (!actor.editor) throw new MentoryError(403, 'Permissão editorial necessária.');
      const body = await req.json();
      if (path[1] === 'start') {
        const result = await beginMediaUpload(actor.id, body.kind, body.size, req.headers.get('origin')!);
        await prisma.mentoryAuditLog.create({ data: { actorId: actor.id, action: 'media.upload.start', entityId: result.id, metadata: { kind: body.kind, byteSize: body.size } } });
        return json(result);
      }
      if (typeof body.id !== 'string') throw new MentoryError(400, 'Identificador de mídia obrigatório.');
      const result = await finishMediaUpload(actor.id, body.id);
      await prisma.mentoryAuditLog.create({ data: { actorId: actor.id, action: 'media.upload.verified', entityId: result.id, metadata: { kind: result.kind, byteSize: result.byteSize } } });
      return json(result);
    }
    if (write && path.join('/') === 'upload') {
      if (!actor.editor) throw new MentoryError(403, 'Permissão editorial necessária.');
      if (Number(req.headers.get('content-length') || 0) > 3_200_000) throw new MentoryError(413, 'O limite é 3 MB por PDF.');
      const form = await req.formData(); const file = form.get('file');
      if (!(file instanceof File) || file.size > 3_000_000 || file.size < 8 || file.type !== 'application/pdf') throw new MentoryError(400, 'Envie um PDF de até 3 MB. Exporte slides como PDF.');
      const content = Buffer.from(await file.arrayBuffer());
      if (!content.subarray(0, 5).equals(Buffer.from('%PDF-')) || /\/(JavaScript|JS|Launch|EmbeddedFile|OpenAction|AA)\b/i.test(content.toString('latin1'))) throw new MentoryError(400, 'PDF inválido ou com conteúdo ativo não permitido.');
      const asset = await prisma.$transaction(async tx => {
        const row = await tx.mentoryPrivateAsset.create({ data: { content, contentType: 'application/pdf', byteSize: content.length, checksum: createHash('sha256').update(content).digest('hex') }, select: { id: true } });
        await tx.mentoryAuditLog.create({ data: { actorId: actor.id, action: 'asset.upload', entityId: row.id } }); return row;
      });
      return json({ storageKey: asset.id });
    }
    if (!write && path.join('/') === 'subscription') return json(await subscriptionFor(actor.id));
    if (!write && path.join('/') === 'progress') return json(await prisma.mentoryLessonProgress.findMany({ where: { userId: actor.id } }));
    if (path[0] === 'lessons' && path[1]) {
      const lesson = await lessonAccess(actor, path[1], preview);
      if (path[2] === 'thumbnail' && path.length === 3) {
        const assetId = lesson.videoAssetId || '';
        if (!assetId.startsWith('hls_')) throw new MentoryError(404, 'Vídeo HLS não vinculado.');
        const key = 'thumb_' + createHash('sha256').update(JSON.stringify([lesson.id,assetId])).digest('hex');
        if (write) {
          if (!actor.editor || !preview) throw new MentoryError(403, 'Permissão editorial necessária.');
          if (req.nextUrl.searchParams.get('restore') === '1') {
            await prisma.$transaction(async tx => {
              await tx.mentoryPrivateAsset.deleteMany({where:{id:key}});
              await tx.mentoryAuditLog.create({data:{actorId:actor.id,action:'thumbnail.restore',entityId:lesson.id}});
            });
            return json({custom:false});
          }
          if (req.headers.get('content-type') !== 'image/jpeg' || Number(req.headers.get('content-length')||0)>1000000) throw new MentoryError(400,'Imagem JPEG de até 1 MB após otimização.');
          const bytes=Buffer.from(await req.arrayBuffer());
          if(bytes.length<100||bytes.length>1000000||bytes[0]!==255||bytes[1]!==216||bytes[bytes.length-2]!==255||bytes[bytes.length-1]!==217) throw new MentoryError(400,'Imagem JPEG inválida.');
          const data={content:bytes,contentType:'image/jpeg',checksum:createHash('sha256').update(bytes).digest('hex'),byteSize:bytes.length};
          await prisma.$transaction(async tx=>{
            await tx.mentoryPrivateAsset.upsert({where:{id:key},create:{id:key,...data},update:data});
            await tx.mentoryAuditLog.create({data:{actorId:actor.id,action:'thumbnail.save',entityId:lesson.id}});
          });
          return json({custom:true});
        }
        const custom=await prisma.mentoryPrivateAsset.findUnique({where:{id:key}});
        if(req.nextUrl.searchParams.get('status')==='1'){
          if(!actor.editor||!preview)throw new MentoryError(403,'Permissão editorial necessária.');
          return json({custom:!!custom});
        }
        const body=custom?new Uint8Array(custom.content):(await readHlsObject(assetId,'thumbnail.jpg')).body;
        return new NextResponse(body,{headers:{...headers,'Content-Type':'image/jpeg','Cross-Origin-Resource-Policy':'same-origin','Content-Security-Policy':"default-src 'none'"}});
      }
      if (!write && path[2] === 'hls' && path.length === 5 && ['staff','student'].includes(path[3])) {
        const filename = path[4];
        const source = await readHlsObject(lesson.videoAssetId || '', filename);
        const type = filename === 'thumbnail.jpg' ? 'image/jpeg' : filename.endsWith('.m3u8') ? 'application/vnd.apple.mpegurl' : filename.endsWith('.ts') ? 'video/mp2t' : 'application/octet-stream';
        return new NextResponse(source.body, { headers: { ...headers, 'Content-Type': type, 'Cross-Origin-Resource-Policy': 'same-origin' } });
      }
      if (!write && path[2] === 'video') {
        if (lesson.videoAssetId?.startsWith('hls_')) {
          await readHlsObject(lesson.videoAssetId, 'index.m3u8').then(r => r.body?.cancel());
          return json({ url: `/api/mentory/lessons/${lesson.id}/hls/${preview ? 'staff' : 'student'}/index.m3u8`, kind: 'hls', watermark: preview ? 'Prévia editorial' : 'Aluno '+createHash('sha256').update(actor.id).digest('hex').slice(0,12), captions: lesson.captionsAssetId?.startsWith('gcs_') ? `/api/mentory/lessons/${lesson.id}/captions?preview=${preview ? '1' : '0'}` : null });
        }
        const subscription = await subscriptionFor(actor.id);
        return json({ url: await videoPlayback(lesson.videoAssetId, preview ? new Date(Date.now() + 300000) : subscription!.expiresAt), kind: lesson.videoAssetId?.startsWith('gcs_') ? 'mp4' : 'iframe', captions: lesson.captionsAssetId?.startsWith('gcs_') ? `/api/mentory/lessons/${lesson.id}/captions?preview=${preview ? '1' : '0'}` : null });
      }
      if (!write && path[2] === 'captions') {
        if (!lesson.captionsAssetId?.startsWith('gcs_')) throw new MentoryError(404, 'Legendas não cadastradas.');
        return new NextResponse(await readCaptions(lesson.captionsAssetId), { headers: { ...headers, 'Content-Type': 'text/vtt; charset=utf-8', 'Content-Security-Policy': "default-src 'none'" } });
      }
      if (write && path[2] === 'progress') {
        if (preview) throw new MentoryError(403, 'Preview não altera progresso.');
        const body = await req.json();
        if (Object.keys(body).some(k => !['completed', 'lastPositionSeconds'].includes(k)) || (body.completed !== undefined && typeof body.completed !== 'boolean') || !Number.isInteger(body.lastPositionSeconds) || body.lastPositionSeconds < 0 || body.lastPositionSeconds > lesson.duration) throw new MentoryError(400, 'Progresso inválido.');
        const completedAt = body.completed === undefined ? undefined : body.completed ? new Date() : null;
        return json(await prisma.mentoryLessonProgress.upsert({ where: { userId_lessonId: { userId: actor.id, lessonId: lesson.id } }, create: { userId: actor.id, lessonId: lesson.id, lastPositionSeconds: body.lastPositionSeconds, completedAt }, update: { lastPositionSeconds: body.lastPositionSeconds, completedAt } }));
      }
    }
    if (!write && path[0] === 'materials' && path[1]) {
      const material = await prisma.mentoryMaterial.findUnique({ where: { id: path[1] } });
      if (!material) throw new MentoryError(404, 'Material indisponível.');
      await lessonAccess(actor, material.lessonId, preview);
      if (path[2] === 'download') {
        const expiry = Number(req.nextUrl.searchParams.get('expires'));
        if (!verifyAssetSignature(actor.id, material.id, expiry, preview, req.nextUrl.searchParams.get('signature') || '')) throw new MentoryError(403, 'Link inválido ou expirado. Solicite um novo acesso.');
        if (!material.storageKey) throw new MentoryError(404, 'Arquivo indisponível.');
        const asset = await prisma.mentoryPrivateAsset.findUniqueOrThrow({ where: { id: material.storageKey } });
        return new NextResponse(new Uint8Array(asset.content), { headers: { ...headers, 'Content-Type': 'application/pdf', 'Content-Disposition': 'attachment; filename="material-Ped Expert Mentory.pdf"', 'Content-Security-Policy': "sandbox; default-src 'none'" } });
      }
      if (material.type === 'TEXT') return json({ title: material.title, body: material.body });
      const expiry = Date.now() + 60000;
      return json({ url: `/api/mentory/materials/${material.id}/download?expires=${expiry}&preview=${preview ? '1' : '0'}&signature=${assetSignature(actor.id, material.id, expiry, preview)}` });
    }
    throw new MentoryError(404, 'Recurso indisponível.');
  } catch (e) {
    if (e instanceof MentoryError) return json({ error: e.message }, e.status);
    if (e instanceof SyntaxError) return json({ error: 'Solicitação inválida.' }, 400);
    if(typeof e==='object'&&e!==null&&'code' in e&&e.code==='P2034') return json({error:'O registro foi alterado simultaneamente. Atualize a página e tente novamente.'},409);
    return json({ error: 'Não foi possível concluir. Atualize a página e tente novamente.' }, 500);
  }
}
export const GET = (r: NextRequest, c: { params: Promise<{ path?: string[] }> }) => run(r, c, false);
export const POST = (r: NextRequest, c: { params: Promise<{ path?: string[] }> }) => run(r, c, true);

