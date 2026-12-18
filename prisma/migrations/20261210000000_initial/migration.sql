-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "Player" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Player_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Question" (
    "id" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "subcategory" TEXT NOT NULL,
    "difficulty" TEXT NOT NULL,
    "published" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Question_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QuestionVersion" (
    "id" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "revision" INTEGER NOT NULL,
    "prompt" TEXT NOT NULL,
    "sources" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "QuestionVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Answer" (
    "id" TEXT NOT NULL,
    "versionId" TEXT NOT NULL,
    "canonical" TEXT NOT NULL,
    "normalized" TEXT NOT NULL,
    "points" INTEGER NOT NULL,
    "fact" TEXT,

    CONSTRAINT "Answer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AnswerAlias" (
    "answerId" TEXT NOT NULL,
    "normalized" TEXT NOT NULL,

    CONSTRAINT "AnswerAlias_pkey" PRIMARY KEY ("answerId","normalized")
);

-- CreateTable
CREATE TABLE "Dive" (
    "id" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "pack" TEXT,
    "day" TEXT,
    "competitive" BOOLEAN NOT NULL DEFAULT false,
    "score" INTEGER NOT NULL DEFAULT 0,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "Dive_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Round" (
    "id" TEXT NOT NULL,
    "diveId" TEXT NOT NULL,
    "versionId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "deadline" TIMESTAMP(3),
    "draft" TEXT NOT NULL DEFAULT '',
    "submittedAt" TIMESTAMP(3),
    "submission" TEXT,
    "canonical" TEXT,
    "points" INTEGER,
    "expired" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Round_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Daily" (
    "day" TEXT NOT NULL,

    CONSTRAINT "Daily_pkey" PRIMARY KEY ("day")
);

-- CreateTable
CREATE TABLE "DailyQuestion" (
    "day" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "versionId" TEXT NOT NULL,

    CONSTRAINT "DailyQuestion_pkey" PRIMARY KEY ("day","position")
);

-- CreateTable
CREATE TABLE "AnswerReport" (
    "id" TEXT NOT NULL,
    "roundId" TEXT NOT NULL,
    "answer" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AnswerReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PressureRoom" (
    "code" TEXT NOT NULL,
    "state" JSONB NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PressureRoom_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "PressureMatch" (
    "id" TEXT NOT NULL,
    "roomCode" TEXT NOT NULL,
    "winnerId" TEXT NOT NULL,
    "players" JSONB NOT NULL,
    "playedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PressureMatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserProfile" (
    "id" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'player',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FriendRequest" (
    "senderId" TEXT NOT NULL,
    "receiverId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FriendRequest_pkey" PRIMARY KEY ("senderId","receiverId")
);

-- CreateTable
CREATE TABLE "AdminAuditLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "target" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdminAuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Question_published_category_idx" ON "Question"("published", "category");

-- CreateIndex
CREATE UNIQUE INDEX "QuestionVersion_questionId_revision_key" ON "QuestionVersion"("questionId", "revision");

-- CreateIndex
CREATE UNIQUE INDEX "Answer_versionId_normalized_key" ON "Answer"("versionId", "normalized");

-- CreateIndex
CREATE INDEX "Dive_playerId_completedAt_idx" ON "Dive"("playerId", "completedAt");

-- CreateIndex
CREATE INDEX "Dive_day_competitive_score_idx" ON "Dive"("day", "competitive", "score");

-- CreateIndex
CREATE UNIQUE INDEX "Round_diveId_position_key" ON "Round"("diveId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "AnswerReport_roundId_key" ON "AnswerReport"("roundId");

-- CreateIndex
CREATE INDEX "PressureRoom_expiresAt_idx" ON "PressureRoom"("expiresAt");

-- CreateIndex
CREATE INDEX "PressureMatch_winnerId_playedAt_idx" ON "PressureMatch"("winnerId", "playedAt");

-- CreateIndex
CREATE UNIQUE INDEX "UserProfile_username_key" ON "UserProfile"("username");

-- CreateIndex
CREATE UNIQUE INDEX "UserProfile_playerId_key" ON "UserProfile"("playerId");

-- CreateIndex
CREATE INDEX "FriendRequest_receiverId_status_idx" ON "FriendRequest"("receiverId", "status");

-- AddForeignKey
ALTER TABLE "QuestionVersion" ADD CONSTRAINT "QuestionVersion_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "Question"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Answer" ADD CONSTRAINT "Answer_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "QuestionVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnswerAlias" ADD CONSTRAINT "AnswerAlias_answerId_fkey" FOREIGN KEY ("answerId") REFERENCES "Answer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Dive" ADD CONSTRAINT "Dive_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Round" ADD CONSTRAINT "Round_diveId_fkey" FOREIGN KEY ("diveId") REFERENCES "Dive"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Round" ADD CONSTRAINT "Round_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "QuestionVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyQuestion" ADD CONSTRAINT "DailyQuestion_day_fkey" FOREIGN KEY ("day") REFERENCES "Daily"("day") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyQuestion" ADD CONSTRAINT "DailyQuestion_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "QuestionVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnswerReport" ADD CONSTRAINT "AnswerReport_roundId_fkey" FOREIGN KEY ("roundId") REFERENCES "Round"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

