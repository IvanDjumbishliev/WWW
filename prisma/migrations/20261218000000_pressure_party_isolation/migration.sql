BEGIN;

DROP TABLE IF EXISTS
  "AnswerReport", "DailyQuestion", "Daily", "Round", "Dive",
  "RoomInvitation", "SocialReport", "FriendBlock", "AdminAuditLog",
  "FriendRequest", "UserProfile" CASCADE;

UPDATE "Player"
SET "character" = 'volt'
WHERE "character" NOT IN ('volt', 'forge', 'pulse', 'apex', 'nova', 'aegis', 'cipher', 'prism');

ALTER TABLE "Player" ALTER COLUMN "character" SET DEFAULT 'volt';
ALTER TABLE "Player" RENAME COLUMN "character" TO "avatar";

COMMIT;
