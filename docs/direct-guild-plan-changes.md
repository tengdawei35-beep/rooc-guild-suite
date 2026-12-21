# Direct guild plan changes

This branch adds owner-authenticated plan changes for paid guild subscriptions.

## Behaviour
- Only the guild owner can change a guild subscription.
- Only active, non-expired Stripe Basic/Total subscriptions are eligible.
- Casual/free subscriptions and the separate Combat Simulator add-on are excluded.
- A pending cancellation must be reversed before changing plans.
- The existing Stripe billing term and subscription quantity are preserved.
- Basic-to-Total upgrades take effect immediately and are invoiced with Stripe proration.
- Total-to-Basic downgrades are scheduled for the end of the current billing period. Total entitlements remain active until Stripe enters the Basic phase.
- A scheduled downgrade can be reversed before renewal; HMDL releases its own schedule and leaves the current subscription running on Total.
- The Basic phase runs for one billing cycle with `end_behavior: release`; after that cycle, Stripe detaches the schedule while the underlying subscription continues renewing normally on Basic.
- Stripe remains the billing source of truth. The webhook updates the HMDL plan and entitlements when the new price becomes effective.

## Safety boundaries
- Existing discounts are rejected rather than silently removed.
- Multiple subscription items, metered/custom prices, and tax/transfer/trial/pause or other complex configurations are rejected for scheduled downgrades.
- Existing subscription schedules are not overwritten.
- Only schedules tagged with HMDL's downgrade marker can be reversed through this endpoint.
- If schedule creation or phase verification fails, HMDL attempts to release the newly created schedule and reports failure.
- Plan changes are not optimistically written to the HMDL database; webhook reconciliation applies the effective plan.

## API
- `GET /api/billing/subscription/change?guildId=...` — reports an HMDL-managed pending downgrade.
- `POST /api/billing/subscription/change` with `{ "guildId": "...", "targetPlanId": "..." }` — upgrades immediately or schedules a downgrade at renewal.
- `POST /api/billing/subscription/change` with `{ "guildId": "...", "action": "CANCEL_SCHEDULED_DOWNGRADE" }` — reverses an HMDL-managed pending downgrade.
