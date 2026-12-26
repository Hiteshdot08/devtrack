-- AlterTable
ALTER TABLE "issues" ADD COLUMN     "blockedById" TEXT;

-- AddForeignKey
ALTER TABLE "issues" ADD CONSTRAINT "issues_blockedById_fkey" FOREIGN KEY ("blockedById") REFERENCES "issues"("id") ON DELETE SET NULL ON UPDATE CASCADE;
