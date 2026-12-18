CREATE TABLE "RateBucket" (
    "key" TEXT NOT NULL,
    "window" TIMESTAMP(3) NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 1,
    CONSTRAINT "RateBucket_pkey" PRIMARY KEY ("key","window")
);

CREATE INDEX "RateBucket_window_idx" ON "RateBucket"("window");
