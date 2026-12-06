-- CreateEnum
CREATE TYPE "OtpPurpose" AS ENUM ('PASSWORD_RESET', 'EMAIL_VERIFICATION');

-- AlterTable
ALTER TABLE "password_reset_otps" ADD COLUMN     "purpose" "OtpPurpose" NOT NULL DEFAULT 'PASSWORD_RESET';
