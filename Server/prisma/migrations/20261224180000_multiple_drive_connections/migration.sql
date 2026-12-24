-- Several Google Drive accounts per project. Nothing is deleted: existing connections keep their
-- account, encrypted sign-in and folders, and each becomes its project's Primary.
-- One transaction: either all of it is applied or none.
BEGIN;

-- 1. A connection gets its own id (the project id was the key while only one was allowed)
ALTER TABLE "project_storage_connections" ADD COLUMN "id" UUID;
UPDATE "project_storage_connections" SET "id" = gen_random_uuid();
ALTER TABLE "project_storage_connections" ALTER COLUMN "id" SET NOT NULL;
ALTER TABLE "project_storage_connections" DROP CONSTRAINT "project_storage_connections_pkey";
ALTER TABLE "project_storage_connections" ADD CONSTRAINT "project_storage_connections_pkey" PRIMARY KEY ("id");

ALTER TABLE "project_storage_connections" ADD COLUMN "isPrimary" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "project_storage_connections" ADD COLUMN "acceptsUploads" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "project_storage_connections" ADD COLUMN "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
UPDATE "project_storage_connections" SET "isPrimary" = true, "createdAt" = "connectedAt";

-- The same Google account is connected to a project only once, and a project has one Primary
CREATE UNIQUE INDEX "project_storage_connections_projectId_accountSubject_key" ON "project_storage_connections"("projectId", "accountSubject");
CREATE UNIQUE INDEX "project_storage_connections_one_primary" ON "project_storage_connections"("projectId") WHERE "isPrimary";
CREATE INDEX "project_storage_connections_accountSubject_idx" ON "project_storage_connections"("accountSubject");

-- 2. Reconnecting names the connection it is for
ALTER TABLE "oauth_states" ADD COLUMN "connectionId" UUID;

-- 3. Every stored file remembers the account and Drive folder it is in
ALTER TABLE "document_revisions" ADD COLUMN "storageConnectionId" UUID;
ALTER TABLE "document_revisions" ADD COLUMN "driveFolderId" TEXT;
ALTER TABLE "upload_sessions" ADD COLUMN "storageConnectionId" UUID;
ALTER TABLE "upload_sessions" ADD COLUMN "driveFolderId" TEXT;
CREATE INDEX "document_revisions_storageConnectionId_idx" ON "document_revisions"("storageConnectionId");
CREATE INDEX "upload_sessions_storageConnectionId_idx" ON "upload_sessions"("storageConnectionId");
ALTER TABLE "document_revisions" ADD CONSTRAINT "document_revisions_storageConnectionId_fkey" FOREIGN KEY ("storageConnectionId") REFERENCES "project_storage_connections"("id") ON DELETE NO ACTION ON UPDATE CASCADE;
ALTER TABLE "upload_sessions" ADD CONSTRAINT "upload_sessions_storageConnectionId_fkey" FOREIGN KEY ("storageConnectionId") REFERENCES "project_storage_connections"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- 4. Existing files: linked only where the audit log proves the project never used any other account.
-- Anything else stays empty; the Server then asks Google which connected account holds the file.
CREATE TEMP TABLE "_proven" ON COMMIT DROP AS
SELECT c."id", c."projectId"
FROM "project_storage_connections" c
JOIN (
  SELECT "projectId",
         count(DISTINCT lower(substring("summary" from '\(([^()]*)\)$'))) AS accounts,
         min(lower(substring("summary" from '\(([^()]*)\)$'))) AS email,
         bool_or(substring("summary" from '\(([^()]*)\)$') IS NULL) AS unreadable
  FROM "activity_logs"
  WHERE "action" IN ('storage.connected', 'storage.reconnected')
  GROUP BY "projectId"
) h ON h."projectId" = c."projectId"
WHERE h.accounts = 1 AND NOT h.unreadable AND h.email = lower(c."accountEmail");

UPDATE "document_revisions" r SET "storageConnectionId" = p."id"
FROM "documents" d JOIN "_proven" p ON p."projectId" = d."projectId"
WHERE r."documentId" = d."id" AND r."driveFileId" IS NOT NULL;

UPDATE "upload_sessions" u SET "storageConnectionId" = p."id"
FROM "_proven" p WHERE p."projectId" = u."projectId";

COMMIT;
