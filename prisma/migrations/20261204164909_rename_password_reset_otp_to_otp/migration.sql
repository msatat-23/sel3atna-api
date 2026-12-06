/*
  Warnings:

  - You are about to drop the `password_reset_otp` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropTable
DROP TABLE "password_reset_otp";

-- CreateTable
CREATE TABLE "otp" (
    "id" UUID NOT NULL,
    "user_type" "UserType" NOT NULL,
    "user_id" UUID NOT NULL,
    "purpose" "OtpPurpose" NOT NULL DEFAULT 'PASSWORD_RESET',
    "otp_hash" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "otp_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "otp_user_type_user_id_purpose_key" ON "otp"("user_type", "user_id", "purpose");
