CREATE TABLE public.mentory_student_interactions (
"id" TEXT PRIMARY KEY,
"userId" TEXT NOT NULL REFERENCES public."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
"actorId" TEXT NOT NULL REFERENCES public."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
"kind" TEXT NOT NULL CHECK ("kind" IN ('WHATSAPP','PHONE','MEETING','EMAIL','NOTE')),
"body" TEXT NOT NULL CHECK (char_length(btrim("body")) BETWEEN 2 AND 4000),
"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "mentory_student_interactions_userId_createdAt_idx" ON public.mentory_student_interactions("userId","createdAt");
CREATE INDEX "mentory_student_interactions_actorId_idx" ON public.mentory_student_interactions("actorId");
ALTER TABLE public.mentory_student_interactions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.mentory_student_interactions FROM anon, authenticated;
