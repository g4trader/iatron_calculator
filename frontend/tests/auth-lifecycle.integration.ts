import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test, after } from "node:test";
import { prisma } from "../lib/prisma";
import { hashPassword, verifyPassword } from "../lib/password";
import { createRawToken, hashToken } from "../lib/token";
import { registerUser, verifyEmailToken, requestPasswordReset, resetPassword, resendVerificationEmail } from "../lib/account-auth";
import { createExclusiveUserSession, validateCurrentUserSession, SessionCredentialChangedError } from "../lib/session-control";
import { createMentoryUser, manageMentoryUser } from "../lib/mentory/admin-user-creation";
import { acceptAccountInvite, sendAccountInvite } from "../lib/mentory/account-invite";
import { POST as forgotPassword } from "../app/api/auth/forgot-password/route";
import { POST as resendVerification } from "../app/api/auth/resend-verification/route";

// Hard fail before accessing a non-disposable database. No real email,
// payment, cloud credentials or remote services are used by these fixtures.
const database = new URL(process.env.DATABASE_URL ?? "postgresql://invalid/invalid");
assert.equal(process.env.IATRON_ENV, "ci");
assert.equal(database.hostname, "127.0.0.1");
assert.equal(database.pathname, "/iatron_ci");
assert.equal(process.env.DIRECT_URL, process.env.DATABASE_URL);
process.env.RESEND_API_KEY = "ci-fake-mail-provider";
process.env.AUTH_URL = "http://localhost:3000";
process.env.RATE_LIMIT_ALLOW_MEMORY_FALLBACK = "true";
const messages: {to: string; subject: string; text: string}[] = [];
let failMail = false;
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, init) => {
  assert.equal(String(url), "https://api.resend.com/emails", "unexpected external request in CI");
  const message = JSON.parse(String(init?.body));
  assert.ok(message.to.endsWith("@example.test"), "no real recipients");
  if (failMail) return Response.json({name:"simulated_failure"}, {status:503});
  messages.push(message);
  return Response.json({id:"ci-message"});
};
after(async () => { globalThis.fetch = realFetch; await prisma.$disconnect(); });
const email = () => `${randomUUID()}@example.test`;
const pwd = " ci-password-with-spaces ";
async function user(verified = true) {
  return prisma.user.create({data:{email:email(),name:"CI fixture",emailVerified:verified?new Date():null,passwordCredential:{create:{passwordHash:await hashPassword(pwd)}}}});
}
function linkFor(address: string, subject: string) {
  const message = messages.findLast(m=>m.to===address && m.subject.includes(subject));
  assert.ok(message);
  const url = message.text.match(/http:\/\/localhost:3000\/[^\s]+/);
  assert.ok(url);
  return new URL(url[0]);
}
const token = (url:URL) => {
  const value=url.searchParams.get("token");assert.ok(value);return value;
};
async function oldSession(userId:string, ageHours=48) {
  const createdAt=new Date(Date.now()-ageHours*3600000);
  return prisma.userSession.create({data:{
    userId,sessionKeyHash:hashToken(createRawToken()),createdAt,lastSeenAt:new Date(),
    expiresAt:new Date(Date.now()+86400000),idleExpiresAt:new Date(Date.now()+3600000)
  }});
}

test("registration verifies email once, even with concurrent submissions",async()=>{
  const address=email();
  assert.equal((await registerUser({email:address,password:pwd,name:"CI registration"})).ok,true);
  const created=await prisma.user.findUniqueOrThrow({where:{email:address}});
  assert.equal(created.emailVerified,null);
  const raw=token(linkFor(address,"Confirme seu e-mail"));
  const results=await Promise.all([verifyEmailToken(raw),verifyEmailToken(raw)]);
  assert.equal(results.filter(r=>r.ok).length,1);
  assert.ok((await prisma.user.findUniqueOrThrow({where:{id:created.id}})).emailVerified);
  assert.equal((await verifyEmailToken(raw)).ok,false);
});

test("resend invalidates earlier verification links and cannot reopen a verified account",async()=>{
  const u=await user(false);
  await resendVerificationEmail(u.email!);
  const first=token(linkFor(u.email!,"Confirme seu e-mail"));
  await resendVerificationEmail(u.email!);
  const second=token(linkFor(u.email!,"Confirme seu e-mail"));
  assert.notEqual(first,second);
  assert.equal((await verifyEmailToken(first)).ok,false);
  assert.equal((await verifyEmailToken(second)).ok,true);
  assert.equal((await resendVerificationEmail(u.email!)).status,"noop");
});

test("admin invite is one-time; mismatched tokens and superseded invites fail",async()=>{
  const u=await user(false), other=await user(false);
  assert.equal(await sendAccountInvite(u.id,u.email!),true);
  const first=linkFor(u.email!,"Seu convite");
  assert.equal(await sendAccountInvite(other.id,other.email!),true);
  const otherLink=linkFor(other.email!,"Seu convite");
  assert.equal((await acceptAccountInvite({token:token(first),invite:otherLink.searchParams.get("invite")!,password:pwd})).ok,false);
  await sendAccountInvite(u.id,u.email!);
  const current=linkFor(u.email!,"Seu convite");
  assert.equal((await acceptAccountInvite({token:token(first),invite:first.searchParams.get("invite")!,password:pwd})).ok,false);
  const req={token:token(current),invite:current.searchParams.get("invite")!,password:pwd};
  const results=await Promise.all([acceptAccountInvite(req),acceptAccountInvite(req)]);
  assert.equal(results.filter(r=>r.ok).length,1);
  assert.ok((await prisma.user.findUniqueOrThrow({where:{id:u.id}})).emailVerified);
});

