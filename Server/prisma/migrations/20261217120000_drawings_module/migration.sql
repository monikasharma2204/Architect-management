-- Module 5: Drawings & Documents. Keeps existing document rows (status draft -> under_review, approved -> gfc).
-- CreateEnum
CREATE TYPE "DocumentKind" AS ENUM ('drawing', 'document');

-- CreateEnum
CREATE TYPE "DisciplineAccess" AS ENUM ('all', 'selected');

-- CreateEnum
CREATE TYPE "ReviewAction" AS ENUM ('approved', 'rejected', 'withdrawn', 'commented');

-- CreateEnum
CREATE TYPE "StorageStatus" AS ENUM ('connected', 'needs_reconnect', 'disconnected');

-- CreateEnum
CREATE TYPE "UploadStatus" AS ENUM ('open', 'uploaded', 'completed', 'cancelled', 'expired', 'failed');

-- CreateEnum
CREATE TYPE "TransmittalStatus" AS ENUM ('draft', 'issued', 'cancelled');

-- AlterEnum
ALTER TYPE "DocumentStatus" ADD VALUE 'deleted';

-- AlterEnum
BEGIN;
CREATE TYPE "RevisionStatus_new" AS ENUM ('under_review', 'rejected', 'withdrawn', 'gfc', 'issued', 'superseded');
ALTER TABLE "public"."document_revisions" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "document_revisions" ALTER COLUMN "status" TYPE "RevisionStatus_new" USING (
  CASE "status"::text WHEN 'draft' THEN 'under_review' WHEN 'approved' THEN 'gfc' ELSE "status"::text END
)::"RevisionStatus_new";
ALTER TYPE "RevisionStatus" RENAME TO "RevisionStatus_old";
ALTER TYPE "RevisionStatus_new" RENAME TO "RevisionStatus";
DROP TYPE "public"."RevisionStatus_old";
ALTER TABLE "document_revisions" ALTER COLUMN "status" SET DEFAULT 'under_review';
COMMIT;

-- DropForeignKey
ALTER TABLE "documents" DROP CONSTRAINT "documents_currentRevisionId_fkey";

-- DropIndex
DROP INDEX "document_revisions_documentId_revisionLabel_key";

-- DropIndex
DROP INDEX "documents_currentRevisionId_key";

-- DropIndex
DROP INDEX "documents_projectId_category_idx";

-- AlterTable
ALTER TABLE "document_revisions" DROP COLUMN "checksum",
DROP COLUMN "driveWebLink",
ADD COLUMN     "extension" TEXT,
ADD COLUMN     "fileName" TEXT,
ADD COLUMN     "fileTrashedAt" TIMESTAMP(3),
ADD COLUMN     "issueStatusId" UUID,
ADD COLUMN     "md5Checksum" TEXT,
ADD COLUMN     "resubmissionOfId" UUID,
ADD COLUMN     "reviewComment" TEXT,
ADD COLUMN     "reviewedAt" TIMESTAMP(3),
ADD COLUMN     "reviewedById" UUID,
ADD COLUMN     "revisionNo" INTEGER,
ADD COLUMN     "sha256Checksum" TEXT,
ADD COLUMN     "supersededAt" TIMESTAMP(3),
ADD COLUMN     "uploaderRoleKey" TEXT,
ALTER COLUMN "driveFileId" DROP NOT NULL,
ALTER COLUMN "status" SET DEFAULT 'under_review';

