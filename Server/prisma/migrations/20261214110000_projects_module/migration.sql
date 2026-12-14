-- AlterTable
ALTER TABLE "projects" ADD COLUMN     "city" TEXT,
ADD COLUMN     "coverUpdatedAt" TIMESTAMP(3),
ADD COLUMN     "floors" TEXT,
ADD COLUMN     "state" TEXT;

-- CreateTable
CREATE TABLE "project_covers" (
    "projectId" UUID NOT NULL,
    "mimeType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "data" BYTEA NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "project_covers_pkey" PRIMARY KEY ("projectId")
);

-- CreateIndex
CREATE INDEX "projects_type_idx" ON "projects"("type");

-- CreateIndex
CREATE INDEX "projects_city_idx" ON "projects"("city");

-- AddForeignKey
ALTER TABLE "project_covers" ADD CONSTRAINT "project_covers_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
