# HMDL subscription entitlement matrix

Status: proposed commercial policy and implementation map  
Branch baseline: `main` at the time this document was prepared.

This document separates **guild subscription entitlements** from **role permissions** and **individually purchasable add-ons**. A user must pass all three applicable checks: authentication, guild role permission, and plan entitlement. A plan must never grant a user permissions their guild role does not have.

## 1. Tier definitions

| Tier | Intended customer | Promise |
|---|---|---|
| Casual (Free) | Casual / new guild | Organise the guild |
| Basic | Active guild with recurring operations | Run the guild and automate resource distribution |
| Total | Competitive guild | Analyse and optimise competitive performance |

The subscription is per guild, not per member. Member participation does not require an individual subscription.

## 2. Canonical entitlement keys

| Key | Meaning | Casual | Basic | Total |
|---|---|:---:|:---:|:---:|
| `CORE` | Core guild workspace and standard management | ✓ | ✓ | ✓ |
| `RESOURCE_SUITE` | ROOC and RO3 resource operations | — | ✓ | ✓ |
| `ADVANCED_ANALYTICS` | Premium competitive analytics beyond standard statistics/rankings | — | — | ✓ |
| `BUILD_QUALITY_ANALYSIS` | Build quality / build evaluation tools | — | — | ✓ |
| `COMBAT_SIMULATOR` | RO3 combat simulator through a Total guild entitlement | — | — | ✓ |

`COMBAT_SIMULATOR` must continue to support the existing separate personal purchase and separately granted guild access. A guild-level Total entitlement is an additional way to grant access, not a replacement for those purchase paths.

## 3. Feature-by-feature tier matrix

| Product capability | Casual | Basic | Total | Implementation notes |
|---|:---:|:---:|:---:|---|
| Discord login, account, guild creation/switching | ✓ | ✓ | ✓ | Platform/core |
| Guild settings, roles and permissions | ✓ | ✓ | ✓ | Role checks remain authoritative |
| Member directory, profiles and own-profile editing | ✓ | ✓ | ✓ | Keep member participation free |
| Member import/export and manual stat management | ✓ | ✓ | ✓ | Existing role permissions apply |
| OCR stat extraction | ✓ | ✓ | ✓ | Rate-limited; do not remove usage safeguards |
| Recruitment applications and applicant review | ✓ | ✓ | ✓ | Existing role permissions apply |
| Applicant watchlist | ✓ | ✓ | ✓ | Treat as core recruitment workflow |
| Events and event types | ✓ | ✓ | ✓ | Includes existing ROOC event workflows and RO3 custom events |
| Attendance, leave and availability | ✓ | ✓ | ✓ | Member participation stays free |
| Standard rosters, preferred parties and Call To Arms | ✓ | ✓ | ✓ | Role permissions apply |
| Event results and result images | ✓ | ✓ | ✓ | Existing storage/access rules apply |
| Standard guild statistics | ✓ | ✓ | ✓ | Current statistics endpoint is core |
| Standard member rankings | ✓ | ✓ | ✓ | Current rankings endpoint is core and ROOC-only |
| ROOC resource configuration | — | ✓ | ✓ | `RESOURCE_SUITE`; ROOC only |
| ROOC reservations, allocation preview/run and bid pages | — | ✓ | ✓ | `RESOURCE_SUITE`; preserve current permission checks |
| ROOC rotation, opt-ins and per-resource opt-out | — | ✓ | ✓ | `RESOURCE_SUITE`; members may manage their own preferences |
| Resource history and audit | — | ✓ | ✓ | `RESOURCE_SUITE` |
| RO3 seasons, resource pools, queues and opt-ins | — | ✓ | ✓ | `RESOURCE_SUITE`; RO3 only |
| RO3 event-to-resource reward configuration | — | ✓ | ✓ | `RESOURCE_SUITE` |
| Advanced competitive analytics | — | — | ✓ | New/explicit entitlement required; do not silently gate current basic stats |
| Build Quality Analysis | — | — | ✓ | Explicit entitlement required |
| RO3 Combat Simulator via guild plan | — | — | ✓ | Total guild access; preserve separate personal purchase |
| Priority support / early access | — | — | ✓ | Service benefits, not route entitlements |

## 4. Route and API entitlement map

### Core — all tiers

These route families remain available to all subscribed tiers (and to Casual guilds without a paid subscription), subject to existing authentication and role checks:

- `/guild`, `/`, `/guild/select`, `/guild/switch`
- `/guild/members`, `/guild/members/[memberId]`, `/guild/members/ocr`
- `/guild/applicants`, `/guild/applicant-watchlist`
- `/events`, `/events/[eventId]`, `/events/results`
- `/guild/members/leave`, `/guild/members/leave/history`
- `/guild/preferred-party`, `/guild/calls`
- `/guild/statistics`, `/guild/rankings`
- `/help`

Core API families include:

- `/api/guild`, `/api/guild/members/**`, `/api/guild/applicants/**`
- `/api/guild/applicant-watchlist`, `/api/guild/users/**`
- `/api/guild/members/leave`, `/api/guild/preferred-party`, `/api/guild/calls/**`
- `/api/guild/statistics/**`, `/api/guild/rankings`
- `/api/events/**`
- `/api/apply/**`

The core list is not a grant of universal write access. Existing role, ownership, membership, and subscription-active/read-only checks must continue to apply.

### Basic + Total — RESOURCE_SUITE

