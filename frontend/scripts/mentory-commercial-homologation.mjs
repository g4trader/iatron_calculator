// Isolated integration test: no production credentials, no real financial movements.
// Run only in the disposable localhost PostgreSQL database configured by the QA workflow.
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {existsSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
const testUrl='postgresql://postgres:postgres@127.0.0.1:5432/mentory_commercial_qa';
assert.equal(process.env.IATRON_ENV,'ci','Use the dedicated disposable QA database.');
assert.equal(process.env.DATABASE_URL,testUrl,'Refusing to use a non-QA database.');
assert.equal(process.env.DIRECT_URL,testUrl,'Refusing to use a non-QA direct database.');
const authUrl='data:text/javascript,'+encodeURIComponent('export const pageIdentity=async()=>globalThis.__qaActor; export const identity=pageIdentity;');
const empty='data:text/javascript,export%20%7B%7D';
const root=new URL('../',import.meta.url);
registerHooks({resolve(specifier,context,next){
 if(specifier==='server-only')return {url:empty,shortCircuit:true};
 if(specifier==='@/lib/mentory/server')return {url:authUrl,shortCircuit:true};
 if(specifier.startsWith('@/')||specifier.startsWith('.')){
  const candidate=specifier.startsWith('@/')?new URL(specifier.slice(2),root):new URL(specifier,context.parentURL);
  if(candidate.protocol==='file:'){
   const path=fileURLToPath(candidate);
   for(const suffix of ['.ts','.mjs','/index.ts']){
    if(existsSync(path+suffix))return {url:pathToFileURL(path+suffix).href,shortCircuit:true};
   }
  }
 }
 return next(specifier,context);
}});
const {prisma}=await import('../lib/prisma.ts');
const {moveApplication}=await import('../lib/mentory/application-movement.ts');
const {simulateCommercialQuote,createCommercialProposal,transitionCommercialProposal}=await import('../lib/mentory/commercial-quote-server.ts');
const {formalizeCommercialContract}=await import('../lib/mentory/commercial-contracts.ts');
const {recordCommercialReceipt,reconcileCommercialReceipt,reverseCommercialReceipt}=await import('../lib/mentory/commercial-receipts.ts');
const {activateCommercialSubscription,hasCommercialService}=await import('../lib/mentory/commercial-subscription.ts');
const {enrollApprovedApplication,eligibleApplicationAccountWhere}=await import('../lib/mentory/application-enrollment.ts');
const {commercialFinanceSummary}=await import('../lib/mentory/commercial-finance-summary.ts');
const {commercialPaymentReadiness}=await import('../lib/mentory/commercial-payment-readiness.ts');
const {renewalPeriod}=await import('../lib/mentory/commercial-renewal-period.ts');
const {premiumAccessEnd,lessonAccessFor,saveLessonProgress,materialAccessFor}=await import('../lib/mentory/learning-access.ts');
const future=new Date(Date.now()+86400000*7);
const day=new Date().toLocaleDateString('en-CA',{timeZone:'America/Sao_Paulo'});
const now=new Date();
try {
 assert.equal(await prisma.user.count(),0,'QA database must be empty.');
 assert.equal(await prisma.mentoryCommercialProduct.count(),0,'QA database must be empty.');
 const admin=await prisma.user.create({data:{email:'qa-admin@example.test',emailVerified:now,name:'QA Admin'}});
 const student=await prisma.user.create({data:{email:'qa-student@example.test',emailVerified:now,name:'QA Student'}});
 const outsider=await prisma.user.create({data:{email:'qa-outsider@example.test',emailVerified:now}});
 globalThis.__qaActor={id:admin.id,admin:true};
 const form=await prisma.mentoryFormVersion.create({data:{formKey:'qa-application',version:1,definition:{questions:[]}}});
 const application=await prisma.mentoryApplication.create({data:{versionId:form.id,email:student.email,answers:{name:'QA Student'},userId:student.id}});
 await prisma.mentoryCommercialProduct.create({data:{code:'MENTORY',name:'Ped Expert Mentory',accessMonths:6}});
 await prisma.mentoryCommercialPrice.create({data:{productCode:'MENTORY',version:1,amountCents:600000}});
 await prisma.mentoryCommercialComposition.create({data:{productCode:'MENTORY',version:1,services:{create:[
  {serviceCode:'MENTORY',durationMode:'FOLLOW_PRODUCT'},
  {serviceCode:'PCR',durationMode:'FIXED_MONTHS',durationMonths:12},
  {serviceCode:'WHATSAPP_CLOSED',durationMode:'FIXED_MONTHS',durationMonths:6}
 ]}}});
 await prisma.mentoryCommercialOffer.create({data:{code:'MENTORY_RENEWAL',version:1,productCode:'MENTORY',priceVersion:1,amountCents:360000,active:true}});
 await prisma.mentoryCommercialCondition.createMany({data:[
  {code:'QA_NEW_PIX',version:1,productCode:'MENTORY',method:'PIX',maxInstallments:1,active:true},
  {code:'QA_RENEW_CARD',version:1,productCode:'MENTORY',offerCode:'MENTORY_RENEWAL',offerVersion:1,method:'CREDIT_CARD',maxInstallments:1,active:true}
 ]});
 for(const [revision,to] of ['IN_REVIEW','NEGOTIATION','APPROVED'].entries()){
  const moved=await moveApplication(application.id,revision,to);
  assert.equal(moved.ok,true);
 }
 assert.equal((await moveApplication(application.id,0,'WITHDRAWN')).ok,false);
 assert.equal(await enrollApprovedApplication(admin.id,application.id,student.id,3),false);
 // An active trial does not establish a commercial enrollment.
 const trial=await prisma.mentorySubscription.create({data:{userId:student.id,startedAt:now,expiresAt:future,status:'ACTIVE',renewalTermsVersion:'manual-trial-qa'}});
 await prisma.mentoryEnrollment.create({data:{userId:student.id,subscriptionId:trial.id,status:'ACTIVE'}});
 assert.equal(await prisma.user.count({where:eligibleApplicationAccountWhere(student.email,new Date())}),0);
 assert.equal(await enrollApprovedApplication(admin.id,application.id,student.id,3),false);
 const quote=await simulateCommercialQuote('QA_NEW_PIX',1,0,1);
 assert.equal(quote.totalCents,600000);
 assert.equal(await simulateCommercialQuote('QA_NEW_PIX',1,0,2),null);
 const proposal=await createCommercialProposal(application.id,'QA_NEW_PIX',1,0,1,future,null,null,quote);
 assert.ok(proposal);
 const settle=async (id,amount,method)=>{
  assert.equal(await transitionCommercialProposal(id,0,'SENT'),true);
  assert.equal(await transitionCommercialProposal(id,1,'ACCEPTED'),true);
  const contract=await formalizeCommercialContract(id,2,'QA synthetic acceptance '+id,true,[day]);
  assert.ok(contract);
  assert.equal(await formalizeCommercialContract(id,2,'QA duplicate',true,[day]),null);
  const obligation=await prisma.mentoryCommercialReceivable.findFirstOrThrow({where:{contractId:contract}});
  assert.equal(obligation.amountCents,amount);
  assert.equal(await recordCommercialReceipt(obligation.id,0,amount+1,method,'QA excessive',new Date(),true),null);
  assert.equal(await activateCommercialSubscription(contract,student.id,true),null,'No payment must block activation.');
  const partial=await recordCommercialReceipt(obligation.id,0,amount-1,method,'QA partial '+id,new Date(),true);
  assert.ok(partial);
  assert.equal(await reconcileCommercialReceipt(partial,'QA partial reconciliation '+id,true),true);
  assert.equal(await activateCommercialSubscription(contract,student.id,true),null,'Partial payment must block activation.');
  assert.equal(await reverseCommercialReceipt(partial,'QA reversed partial '+id,'QA synthetic reversal',new Date(),true),true);
  assert.equal(await activateCommercialSubscription(contract,student.id,true),null,'Reversed payment must not count.');
  const receipt=await recordCommercialReceipt(obligation.id,2,amount,method,'QA simulated receipt '+id,new Date(),true);
  assert.ok(receipt);
  assert.equal(await recordCommercialReceipt(obligation.id,0,amount,method,'QA duplicate',new Date(),true),null);
  assert.equal(await activateCommercialSubscription(contract,student.id,true),null,'Unreconciled payment must block activation.');
  assert.equal(await reconcileCommercialReceipt(receipt,'QA simulated reconciliation '+id,true),true);
  assert.equal(await reconcileCommercialReceipt(receipt,'QA duplicate reconciliation',true),false);
  return {contract,obligation,receipt};
 };
 const first=await settle(proposal,600000,'PIX');
 assert.equal(await activateCommercialSubscription(first.contract,outsider.id,true),null);
 assert.equal(await activateCommercialSubscription(first.contract,student.id,false),null);
 const subscription=await activateCommercialSubscription(first.contract,student.id,true);
 assert.ok(subscription);
 assert.equal(await activateCommercialSubscription(first.contract,student.id,true),null);
 const original=await prisma.mentoryCommercialSubscription.findUniqueOrThrow({where:{id:subscription},include:{grants:true}});
 for(const [code,months] of [['MENTORY',6],['PCR',12],['WHATSAPP_CLOSED',6]]){
  const grant=original.grants.find(g=>g.serviceCode===code);
  assert.ok(grant);
  assert.deepEqual(grant.endsAt,renewalPeriod(original.startsAt,null,months).endsAt);
  assert.equal(await hasCommercialService(student.id,code),true);
  assert.equal(await hasCommercialService(outsider.id,code),false);
 }
 // Educational access is governed by service grants, not the presence of a legacy subscription.
 const learner={id:student.id,student:false,editor:false};
 const guest={id:outsider.id,student:false,editor:false};
 const staff={id:admin.id,student:false,editor:true};
 const expectStatus=(status)=>error=>error.status===status;
 assert.deepEqual(await premiumAccessEnd(learner),original.grants.find(g=>g.serviceCode==='MENTORY').endsAt);
 assert.deepEqual(await premiumAccessEnd({...learner,student:true}),original.grants.find(g=>g.serviceCode==='MENTORY').endsAt);
 await assert.rejects(premiumAccessEnd(guest),expectStatus(403));
 const module=await prisma.mentoryModule.create({data:{title:'QA Module',status:'PUBLISHED'}});
 const locked=await prisma.mentoryModule.create({data:{title:'QA Draft module',status:'DRAFT'}});
 const makeLesson=(moduleId,status,videoAssetId,duration=120)=>prisma.mentoryLesson.create({data:{moduleId,title:'QA lesson',status,videoAssetId,duration}});
 const published=await makeLesson(module.id,'PUBLISHED','qa-media');
 const draft=await makeLesson(module.id,'DRAFT','qa-draft-media');
 const hidden=await makeLesson(locked.id,'PUBLISHED','qa-hidden-media');
 const missing=await makeLesson(module.id,'PUBLISHED',null);
 const zero=await makeLesson(module.id,'PUBLISHED','qa-zero',0);
 const material=await prisma.mentoryMaterial.create({data:{lessonId:published.id,title:'QA material',type:'TEXT',body:'Synthetic test content'}});
 const draftMaterial=await prisma.mentoryMaterial.create({data:{lessonId:draft.id,title:'QA draft',type:'TEXT',body:'Synthetic test content'}});
 assert.equal((await lessonAccessFor(learner,published.id)).id,published.id);
 for(const item of [draft,hidden,missing,zero])await assert.rejects(lessonAccessFor(learner,item.id),expectStatus(404));
 await assert.rejects(lessonAccessFor(guest,published.id),expectStatus(403));
 await assert.rejects(lessonAccessFor(learner,draft.id,true),expectStatus(403));
 assert.equal((await lessonAccessFor(staff,draft.id,true)).id,draft.id);
 assert.equal((await materialAccessFor(learner,material.id,false)).body,'Synthetic test content');
 await assert.rejects(materialAccessFor(guest,material.id,false),expectStatus(403));
 await assert.rejects(materialAccessFor(learner,draftMaterial.id,false),expectStatus(404));
 assert.equal((await materialAccessFor(staff,draftMaterial.id,true)).id,draftMaterial.id);
 await assert.rejects(saveLessonProgress(guest,published.id,false,{lastPositionSeconds:10}),expectStatus(403));
 await assert.rejects(saveLessonProgress(staff,draft.id,true,{lastPositionSeconds:10}),expectStatus(403));
 await assert.rejects(saveLessonProgress(learner,published.id,false,{lastPositionSeconds:121}),expectStatus(400));
 await assert.rejects(saveLessonProgress(learner,published.id,false,{lastPositionSeconds:10,userId:outsider.id}),expectStatus(400));
 assert.equal((await saveLessonProgress(learner,published.id,false,{lastPositionSeconds:20})).lastPositionSeconds,20);
 const completion=await saveLessonProgress(learner,published.id,false,{lastPositionSeconds:90,completed:true});
 assert.ok(completion.completedAt);
 const auto=await saveLessonProgress(learner,published.id,false,{lastPositionSeconds:100});
 assert.deepEqual(auto.completedAt,completion.completedAt);
 assert.equal(auto.lastPositionSeconds,100);
 const reopened=await saveLessonProgress(learner,published.id,false,{lastPositionSeconds:30,completed:false});
 assert.equal(reopened.completedAt,null);
 assert.equal(await prisma.mentoryLessonProgress.count({where:{userId:outsider.id}}),0);
 const legacy=await prisma.mentorySubscription.create({data:{userId:outsider.id,startedAt:now,expiresAt:future,status:'ACTIVE',renewalTermsVersion:'qa-only'}});
 await prisma.mentoryEnrollment.create({data:{userId:outsider.id,subscriptionId:legacy.id,status:'ACTIVE'}});
 const legacyActor={...guest,student:true};
 assert.deepEqual(await premiumAccessEnd(legacyActor),future);
 await assert.rejects(premiumAccessEnd(legacyActor,future),expectStatus(403));
 await prisma.mentorySubscription.update({where:{id:legacy.id},data:{status:'CANCELED'}});
 await assert.rejects(lessonAccessFor(legacyActor,published.id),expectStatus(403));
 await assert.rejects(premiumAccessEnd(learner,original.endsAt),expectStatus(403));
 console.log('PASS: learning access, released media, preview, private materials, position, completion, legacy and expired/revoked access.');
 assert.equal(await enrollApprovedApplication(admin.id,application.id,student.id,3),true);
 assert.equal(await enrollApprovedApplication(admin.id,application.id,student.id,3),false);
 assert.equal((await prisma.mentoryApplication.findUniqueOrThrow({where:{id:application.id}})).status,'ENROLLED');
 assert.equal(await hasCommercialService(student.id,'MENTORY',original.endsAt),false);
 assert.equal(await hasCommercialService(student.id,'PCR',original.endsAt),true);
 const renewalQuote=await simulateCommercialQuote('QA_RENEW_CARD',1,0,1);
 assert.equal(renewalQuote.totalCents,360000);
 assert.equal(await createCommercialProposal(null,'QA_RENEW_CARD',1,0,1,future,student.id,null,renewalQuote),null);
 const renewalProposal=await createCommercialProposal(null,'QA_RENEW_CARD',1,0,1,future,student.id,subscription,renewalQuote);
 assert.ok(renewalProposal);
 const second=await settle(renewalProposal,360000,'CREDIT_CARD');
 const renewed=await activateCommercialSubscription(second.contract,student.id,true);
 assert.ok(renewed);
 const renewedRow=await prisma.mentoryCommercialSubscription.findUniqueOrThrow({where:{id:renewed},include:{grants:true}});
 assert.deepEqual(renewedRow.startsAt,original.endsAt);
 for(const prior of original.grants){
  const next=renewedRow.grants.find(g=>g.serviceCode===prior.serviceCode);
  assert.deepEqual(next.startsAt,prior.endsAt);
 }
 assert.equal(await hasCommercialService(student.id,'MENTORY',original.endsAt),true);
 assert.equal(await hasCommercialService(student.id,'PCR',original.grants.find(g=>g.serviceCode==='PCR').endsAt),true);
 assert.equal(await createCommercialProposal(null,'QA_RENEW_CARD',1,0,1,future,student.id,subscription,renewalQuote),null);
 let finance=await commercialFinanceSummary();
 assert.equal(finance.contracted,960000);
 assert.equal(finance.net,960000);
 assert.equal(finance.outstanding,0);
 assert.equal(finance.renewalContracted,360000);
 assert.equal(await reverseCommercialReceipt(second.receipt,'QA reversal','QA synthetic reversal',new Date(),true),true);
 finance=await commercialFinanceSummary();
 assert.equal(finance.net,600000);
 assert.equal(finance.outstanding,360000);
 const reversedContract=await prisma.mentoryCommercialContract.findUniqueOrThrow({where:{id:second.contract},include:{receivables:{include:{receipts:{include:{reconciliation:true,reversal:true}}}}}});
 assert.equal(commercialPaymentReadiness(reversedContract.totalCents,reversedContract.receivables).ready,false);
 // Finance and revocation are independent; no silent loss of existing services.
 assert.equal(await hasCommercialService(student.id,'MENTORY',original.endsAt),true);
 globalThis.__qaActor={id:student.id,admin:false};
 assert.equal(await simulateCommercialQuote('QA_NEW_PIX',1,0,1),null);
 assert.equal(await enrollApprovedApplication(student.id,application.id,student.id,4),false);
 console.log('PASS: CRM, verified account, trial exclusion, quote, contract, receipts, reconciliation, unpaid/partial/reversed/unreconciled activation blocks, activation, expiration, renewal, reversal, permissions and finance.');
}finally{delete globalThis.__qaActor;await prisma.$disconnect();}

