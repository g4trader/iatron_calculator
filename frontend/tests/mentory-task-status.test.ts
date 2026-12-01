import assert from "node:assert/strict";
import {it} from "node:test";
import {canTransitionTask,taskStatuses} from "../lib/mentory/task-status";
it("allows only approved task transitions",()=>{
 const allowed=["PENDING:IN_PROGRESS","PENDING:COMPLETED","PENDING:CANCELLED","IN_PROGRESS:PENDING","IN_PROGRESS:COMPLETED","IN_PROGRESS:CANCELLED"];
 for(const from of taskStatuses)for(const to of taskStatuses)assert.equal(canTransitionTask(from,to),allowed.includes(from+":"+to));
 assert.equal(canTransitionTask("UNKNOWN","PENDING"),false);
 assert.equal(canTransitionTask("PENDING","UNKNOWN"),false);
});
