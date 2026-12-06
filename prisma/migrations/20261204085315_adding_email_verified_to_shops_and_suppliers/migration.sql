-- AlterTable
ALTER TABLE "Shop" ADD COLUMN     "email_verified" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Supplier" ADD COLUMN     "email_verified" BOOLEAN NOT NULL DEFAULT false;
