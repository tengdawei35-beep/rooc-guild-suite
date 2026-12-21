-- Backfill the agreed tier entitlements for existing plans.
DELETE FROM "PlanModule"
WHERE "planId" IN (SELECT "id" FROM "Plan" WHERE LOWER("name") IN ('basic', 'total'));

INSERT INTO "PlanModule" ("id", "planId", "module", "createdAt")
SELECT 'tier_' || LOWER(p."name") || '_' || m."module",
       p."id",
       m."module"::"SaaSModule",
       CURRENT_TIMESTAMP
FROM "Plan" p
CROSS JOIN (
  VALUES
    ('basic', 'CORE'),
    ('basic', 'RESOURCE_SUITE'),
    ('total', 'CORE'),
    ('total', 'RESOURCE_SUITE'),
    ('total', 'ADVANCED_ANALYTICS'),
    ('total', 'BUILD_QUALITY_ANALYSIS'),
    ('total', 'COMBAT_SIMULATOR')
) AS m("tier", "module")
WHERE LOWER(p."name") = m."tier"
ON CONFLICT ("planId", "module") DO NOTHING;
