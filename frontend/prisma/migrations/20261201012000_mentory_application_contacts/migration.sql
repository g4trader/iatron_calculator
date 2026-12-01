CREATE TABLE "mentory_application_contacts" (
"id" TEXT PRIMARY KEY,
"applicationId" TEXT NOT NULL REFERENCES "mentory_applications"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
"actorId" TEXT NOT NULL,
"kind" TEXT NOT NULL CHECK ("kind" IN ('WHATSAPP','INTERVIEW','PROPOSAL','OBJECTION','NOTE','FOLLOW_UP')),
"body" TEXT NOT NULL CHECK (char_length("body") BETWEEN 2 AND 4000),
"followUpAt" TIMESTAMP(3),
"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "mentory_application_contacts_applicationId_createdAt_idx" ON "mentory_application_contacts"("applicationId","createdAt");
CREATE INDEX "mentory_application_contacts_followUpAt_idx" ON "mentory_application_contacts"("followUpAt");
ALTER TABLE "mentory_application_contacts" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "mentory_application_contacts" FROM PUBLIC, anon, authenticated;
