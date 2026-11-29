# MyAsisten v1.2 Implementation Plan: Autonomous AI Assistant & Google Drive BYOS (Bulletproofed)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transform MyAsisten into an autonomous, robust student schedule optimizer powered by `gemini-3.6-flash` (via authenticated Supabase Edge Functions with circuit breaker) with record-level Google Drive BYOS (`drive.appdata`), deterministic conflict detection, offline sync queue, and loop-immune conditional Undo, while maintaining strict single-user local credentials and non-destructive soft-deletes.

**Architecture:**
- **Auth Separation (Clean Hierarchy):** Local student account (`user_accounts`, `active_sessions`, `expo-secure-store`) remains the single master account for the device. Google Sign-In is strictly a **Service Connection** ("Hubungkan Google Drive & AI") attached to the local profile. No second auth system, no local credential collision.
- **Dual Google Token Extraction:** OAuth 2.0 PKCE flow exchanges authorization code with Google for:
  1. `access_token` & `refresh_token` (with `drive.appdata` scope) -> stored in `expo-secure-store` for Google Drive REST API v3.
  2. `id_token` (with hashed `nonce`) -> passed to `supabase.auth.signInWithIdToken` to acquire a verified Supabase JWT session exclusively for the Edge Function AI gateway.
- **Credential Sync Exclusion (Security Boundary):** Tables `user_accounts`, `active_sessions`, and `auth_rate_limit` are STRICTLY EXCLUDED from cloud synchronization. Only student domain entities (`tasks`, `schedules`, `subjects`, `study_sessions`, `user_preferences`) are synced.
- **Deterministic Record-Level Sync & Tie-Breaker:** Google Drive holds a single JSON bundle in `drive.appdata`. Record updates resolve via deterministic 3-tuple comparison: `(updated_at, version, device_id)`. Soft deletes use `deleted_at` tombstones (30-day retention). Devices offline > 30 days trigger reconciliation to prevent resurrected tombstones.
- **Repository Soft-Delete Audit:** All SQLite domain queries are upgraded to filter `WHERE deleted_at IS NULL` (or utilize active views), preventing soft-deleted items from leaking into UI.
- **Dual-Tier Scheduler:**
  1. *Deterministic Phase (TypeScript):* Evaluates time overlaps, locked exams (`is_exam = 1`), completed tasks, and late-night study restrictions (22:00–06:00).
  2. *AI Optimization Phase (Edge Function):* Triggered only if conflict exists AND schedule snapshot SHA-256 hash has changed. Invokes `gemini-3.6-flash` via rate-limited, circuit-broken Edge Function.
  3. *In-Memory Simulation Validator:* Simulates proposals on an in-memory clone. Re-runs `deterministicDetector`. If conflicts increase or locked exams move, proposal is rejected.
- **Loop Immunity & Proposal States:** All writes tagged with `source: 'user' | 'ai' | 'sync' | 'undo'`. Undo writes with `source: 'undo'` and logs proposal hash into `ai_rejected_proposals` to prevent ping-pong. "Minta Konfirmasi" mode stores proposals in `ai_pending_proposals` with 48h TTL.

**Tech Stack:** React Native 0.88, Expo SDK 58, `expo-auth-session`, `expo-network`, `@supabase/supabase-js`, Google Drive REST API v3, Gemini 3.6 Flash (`GEMINI_MODEL_ID`), SQLite (`expo-sqlite`), Redux Toolkit, UTC ISO 8601 + IANA Timezone.

---

## Global Constraints

- **Credential Quarantine:** Never sync, export, or upload `user_accounts`, `active_sessions`, or `auth_rate_limit`.
- **Local Account Master:** Google connection is an additive capability. Disconnecting Google simply pauses Drive sync and Cloud AI; local app remains 100% operational.
- **Model Configuration:** Configured via `GEMINI_MODEL_ID=gemini-3.6-flash` (fallback `gemini-3.8-flash`). Gemini 2.0 Flash is strictly prohibited.
- **Zero AI Slop & Zero Emoji:** Lucide icons only. `#2563EB` primary, `#F3F6FA` background, `#FFFFFF` cards.
- **Source Tagging on All Writes:** Every repository mutation method MUST accept `source: 'user' | 'ai' | 'sync' | 'undo'`.
- **Deterministic Supremacy:** Overlaps, exam immutability, late-night study blocks (22:00–06:00), and completed status are checked 100% in code.
- **UTC Everywhere, Local on Screen:** All DB and sync timestamps are stored in UTC ISO 8601 (`YYYY-MM-DDTHH:mm:ss.sssZ`). Presentation uses user's IANA timezone (default `Intl.DateTimeFormat().resolvedOptions().timeZone`).
- **No Live AI in CI:** CI tests against deterministic logic and recorded JSON fixtures only.

