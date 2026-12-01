CREATE TABLE "mentory_applications" (
 "id" TEXT PRIMARY KEY,
 "versionId" TEXT NOT NULL REFERENCES "mentory_form_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "userId" TEXT REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "email" TEXT NOT NULL,
 "answers" JSONB NOT NULL CHECK (jsonb_typeof("answers") = 'object'),
 "status" TEXT NOT NULL DEFAULT 'NEW' CHECK ("status" IN ('NEW','IN_REVIEW','INTERVIEW','NEGOTIATION','APPROVED','ENROLLED','REJECTED','WITHDRAWN')),
 "revision" INTEGER NOT NULL DEFAULT 0 CHECK ("revision" >= 0),
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "mentory_applications_status_createdAt_idx" ON "mentory_applications"("status","createdAt");
CREATE INDEX "mentory_applications_email_idx" ON "mentory_applications"("email");
CREATE INDEX "mentory_applications_userId_idx" ON "mentory_applications"("userId");
CREATE TABLE "mentory_application_events" (
 "id" TEXT PRIMARY KEY,
 "applicationId" TEXT NOT NULL REFERENCES "mentory_applications"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "actorId" TEXT NOT NULL,
 "fromStatus" TEXT NOT NULL CHECK ("fromStatus" IN ('NEW','IN_REVIEW','INTERVIEW','NEGOTIATION','APPROVED','ENROLLED','REJECTED','WITHDRAWN')),
 "toStatus" TEXT NOT NULL CHECK ("toStatus" IN ('NEW','IN_REVIEW','INTERVIEW','NEGOTIATION','APPROVED','ENROLLED','REJECTED','WITHDRAWN')),
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK ("fromStatus" <> "toStatus")
);
CREATE INDEX "mentory_application_events_applicationId_createdAt_idx" ON "mentory_application_events"("applicationId","createdAt");
ALTER TABLE "mentory_applications" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "mentory_application_events" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "mentory_applications", "mentory_application_events" FROM PUBLIC, anon, authenticated;
