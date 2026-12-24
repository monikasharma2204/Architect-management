-- Login portals per role, and employee self-service attendance.
BEGIN;

-- Which of the five login portals a role opens. Permissions still decide what people can do.
CREATE TYPE "Portal" AS ENUM ('admin', 'architect', 'client', 'site_team', 'contractor');
ALTER TABLE "roles" ADD COLUMN "portal" "Portal" NOT NULL DEFAULT 'site_team';
UPDATE "roles" SET "portal" = 'admin' WHERE "scope" = 'global';
UPDATE "roles" SET "portal" = 'architect' WHERE "key" IN ('architect', 'consultant');
UPDATE "roles" SET "portal" = 'client' WHERE "key" = 'client';
UPDATE "roles" SET "portal" = 'contractor' WHERE "key" = 'contractor';

-- Empty = follow the project role; true / false = set for this person by an administrator.
ALTER TABLE "users" ADD COLUMN "attendanceEnabled" BOOLEAN;

-- Working hours. The row without a project is the company default.
CREATE TABLE "attendance_policies" (
    "id" UUID NOT NULL,
    "projectId" UUID,
    "startTime" TEXT NOT NULL,
    "endTime" TEXT NOT NULL,
    "absentCutoff" TEXT NOT NULL,
    "graceMinutes" INTEGER NOT NULL,
    "weeklyHolidays" INTEGER[] NOT NULL,
    "timezone" TEXT NOT NULL,
    "updatedById" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "attendance_policies_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "attendance_policies_projectId_key" ON "attendance_policies"("projectId");
CREATE UNIQUE INDEX "attendance_policies_one_default" ON "attendance_policies"(("projectId" IS NULL)) WHERE "projectId" IS NULL;
ALTER TABLE "attendance_policies" ADD CONSTRAINT "attendance_policies_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "attendance_policies" ADD CONSTRAINT "attendance_policies_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

INSERT INTO "attendance_policies" ("id", "projectId", "startTime", "endTime", "absentCutoff", "graceMinutes", "weeklyHolidays", "timezone", "updatedAt")
VALUES (gen_random_uuid(), NULL, '09:30', '18:30', '12:00', 15, ARRAY[0], 'Asia/Kolkata', CURRENT_TIMESTAMP);

-- One row per person and working day.
CREATE TABLE "attendance_records" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "workDate" DATE NOT NULL,
    "timezone" TEXT NOT NULL,
    "checkInAt" TIMESTAMP(3) NOT NULL,
    "checkOutAt" TIMESTAMP(3),
    "isLate" BOOLEAN NOT NULL DEFAULT false,
    "correctedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "attendance_records_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "attendance_records_times" CHECK ("checkOutAt" IS NULL OR "checkOutAt" >= "checkInAt")
);
CREATE UNIQUE INDEX "attendance_records_userId_workDate_key" ON "attendance_records"("userId", "workDate");
CREATE INDEX "attendance_records_projectId_workDate_idx" ON "attendance_records"("projectId", "workDate");
ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TYPE "CorrectionStatus" AS ENUM ('pending', 'approved', 'rejected');
CREATE TABLE "attendance_corrections" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "workDate" DATE NOT NULL,
    "requestedCheckInAt" TIMESTAMP(3) NOT NULL,
    "requestedCheckOutAt" TIMESTAMP(3),
    "previousCheckInAt" TIMESTAMP(3),
    "previousCheckOutAt" TIMESTAMP(3),
    "reason" TEXT NOT NULL,
    "status" "CorrectionStatus" NOT NULL DEFAULT 'pending',
    "decidedById" UUID,
    "decidedAt" TIMESTAMP(3),
    "decisionNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "attendance_corrections_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "attendance_corrections_times" CHECK ("requestedCheckOutAt" IS NULL OR "requestedCheckOutAt" > "requestedCheckInAt")
);
CREATE UNIQUE INDEX "attendance_corrections_one_pending" ON "attendance_corrections"("userId", "workDate") WHERE "status" = 'pending';
CREATE INDEX "attendance_corrections_userId_workDate_idx" ON "attendance_corrections"("userId", "workDate");
CREATE INDEX "attendance_corrections_projectId_status_idx" ON "attendance_corrections"("projectId", "status");
ALTER TABLE "attendance_corrections" ADD CONSTRAINT "attendance_corrections_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "attendance_corrections" ADD CONSTRAINT "attendance_corrections_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "attendance_corrections" ADD CONSTRAINT "attendance_corrections_decidedById_fkey" FOREIGN KEY ("decidedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

COMMIT;
