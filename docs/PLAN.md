# Same-day build plan

Time boxes are estimates for eight focused hours. Check items only after exercising each exit condition. Run tests alongside implementation. Reserve the last hour for release issues.

- [x] **M1 · Foundation · 60 min** — Inspect repo, scaffold, configure environment example, migrations, seed and demo sessions. Create shared server guard and tests. Verify seeded Marketing can read an empty list and Advisor receives 403 via direct API. Check the target deployment configuration early.
- [x] **M2 · Brief and plan · 90 min** — Implement dashboard, sample brief, save/resume, four recommendations, editable allocations and selection. Add arithmetic tests. Reload a saved plan, deselect Meta and verify the fixture in EVALS.
- [x] **M3 · Draft workspace · 90 min** — Implement generator contract and offline variants. Atomically approve and create slots. Build the editor and previews for ads, landing and form. Verify two selected ads yield four assets, reload preserves edits and regenerate changes one asset.
- [x] **M4 · Compliance and launch · 90 min** — Add server validation, approval reset, audit timeline, confirmation, snapshot and read-only summary. Test bypass attempts. Run the full flow from a clean campaign without any model key.
- [x] **M5 · Verification and polish · 75 min** — Complete automated suite, check direct advisor requests, stale writes, reloads and duplicate launches. Fix layout, empty states, keyboard navigation, actionable messages and loading indicators. Run all quality checks.
- [x] **M6 · Local delivery · 75 min** — Write README from actual code. Verify clean setup, migration, seed and production build. With authorization deploy, smoke-test hosted routes and record verified links. Follow DELIVERY.

## If behind schedule

Use a simple list, native inputs, four channels and a single workspace route. Drop LLM, chat, charts and animation. Preserve all required asset editors, persistence, server checks, tests and documentation. Keep one working template flow throughout.

## Execution record

Append one short entry per milestone with status, commands actually run, evidence and any remaining gap. See results below.

- M1 · Prisma migration and seed on edmo_test, node tests/run.mjs passed 3 role/session tests after client generation. Local PostgreSQL 18. No hosting configured.

- M2 · npm run check and npm test passed 6 tests. Fresh reads verified 400000/200 then 300000/150 and stale revision denial.

- M3 · npm run check and npm test passed 7 tests. Two selected ads yielded four drafts. Reload and independent regeneration verified.

- M4 · npm run check and npm test passed 9 tests including offline launch, rejected noncompliant edits at approval, regeneration reset and one launch snapshot.

- M5 · npm run lint, npm run format:check, npm run check, npm test (23), npm run build and node tests/browser.mjs passed after link and spacing fixes. Chrome desktop and mobile width, cancellation, launch, reload and Advisor denial verified.

- M6 · Local delivery complete. Clean temporary source copy passed npm ci, npm run db:setup, SQL role check and npm run build against a new database. README and contracts updated. Git-visible files checked against local credentials. ESLint 9 reports end of support. Next ignored an unrelated home lockfile. Publishing, hosting and hosted smoke tests deferred pending authorization.

- Post-review hardening · Addressed code-review findings: rejected placeholder session secrets, added proxy-aware CSRF origin handling and scoped 400 vs 500 validation errors, validated brief compliance upfront, expanded promise/consent/NFC checks, moved async ContentGenerator calls outside Prisma transactions, preserved approvals on no-op saves, preloaded Marketing SSR views, rendered `launchSnapshot` and formatted audit metadata in Review, protected dirty tab switches, configured `outputFileTracingRoot`, and expanded automated test coverage to 36 Vitest tests plus Playwright Chrome verification.

- Hosted release · Authorized free Render and Neon deployment from 9136654. All 36 Vitest cases, lint, type checking, formatting and clean production build passed. Resolved a Windows Prisma DLL lock with an isolated build and a React hydration mismatch with UTC review timestamps. Chrome passed locally and at https://edmo-360-arjun.onrender.com including launch, reload and Advisor API 403. Follow-up commit changes documentation only.
