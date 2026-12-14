-- Add per-tenant customizable UI category, module toggles, and label configuration
ALTER TABLE "tenants" ADD COLUMN IF NOT EXISTS "appConfig" JSONB;
