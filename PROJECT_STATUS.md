# Heimdall — Current Master Status (2026-11-28, Asia/Kuala_Lumpur)

> **Authoritative current snapshot.** This section reconciles the older chronological notes below with the live GitHub state as of 2026-11-28. Historical sections are retained for implementation context, but any older status wording superseded here must not be treated as current.

## Latest implementation — ROOC event time selection (2026-11-28)

- **Merged directly to main:** commit `c8c7638676096e9b977fd5e9c5221c6facbc55b9`.
- ROOC Guild League and Emperium Overrun event creation now requires a date and start time.
- Event times are interpreted in the guild's configured IANA timezone. If the guild has no timezone configured, the creating manager's browser timezone is used and stored on the event.
- Existing weekday restrictions remain: Guild League Tuesday/Thursday; Emperium Overrun Sunday.
- Duplicate prevention now checks the entire local calendar day for the selected event type, not just an exact timestamp.
- Event list cards, event detail pages, and Discord attendance announcements display the selected time in the event timezone. Existing legacy events without a stored timezone retain date-only display.
- RO3 configured event scheduling is unchanged. Existing event reminders continue to use the event's stored UTC timestamp.
- **No Prisma schema change or migration.** Vercel production deployment was pending at last check; GitHub Actions validation had not yet reported a completed result. No manual production QA has been performed.

## Production and merged work

- **Production branch:** `main`
- **Latest merge:** Direct main commit `c8c7638676096e9b977fd5e9c5221c6facbc55b9` — ROOC event time selection. Previous feature merge: PR #196, commit `0bdd0b22551d65b508d6df98ca5f6bb53b5db8ba` — guild onboarding UX.
- **Deployment:** Vercel reports the deployment for the latest main commit completed successfully. No database migration was required for PR #194.
- **PR #193 — Casual plan:** merged as `a702e8c3d108f97b348f90a9e125240496cc9059`. Casual is USD $1.99/month, monthly only, no discounts; CORE features include roster, CTA, Discord reminders, and basic event management. Recruitment requires character name and job; stats are optional and stat reminders are disabled. Resource Suite and automatic/preferred roster generation remain gated. User configured the production Stripe price and applied the migration.
- **PR #186 — Compact event detail page:** merged as `8f6ff7fe6a13e39c9b236ab3abdfff6838dc4e11`. Includes no back button, compact event header/metadata/attendance, reduced roster density, collapsed raids/allocation/results.
- **PR #144 — Native RO3 combat simulator migration:** merged as `9f9cf234b59e580bdc80b8009300dacd08613cb7`. The native migration exists, but production cutover/parity review must be checked separately; do not claim complete equivalence or replace the production iframe without explicit approval.
- **PR #194 — Complimentary-to-paid conversion:** merged as `8ae42b24a63d1f25bfe608a4285a37929f7f7d60`. Guild owners can start paid checkout while complimentary access remains active. Complimentary entitlement is retained until Stripe confirms an ACTIVE/TRIALING paid subscription, then the complimentary row is canceled but retained as history. Abandoned/failed/incomplete checkout preserves complimentary access. No migration required.
- **Security:** PR #184 remediation for findings #2–#8 is merged. Security finding #1 (Discord guild ownership verification) remains intentionally untouched per explicit user instruction.

## Current open GitHub work

### Open pull requests requiring review / reconciliation
- **PR #92 — Phase 38: Member workflow and billing confirmation button consistency.** Closed as superseded. Verified the shared primary-button styling is already present in the billing success, leave application and member OCR pages on `main`.
- **PR #75 — Phase 21: Member Stat Update Workspace.** Closed as superseded. Verified the OCR workspace wrapper and design-token styling are already present in the current OCR page and global stylesheet on `main`.
- Do not merge either PR blindly; they have been open since 2026-11-22 and need current-main conflict and relevance checks.

### Open issues
- **Issue #8 — Public applicant access and existing-member OCR workflow.** Code audit confirms `/apply/[token]` uses the intended Discord applicant-auth flow and both applicant submission/OCR APIs validate applicant sessions and invite tokens. The member dashboard already exposes **Update stats** for linked active members and routes to `/guild/members/ocr?memberId=...`. Remaining blocker: Vercel Deployment Protection reportedly intercepts public application URLs before Next.js; this is an account/project-level setting requiring verification in Vercel. Do not weaken application authentication to work around it.
- **Issue #2 — Guild applicants and reusable ROO scoring.** Closed as completed after a current-main audit: reusable links, Discord-authenticated applications, OCR/review, scoring against active members, PvP/DPS/Tank percentiles, closest-member comparison, watchlist, and accept/deny-to-member workflow are present. Small/Brute metrics and derived RAW PDEF/MDEF are included in the scoring service.
- **Issue #1 — Improve member OCR.** Improve screenshot parsing for General Stats, Quasi-Stats and Equipment/Notice layouts; distinguish absolute Equipment PDEF/MDEF from percentages; handle clipped PvP DMG Reduction and P DMG Bonus rows; retain review-before-save.
- **Issue #163 — Complimentary-to-paid conversion.** Closed as completed after PR #194 merged and deployed. Complimentary-to-paid conversion is implemented; no migration was required.

## UX and onboarding — current focus

**User instruction (2026-11-28):** proceed with UX and onboarding. Update this master status first, then continue implementation autonomously until a user decision or external configuration is required.

### UX work already completed
- Compact event detail page audit and implementation are complete in merged PR #186.
- Existing older open PRs #92 and #75 need review against current main before any merge.

### Onboarding work to deliver
Create a guided, role-aware first-run onboarding experience for guild management, using the existing product flows rather than duplicating their business logic. The guided journey should cover:
1. Guild setup and member import.
2. Invite management and getting members into the guild.
3. Discord bot/webhook connection and notification verification.
4. Creating the first event.
5. Resource setup where the guild's plan includes Resource Suite.
6. Recruitment/application-link setup.