The following page and API families must require the guild's `RESOURCE_SUITE` entitlement, in addition to the existing game-type and role checks:

- `/guild/resources`
- `/guild/resources/opt-ins`
- `/guild/resources/rotation`
- `/guild/resources/rotation/overview`
- `/guild/resources/history`
- `/guild/reservations`
- `/allocation`, `/allocation/history`, `/allocation/audit`
- `/bid-pages`
- `/api/guild/resources/**`
- `/api/guild/reservations`
- `/api/allocation/**`

ROOC-only operations must continue to reject RO3 guilds. RO3-only resource operations must continue to reject ROOC guilds. A UI route being hidden is not sufficient: every data and mutation API must independently enforce the entitlement.

### Total — advanced analytics

The current standard statistics and rankings endpoints are deliberately classified as Core. Total-only analytics must use explicit checks for:

- `ADVANCED_ANALYTICS`
- `BUILD_QUALITY_ANALYSIS`

Before assigning these keys to existing screens, identify the exact current pages/components and all backing endpoints. Do not gate `/api/guild/statistics` or `/api/guild/rankings` wholesale: they currently supply the standard statistics/rankings promised in Casual.

### Total guild entitlement or independent purchase — Combat Simulator

- Page: `/combat-simulator`
- Data/API: `/api/combat-simulator/members`, `/api/combat-simulator/source`
- Existing helper: `src/lib/ro3-combat-simulator/entitlements.ts`

Access should be true when any one of these is valid:
1. Active personal Combat Simulator subscription.
2. Existing administrator-granted guild simulator subscription.
3. Active paid guild subscription whose plan includes `COMBAT_SIMULATOR` (Total).

The existing code currently checks for a non-admin guild simulator subscription **and** an active guild subscription, without checking whether that guild plan is Total. This must be tightened to verify the plan's module entitlement. Preserve personal and administrator-granted access.

## 5. Existing implementation findings and required corrections

1. **Plan seed is inconsistent with the agreed tiers.** `prisma/seed.ts` currently seeds Basic with `CORE` and Total with `CORE + RESOURCE_SUITE`. Under the agreed model, Basic must include `RESOURCE_SUITE`; Total must include Basic's modules plus the new Total entitlements.
2. **Casual pricing is currently special-cased in the billing UI.** `BillingPlansClient` recognises a plan named Casual and hardcodes a USD 1.99 checkout amount. Confirm the intended free price and remove/replace this special case before launch. A Free plan should not silently charge $1.99.
3. **The current module model is too coarse.** `SaaSModule` currently contains `CORE` and `RESOURCE_SUITE`. Add explicit advanced analytics, build quality, and simulator entitlements or an equivalent typed entitlement layer.
4. **Combat Simulator guild access is not currently tied to the guild plan's feature set.** Update the helper to check the plan modules for Total while retaining personal/admin grants.
5. **Some premium checks exist only in selected routes.** Audit every page, server action and API handler for the same resource feature. A hidden navigation link is not security.
6. **Standard statistics and rankings are currently Core.** Keep them available on Casual; create separately scoped premium analytics endpoints/components rather than gating the current endpoints.
7. **Role permission and plan entitlement must remain separate.** Entitlement grants feature availability; `hasPermission` grants an action to a role. Both checks are required where appropriate.
8. **Subscription expiry/read-only behaviour must remain intact.** An expired paid plan must not retain write access just because an entitlement row remains enabled.

## 6. Implementation rules

- Centralise typed feature checks (for example `hasGuildEntitlement(guildId, entitlement)`) and use the same helper in server pages, API routes and server actions.
- Derive guild entitlements from the active subscription's PlanModule rows. Avoid manually toggled entitlement rows being able to grant a paid feature without a valid subscription, except for explicitly documented administrator grants.
- Treat `CORE` as always available.
- Enforce game compatibility separately from plan entitlement.
- Preserve all existing role checks, ownership checks, rate limits, audit trails, and read-only checks.
- Return a consistent 403 response for a missing paid entitlement and a distinct 409 for an incompatible game type.
- Do not gate member-facing participation in events, attendance, leave, profiles, or member opt-ins behind an individual member subscription.
- Add tests for each tier, expired/cancelled subscriptions, wrong game type, role denial, personal simulator purchase, admin simulator grant, and guild Total simulator entitlement.

## 7. Out of scope

- Tyr Cup betting/tournament administration is a separate product capability and is not included in Casual, Basic or Total guild subscriptions.
- Platform administration, user/guild impersonation, affiliate administration, billing administration and internal access grants remain HMDL operator-only.
- Priority support and early access are service benefits and do not need feature-gate checks.

## 8. Acceptance checklist

- [ ] Casual plan has Core only and has a true zero-price checkout path.
- [ ] Basic plan includes Core + Resource Suite.
- [ ] Total includes Core + Resource Suite + Advanced Analytics + Build Quality Analysis + Combat Simulator.
- [ ] Every Resource Suite page and API is protected server-side.
- [ ] Current basic statistics and rankings remain available on Casual.
- [ ] Premium analytics/build-quality pages and APIs are protected server-side.
- [ ] Combat Simulator supports Total guild access, personal access, and explicit admin grants.
- [ ] Expired subscriptions lose paid write/access rights without deleting guild data.
- [ ] Role permissions remain independent of plan tier.
- [ ] Automated tests cover the matrix and important negative cases.
