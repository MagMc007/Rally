-- CreateTable
CREATE TABLE "ticket_types" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "event_id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "price" DECIMAL(12,2) NOT NULL,
    "quantity" INTEGER NOT NULL,
    "sold_quantity" INTEGER NOT NULL DEFAULT 0,
    "purchase_limit" INTEGER,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ticket_types_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "ticket_types" ADD CONSTRAINT "ticket_types_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CreateIndex
CREATE INDEX "ticket_types_event_id_idx" ON "ticket_types"("event_id");

-- Custom SQL: Capacity, Pricing, and Inventory Check Constraints
ALTER TABLE "ticket_types" ADD CONSTRAINT "ticket_types_quantity_gt_zero" CHECK ("quantity" > 0);
ALTER TABLE "ticket_types" ADD CONSTRAINT "ticket_types_price_gte_zero" CHECK ("price" >= 0);
ALTER TABLE "ticket_types" ADD CONSTRAINT "ticket_types_sold_lte_quantity" CHECK ("sold_quantity" <= "quantity");
ALTER TABLE "ticket_types" ADD CONSTRAINT "ticket_types_purchase_limit_valid" CHECK ("purchase_limit" IS NULL OR "purchase_limit" > 0);
