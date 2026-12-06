/*
  Warnings:

  - You are about to drop the column `used_at` on the `password_reset_otps` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[user_type,user_id]` on the table `password_reset_otps` will be added. If there are existing duplicate values, this will fail.

*/
-- DropIndex
DROP INDEX "password_reset_otps_user_type_user_id_idx";

-- AlterTable
ALTER TABLE "password_reset_otps" DROP COLUMN "used_at";

-- CreateIndex
CREATE UNIQUE INDEX "password_reset_otps_user_type_user_id_key" ON "password_reset_otps"("user_type", "user_id");
