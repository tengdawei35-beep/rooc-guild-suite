-- Casual is a genuinely free tier. It is provisioned by HMDL and does not
-- require a Stripe Price or Checkout Session.
UPDATE "Plan"
SET "priceCents" = 0,
    "description" = 'Essential guild management for one guild per user',
    "billingInterval" = 'MONTH',
    "updatedAt" = CURRENT_TIMESTAMP
WHERE LOWER("name") = 'casual';