**Product/UX constraints**
- Keep guild creation and subscription/plan selection in the existing creation/billing flow; onboarding begins after a guild exists and the user has access.
- Make the checklist progress-aware: infer completion from persisted configuration/data wherever reliable; do not rely only on a browser-local flag.
- Role-aware visibility: only show management actions to users with the relevant permission; ordinary members should see member-relevant next steps, not admin setup tasks.
- Plan-aware steps: Casual guilds must not be prompted to configure gated Resource Suite features or unavailable automatic/preferred roster generation. Explain unavailable steps without leaking gated data or presenting dead-end actions.
- Each step should deep-link to the existing relevant page/action and preserve current permission checks.
- Support dismissing/collapsing the guide, but allow users to reopen it. Do not block normal app usage.
- Provide a compact progress summary after onboarding is completed; avoid persistent oversized banners and excessive vertical space.
- Use accessible labels, keyboard navigation, responsive layouts, and existing Heimdall visual components/tokens.
- Avoid schema changes unless persisted onboarding state is demonstrably necessary. Prefer deriving progress from existing guild settings, members, events, Discord configuration, resource setup and recruitment configuration.
- Do not weaken authorization or public applicant authentication to make onboarding appear complete.

### UX/onboarding implementation plan
1. Audit current dashboard/home route, guild setup, member import, invite management, Discord integration/settings, event creation, resource setup and recruitment routes. Map each step to actual existing pages and reliable completion signals.
2. Inspect the existing onboarding/tutorial implementation (if any) and reuse or consolidate it; do not create a competing onboarding system.
3. Implement a compact guided checklist with role/plan-aware steps and accurate progress.
4. Add contextual empty states or next-step prompts only where they reduce friction; avoid duplicating the checklist on every page.
5. Validate Basic, Casual and Total plan visibility, owner/manager/member permissions, empty and partially configured guilds, and mobile/desktop layouts.
6. Run relevant tests, TypeScript, lint and production build. Open a focused PR; do not merge/deploy without explicit approval.

### Implementation progress — 2026-11-28

- Audited the existing onboarding architecture before changing it. The app already has two separate journeys: the guild-level management checklist (`GettingStarted`) for Admin/Manager and the per-user role orientation (`RoleOnboarding`) for Officer/Member. Both already have persisted dismissal/progress models; no new onboarding schema or migration is needed.
- Updated the management checklist API to derive steps from existing guild data and current permissions:
  - Member setup is complete when active guild members exist; the step links to the directory where members can be imported or added individually.
  - Management-team setup is shown only to users with `users.manage` and completes when another Admin, Manager or Officer membership exists (not merely when an ordinary member is added).
  - Discord setup links to notification settings and detects configured webhook destinations, Call To Arms webhook, or event notification channel. Completion means a destination is configured; the checklist explicitly directs the manager to send a test message, but does not falsely claim the test was persisted/verified.
  - First-event setup is shown only to users with event-management permission.
  - Resource setup is shown only when Resource Suite is entitled and the user can view resources. ROOC completion checks active resources; RO3 completion checks configured seasons (not the legacy ROOC Resource table).
  - Recruitment setup is shown only to users with applicant-management permission and completes when an active application link exists.
  - API now supports both dismiss and reopen; read-only/expired subscriptions cannot mutate onboarding state.
- Reworked `GettingStarted` into a compact, collapsible checklist with a progress bar, per-step status and direct actions. Dismissed guides can be reopened; completed guides retain a compact progress summary and can be reviewed again.
- Tightened `RoleOnboarding` for officers and members with a compact layout and collapse/reopen control while retaining its per-user explored-step tracking. Expired/read-only guilds can still see the correct member/officer dashboard and review their guide, but progress-changing controls are disabled.
- Implementation branch: `feat/guild-onboarding-ux`; draft PR #196 is open. The earlier draft PR #195 was superseded and its implementation carried over. Vercel reports `Canceled by Ignored Build Step` on both branches, so the reason for the skipped preview remains unconfirmed. CI and CodeQL passed on commit `522c376eb77415a7312051c6909eae87576f7205`. Vercel still reports `Canceled by Ignored Build Step`; no preview deployment is available. No production changes have been made.
- Corrected the home dashboard role routing to use `auth.originalRole` for selecting the Member portal and Officer/Member guide. This prevents expired users (whose effective role is `READ_ONLY_*`) from being routed into the wrong dashboard and shown the wrong onboarding API.
- No schema changes or migrations are expected for this onboarding iteration.

### UX and onboarding backlog after first-run guide
- Reconcile PR #92 and #75 with current main; close obsolete work or carry forward only still-valid changes in a fresh PR.
- Address issue #8 applicant link access and existing-member OCR discoverability.
- Implement issue #2 recruitment and reusable ROO scoring flow.
- Improve OCR parser per issue #1.
- Review the full guild dashboard navigation and page density after the first-run journey is in place.

## Operational / security follow-ups (not blockers for UX implementation)

- Manually verify billing and entitlement journeys for Basic, Casual, Total and complimentary guilds, including abandoned and successful complimentary-to-paid checkout. Use Stripe test mode; do not create real charges without authorization.
- Complete manual security verification for PR #184 findings #2–#8. Do not modify finding #1 without separate approval.
- Review rate-limit bucket retention, Discord interaction retry semantics, and Stripe webhook event receipt/idempotency.
- Keep the production iframe unchanged until native simulator parity evidence is reviewed and explicit cutover is approved.
- No production database migration or environment-variable change is authorized by this UX/onboarding task.

