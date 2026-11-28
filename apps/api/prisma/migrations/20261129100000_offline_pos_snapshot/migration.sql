-- Cloud copy of an offline counter's workspace data (products, stock, settings,
-- reminders, audit log). Bills stay in offline_pos_sales.
CREATE TABLE "offline_pos_snapshots" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "sizeBytes" INTEGER NOT NULL DEFAULT 0,
    "clientUpdatedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "offline_pos_snapshots_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "offline_pos_snapshots_tenantId_key" ON "offline_pos_snapshots"("tenantId");

ALTER TABLE "offline_pos_snapshots" ADD CONSTRAINT "offline_pos_snapshots_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
