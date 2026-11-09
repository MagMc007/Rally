-- AlterTable
ALTER TABLE "platform_settings" ADD COLUMN "min_payout_amount" DECIMAL(12,2) NOT NULL DEFAULT 500.00;

-- CreateEnum
CREATE TYPE "payout_status" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED');

-- CreateTable
CREATE TABLE "payouts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organizer_id" UUID NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "status" "payout_status" NOT NULL DEFAULT 'PENDING',
    "bank_code" VARCHAR(50),
    "bank_name" VARCHAR(100) NOT NULL,
    "account_number" VARCHAR(50) NOT NULL,
    "account_name" VARCHAR(150) NOT NULL,
    "payout_reference" VARCHAR(255) NOT NULL,
    "gateway_reference" VARCHAR(255),
    "failure_reason" TEXT,
    "processed_at" TIMESTAMP(6),
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payouts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "payouts_payout_reference_key" ON "payouts"("payout_reference");

-- CreateIndex
CREATE INDEX "payouts_organizer_id_idx" ON "payouts"("organizer_id");

-- CreateIndex
CREATE INDEX "payouts_status_idx" ON "payouts"("status");

-- CreateIndex
CREATE INDEX "payouts_created_at_idx" ON "payouts"("created_at" DESC);

-- AddForeignKey
ALTER TABLE "payouts" ADD CONSTRAINT "payouts_organizer_id_fkey" FOREIGN KEY ("organizer_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