## Handoff rules
- Inspect current GitHub state before relying on this file.
- Update this file in the same branch/PR whenever implementation or validation status materially changes.
- Continue autonomously through code, tests, and preview validation; stop for user input only when a product decision, account-level Vercel configuration, secret, production migration, merge, or deployment authorization is required.
- Never claim a deployment, migration, parity result, or manual QA pass without evidence.

---

## Complimentary-to-paid conversion — 2026-11-28

**Issue:** #163 — Define paid conversion path for guilds with complimentary access.  
**Status:** Implementation prepared on `fix/complimentary-paid-conversion`; PR validation pending. No migration required.

### Approved behavior
- Guild owners may start a paid plan checkout while their only active guild subscription is a complimentary grant.
- Checkout does not modify the complimentary subscription.
- Abandoned, failed, incomplete, or canceled checkout leaves complimentary access and its expiry unchanged.
- Only after Stripe confirms the paid subscription is `ACTIVE` or `TRIALING` is the complimentary row marked `CANCELED`; it is retained as history.
- Paid plan modules become the active entitlements after confirmation. Webhook retries remain idempotent.
- Existing active paid subscriptions still block another guild-plan checkout.
- Admin subscription history already lists every subscription row, so both the complimentary grant and subsequent paid subscription remain visible.

### Implementation
- Billing UI now exposes **Upgrade to paid plan** for an active complimentary guild and routes checkout against that existing guild.
- The checkout API permits active complimentary subscriptions, but rejects an active paid or unknown-provider subscription.
- Stripe webhook handling retrieves the current Stripe subscription status and period before recording it. It preserves complimentary entitlements for non-entitled Stripe states and supersedes the complimentary record only when Stripe confirms an entitled state.
- The billing page resolves the active entitlement across subscription history, so an incomplete checkout record cannot hide still-valid complimentary access.
- Added unit tests for checkout eligibility and complimentary supersession rules; included them in `npm run test:billing`.

### Release gates
- No Prisma schema or database migration changes.
- Run billing tests, TypeScript, lint on changed files, and production build.
- Do not merge or deploy until checks pass and the user explicitly approves release.

---

# Heimdall Project Status

## Event deletion — 2026-11-29

**Route:** `/events`  
**Status:** Implemented directly on `main`; automated validation pending.

- Added a Delete action to event cards for users with the `events.manage` permission, including upcoming and past events.
- The event list API exposes only the caller's event-management capability; the UI does not rely on client-side role assumptions.
- Added `DELETE /api/events/[eventId]` with authentication, `events.manage` authorization, and guild-scoped event lookup to prevent cross-guild deletion.
- Requires explicit browser confirmation and explains that attendance, participation, rosters, allocations and event results associated with the event will be removed.
- Removes the event from the current list after successful deletion.
- Uses the existing Prisma event relation cascade; no schema change or migration.

**Implementation commits:** API `4437886`, list permission `79c97f6`, event card controls `1609304`.

---


## Compact event creation form — 2026-11-29

**Route:** `/events` → Create Event  
**Status:** Implemented directly on `main`; automated validation pending.

- Reduced the create-event panel's outer padding, border radius, top spacing and heading size.
- Moved the ROOC date and start-time controls into separate columns so they sit beside Event Type and Create Event on desktop instead of stacking inside the Date column.
- Kept the schedule weekday hint beneath Date and timezone hint beneath Start Time in a smaller, tighter style.
- Reduced the spacing and padding of the ROOC schedule/capacity summary strip.
- Kept responsive stacking on smaller screens and retained the existing RO3 conditional fields and event-creation behavior.
- No schema or database migration changes.

**Commit:** `4bac1c4026ea0efa0f6aebf1847b76cd9ba483af`

---


_Last updated: 2026-11-28 (Asia/Kuala_Lumpur)_

This is the project-wide handoff file. Update it whenever implementation work advances, a decision changes, a validation run completes, or work is paused. Keep it concise enough to scan, but specific enough that a new ChatGPT conversation can resume without relying on chat history.

## Event detail page design audit — 2026-11-28

**Route:** `/events/[eventId]`  
**Status:** Audit complete; implementation not yet started.  
**User feedback:** The page requires excessive scrolling, several UI blocks consume more space than their importance warrants, and there must be no back-navigation button on this page.

### Findings from the current implementation

1. **Back navigation is redundant and unwanted.** `EventClient.tsx` renders a `← Events` link in all three states: loading, load error, and normal event view. Remove all three. Keep contextual navigation elsewhere (e.g. global sidebar); do not replace it with another back control.
2. **Results content appears too early.** `EventResultsUploader` is rendered immediately after attendance. Its screenshot grid can become very tall and pushes event rules and rosters further down. Move it below the primary roster workflow and make the results area collapsed by default.
3. **Attendance card is oversized for its task.** It uses a large full-width panel, three tall response buttons with explanatory copy, then four separate statistic tiles. Keep the response actions easy to find, but compress them into a compact horizontal control group and render the four counts as a single compact summary strip. Member response details already have a disclosure and pagination; retain that behavior.
4. **Event rules and event statistics use too much vertical space.** Rules are inside a large padded card and the four statistics are rendered as separate large cards with 3xl numbers. Convert rules and counts into compact metadata/metric rows. Avoid repeating information already obvious from the event header.
5. **Roster controls are spread out.** The roster heading, description, and action buttons use a tall responsive header. Keep actions grouped in a compact toolbar and avoid excessive vertical margins.
6. **Roster cards have generous nested spacing.** The outer card uses large padding; party groups use `mt-6 space-y-8`, and party cards use additional padding and slot spacing. Tighten card and section spacing while preserving readable member rows and drag/drop targets.
7. **Raid management adds a second large card per roster.** It renders as a separate full-width panel with generous margins even when no raids exist. Put raid configuration behind a collapsed “Raids” disclosure, showing a compact count/status summary when closed. Keep all existing create/edit/delete/manage-party functionality.
8. **Allocation duplicates navigation.** The header already has an Allocation action, while the page also renders a large Allocation section and empty-state card. Keep allocation accessible, but reduce the section to a compact status row or collapsed disclosure; do not remove access to existing runs.
9. **Event header has room to tighten.** Reduce excess top spacing and simplify action labels/sizing. Preserve event type, date/time, guild identity and the important actions (send attendance prompt, allocation, refresh).

