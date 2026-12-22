-- Google Drive storage quota, cached on the connection
ALTER TABLE "project_storage_connections" ADD COLUMN "quotaLimit" BIGINT,
ADD COLUMN "quotaUsage" BIGINT,
ADD COLUMN "quotaCheckedAt" TIMESTAMP(3);

-- A file that can no longer be recovered from the Drive Trash
ALTER TABLE "document_revisions" ADD COLUMN "fileGoneAt" TIMESTAMP(3);

-- Link a document (site instruction, specification…) to a drawing or task
ALTER TABLE "documents" ADD COLUMN "linkedDocumentId" UUID,
ADD COLUMN "taskId" UUID;

CREATE INDEX "documents_linkedDocumentId_idx" ON "documents"("linkedDocumentId");

ALTER TABLE "documents" ADD CONSTRAINT "documents_linkedDocumentId_fkey" FOREIGN KEY ("linkedDocumentId") REFERENCES "documents"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "documents" ADD CONSTRAINT "documents_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "tasks"("id") ON DELETE SET NULL ON UPDATE CASCADE;
