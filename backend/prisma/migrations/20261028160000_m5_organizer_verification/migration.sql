-- CreateEnum
CREATE TYPE "verification_status" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "organizer_verification" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "applicant_email" VARCHAR(255) NOT NULL,
    "business_name" VARCHAR(255) NOT NULL,
    "phone" VARCHAR(50),
    "description" TEXT,
    "document_url" TEXT,
    "status" "verification_status" NOT NULL DEFAULT 'PENDING',
    "submitted_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewed_at" TIMESTAMP(6),
    "reviewed_by" UUID,
    "rejection_reason" TEXT,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "organizer_verification_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "organizer_verification_user_id_key" ON "organizer_verification"("user_id");

-- CreateIndex
CREATE INDEX "organizer_verification_status_idx" ON "organizer_verification"("status");

-- CreateIndex
CREATE INDEX "organizer_verification_submitted_at_idx" ON "organizer_verification"("submitted_at" DESC);

-- AddForeignKey
ALTER TABLE "organizer_verification" ADD CONSTRAINT "organizer_verification_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organizer_verification" ADD CONSTRAINT "organizer_verification_reviewed_by_fkey" FOREIGN KEY ("reviewed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
