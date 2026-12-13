-- -- AlterTable
-- ALTER TABLE "CourseRating" ADD COLUMN "tags" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- -- CreateTable
-- CREATE TABLE "EnrollmentStatusEvent" (
--     "id" TEXT NOT NULL,
--     "enrollmentId" TEXT NOT NULL,
--     "courseId" TEXT NOT NULL,
--     "fromStatus" "EnrollStatus",
--     "toStatus" "EnrollStatus" NOT NULL,
--     "reason" TEXT NOT NULL,
--     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

--     CONSTRAINT "EnrollmentStatusEvent_pkey" PRIMARY KEY ("id")
-- );

-- -- CreateIndex
-- CREATE INDEX "EnrollmentStatusEvent_courseId_toStatus_createdAt_idx" ON "EnrollmentStatusEvent"("courseId", "toStatus", "createdAt");

-- -- CreateIndex
-- CREATE INDEX "EnrollmentStatusEvent_enrollmentId_createdAt_idx" ON "EnrollmentStatusEvent"("enrollmentId", "createdAt");

-- -- AddForeignKey
-- ALTER TABLE "EnrollmentStatusEvent" ADD CONSTRAINT "EnrollmentStatusEvent_enrollmentId_fkey" FOREIGN KEY ("enrollmentId") REFERENCES "Enrollment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