test("staff and student creation separate roles from enrollment; denied edits do not change access",async()=>{
  const admin=await user(), stale=await user();
  await prisma.mentoryRoleGrant.create({data:{userId:admin.id,role:"mentory_admin"}});
  const actor={id:admin.id,admin:true};
  await assert.rejects(createMentoryUser({id:stale.id,admin:false},{name:"Unauthorized",email:email(),profile:"student"}),{status:403});
  // A stale privileged UI flag is insufficient after a server-side revocation.
  await assert.rejects(createMentoryUser({id:stale.id,admin:true},{name:"Unauthorized",email:email(),profile:"student"}),{status:403});
  const student=await createMentoryUser(actor,{name:"CI student",email:email(),profile:"student"});
  assert.equal(student.inviteSent,true);
  assert.equal(await prisma.mentoryRoleGrant.count({where:{userId:student.id}}),0);
  assert.equal(await prisma.mentoryEnrollment.count({where:{userId:student.id}}),0);
  await assert.rejects(createMentoryUser(actor,{name:"CI staff",email:email(),profile:"mentory_admin",stepUpPassword:"incorrect password"}),{status:403});
  const staff=await createMentoryUser(actor,{name:"CI staff",email:email(),profile:"mentory_admin",stepUpPassword:pwd});
  assert.equal(staff.inviteSent,true);
  const record=await prisma.user.findUniqueOrThrow({where:{id:staff.id}});
  assert.equal(record.role,"USER");
  assert.ok(await prisma.mentoryRoleGrant.findUnique({where:{userId_role:{userId:staff.id,role:"mentory_admin"}}}));
  assert.equal(await prisma.mentoryEnrollment.count({where:{userId:staff.id}}),0);
  await assert.rejects(manageMentoryUser(actor,{action:"staff",userId:admin.id,roles:[],stepUpPassword:pwd}),{status:409});
  await manageMentoryUser(actor,{action:"staff",userId:staff.id,roles:[],stepUpPassword:pwd});
  assert.equal(await prisma.mentoryRoleGrant.count({where:{userId:staff.id}}),0);
});

test("concurrent password resets using different links allow only one credential update",async()=>{
  const u=await user();
  const old=await oldSession(u.id);
  await requestPasswordReset(u.email!);
  const first=token(linkFor(u.email!,"Redefina sua senha"));
  await requestPasswordReset(u.email!);
  const second=token(linkFor(u.email!,"Redefina sua senha"));
  const choices=["ci-reset-password-one","ci-reset-password-two"];
  const results=await Promise.all([resetPassword({token:first,password:choices[0]}),resetPassword({token:second,password:choices[1]})]);
  const winner=results.findIndex(r=>r.ok);
  assert.notEqual(winner,-1);
  assert.equal(results.filter(r=>r.ok).length,1);
  const credential=await prisma.passwordCredential.findUniqueOrThrow({where:{userId:u.id}});
  assert.equal(await verifyPassword(choices[winner],credential.passwordHash),true);
  assert.equal(await prisma.passwordResetToken.count({where:{userId:u.id,usedAt:null}}),0);
  assert.equal((await prisma.userSession.findUniqueOrThrow({where:{id:old.id}})).status,"REVOKED");
  assert.equal(messages.filter(m=>m.to===u.email&&m.subject.includes("foi alterada")).length,1);
  await assert.rejects(validateCurrentUserSession(u.id,old.id));
});

test("expired reset link cannot modify password; stale verified credential cannot re-open a session",async()=>{
  const u=await user();
  const credential=await prisma.passwordCredential.findUniqueOrThrow({where:{userId:u.id}});
  const expired=createRawToken();
  await prisma.passwordResetToken.create({data:{userId:u.id,tokenHash:hashToken(expired),expiresAt:new Date(Date.now()-1000)}});
  assert.equal((await resetPassword({token:expired,password:"ci-new-password"})).ok,false);
  await requestPasswordReset(u.email!);
  assert.equal((await resetPassword({token:token(linkFor(u.email!,"Redefina sua senha")),password:"ci-new-password"})).ok,true);
  await assert.rejects(createExclusiveUserSession(u.id,{},credential.passwordHash),SessionCredentialChangedError);
  assert.equal(await prisma.userSession.count({where:{userId:u.id,status:"ACTIVE"}}),0);
});

test("new login revokes older active sessions, including the legacy 24-hour window",async()=>{
  const u=await user();
  const first=await oldSession(u.id,48), second=await oldSession(u.id,2);
  await assert.rejects(validateCurrentUserSession(u.id,first.id));
  const current=await createExclusiveUserSession(u.id);
  assert.equal(await prisma.userSession.count({where:{userId:u.id,status:"ACTIVE",revokedAt:null}}),1);
  assert.equal((await prisma.userSession.findUniqueOrThrow({where:{id:second.id}})).status,"REVOKED");
  await assert.rejects(validateCurrentUserSession(u.id,first.id));
  assert.equal((await validateCurrentUserSession(u.id,current.sessionId,current.sessionKey)).id,current.sessionId);
});

test("email provider failure does not distinguish registered and nonexistent emails",async()=>{
  const u=await user(false);
  function request(address:string) { return new Request("http://localhost:3000/api/auth/recovery",{method:"POST",headers:{"Content-Type":"application/json","x-forwarded-for":"192.0.2.5"},body:JSON.stringify({email:address})}); }
  failMail=true;
  try {
    for(const handler of [forgotPassword,resendVerification]){
      const actual=await handler(request(u.email!));
      const absent=await handler(request(email()));
      assert.equal(actual.status,200);assert.equal(absent.status,200);
      assert.deepEqual(await actual.json(),await absent.json());
    }
  }finally {failMail=false;}
});
