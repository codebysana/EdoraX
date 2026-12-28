-- CreateTable
CREATE TABLE "GameDay" (
    "gameId" VARCHAR(40) NOT NULL,
    "day" DATE NOT NULL,
    "puzzle" JSONB NOT NULL,
    "puzzleKey" VARCHAR(200) NOT NULL,
    "settledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GameDay_pkey" PRIMARY KEY ("gameId","day")
);

-- CreateTable
CREATE TABLE "GameAttempt" (
    "userId" TEXT NOT NULL,
    "gameId" VARCHAR(40) NOT NULL,
    "day" DATE NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "solvedAt" TIMESTAMP(3),
    "seconds" INTEGER,
    "wrongTries" INTEGER NOT NULL DEFAULT 0,
    "answer" JSONB,

    CONSTRAINT "GameAttempt_pkey" PRIMARY KEY ("userId","gameId","day")
);

-- CreateTable
CREATE TABLE "GameWin" (
    "userId" TEXT NOT NULL,
    "gameId" VARCHAR(40) NOT NULL,
    "day" DATE NOT NULL,
    "seconds" INTEGER NOT NULL,

    CONSTRAINT "GameWin_pkey" PRIMARY KEY ("userId","gameId","day")
);

-- CreateIndex
CREATE INDEX "GameDay_gameId_settledAt_idx" ON "GameDay"("gameId", "settledAt");

-- CreateIndex
CREATE INDEX "GameAttempt_gameId_day_seconds_idx" ON "GameAttempt"("gameId", "day", "seconds");

-- CreateIndex
CREATE INDEX "GameWin_gameId_day_idx" ON "GameWin"("gameId", "day");

-- AddForeignKey
ALTER TABLE "GameAttempt" ADD CONSTRAINT "GameAttempt_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameAttempt" ADD CONSTRAINT "GameAttempt_gameId_day_fkey" FOREIGN KEY ("gameId", "day") REFERENCES "GameDay"("gameId", "day") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameWin" ADD CONSTRAINT "GameWin_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameWin" ADD CONSTRAINT "GameWin_gameId_day_fkey" FOREIGN KEY ("gameId", "day") REFERENCES "GameDay"("gameId", "day") ON DELETE CASCADE ON UPDATE CASCADE;