-- AlterTable
ALTER TABLE "documents" ADD COLUMN     "archiveReason" TEXT,
ADD COLUMN     "archivedAt" TIMESTAMP(3),
ADD COLUMN     "archivedById" UUID,
ADD COLUMN     "currentGfcRevisionId" UUID,
ADD COLUMN     "deleteReason" TEXT,
ADD COLUMN     "deletedById" UUID,
ADD COLUMN     "description" TEXT,
ADD COLUMN     "disciplineId" UUID,
ADD COLUMN     "docNumberKey" TEXT,
ADD COLUMN     "kind" "DocumentKind" NOT NULL DEFAULT 'drawing',
ADD COLUMN     "latestIssuedRevisionId" UUID,
ADD COLUMN     "latestRevisionId" UUID,
ADD COLUMN     "level" TEXT,
ADD COLUMN     "lockVersion" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "nextRevisionNo" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "roles" ADD COLUMN "defaultDisciplineAccess" "DisciplineAccess" NOT NULL DEFAULT 'all';

-- AlterTable
ALTER TABLE "project_members" ADD COLUMN     "consultantDesignationId" UUID,
ADD COLUMN     "disciplineAccess" "DisciplineAccess" NOT NULL DEFAULT 'all';

-- CreateTable
CREATE TABLE "disciplines" (
    "id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "disciplines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "project_member_disciplines" (
    "projectMemberId" UUID NOT NULL,
    "disciplineId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "project_member_disciplines_pkey" PRIMARY KEY ("projectMemberId","disciplineId")
);

-- CreateTable
CREATE TABLE "consultant_designations" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "consultant_designations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "designation_disciplines" (
    "designationId" UUID NOT NULL,
    "disciplineId" UUID NOT NULL,

    CONSTRAINT "designation_disciplines_pkey" PRIMARY KEY ("designationId","disciplineId")
);

