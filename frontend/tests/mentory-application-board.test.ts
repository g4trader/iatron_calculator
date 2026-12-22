import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applicationStatuses} from '../lib/mentory/application-status';
import {boardTransition,filterBoardCandidates,groupBoardCandidates,updateBoardCandidate,type BoardCandidate} from '../lib/mentory/application-board';
const card=(id:string,status:string,name:string,email:string,revision=0):BoardCandidate=>({id,status,name,email,revision,createdAt:'2026-12-21T13:00:00.000Z',updatedAt:'2026-12-21T13:00:00.000Z',hasAccount:false});
const candidates=[card('one','NEW','João Médico','joao@example.invalid'),card('two','NEGOTIATION','Maria Silva','maria@example.invalid'),card('three','ENROLLED','Ana Pereira','ana@example.invalid')];
test('Kanban shows every official status even when empty, never loses unexpected records',()=>{
 const groups=groupBoardCandidates(candidates);
 assert.deepEqual(groups.map(col=>col.status),applicationStatuses);
 assert.equal(groups.reduce((sum,col)=>sum+col.cards.length,0),3);
 assert.equal(groups.find(col=>col.status==='NEW')?.cards[0].id,'one');
 assert.equal(groups.find(col=>col.status==='INTERVIEW')?.cards.length,0);
 assert.equal(groupBoardCandidates([...candidates,card('x','HISTORICAL','X','x@example.invalid')]).find(col=>col.status==='UNKNOWN')?.cards.length,1);
});
test('search matches names accent insensitive and email without exposing other answers',()=>{
 assert.deepEqual(filterBoardCandidates(candidates,'JOAO medico').map(c=>c.id),['one']);
 assert.deepEqual(filterBoardCandidates(candidates,'maria@').map(c=>c.id),['two']);
 assert.equal(filterBoardCandidates(candidates,'').length,3);
 assert.equal(filterBoardCandidates(candidates,'not found').length,0);
});
test('moves respect existing state machine and enrollment is a separate flow',()=>{
 assert.equal(boardTransition('NEW','IN_REVIEW'),'move');
 assert.equal(boardTransition('NEGOTIATION','APPROVED'),'move');
 assert.equal(boardTransition('NEW','APPROVED'),'blocked');
 assert.equal(boardTransition('APPROVED','ENROLLED'),'enrollment');
 assert.equal(boardTransition('NEW','ENROLLED'),'blocked');
 for(const status of ['REJECTED','WITHDRAWN','ENROLLED'])for(const destination of applicationStatuses)assert.equal(boardTransition(status,destination),'blocked');
 assert.equal(boardTransition('NEW','UNKNOWN'),'blocked');
});
test('successful move updates one card, newest first; stale result never overrides a more recent revision',()=>{
 const changed=updateBoardCandidate(candidates,'two',{status:'APPROVED',revision:1,updatedAt:'2026-12-22T13:00:00.000Z'});
 assert.equal(changed[0].id,'two');
 assert.equal(changed[0].status,'APPROVED');
 assert.equal(changed[0].revision,1);
 assert.equal(changed.length,3);
 assert.equal(candidates[1].status,'NEGOTIATION');
 assert.equal(updateBoardCandidate(changed,'two',{status:'IN_REVIEW',revision:0,updatedAt:'2026-12-21T12:00:00.000Z'})[0].status,'APPROVED');
});
