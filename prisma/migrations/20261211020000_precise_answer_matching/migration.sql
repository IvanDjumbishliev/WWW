ALTER TABLE "AnswerAlias"
  ADD COLUMN "id" TEXT,
  ADD COLUMN "precise" TEXT;

UPDATE "AnswerAlias" SET "id" = gen_random_uuid()::text;

ALTER TABLE "AnswerAlias"
  ALTER COLUMN "id" SET NOT NULL,
  ALTER COLUMN "id" SET DEFAULT gen_random_uuid()::text,
  DROP CONSTRAINT "AnswerAlias_pkey",
  ADD CONSTRAINT "AnswerAlias_pkey" PRIMARY KEY ("id");

CREATE UNIQUE INDEX "AnswerAlias_answerId_precise_key"
  ON "AnswerAlias"("answerId", "precise");

ALTER TABLE "Round"
  ADD COLUMN "draftVersion" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "rejectedSubmission" TEXT;
