import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { enrollmentDisplayStatus, licenseDisplayStatus, groupAccessRows } from "../lib/mentory/admin-access-display";
const now = new Date("2026-12-21T20:00:00Z");
const past = new Date("2026-12-17T00:00:00Z");
const future = new Date("2027-01-21T00:00:00Z");
describe("access status and history", () => {
  it("classifies enrollments and explicit statuses", () => {
    const sub = { status:"ACTIVE", startedAt:past, expiresAt:future };
    assert.equal(enrollmentDisplayStatus("ACTIVE",sub,now),"active");
    assert.equal(enrollmentDisplayStatus("ACTIVE",{...sub,expiresAt:now},now),"expired");
    assert.equal(enrollmentDisplayStatus("ACTIVE",{...sub,status:"EXPIRED"},now),"expired");
    assert.equal(enrollmentDisplayStatus("PENDING",sub,now),"pending");
    assert.equal(enrollmentDisplayStatus("CANCELED",sub,now),"canceled");
    assert.equal(enrollmentDisplayStatus("ACTIVE",{...sub,startedAt:future},now),"scheduled");
  });
  it("classifies clinical license states", () => {
    const lic = {status:"ACTIVE",startsAt:past,endsAt:future,revokedAt:null};
    assert.equal(licenseDisplayStatus(lic,now),"active");
    assert.equal(licenseDisplayStatus({...lic,endsAt:past},now),"expired");
    assert.equal(licenseDisplayStatus({...lic,status:"INACTIVE"},now),"suspended");
    assert.equal(licenseDisplayStatus({...lic,status:"REVOKED"},now),"revoked");
  });
  it("keeps the new access above older expired entries", () => {
    const rows = [{id:"old", status:"expired" as const,endsAt:past},{id:"new",status:"active" as const,endsAt:future},{id:"pending",status:"pending" as const,endsAt:null}];
    const groups=groupAccessRows(rows);
    assert.deepEqual(groups.active.map(r=>r.id),["new"]);
    assert.deepEqual(groups.upcoming.map(r=>r.id),["pending"]);
    assert.deepEqual(groups.history.map(r=>r.id),["old"]);
  });
});
