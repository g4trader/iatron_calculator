import test from 'node:test';
import assert from 'node:assert/strict';
import {validateAdminUserInput} from '../lib/mentory/admin-user-input.ts';

test('normaliza nome e e-mail e aceita cadastro sem telefone',()=>{
  assert.deepEqual(validateAdminUserInput({name:' Maria Silva ',email:' MARIA@EXAMPLE.COM ',whatsapp:''}),{ok:true,data:{name:'Maria Silva',email:'maria@example.com'}});
});
test('normaliza WhatsApp brasileiro com DDD',()=>{
  assert.equal(validateAdminUserInput({name:'Maria',email:'maria@example.com',whatsapp:'(51) 99999-9999'}).data?.whatsapp,'+5551999999999');
  assert.equal(validateAdminUserInput({name:'Maria',email:'maria@example.com',whatsapp:'+55 (51) 99999-9999'}).data?.whatsapp,'+5551999999999');
});
test('rejeita campos inválidos e tentativas de enviar permissões ou licenças',()=>{
  for(const input of [null,[],{}, {name:'M',email:'maria@example.com'}, {name:'Maria',email:'invalid'}, {name:'Maria',email:'maria@example.com',whatsapp:'abc123'}, {name:'Maria',email:'maria@example.com',whatsapp:'51999'}, {name:'Maria',email:'maria@example.com',role:'ADMIN'}, {name:'Maria',email:'maria@example.com',emailVerified:true}, {name:'Maria',email:'maria@example.com',license:'commercial'}])assert.equal(validateAdminUserInput(input).ok,false);
});


import {staffRoles,staffTransitionAllowed,isStaffSuspended,profileLabels} from '../lib/mentory/admin-user-input.ts';
test('perfis da equipe exigem a senha atual; aluno e conta não concedem permissões',()=>{
  for(const profile of ['mentory_admin','mentory_editor','mentory_enrollment_manager']){
    assert.equal(validateAdminUserInput({name:'Maria',email:'maria@example.com',profile}).ok,false);
    assert.equal(validateAdminUserInput({name:'Maria',email:'maria@example.com',profile,stepUpPassword:'senha-confirmada'}).ok,true);
  }
  for(const profile of ['student','account']){
    assert.equal(validateAdminUserInput({name:'Maria',email:'maria@example.com',profile}).ok,true);
    assert.equal(validateAdminUserInput({name:'Maria',email:'maria@example.com',profile,stepUpPassword:'senha'}).ok,false);
  }
  for(const profile of ['ADMIN','superadmin','mentory_student','invalid',null])assert.equal(validateAdminUserInput({name:'Maria',email:'maria@example.com',profile}).ok,false);
});
test('permissões administrativas não incluem o perfil do aluno ou permissões globais',()=>{
  assert.deepEqual(staffRoles(['mentory_student','mentory_admin','ADMIN','mentory_editor','mentory_admin']),['mentory_admin','mentory_editor']);
  assert.equal(profileLabels.mentory_admin,'Administrador');
});
test('bloqueia retirada da própria administração e retirada do último admin',()=>{
  assert.equal(staffTransitionAllowed('a','a',['mentory_admin'],[],1),false);
  assert.equal(staffTransitionAllowed('a','b',['mentory_admin'],[],0),false);
  assert.equal(staffTransitionAllowed('a','b',['mentory_admin'],['mentory_editor'],1),true);
  assert.equal(staffTransitionAllowed('a','b',['mentory_editor'],[],0),true);
});
test('suspensão da equipe não transforma conta em aluno e permite reconhecer estado anterior',()=>{
  assert.equal(isStaffSuspended([],['mentory_admin']),true);
  assert.equal(isStaffSuspended([],['mentory_student']),false);
  assert.equal(isStaffSuspended(['mentory_editor'],['mentory_admin']),false);
});

import {readFileSync} from 'node:fs';
const source=(path)=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
test('concessão de equipe é separada da matrícula e a rota antiga não contorna a confirmação',()=>{
 const create=source('lib/mentory/admin-user-creation.ts');
 assert.match(create,/if\(isStaffRole\(profile\)\)await stepUp/);
 assert.match(create,/role:Role\.USER/);
 assert.match(create,/tx\.mentoryRoleGrant\.create/);
 assert.doesNotMatch(create,/tx\.(mentoryEnrollment|mentorySubscription|license)\.create/);
 assert.match(create,/staffTransitionAllowed\(actor\.id,userId,previous,next,otherAdmins\)/);
 assert.match(source('lib/mentory/mutations.ts'),/if \(v\.action === 'role'\) throw new MentoryError/);
 const api=source('app/api/mentory/[[...path]]/route.ts');
 assert.match(api,/if\(!actor\.enrollmentManager\) throw new MentoryError/);
 assert.match(api,/if\(!actor\.admin&&type==='commercial'\)/);
 assert.doesNotMatch(source('components/mentory/Admin.tsx'),/ID de usuário<input/);
});
test('ativação por convite exige dois tokens não usados, da mesma conta e dentro da validade',()=>{
 const invite=source('lib/mentory/account-invite.ts');
 assert.match(invite,/reset\.userId!==verification\.userId/);
 assert.match(invite,/reset\.usedAt\|\|verification\.usedAt/);
 assert.match(invite,/reset\.expiresAt<=now\|\|verification\.expiresAt<=now/);
 assert.match(invite,/emailVerified:now,passwordCredential:/);
 assert.match(invite,/user\.invite\.accepted/);
});
