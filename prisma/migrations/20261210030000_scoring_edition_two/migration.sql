BEGIN;

ALTER TABLE "QuestionVersion" ADD COLUMN "scoringVersion" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "QuestionVersion" ALTER COLUMN "scoringVersion" SET DEFAULT 2;

CREATE TEMP TABLE scoring_versions ON COMMIT DROP AS
SELECT old_id, gen_random_uuid()::text AS new_id, "questionId", revision + 1 AS revision, prompt, sources
FROM (
  SELECT DISTINCT ON ("questionId") id AS old_id, "questionId", revision, prompt, sources
  FROM "QuestionVersion"
  ORDER BY "questionId", revision DESC
) latest;

INSERT INTO "QuestionVersion" (id, "questionId", revision, prompt, sources, "scoringVersion")
SELECT new_id, "questionId", revision, prompt, sources, 2 FROM scoring_versions;

CREATE TEMP TABLE scoring_answers ON COMMIT DROP AS
SELECT a.id AS old_id, gen_random_uuid()::text AS new_id, versions.new_id AS "versionId",
       a.canonical, a.normalized, a.fact,
       CASE
         WHEN a.points <> 100 AND editorial.question IS NOT NULL THEN 15
         WHEN a.points = 15 THEN 10
         WHEN a.points = 35 THEN 30
         ELSE a.points
       END AS points
FROM "Answer" a
JOIN scoring_versions versions ON a."versionId" = versions.old_id
LEFT JOIN (VALUES
    ('original-1', 'helium'),
    ('original-9', 'sulfur'),
    ('original-9', 'potassium'),
    ('original-9', 'tungsten'),
    ('original-13', 'ganymede'),
    ('original-16', 'ceres'),
    ('original-19', '1000'),
    ('ring-planets', 'jupiter'),
    ('dex-gen-1', 'ditto'),
    ('dex-gen-1', 'magikarp'),
    ('dex-gen-1', 'psyduck'),
    ('border-deu', 'poland'),
    ('border-deu', 'czechia'),
    ('ancient-seven-wonders', 'colossusofrhodes')
) editorial(question, normalized) ON editorial.question = versions."questionId" AND editorial.normalized = a.normalized;

INSERT INTO "Answer" (id, "versionId", canonical, normalized, points, fact)
SELECT new_id, "versionId", canonical, normalized, points, fact FROM scoring_answers;

INSERT INTO "AnswerAlias" ("answerId", normalized)
SELECT answers.new_id, alias.normalized
FROM "AnswerAlias" alias JOIN scoring_answers answers ON alias."answerId" = answers.old_id;

-- Future schedules can use the new scoring. Active UTC days and older archives keep their original snapshots.
UPDATE "DailyQuestion" daily SET "versionId" = versions.new_id
FROM scoring_versions versions
WHERE daily."versionId" = versions.old_id
  AND daily.day > to_char(CURRENT_TIMESTAMP AT TIME ZONE 'UTC', 'YYYY-MM-DD');

COMMIT;