### Recommended page hierarchy

- **Compact event header:** event type + date/time + guild; small action toolbar. No back button.
- **Event metadata strip:** compact event rules and member/availability/roster counts.
- **Attendance:** compact response buttons and count strip; member response list remains expandable.
- **Rosters (primary content):** compact heading/action toolbar; roster summary headers; keep the currently active/first roster visible and allow other rosters to collapse; tighten party/battlefield spacing without shrinking touch targets.
- **Raids:** collapsed configuration disclosure per roster.
- **Allocation:** compact status/disclosure.
- **Event results:** collapsed by default and placed after roster operations.

### Implementation constraints

- UI/layout only unless a defect is discovered; do not change event, attendance, roster, allocation, raid, or resource-pool business logic.
- Preserve all permission gates, loading/error states, polling/refresh behavior, attendance lock behavior, and mobile responsiveness.
- Preserve the compact resource-pool selector introduced in PR #185 inside Event Rules, but reposition it naturally within the compact metadata area if needed.
- Keep the roster editing interactions and slot targets usable on touch devices.
- No database migration expected.
- Validate with TypeScript, lint on changed files, tests, and production build. Do not merge/deploy until checks pass and the user approves the release.

### Next task

Implement the hierarchy above in a focused UI PR, starting with removal of all three back links, moving/collapsing Event Results, compacting attendance/rules/metrics, and then reducing roster/raid/allocation vertical density. Update this audit after implementation and report any trade-offs.

---

## Platform / production progress — 2026-11-28

**Current production branch:** `main`  
**Latest confirmed application merge:** PR #185, merge commit `4c7572232a23d46db8b29b7944b8bc05b1a656a2`.  
**Production URL:** `https://hmdl.vercel.app`

### Completed since the previous status update

- **PR #184 — Security remediation** merged to `main` as `347671b55e6207b51e9ae3d23b069c665c984cb4`. CI and CodeQL passed. Remediated security audit findings #2–#8: subscription expiry/read-only enforcement, session revocation, Discord interaction freshness and replay protection, OCR rate/concurrency controls, upload/body/image hardening, configured APP_URL logout redirects, and security CI coverage.
- **Security finding #1 — Discord guild ownership verification — remains intentionally unmodified**, per explicit instruction. Do not change it unless separately authorized.
- **Production database migrations applied:** after updating the local checkout to include the PR #184 migrations, Prisma reported three pending migrations: `20261128010000_add_session_revocation_version`, `20261128020000_add_discord_interaction_replay_receipts`, and `20261128030000_add_rate_limit_buckets`. The user ran `prisma migrate deploy` against the production Railway database and confirmed the site works. No further migration is required for PR #185.
- **PR #185 — Compact event resource pool selector** merged to `main` as `4c7572232a23d46db8b29b7944b8bc05b1a656a2`. Replaced the full-width top resource-pool bar on `/events/[eventId]` with a compact button inside Event Rules; selector and Save action expand on demand. Existing event-type linking, lock protection, and no-pool/configuration messaging are retained. UI-only; no migration.
- **Automation:** the hourly PR #185 CI/CodeQL watcher was disabled after the PR completed. It must not be restarted.

### Current production / validation state

- User confirmed production recovered and works after the three PR #184 migrations were deployed.
- PR #185 was merged after CI and CodeQL succeeded.
- The Vercel production deployment for PR #185 was reported as pending immediately after merge. **Do not mark the deployment as verified until the live deployment reports Ready and a production smoke test succeeds.**
- No live-game damage validation is available; this remains separate from production web-app validation.

### Outstanding issues and security follow-ups

1. Verify the latest Vercel production deployment for merge commit `4c7572232a23d46db8b29b7944b8bc05b1a656a2` is Ready, then smoke-test login/session behavior, guild pages, event detail, and the compact resource-pool selector (including locked-event behavior).
2. Complete manual security verification / penetration testing for the PR #184 changes, especially subscription read-only enforcement, session invalidation, Discord interaction replay rejection, OCR/upload limits, and logout redirect handling.
3. Review long-term cleanup/retention for `RateLimitBucket` rows; accumulation was identified as a low-priority operational follow-up.
4. Review Discord interaction receipt retry semantics: a receipt created before downstream handling may prevent replay of that same interaction if handling subsequently fails; retry should use a newly generated interaction.
5. Consider a Stripe webhook event-receipt/idempotency table. Current operations are largely idempotent, but duplicate events can repeat Discord role synchronization.
6. Keep the explicit exception for security finding #1. Do not include it in automated remediation batches.

### Next steps — ordered

1. **Production release verification:** confirm Vercel Ready for the PR #185 merge, then perform the smoke tests above. Record the deployment URL/ID and result here.
2. **Security close-out:** perform manual security/penetration checks for findings #2–#8; log any concrete defects as separate fixes. Do not touch finding #1.
3. **Resume the native RO3 combat simulator migration** using the existing PR #144 status and parity gates below. The production iframe must remain unchanged until equivalence evidence is reviewed and the user explicitly approves cutover.
4. **Revisit deferred backlog only after the above:** rate-limit retention cleanup and Stripe webhook event idempotency. Do not treat these as blockers for the already merged UI change.

