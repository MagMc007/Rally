-- CreateEnum
CREATE TYPE "payment_status" AS ENUM ('PENDING', 'SUCCESS', 'FAILED', 'REFUNDED');

-- CreateTable
CREATE TABLE "payments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "order_id" UUID NOT NULL,
    "transaction_id" VARCHAR(255) NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "status" "payment_status" NOT NULL DEFAULT 'PENDING',
    "payment_method" VARCHAR(50),
    "platform_fee" DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    "organizer_amount" DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    "paid_at" TIMESTAMP(6),
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "platform_settings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "platform_fee_percent" DECIMAL(5,2) NOT NULL DEFAULT 5.00,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "platform_settings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "payments_transaction_id_key" ON "payments"("transaction_id");

-- CreateIndex
CREATE INDEX "payments_order_id_idx" ON "payments"("order_id");

-- CreateIndex
CREATE INDEX "payments_status_paid_at_idx" ON "payments"("status", "paid_at");

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Custom SQL: Partial unique index guaranteeing at most one PENDING payment attempt per order
CREATE UNIQUE INDEX "payments_one_pending_per_order_idx" ON "payments" ("order_id") WHERE "status" = 'PENDING';

-- Custom SQL: Financial amount and fee consistency constraints
ALTER TABLE "payments" ADD CONSTRAINT "payments_amount_gt_zero" CHECK ("amount" > 0);
ALTER TABLE "payments" ADD CONSTRAINT "payments_platform_fee_gte_zero" CHECK ("platform_fee" >= 0);
ALTER TABLE "payments" ADD CONSTRAINT "payments_organizer_amount_gte_zero" CHECK ("organizer_amount" >= 0);
ALTER TABLE "platform_settings" ADD CONSTRAINT "platform_settings_fee_percent_range" CHECK ("platform_fee_percent" >= 0 AND "platform_fee_percent" <= 100);

-- Seed initial default platform fee configuration if empty
INSERT INTO "platform_settings" ("id", "platform_fee_percent", "created_at", "updated_at")
SELECT gen_random_uuid(), 5.00, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "platform_settings");
