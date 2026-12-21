-- Add the premium plan entitlement values. Keep this migration separate
-- from data migrations because PostgreSQL requires a commit before new enum
-- values can be used in INSERT/UPDATE statements.
ALTER TYPE "SaaSModule" ADD VALUE IF NOT EXISTS 'ADVANCED_ANALYTICS';
ALTER TYPE "SaaSModule" ADD VALUE IF NOT EXISTS 'BUILD_QUALITY_ANALYSIS';