---

## Critical Failure Modes & Hardened Mitigations

1. **Auth Non-Collision:** Local credentials govern device access. Google OAuth is purely a "Cloud Integration" service token provider.
2. **Dual-Token Pipeline:** `expo-auth-session` PKCE generates Google Access Token (for Drive) + Google ID Token with SHA-256 nonce (for Supabase session exchange).
3. **Drive Concurrency Reality:** Acknowledge Drive v3 lacks ACID conditional updates for file content. Implement optimistic read-merge-write: read remote bundle `modifiedTime`, perform 3-way record merge using `(updated_at, version, device_id)`, and upload. Next sync cycle self-heals any interleaving writes.
4. **Deterministic Tie-Breaker:** Two devices with identical `version` and `updated_at` break ties via lexicographical `device_id` comparison.
5. **Tombstone Resurrection Protection:** If device was offline > 30 days, present user with reconciliation modal before merging to avoid reviving purged deletions.
6. **Soft-Delete Leaks:** Every `SELECT` query in `src/db/repository.ts` is explicitly refactored and unit-tested to assert `WHERE deleted_at IS NULL`.
7. **Global & Per-User Rate Limits:** Supabase Postgres stores rate limits: max 5 req/hr and 20 req/day per user; global limit 12 req/min and 1,200 req/day project-wide.
8. **Circuit Breaker:** If Google API returns 429 or global quota trips, Edge Function sets `circuit_breaker_open_until = NOW() + INTERVAL '10 minutes'`. Clients immediately fallback to local heuristic scheduler.
9. **Ping-Pong Loop on Undo:** Undo writes with `source: 'undo'` and records hash in `ai_rejected_proposals` (valid 7 days). AI avoids proposing previously rejected hashes.
10. **Validator Simulates In-Memory:** Proposals applied to in-memory state copy; `deterministicDetector` re-executed; rejected if conflict count > 0 or exams/completed tasks modified.
11. **"Minta Konfirmasi" Flow:** Dedicated table `ai_pending_proposals` with expiration (48h) and UI banner `[ Terapkan | Tolak ]`.
12. **Deduplication:** AI trigger computes SHA-256 hash of normalized schedule; skips call if state unchanged.

---

## Implementation Tasks

### Task 1: SQLite Architecture, Soft-Delete Query Audit & Source Tagging
**Files:**
- Modify: `src/db/client.ts`
- Modify: `src/db/repository.ts`
- Create: `src/shared/utils/dateTimeUtils.ts`
- Create: `src/features/network/services/offlineSyncQueue.ts`
- Test: `src/db/__tests__/softDeleteAudit.test.ts`
- Test: `src/db/__tests__/sourceTagging.test.ts`
- Test: `src/shared/utils/__tests__/dateTimeUtils.test.ts`

- [ ] Write failing test for `dateTimeUtils.ts`: UTC ISO 8601 storage, IANA timezone conversions (WIB, WITA, WIT), and late-night window detection (22:00–06:00).
- [ ] Implement `dateTimeUtils.ts`.
- [ ] Update SQLite schema in `src/db/client.ts`:
  - Add `version INTEGER DEFAULT 1`, `device_id TEXT`, `updated_at TEXT`, `deleted_at TEXT` to synced domain tables (`tasks`, `schedules`, `subjects`, `study_sessions`, `user_preferences`).
  - Explicitly document and ensure `user_accounts`, `active_sessions`, and `auth_rate_limit` DO NOT receive sync triggers or cloud sync metadata.
  - Create table `offline_drive_sync_queue` (`id`, `entity_type`, `entity_id`, `action`, `payload`, `created_at`, `status`).
  - Create table `ai_rejected_proposals` (`proposal_hash TEXT PRIMARY KEY`, `expires_at TEXT`).
  - Create table `ai_pending_proposals` (`id TEXT PRIMARY KEY`, `proposal_hash TEXT`, `diff_payload TEXT`, `reasoning TEXT`, `status TEXT`, `expires_at TEXT`).
  - Create table `ai_activity_log` (`id TEXT PRIMARY KEY`, `action_type TEXT`, `entity_type TEXT`, `entity_id TEXT`, `field_patches TEXT`, `created_at TEXT`, `is_undone INTEGER DEFAULT 0`).
