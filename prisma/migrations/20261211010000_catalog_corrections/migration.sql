BEGIN;

-- Serialize revision creation with catalog imports. Only new snapshots are written.
LOCK TABLE "QuestionVersion" IN SHARE ROW EXCLUSIVE MODE;

CREATE TEMP TABLE catalog_revisions ON COMMIT DROP AS
SELECT old_id, gen_random_uuid()::text AS new_id, "questionId", revision + 1 AS revision,
       "scoringVersion",
       CASE WHEN region_prompt THEN
         regexp_replace(prompt, '^Which UN member state is in the (.+) statistical subregion[?]$',
                        'Which UN member state is listed in the \1 subregion in the Countries reference?')
       ELSE prompt END AS prompt,
       CASE WHEN region_prompt THEN array_remove(sources, 'https://unstats.un.org/unsd/methodology/m49/')
       ELSE sources END AS sources,
       CASE WHEN prompt LIKE 'Which UN member state %' AND "questionId" IN
         ('border-ita', 'region-southern-europe', 'country-language-italian') THEN 'vaticancity'
       END AS excluded_answer
FROM (
  SELECT DISTINCT ON ("questionId") id AS old_id, "questionId", revision, "scoringVersion",
         prompt, sources,
         "questionId" LIKE 'region-%'
           AND prompt ~ '^Which UN member state is in the .+ statistical subregion[?]$'
           AND 'https://unstats.un.org/unsd/methodology/m49/' = ANY(sources) AS region_prompt
  FROM "QuestionVersion"
  ORDER BY "questionId", revision DESC
) latest
WHERE region_prompt OR "questionId" IN (
  'border-ita', 'region-southern-europe', 'country-language-italian', 'nobel-medicine-2000',
  'oscar-best-picture-2010', 'oscar-cinematography-2010', 'oscar-directing-2010',
  'dex-gen-1', 'dex-type-poison', 'dex-ability-poison-point', 'dex-ability-rivalry'
);

INSERT INTO "QuestionVersion" (id, "questionId", revision, "scoringVersion", prompt, sources)
SELECT new_id, "questionId", revision, "scoringVersion", prompt, sources FROM catalog_revisions;

CREATE TEMP TABLE catalog_answers ON COMMIT DROP AS
SELECT a.id AS old_id, gen_random_uuid()::text AS new_id, revision.new_id AS "versionId",
       revision."questionId",
       CASE WHEN fix.omura THEN 'Satoshi Ōmura' ELSE a.canonical END AS canonical,
       CASE WHEN fix.omura THEN 'satoshiomura' ELSE a.normalized END AS normalized,
       CASE
         WHEN a.normalized = 'sanmarino' AND EXISTS (
           SELECT 1 FROM "Answer" excluded WHERE excluded."versionId" = a."versionId"
             AND excluded.normalized = revision.excluded_answer AND excluded.points = 100
         ) THEN 100
         WHEN revision."questionId" IN ('dex-type-poison', 'dex-ability-poison-point', 'dex-ability-rivalry')
           AND a.normalized = 'nidoranmale' AND a.points IN (30, 35)
         THEN CASE WHEN revision."scoringVersion" = 1 THEN 15 ELSE 10 END
         ELSE a.points
       END AS points,
       a.fact, fix.omura
FROM catalog_revisions revision
JOIN "Answer" a ON a."versionId" = revision.old_id
CROSS JOIN LATERAL (
  SELECT revision."questionId" = 'nobel-medicine-2000' AND a.normalized = 'satoshi332mura'
    AND NOT EXISTS (
      SELECT 1 FROM "Answer" sibling
      LEFT JOIN "AnswerAlias" alias ON alias."answerId" = sibling.id AND alias.normalized = 'satoshiomura'
      WHERE sibling."versionId" = revision.old_id AND sibling.id <> a.id
        AND (sibling.normalized = 'satoshiomura' OR alias."answerId" IS NOT NULL)
    ) AS omura
) fix
WHERE a.normalized IS DISTINCT FROM revision.excluded_answer;

INSERT INTO "Answer" (id, "versionId", canonical, normalized, points, fact)
SELECT new_id, "versionId", canonical, normalized, points, fact FROM catalog_answers;

INSERT INTO "AnswerAlias" ("answerId", normalized)
SELECT a.new_id, alias.normalized
FROM catalog_answers a JOIN "AnswerAlias" alias ON alias."answerId" = a.old_id
WHERE NOT (a.omura AND alias.normalized = '332mura');

INSERT INTO "AnswerAlias" ("answerId", normalized)
SELECT a.new_id, reviewed.alias
FROM catalog_answers a
JOIN (VALUES
  ('nobel-medicine-2000', 'satoshiomura', 'omura'),
  ('oscar-best-picture-2010', 'birdmanortheunexpectedvirtueofignorance', 'birdman'),
  ('oscar-cinematography-2010', 'birdmanortheunexpectedvirtueofignorance', 'birdman'),
  ('oscar-directing-2010', 'birdmanortheunexpectedvirtueofignorance', 'birdman'),
  ('dex-gen-1', 'bulbasaur', 'bulbasuar'),
  ('dex-gen-1', 'charmander', 'charmadner'),
  ('dex-gen-1', 'pikachu', 'pikahcu')
) reviewed(question, canonical, alias)
ON reviewed.question = a."questionId" AND reviewed.canonical = a.normalized
WHERE NOT EXISTS (
  SELECT 1 FROM "Answer" sibling
  LEFT JOIN "AnswerAlias" alias ON alias."answerId" = sibling.id AND alias.normalized = reviewed.alias
  WHERE sibling."versionId" = a."versionId"
    AND (sibling.normalized = reviewed.alias OR alias."answerId" IS NOT NULL)
);

COMMIT;