### Recent PR references

- [PR #184 — Security remediation](https://github.com/tengdawei35-beep/rooc-guild-suite/pull/184) — merged.
- [PR #185 — Compact event resource pool selector](https://github.com/tengdawei35-beep/rooc-guild-suite/pull/185) — merged.
- [PR #144 — Native combat simulator migration](https://github.com/tengdawei35-beep/rooc-guild-suite/pull/144) — draft; not merged.

---

## Current focus: RO3 Combat Simulator — iframe to native React

**Status:** Active migration in progress; native preview exists. Production remains on the legacy iframe.

**Repository:** `tengdawei35-beep/rooc-guild-suite`  
**Active implementation PR:** [#144 — Extract RO3 combat engine for native React migration](https://github.com/tengdawei35-beep/rooc-guild-suite/pull/144)

### Product and engineering decisions

- The embedded Heimdall RO3 damage simulator is the authoritative calculation model for current RO3 damage-derived calculations, until deliberately superseded.
- Do not rewrite or approximate simulator formulas during migration. Reuse the extracted engine and its data.
- The native implementation is an isolated preview at `/combat-simulator/native-preview`.
- Keep the production iframe and existing route unchanged until native-vs-legacy equivalence tests pass and cutover is explicitly approved.
- Guild member profiles are reference-only. Do not silently map member profile values into attacker/defender simulator inputs.
- Do not claim live-game validation. The game is not live / meaningful live damage samples are unavailable; current checks are software regression tests only.
- Do not publish client-derived `TalentDigest` data in this public repository. The upstream simulator README restricts redistribution; wait for authorized private storage or explicit permission.
- Royal Guard (DPS) is treated as Royal Guard in the combat simulator where the simulator itself only exposes the Royal Guard career. Do not invent a separate simulator career ID.

### Implemented in the native preview / migration branch

- Extracted the legacy calculation engine into a framework-independent ES module and exported the compressed simulator game-data payload through an in-memory adapter.
- Added regression coverage for engine behavior, data loading, skill options, equipment/card catalogs, native build mapping, validation, pet stats, emblem/totem attributes, skill-tree grouping and buff/passive derivation.
- Added Royal Guard base stats, defender controls, career-aware damage skill selection, rotation simulation and damage report.
- Added equipment grids, card sockets and unique/MVP/shadow-card selection behavior, gear rolls, affixes, stunts, refine/enhance caps, two-handed handling and card advancement.
- Added enchantments, resonance, deployed/support pets, passive skills, manual emblem attributes and totem modifiers.
- Added initial season talent controls with a generated-data availability guard.
- Exposed learned skill levels, always-on buff IDs, cycle priority, backswing cancellation, periodic buff settings, start timing and mounted state as simulation inputs and saved-build values.
- Added a career-ancestry skill tree with damage, buff and passive skill levels; supported passive IDs and long-duration buffs are derived from selected skills.
- Added guarded legacy build import for distinct attribute pipelines, pet collection pairs, Echo rolled attributes, deployed totems, attacker element, Bond/boss bonus, talent profession mode and Monte Carlo settings.
- Added versioned browser-local native saved builds (up to eight).
- Added three simulator-authored Royal Guard candidate rotation presets; manual rotations remain editable.
- Replaced the raw cast-log dump with structured report events and sample damage events.
- Native Monte Carlo report uses the simulator's seeded distribution engine and includes distribution KPIs, per-skill hit/crit/share, total-damage histogram, mean-DPS-over-time chart, cast timeline, a sample trial, per-skill normal/critical histograms and a named pinned-baseline A/B comparison (sequential in-memory workflow).

### Latest progress — 2026-11-26

- Audited the legacy v15 simulator currentBuild(), autoBuffs() and simBuild() behavior against the native skill-tree adapter.
- Added a named saved-build A/B comparison flow to PR #144. Run Build A, pin it as the baseline, load and run Build B; the report labels the baseline build and shows its trial count/duration plus mean, p5 and p95 DPS changes. This is a sequential in-memory comparison, not a batch comparison or cross-device persistence.
- Added a seeded legacy-import report/timeline fixture using the full exported game data. It compares supported imported character stats, skill levels/rotation, totem system enhancement, defender values, duration and seed; it checks deterministic cast logs, sample timelines, Monte Carlo totals, per-skill normal/critical bins and sample trial.
- Expanded the fixture to multiple compatible equipment grids and card sockets, including real catalog-backed affix/stunt IDs and non-empty engine gear/card effects. It now covers a card with non-empty Collection flash attributes, multiple deployed pets and assist pets, resonance, retained talent picks, cyclic rotation and backswing cancellation. The seeded comparison checks character sheets, cast/sample timelines, Monte Carlo totals and per-skill histograms between the native imported build and the legacy-shaped reference input. The reference remains a paired engine-input fixture, not an independently captured iframe output.
- Corrected long-buff classification to match the legacy UI's group-level info.auto rule: group classification is based on the highest-rank row's modeled-effect presence and longest buff tuple duration; only modeled long-duration buffs at the selected learned rank are automatically applied. Regression tests cover mixed modeled/unmodeled durations, zero-ID placeholders and lower-rank duration differences.
- Branch remains synchronized with main (zero commits behind). Latest expanded fixture commits: `051e45ee79230b7795c53bf350a1fab469121fac` (Collection flash/multi-pet coverage), `1763490b9ae9baba4bed3ed0833b7b8a2bdc6bf6` (cyclic rotation/backswing coverage), and `a4bf9abaaf985d8ee42d15e178b4d447ace535f6` (migration documentation).
- Previous full CI [#45788003755](https://github.com/tengdawei35-beep/rooc-guild-suite/actions/runs/45788003755) passed all checks. On the expanded fixture, CI [#45805092640](https://github.com/tengdawei35-beep/rooc-guild-suite/actions/runs/45805092640) and [#45805317314](https://github.com/tengdawei35-beep/rooc-guild-suite/actions/runs/45805317314) passed the complete pipeline: combat regression tests, Prisma generation/migrations, TypeScript, ESLint and production build. The latest Vercel preview status is successful.
- PR #144 remains a draft and is not merged. Production continues to use the legacy iframe.

### Remaining work — ordered next steps

1. **Expand full-build equivalence fixtures.** Multiple gear grids, affixes/stunts, multiple card sockets, Collection flash attributes, multiple pet/assist selections, cyclic rotation and backswing cancellation are now exercised. Remaining fixtures should cover supported non-empty talent/passive effects when authorized data is available and independently captured legacy outputs where a trustworthy source exists.
2. **Complete unsupported legacy import behavior or keep it explicitly reported.** Echo mark colors/procs, dynamic totem procs and overflow totem/support slots remain incomplete. Bonus stat points are preserved but the native stat optimizer is not migrated.
3. **Complete skill/buff parity.** The legacy long-buff group classification now matches; review remaining special-trigger effects, short-duration buff timing and automatic rotation ordering (including always-ready skills). Do not infer unverified effects.
4. **Complete report/timeline parity** across the full supported build surface; document intentional differences and ensure deterministic event ordering, cast counts and distribution summaries remain covered.
5. **Manual preview QA.** Exercise import/export, saved-build A/B comparison, saved builds, skill tree, Royal Guard presets, gear/cards/pets/totems, attacker/defender controls and report interactions at desktop and mobile widths.
6. **Cutover review only after parity.** Present remaining known differences and test evidence; obtain explicit approval before replacing the production iframe.

### Explicitly deferred / blocked

- `TalentDigest` payload import: blocked by upstream redistribution restrictions until authorized private storage or explicit permission.
- Live-game damage validation: deferred until the game and meaningful test data are available. Do not block software migration progress on unavailable live tests.
- Full native cutover: blocked on equivalence evidence and explicit approval.
- Complete Tank/PvP scoring: incoming-damage mechanics are not modeled by the outgoing-damage evaluator; penetration and incoming reductions remain unsupported. Population normalization also waits for meaningful persisted profile data.

### Related workstreams / known state

- PR #142 contains RO3 Tank/PvP score-composition and simulator-backed scoring groundwork. Its synthetic tests are engineering probes, not population calibration. The simulator-backed evaluator requires explicit career/skill IDs and does not fabricate rotations. Royal Guard (DPS) is identified as missing from the simulator's `CLASS_PROFILES` career mapping in that scoring workstream.
- Earlier iframe fixes were tracked in PRs #136 (profile import rendering) and #137 (browser wallet extension errors). Preserve the existing iframe behavior until the native cutover gate is met.

## Handoff protocol for future sessions

At the start of a new implementation session:

1. Read this file first.
2. Inspect the active PR, branch head, latest CI/workflow status and changed files; this file is a handoff, not a substitute for checking GitHub's live state.
3. Reconcile this file against the actual repository and PR. Mark completed items with the commit/PR and validation evidence; do not assume a task is complete from an earlier chat.
4. Continue the first unblocked item in the ordered remaining-work list.
5. After every meaningful implementation batch, update this file in the same PR/branch with: date, completed work, tests/build status, unresolved issues, next exact task, and any user decision required.
6. Never mark production cutover complete without explicit user approval.

## Update log

- **2026-11-26:** Initial project-wide status and handoff file created from the latest available implementation context and PR #144 summary.
- **2026-11-26:** Updated after auditing legacy v15 build fields and preserving the stat-optimizer bonus-point budget; CI passed on `f990735`.
- **2026-11-26:** Added per-skill damage histograms and count-reconciliation regression coverage; CI passed on implementation/test commit `1878394`.
- **2026-11-26:** Added named saved-build A/B comparison metadata, a seeded legacy-import report/timeline parity fixture, and legacy-compatible long-buff group classification. CI passed on `c2e7abc`; see run [#45786847701](https://github.com/tengdawei35-beep/rooc-guild-suite/actions/runs/45786847701).

- **2026-11-26:** Extended the seeded full-build fixture to multiple gear grids/card sockets with actual engine-resolved affix and stunt pools; regression tests passed in run [#45805317314](https://github.com/tengdawei35-beep/rooc-guild-suite/actions/runs/45805317314) while full CI validation continued. Migration documentation updated in PR #144.

- **2026-11-26:** Added Collection flash, multi-pet/assist and cyclic rotation/backswing coverage to the seeded legacy-import fixture. Run [#45806056154](https://github.com/tengdawei35-beep/rooc-guild-suite/actions/runs/45806056154) passed full CI; run [#45806246782](https://github.com/tengdawei35-beep/rooc-guild-suite/actions/runs/45806246782) passed combat regression tests, Prisma generation/migrations, TypeScript and ESLint while production build was running. Documentation updated in PR #144.


## Event detail page compact layout — PR #186

**Status:** Implementation opened for review; validation running.  
**Branch:** `ui/compact-event-detail-layout`  
**PR:** https://github.com/tengdawei35-beep/rooc-guild-suite/pull/186

### Implemented

- Removed the `← Events` link from loading, error, and loaded states. The event detail page has no back-navigation control.
- Tightened the event header, event title spacing, and action toolbar.
- Combined event rules and guild/availability/roster counts into a compact metadata strip.
- Reworked attendance into a compact row of response controls and counts. Preserved response locking, own-response state, polling, and expandable/paginated member responses.
- Reduced roster card and battlefield spacing. First roster is expanded by default; additional rosters can be collapsed. Editing automatically expands its roster. Slot rows retain their existing minimum height and interaction targets.
- Changed each roster's raid controls to a collapsed disclosure with raid and unassigned-party counts.
- Changed allocation history to a collapsed disclosure.
- Moved Event Results below roster/allocation operations and collapsed the screenshot uploader/gallery by default.
- No API, business logic, or database schema changes intended.

### Validation

- PR #186 opened against `main`.
- GitHub Actions CI run: `46077771383` — in progress at the time of this update.
- CodeQL run: `46077771409` — in progress at the time of this update.
- Do not merge or deploy until CI/CodeQL pass and the page is reviewed at desktop and mobile widths.

### Review notes

- Verify the compact resource-pool selector from PR #185 remains visible and usable in the Event Rules area on RO3 custom events.
- Verify roster expand/collapse and edit interactions, especially after a roster refresh.
- Verify raid highlighting still locates PartyCard elements after the spacing class changes.
- Verify Event Results upload and image preview interactions inside the disclosure.
- UI-only; no migration expected.

## Casual plan — 2026-11-28

**Branch:** `feat/casual-plan-199`  
**PR:** #193 (draft; do not merge without explicit approval)  
**Price:** USD $1.99/month only. No discounts or alternate billing terms.

### Implemented in this branch
- Casual plan catalog migration adds the plan at 199 cents/month with CORE only.
- Checkout enforces monthly billing and excludes launch and affiliate discounts.
- Casual recruitment accepts character name and job without mandatory stats; stat entry and OCR remain optional.
- Casual ROOC applications skip score calculation, and Casual guilds are excluded from scheduled stat reminders.
- Automatic and preferred roster generation endpoint rejects Casual with `403 PLAN_UPGRADE_REQUIRED`; manual roster creation/editing remains available.
- Applicant review API suppresses ROOC score comparisons for Casual, avoiding misleading zero-valued scores when stats are intentionally omitted.
- Legacy Resource Suite resource creation/update/deletion endpoint is gated through the existing Resource Suite module entitlement check.

### Endpoint audit completed in this branch
- Preferred roster template save endpoint now checks the active guild plan and permits Basic/Total only; Casual receives `403 PLAN_UPGRADE_REQUIRED`.
- ROOC reservations GET/POST/PUT/DELETE now all require the Resource Suite module entitlement, in addition to the ROOC and role checks.
- ROOC allocation history GET now requires the Resource Suite module entitlement.
- Allocation preview, run/commit, reset, rotation audit, audit correction and audit backfill endpoints were inspected; each already enforces Resource Suite entitlement server-side.
- RO3 resource pool configuration and RO3 opt-in GET/POST endpoints were inspected; both already enforce Resource Suite entitlement server-side.
- Event RO3 resource-type linking endpoint was inspected; it already enforces Resource Suite entitlement server-side.
- Legacy resource create/update/delete endpoint was inspected; it already enforces Resource Suite entitlement server-side.
- Resource Suite page-level gates added to Reservations, Allocation History, and RO3 Member Opt-ins. This prevents Casual users from receiving server-rendered reservation data and gives all three routes a consistent upgrade-required state before client/API loading.

### Still required before production activation
- Verify all Casual feature-matrix restrictions and UI upgrade messaging, including any indirect entry points to preferred roster actions. The Resource Suite page-level gates have now been added for Reservations, Allocation History, and RO3 Member Opt-ins.
- Verify Basic and Total behavior remains unchanged.
- Audit remaining billing edge cases and verify the plan migration against schema constraints.
- Complete CI, CodeQL, tests, and production build validation.
- User must configure the Stripe Casual monthly Price ID before checkout can be activated.
- Do not apply the migration to production or change Stripe environment variables without explicit authorization.

### Latest changes
- `b330aca`: enforce Basic-tier access for automatic/preferred roster generation.
- `ac4959c`: suppress applicant comparisons for Casual guilds.
- `976b10e` and `1600ac2`: fix Casual application subscription lookup and skip ROOC scoring for stat-optional Casual applicants.
- `8ee8561`: initial preferred-roster endpoint gate; corrected immediately in `4fc8e62` to check Basic/Total plan entitlement rather than Resource Suite module entitlement.
- `d30c085`: gate all ROOC reservation operations behind Resource Suite entitlement.
- `b3ef6f0`: gate allocation history behind Resource Suite entitlement.
- Latest CI run `46127751453` and CodeQL run `46127751552` are in progress on `4fc8e62`.

### Casual plan audit continuation — 2026-11-28

- CI and CodeQL passed on commit `4c4f390`; the PR remains draft and unmerged.
- Fixed the RO3 applicant form so Casual applicants can submit with only character name and job; RO3 stats are optional for Casual, while Basic/Total retain mandatory stats and OCR.
- Confirmed the billing UI hides non-monthly terms and referral entry for Casual; server checkout independently rejects non-monthly terms and excludes affiliate and launch discounts. Existing Basic/Total launch/affiliate discount behavior remains the default.
- Confirmed the Stripe webhook creates guild module entitlements from the selected plan and subsequent subscription sync refreshes them from the plan's module catalog.
- Hardened the Casual catalog migration: if a same-named Casual plan already exists, remove any non-CORE PlanModule rows before ensuring CORE is present. This prevents an old/manual plan row from inheriting Resource Suite or another paid module.
- Latest branch commit: `2913226` (migration hardening). Await CI/CodeQL for this commit.
- Still do not merge, deploy, apply the production migration, or configure Stripe without explicit approval. The production Stripe price must be configured as `STRIPE_PRICE_CASUAL_MONTHLY` (or one of the supported aliases) before checkout can work.

### Casual plan audit continuation — 2026-11-28 (latest validation)

- Fixed stat-free Casual RO3 applicant acceptance: missing stats are now stored as database NULL rather than passed to Prisma as a JSON value. Commit: `83dde83`.
- Latest commit `83dde833bbcf46cd1b83b0f31f1ffea6f54105b1` passed the complete CI workflow: dependency vulnerability audit, security upload validation, combat regression tests, billing entitlement regression tests, Prisma Client generation, migration application in CI, TypeScript, RO3 scoring tests/reports, changed-file ESLint, and production build.
- CodeQL passed with no new alerts in changed code.
- Vercel Preview Comments reports no unresolved feedback. The Vercel deployment status itself says “Canceled by Ignored Build Step”; this is not a preview deployment success and should not be represented as one.
- Branch-level implementation and automated validation are complete for this iteration. Remaining production-readiness actions are configuration/operational: configure the Stripe Casual monthly Price ID, review the preview manually, obtain explicit merge approval, then separately authorize production migration/deployment.
- PR #193 remains draft and unmerged. No production migration, production environment change, or deployment has been performed.


## Guild Preferred Parties and automated roster generation — Issue #197

**Branch:** `feat/preferred-parties-roster-generation`  
**Status:** Implementation in progress; draft PR/CI validation pending. No production migration or deployment performed.

### Implemented on feature branch
- Added `GuildPreferredParty` and `GuildPreferredPartyMember` Prisma models.
- Added a unique database constraint on `GuildPreferredPartyMember.memberId`, preventing one guild member from joining multiple Preferred Parties.
- Added migration `20261129010000_add_guild_preferred_parties`.
- Added self-service API for creating a party, adding/removing members, viewing current party/candidates, and leaving.
- Creator ownership transfers to the earliest-joined remaining member when the creator leaves; an empty party is deleted.
- Membership writes are transactional and use serializable isolation; unique/serialization conflicts return a conflict response.
- Added the member-facing Preferred Party page and navigation links for members and management.
- Integrated member-created Preferred Party cohesion as the first placement pass in the ROOC generator, ahead of saved PreferredRoster templates and existing ranking/balancing. Placement is skipped when it would make the existing ROOC role requirements impossible to satisfy.
- Prevented saved PreferredRoster placements from overwriting members already placed by their Preferred Party.
- Added a separate RO3 generation path that uses event-configured battlefield/party capacity, active + eligible members, attendance/leave state, member Preferred Parties, optional saved RO3 PreferredRoster templates, and persisted RO3 PvP scores. It does not invoke ROOC scoring formulas.
- Exposed automatic and preferred roster generation controls for RO3 custom events.

### Validation and remaining work
- Run full CI: Prisma Client generation/schema validation, TypeScript, ESLint, production build and tests.
- Add focused automated tests for membership ownership transfer, one-party-per-member concurrency, ROOC role-feasibility placement, and RO3 grouping/capacity.
- Review the RO3 fallback ranking and confirm the intended RO3 party role-composition policy. The current RO3 generator deliberately does not invent mandatory role counts; it uses persisted RO3 PvP score after Preferred Party and saved-template placement.
- Verify RO3 manual roster workflows and ROOC generation regression behavior in preview.
- Review whether the member-facing page should show party cohesion indicators in the generated roster cards.
- Do not merge, apply the migration to production, or deploy until validation passes and explicitly authorized.

### Preferred Party validation update — 2026-11-29
- GitHub Actions CI passed on commit `c9a910f02927837d0c15fa7124556d45e96b6abf`: dependency audit, security upload tests, combat engine tests, billing tests, Prisma Client generation, migration application, TypeScript, RO3 scoring tests/report, changed-file ESLint, and production build.
- CodeQL passed with no new alerts.
- Vercel commit status reports success. Manual authenticated preview QA has not yet been performed.
- The initial CI attempt exposed an existing AppShell effect lint error after that file became part of the changed-file set; the navigation close effect was adjusted to defer the state update, and the subsequent full CI passed.
- **Still not production-ready:** run authenticated browser checks for member self-service and both game generators; confirm RO3 party role-composition policy. Current RO3 generator intentionally uses stored RO3 PvP scores for fallback ranking and does not impose unconfirmed role quotas.
- PR #198 remains draft and unmerged. No production migration or deployment has been performed.

- Added shared pure helpers for filtering/grouping available Preferred Party members and selecting the next-longest-standing owner, with unit coverage for availability filtering, party separation, five-player cap, and ownership succession. CI now runs `npm run test:preferred-party`; this test passed in run `46264410423`.


### RO3 role composition decision and implementation — 2026-11-29

- User confirmed the target composition for RO3 parties: **1 Tank + 1 Archbishop + 3 DPS**.
- Added explicit role classification using the master job variants: jobs ending in `(Tank)` are Tank; `Archbishop` is support; all other jobs (including `Royal Guard (DPS)` and `Rune Knight (DPS)`) are DPS.
- Updated the RO3 generator so Preferred Party assignments remain first, saved PreferredRoster assignments remain next in PREFERRED mode, and only unfilled slots are then selected to satisfy the 1/1/3 role target using persisted PvP score within each role.
- If a target role is unavailable, the generator fills that slot with the highest remaining persisted PvP score rather than leaving capacity unused. Existing preferred assignments are never moved to satisfy composition.
- Added unit coverage for role classification and role-balanced selection with pre-filled preferred members.
- Implementation commits: `2f6b939` (role helper), `14c9551` (tests), `fc02085` (RO3 generator integration).
- **Validation pending** on these latest commits: full CI/CodeQL and Vercel status. The earlier successful run predates this role-composition change and does not validate it.
- PR #198 remains draft and unmerged. No production migration or deployment has been performed.
