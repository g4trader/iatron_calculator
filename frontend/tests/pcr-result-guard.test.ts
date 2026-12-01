import assert from "node:assert/strict";
import { it } from "node:test";
import { currentPcrResult } from "../lib/pcr-result-guard";
import { calculatePcrLocally } from "../lib/pcr-calculation-engine";
const input={pesoKg:15,idadeAnos:5,idadeMeses:2};
const result=calculatePcrLocally(input);
it("only exposes a matching completed result",()=>{
 assert.equal(currentPcrResult(result,input,false,null),result);
 for(const changed of [{...input,pesoKg:16},{...input,idadeAnos:6},{...input,idadeMeses:3},{...input,pesoKg:NaN},{...input,pesoKg:0},{...input,idadeMeses:12}]) assert.equal(currentPcrResult(result,changed,false,null),null);
 assert.equal(currentPcrResult(result,input,true,null),null);
 assert.equal(currentPcrResult(result,input,false,"Falha"),null);
 assert.equal(currentPcrResult(null,input,false,null),null);
});
