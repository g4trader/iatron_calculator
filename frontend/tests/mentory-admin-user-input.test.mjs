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
