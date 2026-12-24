-- Folders that sort a project's drawings and documents in the app
CREATE TABLE "drawing_folders" (
    "id" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "nameKey" TEXT NOT NULL,
    "createdById" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "drawing_folders_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "drawing_folders_projectId_nameKey_key" ON "drawing_folders"("projectId", "nameKey");

ALTER TABLE "drawing_folders" ADD CONSTRAINT "drawing_folders_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "drawing_folders" ADD CONSTRAINT "drawing_folders_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "documents" ADD COLUMN "folderId" UUID;

CREATE INDEX "documents_folderId_idx" ON "documents"("folderId");

ALTER TABLE "documents" ADD CONSTRAINT "documents_folderId_fkey" FOREIGN KEY ("folderId") REFERENCES "drawing_folders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Which page Google Drive sign-in returns to
ALTER TABLE "oauth_states" ADD COLUMN "returnTo" TEXT;

-- Client rule, 24 Dec 2026: Admin also approves drawings. Runs once, so a later change in Roles is kept.
-- (New installs get the permission from the seed.)
INSERT INTO "role_permissions" ("roleId", "permissionId")
SELECT r."id", p."id" FROM "roles" r CROSS JOIN "permissions" p
WHERE r."key" = 'admin' AND p."key" = 'drawings.approve'
ON CONFLICT DO NOTHING;

UPDATE "roles" SET "description" = 'Company-wide administration. Starts with full access; a Principal Admin can change it.'
WHERE "key" = 'admin' AND "description" = 'Company-wide administration. Starts with full access except approving drawings; a Principal Admin can change it.';
