ALTER TABLE "Player" ADD COLUMN "character" TEXT NOT NULL DEFAULT 'Pip';
ALTER TABLE "UserProfile" ADD COLUMN "discoverable" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "FriendBlock" (
  "ownerId" TEXT NOT NULL,
  "targetId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("ownerId", "targetId")
);
CREATE INDEX "FriendBlock_targetId_idx" ON "FriendBlock" ("targetId");

CREATE TABLE "SocialReport" (
  "reporterId" TEXT NOT NULL,
  "targetId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("reporterId", "targetId")
);

CREATE TABLE "RoomInvitation" (
  "senderId" TEXT NOT NULL,
  "receiverId" TEXT NOT NULL,
  "roomCode" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("senderId", "receiverId", "roomCode")
);
CREATE INDEX "RoomInvitation_receiverId_createdAt_idx" ON "RoomInvitation" ("receiverId", "createdAt");