- [ ] **Soft-Delete Query Audit:** Audit all `SELECT` queries in `src/db/repository.ts` (`getTasks`, `getSchedules`, `getSubjects`, `getDashboardSummary`, etc.) to filter `WHERE deleted_at IS NULL`.
- [ ] Write unit test `softDeleteAudit.test.ts` asserting that records with `deleted_at IS NOT NULL` are strictly invisible across all repository read functions.
- [ ] Refactor all SQLite write methods in `src/db/repository.ts` to require parameter `source: 'user' | 'ai' | 'sync' | 'undo'`.
- [ ] Optimistically enqueue modified domain record IDs into `offline_drive_sync_queue` whenever written.
- [ ] Run `bun test` and ensure Task 1 passes.

### Task 2: Deterministic Conflict Detector & In-Memory Proposal Simulator
**Files:**
- Create: `src/features/scheduler/services/deterministicDetector.ts`
- Create: `src/features/scheduler/services/proposalSimulator.ts`
- Create: `src/features/scheduler/types/schedulerTypes.ts`
- Test: `src/features/scheduler/__tests__/deterministicDetector.test.ts`
- Test: `src/features/scheduler/__tests__/proposalSimulator.test.ts`

- [ ] Write failing test for `deterministicDetector.ts` checking:
  - Overlapping time slots.
  - Late-night study restriction (22:00–06:00 blocked unless user flag set).
  - Exam protection (`is_exam = 1` cannot be moved).
  - Completed task protection (`status = 'completed'` cannot be moved).
- [ ] Implement `deterministicDetector.ts` in pure TypeScript.
- [ ] Write failing test for `proposalSimulator.ts` simulating AI actions in-memory and rejecting if conflict count increases or locked tasks are touched.
- [ ] Implement `proposalSimulator.ts`.
- [ ] Run `bun test` to verify deterministic detector and validator passes.

### Task 3: Google Integration Service (PKCE + Dual Token Pipeline)
**Files:**
- Create: `src/features/auth/services/googleIntegrationService.ts`
- Create: `src/features/profile/components/GoogleDriveConnectionCard.tsx`
- Modify: `src/features/profile/ProfileScreen.tsx`
- Test: `src/features/auth/__tests__/googleIntegrationService.test.ts`

- [ ] Write failing test for Google OAuth code exchange with PKCE, `access_type=offline`, `prompt=consent`, and SHA-256 hashed `nonce`.
- [ ] Implement dual token extraction:
  - Store Google `access_token` and `refresh_token` in `expo-secure-store` for Google Drive REST API.
  - Exchange Google `id_token` with Supabase: `supabase.auth.signInWithIdToken({ provider: 'google', token: idToken, nonce })` to acquire verified Supabase session for Edge Function.
- [ ] Add `invalid_grant` error handler that clears stale Google tokens and prompts user to reconnect.
- [ ] Implement `GoogleDriveConnectionCard.tsx` in `ProfileScreen.tsx`:
  - Shows Google connection status (Connected / Not Connected), account email, and last sync timestamp.
  - Disconnect action checks `offline_drive_sync_queue`: if un-synced items exist and offline, blocks disconnect with warning.
- [ ] Run `bun test` to verify integration service and token separation.

### Task 4: Google Drive Record-Level BYOS Sync Engine (`drive.appdata`)
**Files:**
- Create: `src/features/storage/services/driveSyncEngine.ts`
- Create: `src/features/storage/types/driveSyncTypes.ts`
- Modify: `src/features/profile/components/SyncReconciliationModal.tsx`
- Test: `src/features/storage/__tests__/driveSyncEngine.test.ts`

- [ ] Write failing test for security boundary: asserting sync engine explicitly rejects syncing `user_accounts`, `active_sessions`, or `auth_rate_limit`.
- [ ] Write failing test for record-level LWW merge tie-breaker: `(updated_at, version, device_id)` resolving identical timestamps.
- [ ] Implement `driveSyncEngine.ts`:
  - Read remote JSON bundle from `drive.appdata` (or create initial empty bundle).
  - If device offline > 30 days, present `SyncReconciliationModal.tsx` before merging to prevent zombie tombstones.
  - Merge record-by-record with local SQLite (writing with `source: 'sync'`).
  - Purge tombstones older than 30 days during sync if both local and remote have acknowledged deletion.
  - Upload merged bundle to Drive. On concurrency divergence, re-merge in next cycle.
  - Flush synced items from `offline_drive_sync_queue`.
- [ ] Run `bun test` to verify sync engine, tie-breaker, and security boundary.

