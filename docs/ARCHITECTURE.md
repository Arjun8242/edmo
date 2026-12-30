# Architecture and decisions

Recommended stack for a short build using Arjun's existing tools. One Next.js App Router application with React, TypeScript, Tailwind, selected shadcn/ui components, Zod, Prisma, PostgreSQL, Vitest and Vercel. Neon is a suggested Postgres host. Keep one lockfile. No queue, separate API service or vector database is needed.

```mermaid
flowchart TD
    UI[Planner pages] --> API[Route handlers]
    API --> Auth[Session and Marketing check]
    Auth --> S[Campaign service]
    S --> R[Budget and compliance rules]
    S --> G[ContentGenerator]
    G --> T[Offline templates]
    G -. optional .-> L[LLM adapter]
    S --> DB[(PostgreSQL via Prisma)]
```

Suggested locations are app/ for views and API routes, components/ for editors, lib/domain/ for pure rules, lib/server/ for sessions, services and persistence, lib/generation/ for adapters, prisma/ for schema, migrations and seed, and tests/ for fixtures and suites. Server-rendered data reads must enforce the same policy as routes.

## Persistent model

Use generated IDs, database timestamps and foreign keys. Store USD as integer cents and dates as UTC instants with an IANA display timezone. Validate JSON with discriminated schemas on write and read.

| Entity | Fields and constraints |
|---|---|
| User | id, unique email, name, role MARKETING or ADVISOR |
| Campaign | id, createdBy, brief fields from contracts, phase, revision, planApprovedBy/At, launchedBy/At, launchSnapshot JSON, createdAt, updatedAt |
| Recommendation | id, campaignId, channel, audience, reason, budgetCents, cprCents, selected. Unique campaignId + channel. |
| Asset | id, campaignId, slot, kind, content JSON, variantIndex, version, approvedVersion, approvedBy/At. Unique campaignId + slot. |
| AuditLog | id, campaignId, actorId, action, entityId, timestamp, metadata JSON with changed field names and versions. Append only. |

An ad slot is AD plus its channel, e.g. AD:GOOGLE_SEARCH. Shared slots are LANDING and FORM. No stored totals. Derive approval from approvedVersion equal to version with a recorded approver and time. Derive readiness from exact equality of expected and present slot sets plus all current approvals. Empty arrays never count as ready.

## State and consistency

1. DRAFT allows brief edits. Generate recommendations to enter PLANNING. Editing a saved brief in PLANNING clears stale recommendations and returns to DRAFT after a warning.
2. PLANNING allows selections and allocations. Approving creates every required draft and records plan approval in one transaction, entering REVIEW. If generation fails leave the plan editable. Freeze the plan and brief after approval. For this prototype offer “Create new campaign” for a changed plan.
3. REVIEW allows individual asset changes and approvals. Edit or regenerate increments that asset version and clears its approval. Other approvals survive. “Ready to launch” is computed, never client writable.
4. Launch in REVIEW only after rechecking the frozen selection, slot set, versions, compliance and confirmation. Persist a launch snapshot, timestamp and audit event together. LAUNCHED is read-only.

For each mutation verify server identity, parse a strict request and check phase. Use a transaction with a conditional campaign revision increment matching the supplied revision. If no row matches return 409. Read canonical children inside the transaction, validate and write the change and audit record together. Roll back on any failure. All child writes use this same parent guard. Generate any remote content before opening the transaction and discard stale results on revision mismatch. Serialize UI saves and refresh revision after success.

## Demo access

Seed marketing@example.edu and advisor@example.edu. A demo sign-in creates a signed, expiring HttpOnly SameSite cookie with a user identifier using a server-only secret and a maintained session library. Use Secure in production. Look up the current role on the server. Check same-origin mutations. Never accept an arbitrary role header or query parameter. Clear the session on logout and avoid shared caching of private responses. Demo identity selection is intentionally public for evaluation. Document that production needs real authentication.

## Local implementation

The root app uses Next.js App Router, React, strict TypeScript, standard CSS and native controls with Lucide icons. Zod validates contracts, Luxon handles IANA event times and jose signs sessions. Prisma 6 targets PostgreSQL 18 locally. npm owns the lockfile. Vitest covers rules and handlers, and Playwright Core drives installed Chrome for the local walkthrough.

The server page resolves the current user before rendering the account gateway. A campaign query parameter selects a resumable workspace. The API catch-all delegates to lib/server/router.ts. The campaign service serializes writes through a parent revision and uses a repeatable-read transaction for complete workspace reads. The recommendation rank preserves ordering across reloads. Application operations only append audit entries. Database administrators still have database-level access.

