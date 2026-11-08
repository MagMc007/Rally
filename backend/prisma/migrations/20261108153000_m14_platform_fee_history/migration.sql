-- CreateTable
CREATE TABLE "platform_fee_history" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "platform_fee_percent" DECIMAL(5,2) NOT NULL,
    "effective_from" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "changed_by" UUID,
    "reason" TEXT,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "platform_fee_history_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "platform_fee_history_effective_from_idx" ON "platform_fee_history"("effective_from" DESC);

-- AddForeignKey
ALTER TABLE "platform_fee_history" ADD CONSTRAINT "platform_fee_history_changed_by_fkey" FOREIGN KEY ("changed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