### Task 5: Supabase Edge Function: Rate-Limited & Circuit-Broken AI Gateway
**Files:**
- Create: `supabase/functions/schedule-assistant/index.ts`
- Create: `supabase/functions/schedule-assistant/rateLimiter.ts`
- Create: `supabase/functions/schedule-assistant/circuitBreaker.ts`
- Create: `supabase/migrations/20261116_rate_limits.sql`
- Create: `src/features/ai/services/piiSanitizer.ts`
- Create: `src/features/ai/services/aiGatewayClient.ts`
- Test: `src/features/ai/__tests__/piiSanitizer.test.ts`
- Test: `src/features/ai/__tests__/aiGatewayClient.test.ts`

- [ ] Write Postgres migration for tables `ai_user_limits` (hourly & daily counts) and `ai_global_circuit_breaker` (`open_until TIMESTAMP`, `minute_count`, `day_count`).
- [ ] Implement Edge Function `schedule-assistant`:
  - Validate Supabase JWT via `supabase.auth.getUser()`.
  - Check Circuit Breaker (if open, return 503 Circuit Open).
  - Check User Rate Limit (5/hr, 20/day) and Global Limit (12/min, 1,200/day).
  - Forward sanitized payload to Gemini API using env var `GEMINI_MODEL_ID=gemini-3.6-flash`.
  - On Gemini 429: trip Circuit Breaker for 10 minutes and return 429.
- [ ] Implement client-side `piiSanitizer.ts` (strips student names, emails, and notes into anonymized tokens `task_1`, `subj_1`).
- [ ] Implement `aiGatewayClient.ts`:
  - Check snapshot SHA-256 hash against previous run; deduplicate if unchanged.
  - If 429/503 received, trigger client-side local rule-based heuristic scheduler.
  - Validate response through `proposalSimulator.ts` (Task 2).
- [ ] Run `bun test` to verify client gateway and sanitizer.

### Task 6: Autonomous Controller, Pending Proposals & Loop-Immune Undo
**Files:**
- Create: `src/features/ai/services/autonomousController.ts`
- Create: `src/features/ai/components/PendingProposalModal.tsx`
- Create: `src/features/ai/components/ActivityLogModal.tsx`
- Test: `src/features/ai/__tests__/autonomousController.test.ts`

- [ ] Write failing test for `autonomousController.ts`:
  - Filters out any mutation where `source !== 'user'`.
  - Debounces by 15s and checks snapshot SHA-256 hash.
  - Ignores proposals present in `ai_rejected_proposals`.
- [ ] Implement Mode Handling:
  - Mode `Mati`: AI does not run.
  - Mode `Minta Konfirmasi`: Saves to `ai_pending_proposals` (48h TTL) and presents `PendingProposalModal.tsx`.
  - Mode `Otomatis Penuh`: Applies via `source: 'ai'`, records field-level diff in `ai_activity_log`.
- [ ] Implement Undo in `ActivityLogModal.tsx`:
  - Reverts fields with `source: 'undo'`.
  - Inserts proposal hash into `ai_rejected_proposals` to avoid ping-pong cycles.
  - Preserves user edits made after the AI adjustment.
- [ ] Run `bun test` to verify controller, pending approvals, and undo.

### Task 7: Golden Set Verification (Recorded Fixtures) & UI Polish
**Files:**
- Create: `src/features/ai/__tests__/fixtures/goldenSetFixtures.ts`
- Create: `src/features/ai/__tests__/goldenSetValidator.test.ts`
- Modify: `src/features/home/HomeScreen.tsx`
- Modify: `src/features/profile/ProfileScreen.tsx`

- [ ] Create 10 Golden Set test fixtures representing real student scenarios:
  - Scenario 1: Overlapping classes with upcoming assignment deadline.
  - Scenario 2: Exam prep week (`is_exam = 1`) with locked study slots.
  - Scenario 3: Late-night study restriction enforcement (22:00–06:00).
  - Scenarios 4–10: Edge cases (empty slots, completed tasks, weekend distributions).
- [ ] Write `goldenSetValidator.test.ts` verifying that `deterministicDetector` and `proposalSimulator` correctly handle all 10 fixtures offline in CI without hitting external APIs.
- [ ] Update `ProfileScreen.tsx` with AI Preferences: `[ Mati | Minta Konfirmasi | Otomatis Penuh ]` and IANA Timezone selector.
- [ ] Update `HomeScreen.tsx` with pending proposal banner, active status pill, and Activity Log trigger.
- [ ] Run full test suite: `bun test` and `npx tsc --noEmit`.
