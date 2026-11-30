CREATE TABLE "mentory_form_versions" (
 "id" TEXT PRIMARY KEY, "formKey" TEXT NOT NULL, "version" INTEGER NOT NULL CHECK ("version" > 0),
 "status" TEXT NOT NULL DEFAULT 'draft' CHECK ("status" IN ('draft','published')),
 "definition" JSONB NOT NULL CHECK (jsonb_typeof("definition") = 'object'),
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "publishedAt" TIMESTAMP(3),
 CHECK (("status" = 'published') = ("publishedAt" IS NOT NULL))
);
CREATE UNIQUE INDEX "mentory_form_versions_formKey_version_key" ON "mentory_form_versions"("formKey","version");
CREATE TABLE "mentory_form_submissions" (
 "id" TEXT PRIMARY KEY, "versionId" TEXT NOT NULL REFERENCES "mentory_form_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "answers" JSONB NOT NULL CHECK (jsonb_typeof("answers") = 'object'),
 "revision" INTEGER NOT NULL DEFAULT 0 CHECK ("revision" >= 0),
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 "submittedAt" TIMESTAMP(3)
);
CREATE UNIQUE INDEX "mentory_form_submissions_versionId_userId_key" ON "mentory_form_submissions"("versionId","userId");
CREATE INDEX "mentory_form_submissions_userId_idx" ON "mentory_form_submissions"("userId");
ALTER TABLE "mentory_form_versions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "mentory_form_submissions" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "mentory_form_versions", "mentory_form_submissions" FROM PUBLIC, anon, authenticated;
