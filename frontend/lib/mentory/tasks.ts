import { prisma } from "@/lib/prisma";
import { pageIdentity } from "@/lib/mentory/server";
import { canTransitionTask, taskCategories, taskPriorities } from "./task-status";
export async function eligibleTaskAssignees() {
 const actor=await pageIdentity();
 if(!actor.admin) throw new Error("Acesso negado");
 return prisma.user.findMany({where:{adminStatus:"ACTIVE",mentoryRoles:{some:{role:"mentory_admin"}}},select:{id:true,name:true,email:true},orderBy:{name:"asc"}});
}
export async function createStudentTask(userId:string, form:FormData) {
 const actor=await pageIdentity();
 if(!actor.admin) throw new Error("Acesso negado");
 const title=String(form.get("title")??"").trim(), body=String(form.get("body")??"").trim();
 const category=String(form.get("category")??""), priority=String(form.get("priority")??"");
 const date=String(form.get("dueAt")??"");
 const dueAt=new Date(date+"T23:59:59-03:00");
 if(title.length<3||title.length>150||body.length>4000||!taskCategories.some(x=>x===category)||!taskPriorities.some(x=>x===priority)||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(dueAt.getTime())||new Date(date+"T00:00:00Z").toISOString().slice(0,10)!==date) return false;
 if(!await prisma.user.findUnique({where:{id:userId},select:{id:true}})) return false;
 const assigneeId=String(form.get("assigneeId")??actor.id);
 return prisma.$transaction(async tx=>{
 const eligible=await tx.user.findFirst({where:{id:assigneeId,adminStatus:"ACTIVE",mentoryRoles:{some:{role:"mentory_admin"}}},select:{id:true}});
 if(!eligible)return false;
 const task=await tx.mentoryStudentTask.create({data:{userId,creatorId:actor.id,assigneeId,title,body,category,priority,dueAt,events:{create:{actorId:actor.id,toStatus:"PENDING"}}}});
 if(assigneeId!==actor.id) await tx.mentoryAuditLog.create({data:{actorId:actor.id,action:"TASK_DELEGATED",entityId:task.id,metadata:{previousAssigneeId:null,assigneeId}}});
 return true;
 });
}
export async function transitionStudentTask(userId:string,taskId:string,revision:number,to:string) {
 const actor=await pageIdentity();
 if(!actor.admin) throw new Error("Acesso negado");
 if(!Number.isSafeInteger(revision)||revision<0) return false;
 return prisma.$transaction(async tx=>{
 const task=await tx.mentoryStudentTask.findFirst({where:{id:taskId,userId,revision}});
 if(!task||!canTransitionTask(task.status,to)) return false;
 const updated=await tx.mentoryStudentTask.updateMany({where:{id:taskId,userId,revision,status:task.status},data:{status:to,revision:{increment:1}}});
 if(updated.count!==1)return false;
 await tx.mentoryStudentTaskEvent.create({data:{taskId,actorId:actor.id,fromStatus:task.status,toStatus:to}});
 return true;
 });
}

export async function reassignStudentTask(userId:string,taskId:string,revision:number,assigneeId:string) {
 const actor=await pageIdentity();
 if(!actor.admin)throw new Error("Acesso negado");
 if(!Number.isSafeInteger(revision)||revision<0)return false;
 return prisma.$transaction(async tx=>{
 const eligible=await tx.user.findFirst({where:{id:assigneeId,adminStatus:"ACTIVE",mentoryRoles:{some:{role:"mentory_admin"}}},select:{id:true}});
 if(!eligible)return false;
 const task=await tx.mentoryStudentTask.findFirst({where:{id:taskId,userId,revision,status:{in:["PENDING","IN_PROGRESS"]}}});
 if(!task||task.assigneeId===assigneeId)return false;
 const updated=await tx.mentoryStudentTask.updateMany({where:{id:taskId,userId,revision,status:task.status},data:{assigneeId,revision:{increment:1}}});
 if(updated.count!==1)return false;
 await tx.mentoryAuditLog.create({data:{actorId:actor.id,action:"TASK_REASSIGNED",entityId:taskId,metadata:{previousAssigneeId:task.assigneeId,assigneeId}}});
 return true;
 });
}