-- CreateTable
CREATE TABLE "drawing_issue_statuses" (
    "id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isGfc" BOOLEAN NOT NULL DEFAULT false,
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "selectableByArchitect" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "drawing_issue_statuses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "drawing_review_comments" (
    "id" UUID NOT NULL,
    "revisionId" UUID NOT NULL,
    "action" "ReviewAction" NOT NULL,
    "comment" TEXT,
    "authorId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "drawing_review_comments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "project_storage_connections" (
    "projectId" UUID NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'google_drive',
    "accountEmail" TEXT NOT NULL,
    "accountSubject" TEXT NOT NULL,
    "encryptedToken" TEXT NOT NULL,
    "keyVersion" INTEGER NOT NULL DEFAULT 1,
    "scopes" TEXT NOT NULL,
    "rootFolderId" TEXT,
    "folderIds" JSONB,
    "status" "StorageStatus" NOT NULL DEFAULT 'connected',
    "lastError" TEXT,
    "lastCheckedAt" TIMESTAMP(3),
    "connectedById" UUID,
    "connectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "project_storage_connections_pkey" PRIMARY KEY ("projectId")
);

-- CreateTable
CREATE TABLE "oauth_states" (
    "id" UUID NOT NULL,
    "stateHash" TEXT NOT NULL,
    "projectId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "encryptedVerifier" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "oauth_states_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "upload_sessions" (
    "id" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "documentId" UUID,
    "target" JSONB NOT NULL,
    "fileName" TEXT NOT NULL,
    "extension" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "totalBytes" BIGINT NOT NULL,
    "receivedBytes" BIGINT NOT NULL DEFAULT 0,
    "encryptedSessionUri" TEXT,
    "driveFileId" TEXT,
    "md5Checksum" TEXT,
    "sha256Checksum" TEXT,
    "status" "UploadStatus" NOT NULL DEFAULT 'open',
    "resultRevisionId" UUID,
    "error" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "upload_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "file_access_tickets" (
    "id" UUID NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "userId" UUID NOT NULL,
    "revisionId" UUID NOT NULL,
    "disposition" TEXT NOT NULL DEFAULT 'attachment',
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "ipAddress" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "file_access_tickets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transmittals" (
    "id" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "seq" INTEGER,
    "number" TEXT,
    "subject" TEXT NOT NULL,
    "purpose" TEXT NOT NULL,
    "remarks" TEXT,
    "status" "TransmittalStatus" NOT NULL DEFAULT 'draft',
    "issuedAt" TIMESTAMP(3),
    "issuedById" UUID,
    "cancelReason" TEXT,
    "createdById" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "transmittals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transmittal_items" (
    "id" UUID NOT NULL,
    "transmittalId" UUID NOT NULL,
    "documentId" UUID NOT NULL,
    "revisionId" UUID NOT NULL,
    "copies" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "transmittal_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transmittal_recipients" (
    "id" UUID NOT NULL,
    "transmittalId" UUID NOT NULL,
    "userId" UUID,
    "name" TEXT,
    "company" TEXT,
    "acknowledgedAt" TIMESTAMP(3),

    CONSTRAINT "transmittal_recipients_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "app_settings" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "updatedById" UUID,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "app_settings_pkey" PRIMARY KEY ("key")
);

-- ── Data: built-in disciplines (the seed keeps them up to date) and existing rows ──
INSERT INTO "disciplines" ("id", "key", "name", "code", "sortOrder", "updatedAt") VALUES
  (gen_random_uuid(), 'architectural', 'Architectural', 'A', 0, NOW()),
  (gen_random_uuid(), 'structural', 'Structural', 'S', 1, NOW()),
  (gen_random_uuid(), 'civil', 'Civil', 'C', 2, NOW()),
  (gen_random_uuid(), 'electrical', 'Electrical', 'E', 3, NOW()),
  (gen_random_uuid(), 'plumbing', 'Plumbing', 'P', 4, NOW()),
  (gen_random_uuid(), 'hvac', 'HVAC', 'H', 5, NOW()),
  (gen_random_uuid(), 'fire', 'Fire Fighting', 'F', 6, NOW()),
  (gen_random_uuid(), 'interior', 'Interior', 'I', 7, NOW()),
  (gen_random_uuid(), 'landscape', 'Landscape', 'L', 8, NOW()),
  (gen_random_uuid(), 'it_elv', 'IT / ELV', 'IT', 9, NOW());

UPDATE "documents" d SET "disciplineId" = x."id" FROM "disciplines" x WHERE lower(trim(d."discipline")) = x."key";
UPDATE "documents" SET "kind" = CASE WHEN "category" = 'drawing' THEN 'drawing'::"DocumentKind" ELSE 'document'::"DocumentKind" END;
UPDATE "documents" SET "docNumberKey" = upper(trim("docNumber")) WHERE "docNumber" IS NOT NULL AND trim("docNumber") <> '';

-- Number existing revisions per document in upload order; labels stay as they were.
UPDATE "document_revisions" r SET "revisionNo" = n.rn
FROM (SELECT "id", row_number() OVER (PARTITION BY "documentId" ORDER BY "uploadedAt", "createdAt") AS rn FROM "document_revisions") n
WHERE r."id" = n."id";
ALTER TABLE "document_revisions" ALTER COLUMN "revisionNo" SET NOT NULL;
UPDATE "documents" d SET "nextRevisionNo" = COALESCE((SELECT max("revisionNo") + 1 FROM "document_revisions" r WHERE r."documentId" = d."id"), 1);

-- Only the newest GFC revision stays GFC; older ones become superseded.
UPDATE "document_revisions" r SET "status" = 'superseded', "supersededAt" = NOW()
WHERE r."status" = 'gfc' AND EXISTS (
  SELECT 1 FROM "document_revisions" n WHERE n."documentId" = r."documentId" AND n."status" = 'gfc' AND n."revisionNo" > r."revisionNo"
);
UPDATE "documents" d SET
  "latestRevisionId" = (SELECT r."id" FROM "document_revisions" r WHERE r."documentId" = d."id" ORDER BY r."revisionNo" DESC LIMIT 1),
  "currentGfcRevisionId" = (SELECT r."id" FROM "document_revisions" r WHERE r."documentId" = d."id" AND r."status" = 'gfc' LIMIT 1);
UPDATE "documents" SET "latestIssuedRevisionId" = "currentGfcRevisionId";

ALTER TABLE "documents" DROP CONSTRAINT IF EXISTS "documents_currentRevisionId_fkey";
ALTER TABLE "documents" DROP COLUMN "currentRevisionId", DROP COLUMN "discipline";

-- CreateIndex
CREATE UNIQUE INDEX "disciplines_key_key" ON "disciplines"("key");

-- CreateIndex
CREATE UNIQUE INDEX "disciplines_name_key" ON "disciplines"("name");

-- CreateIndex
CREATE UNIQUE INDEX "disciplines_code_key" ON "disciplines"("code");

-- CreateIndex
CREATE UNIQUE INDEX "consultant_designations_name_key" ON "consultant_designations"("name");

-- CreateIndex
CREATE UNIQUE INDEX "drawing_issue_statuses_key_key" ON "drawing_issue_statuses"("key");

-- CreateIndex
CREATE UNIQUE INDEX "drawing_issue_statuses_name_key" ON "drawing_issue_statuses"("name");

-- CreateIndex
CREATE INDEX "drawing_review_comments_revisionId_createdAt_idx" ON "drawing_review_comments"("revisionId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "oauth_states_stateHash_key" ON "oauth_states"("stateHash");

-- CreateIndex
CREATE INDEX "oauth_states_expiresAt_idx" ON "oauth_states"("expiresAt");

-- CreateIndex
CREATE INDEX "upload_sessions_userId_status_idx" ON "upload_sessions"("userId", "status");

-- CreateIndex
CREATE INDEX "upload_sessions_status_expiresAt_idx" ON "upload_sessions"("status", "expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "file_access_tickets_tokenHash_key" ON "file_access_tickets"("tokenHash");

-- CreateIndex
CREATE INDEX "file_access_tickets_expiresAt_idx" ON "file_access_tickets"("expiresAt");

-- CreateIndex
CREATE INDEX "transmittals_projectId_status_createdAt_idx" ON "transmittals"("projectId", "status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "transmittals_projectId_seq_key" ON "transmittals"("projectId", "seq");

-- CreateIndex
CREATE UNIQUE INDEX "transmittals_projectId_number_key" ON "transmittals"("projectId", "number");

-- CreateIndex
CREATE UNIQUE INDEX "transmittal_items_transmittalId_documentId_key" ON "transmittal_items"("transmittalId", "documentId");

-- CreateIndex
CREATE INDEX "transmittal_recipients_userId_idx" ON "transmittal_recipients"("userId");

-- CreateIndex
CREATE INDEX "document_revisions_documentId_status_idx" ON "document_revisions"("documentId", "status");

-- CreateIndex
CREATE INDEX "document_revisions_status_uploadedAt_idx" ON "document_revisions"("status", "uploadedAt");

-- CreateIndex
CREATE UNIQUE INDEX "document_revisions_documentId_revisionNo_key" ON "document_revisions"("documentId", "revisionNo");

-- CreateIndex
CREATE UNIQUE INDEX "documents_latestRevisionId_key" ON "documents"("latestRevisionId");

-- CreateIndex
CREATE UNIQUE INDEX "documents_latestIssuedRevisionId_key" ON "documents"("latestIssuedRevisionId");

-- CreateIndex
CREATE UNIQUE INDEX "documents_currentGfcRevisionId_key" ON "documents"("currentGfcRevisionId");

-- CreateIndex
CREATE INDEX "documents_projectId_kind_status_disciplineId_idx" ON "documents"("projectId", "kind", "status", "disciplineId");

-- CreateIndex
CREATE INDEX "documents_projectId_updatedAt_idx" ON "documents"("projectId", "updatedAt");

-- AddForeignKey
ALTER TABLE "project_members" ADD CONSTRAINT "project_members_consultantDesignationId_fkey" FOREIGN KEY ("consultantDesignationId") REFERENCES "consultant_designations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_disciplineId_fkey" FOREIGN KEY ("disciplineId") REFERENCES "disciplines"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_archivedById_fkey" FOREIGN KEY ("archivedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_deletedById_fkey" FOREIGN KEY ("deletedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_latestRevisionId_fkey" FOREIGN KEY ("latestRevisionId") REFERENCES "document_revisions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_latestIssuedRevisionId_fkey" FOREIGN KEY ("latestIssuedRevisionId") REFERENCES "document_revisions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_currentGfcRevisionId_fkey" FOREIGN KEY ("currentGfcRevisionId") REFERENCES "document_revisions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_revisions" ADD CONSTRAINT "document_revisions_issueStatusId_fkey" FOREIGN KEY ("issueStatusId") REFERENCES "drawing_issue_statuses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_revisions" ADD CONSTRAINT "document_revisions_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_revisions" ADD CONSTRAINT "document_revisions_resubmissionOfId_fkey" FOREIGN KEY ("resubmissionOfId") REFERENCES "document_revisions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_member_disciplines" ADD CONSTRAINT "project_member_disciplines_projectMemberId_fkey" FOREIGN KEY ("projectMemberId") REFERENCES "project_members"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_member_disciplines" ADD CONSTRAINT "project_member_disciplines_disciplineId_fkey" FOREIGN KEY ("disciplineId") REFERENCES "disciplines"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "designation_disciplines" ADD CONSTRAINT "designation_disciplines_designationId_fkey" FOREIGN KEY ("designationId") REFERENCES "consultant_designations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "designation_disciplines" ADD CONSTRAINT "designation_disciplines_disciplineId_fkey" FOREIGN KEY ("disciplineId") REFERENCES "disciplines"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "drawing_review_comments" ADD CONSTRAINT "drawing_review_comments_revisionId_fkey" FOREIGN KEY ("revisionId") REFERENCES "document_revisions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "drawing_review_comments" ADD CONSTRAINT "drawing_review_comments_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_storage_connections" ADD CONSTRAINT "project_storage_connections_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_storage_connections" ADD CONSTRAINT "project_storage_connections_connectedById_fkey" FOREIGN KEY ("connectedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "upload_sessions" ADD CONSTRAINT "upload_sessions_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "upload_sessions" ADD CONSTRAINT "upload_sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "file_access_tickets" ADD CONSTRAINT "file_access_tickets_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "file_access_tickets" ADD CONSTRAINT "file_access_tickets_revisionId_fkey" FOREIGN KEY ("revisionId") REFERENCES "document_revisions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transmittals" ADD CONSTRAINT "transmittals_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transmittals" ADD CONSTRAINT "transmittals_issuedById_fkey" FOREIGN KEY ("issuedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transmittals" ADD CONSTRAINT "transmittals_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transmittal_items" ADD CONSTRAINT "transmittal_items_transmittalId_fkey" FOREIGN KEY ("transmittalId") REFERENCES "transmittals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transmittal_items" ADD CONSTRAINT "transmittal_items_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "documents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transmittal_items" ADD CONSTRAINT "transmittal_items_revisionId_fkey" FOREIGN KEY ("revisionId") REFERENCES "document_revisions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transmittal_recipients" ADD CONSTRAINT "transmittal_recipients_transmittalId_fkey" FOREIGN KEY ("transmittalId") REFERENCES "transmittals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transmittal_recipients" ADD CONSTRAINT "transmittal_recipients_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Drawing numbers are unique per project, ignoring case, among records that are not deleted.
CREATE UNIQUE INDEX "documents_projectId_docNumberKey_live_key" ON "documents"("projectId", "docNumberKey") WHERE "docNumberKey" IS NOT NULL AND "deletedAt" IS NULL;

-- At most one revision under review per document.
CREATE UNIQUE INDEX "document_revisions_one_under_review_key" ON "document_revisions"("documentId") WHERE "status" = 'under_review';

-- Review queue and "my submissions".
CREATE INDEX "document_revisions_uploadedById_status_idx" ON "document_revisions"("uploadedById", "status");
