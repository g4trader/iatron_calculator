import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { legacyAccessHref, userProfileHref, resolveProfileSection } from '../lib/mentory/admin-user-navigation.ts';
import { commercialAccessDisplayStatus, enrollmentDisplayStatus, licenseDisplayStatus, groupAccessRows } from '../lib/mentory/admin-access-display.ts';

const now=new Date('2026-12-29T12:00:00Z');
const start=new Date('2026-12-01T00:00:00Z');
const end=new Date('2027-01-01T00:00:00Z');
const past=new Date('2026-12-28T00:00:00Z');
const future=new Date('2026-12-30T00:00:00Z');

test('Legacy user-specific links open the access tab and preserve feedback',()=>{
 const url=new URL(legacyAccessHref({user:'user/a',message:'Licença atualizada'}),'https://example.test');
 assert.equal(url.pathname,'/mentory/admin/usuarios/user%2Fa');
 assert.equal(url.searchParams.get('tab'),'acessos');
 assert.equal(url.searchParams.get('message'),'Licença atualizada');
 assert.equal(url.hash,'#acessos');
});

test('Legacy global access list redirects to user directory and retains search filters',()=>{
 const url=new URL(legacyAccessHref({q:'Ana',product:'pcr',mode:'commercial',status:'expired',page:'2'}),'https://example.test');
 assert.equal(url.pathname,'/mentory/admin/usuarios');
 for(const [key,value] of Object.entries({access:'1',q:'Ana',product:'pcr',mode:'commercial',status:'expired',page:'2'}))assert.equal(url.searchParams.get(key),value);
});

test('Profile routes retain context after actions and preserve historical deep links',()=>{
 assert.equal(userProfileHref('abc','acessos',{error:'Falha'}),'/mentory/admin/usuarios/abc?tab=acessos&error=Falha#acessos');
 const sections=['visao-geral','cadastro','acessos','permissoes','comercial','jornada'];
 assert.equal(resolveProfileSection('#servicos',sections,'visao-geral'),'acessos');
 assert.equal(resolveProfileSection('#tarefas',sections,'visao-geral'),'jornada');
 assert.equal(resolveProfileSection('#acompanhamento',sections,'cadastro'),'visao-geral');
 assert.equal(resolveProfileSection('#onboarding',['cadastro','acessos','permissoes','historico'],'cadastro'),'cadastro');
});

test('Commercial grant validity uses start, end, contract and revocation',()=>{
 const base={startsAt:start,endsAt:end,revokedAt:null,subscription:{startsAt:start,revokedAt:null,contract:{status:'FORMALIZED'}}};
 assert.equal(commercialAccessDisplayStatus(base,now),'active');
 assert.equal(commercialAccessDisplayStatus({...base,endsAt:past},now),'expired');
 assert.equal(commercialAccessDisplayStatus({...base,startsAt:future},now),'scheduled');
 assert.equal(commercialAccessDisplayStatus({...base,subscription:{...base.subscription,startsAt:future}},now),'scheduled');
 assert.equal(commercialAccessDisplayStatus({...base,subscription:{...base.subscription,revokedAt:past}},now),'revoked');
 assert.equal(commercialAccessDisplayStatus({...base,revokedAt:past},now),'revoked');
 assert.equal(commercialAccessDisplayStatus({...base,subscription:{...base.subscription,contract:{status:'CANCELED'}}},now),'inactive');
});

test('Expired legacy enrollment and suspended clinical license remain identifiable',()=>{
 const expired=enrollmentDisplayStatus('ACTIVE',{status:'ACTIVE',startedAt:start,expiresAt:past},now);
 const suspended=licenseDisplayStatus({status:'INACTIVE',startsAt:start,endsAt:end,revokedAt:past},now);
 assert.equal(expired,'expired');assert.equal(suspended,'suspended');
 const rows=groupAccessRows([{id:'legacy',status:expired,endsAt:past},{id:'license',status:suspended,endsAt:end},{id:'active',status:'active',endsAt:end}]);
 assert.equal(rows.active.length,1);assert.equal(rows.history.length,2);
});

test('Navigation and forms route to the integrated account, retaining protected actions',()=>{
 const get=(path)=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
 const shell=get('components/mentory/Shell.tsx');
 assert.doesNotMatch(shell,/href:'\/mentory\/admin\/acessos',label:'Acessos'/);
 const route=get('app/mentory/admin/acessos/page.tsx');
 assert.match(route,/if\(!actor.admin\)redirect|if \(!actor.admin\) redirect/);
 assert.match(route,/redirect\(legacyAccessHref/);
 const profile=get('app/mentory/admin/usuarios/[id]/page.tsx');
 assert.equal((profile.match(/<UserAccessPanel /g)||[]).length,2);
 assert.doesNotMatch(profile,/\/mentory\/admin\/acessos\?user=/);
 const actions=get('app/mentory/admin/acessos/actions.ts');
 assert.match(actions,/userProfileHref\(userId, "acessos", params\)/);
 assert.match(actions,/validateAdminStepUp/);
 assert.match(actions,/Licença não pertence a este cadastro/);
 const panel=get('app/mentory/admin/usuarios/[id]/UserAccessPanel.tsx');
 for(const name of ['GrantAccess','GrantMentory','extendLicenseAction','updateLicenseStatusAction','confirmCommunityMembership','revokeCommercialAccess'])assert.match(panel,new RegExp(name));
});

test('Access filters accept known values and keep compound constraints within one record',async()=>{
 const {registerHooks}=await import('node:module');
 const hook=registerHooks({resolve(specifier,context,nextResolve){
   return nextResolve(specifier==='@/lib/clinical-products'?new URL('../lib/clinical-products.ts',import.meta.url).href:specifier,context);
 }});
 try {
  const {parseAccessFilters,userAccessFilter}=await import('../lib/mentory/admin-user-access-filter.ts');
  assert.deepEqual(userAccessFilter(parseAccessFilters({}),now),{});
  assert.deepEqual(parseAccessFilters({product:'bad',status:'bad',mode:'bad',access:'false'}),{access:'',product:'',status:'',mode:''});
  const query=userAccessFilter(parseAccessFilters({product:'pcr',status:'expired',mode:'commercial'}),now);
  const license=query.OR.find(entry=>entry.licenses).licenses.some;
  assert.deepEqual(license.AND[1],{clinicalProduct:'pcr'});
  assert.deepEqual(license.AND[2],{origin:'BILLING'});
  const commercial=query.OR.find(entry=>entry.commercialSubscriptions).commercialSubscriptions.some;
  assert.equal(commercial.grants.some.serviceCode,'PCR');
  assert.deepEqual(commercial.grants.some.endsAt,{lte:now});
  assert.equal(commercial.contract.status,'FORMALIZED');
  assert.deepEqual(userAccessFilter(parseAccessFilters({product:'mentory',mode:'manual'}),now),{OR:[]});
 } finally {hook.deregister();}
});
