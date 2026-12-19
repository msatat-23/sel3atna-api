-- AlterTable
ALTER TABLE "category" ADD COLUMN     "parent_id" UUID;

-- CreateIndex
CREATE INDEX "category_parent_id_idx" ON "category"("parent_id");

-- AddForeignKey
ALTER TABLE "category" ADD CONSTRAINT "category_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "category"("id") ON DELETE SET NULL ON UPDATE CASCADE;
