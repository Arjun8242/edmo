# EDMO 360 · Connected University

A fictional university marketing team can plan an event, allocate paid spend, review creative and confirm a **simulated launch**. No ads, email, student data collection or external model calls are involved. [Open the live demo](https://edmo-360-arjun.onrender.com) · [GitHub repository](https://github.com/Arjun8242/edmo). The public demo uses a shared database. Anyone can choose Marketing. Use fictional information only.

## Run locally

Use Node.js 20.12+ (tested on Node.js 24, npm 11 and PostgreSQL 18 on Windows) with two empty PostgreSQL databases owned by a role allowed to apply migrations. From the repository root run the first two commands, edit the environment file, then run the last two.

```sh
npm ci
cp .env.example .env
npm run db:setup
npm run dev
```

In PowerShell use `Copy-Item .env.example .env` for the second command and `npm.cmd` if script execution is restricted. Keep any existing local environment file.

| Variable | Value |
| --- | --- |
| DATABASE_URL | PostgreSQL connection URL for the app, including the database name |
| TEST_DATABASE_URL | A different PostgreSQL database whose name ends in `_test` |
| SESSION_SECRET | A random secret of at least 32 characters, kept on the server |

Use a password manager to generate the secret. URL-encode credentials in connection URLs. The setup command generates the Prisma client, applies the versioned migration and upserts both identities. Start at [localhost](http://localhost:3000). No AI key is needed.

## Five-minute walkthrough

1. Choose **Maya Chen · Marketing** (marketing@example.edu). Select **New campaign**, **Use sample brief**, **Save brief**, then **Generate recommendations**. Adjust the sample date if needed.
2. Deselect Meta and save. Reload to see $3,000 selected and 150 estimated registrations against 200. Approve the plan to freeze it and create five assets.
3. Enter 31 characters in the Google headline. Save the draft and check the approval error. Repair it, save and approve. Remove consent from the form, restore it and approve the saved form. Approve the remaining assets.
4. Regenerate one approved asset. Only that asset loses approval. Approve again, open **Review**, cancel once, then confirm the simulation. Refresh to inspect the locked content and activity.
5. Use the account button to sign out. Choose **Alex Reed · Advisor** (advisor@example.edu). The campaign URL now shows access denied and the API returns 403.

## Design

```mermaid
flowchart LR
  UI[Next.js App Router and React] --> API[API route]
  API --> Auth[Signed session and role lookup]
  Auth --> Service[Campaign transaction]
  Service --> Rules[Budget and compliance rules]
  Service --> Generator[Offline TemplateGenerator]
  Service --> DB[(Prisma and PostgreSQL)]
```

- `app/` contains the server page, route entry point and responsive CSS. `components/` holds the dashboard and workflow editors. Native controls, Lucide icons and plain CSS keep the interface small.
- `lib/domain/` holds Zod contracts, cent arithmetic, channel assumptions, copy checks and snapshot validation. `lib/generation/` provides two rotating templates per slot through ContentGenerator. Long program names use short ad copy.
- `lib/server/` handles sessions, request dispatch, guarded writes, phase transitions and reads. A User creates Campaigns. Each Campaign owns Recommendations, Assets and an append-only application AuditLog. Foreign keys link creators, approvers, launchers and audit actors. Unique channel and slot constraints prevent duplicates.
- The server reads the role from PostgreSQL on each request and preloads the initial Marketing view during SSR. An eight-hour signed HttpOnly SameSite cookie uses Secure in production, and placeholder secrets are rejected. Mutations check origin (including `x-forwarded-proto` / `x-forwarded-host` behind TLS proxies). Private API responses disable caching. Public demo account selection is intentional. Production would require institutional authentication, scoped access and session revocation.
- DRAFT → PLANNING → REVIEW → LAUNCHED. Prohibited admission/outcome promises are blocked on brief creation, brief edits, plan approval, asset approval and launch. Editing a planning brief requires a confirmed reset. Content generation executes before opening the write transaction, and every existing campaign write conditionally increments its revision inside PostgreSQL (discarding stale generated output with 409). Failed changes roll back with their audit events.
- The server validates each slot and version. Actual content edits or regenerations clear the affected approval, while idempotent no-op saves preserve existing approvals. Launch requires explicit confirmation, a valid plan, exactly the expected slots, current approvals and compliant content. Snapshot, timestamp and audit entry commit together, and the launched review screen renders directly from the persisted `launchSnapshot` with per-channel breakdowns and versioned audit details. Start a new campaign for a different approved plan.

## Estimation and compliance

| Channel | Intended use | Share | Cost per registration | Headline / description |
| --- | --- | ---: | ---: | ---: |
| LinkedIn | Professional interests | 30% | $30 | 70 / 150 |
| Google Search | Active program research | 30% | $24 | 30 / 90 |
| Meta | Event discovery | 25% | $20 | 40 / 125 |
| Retargeting | Existing visitor audience required | 15% | $10 | 40 / 125 |

Google limits come from the assignment. Other limits, shares and costs are illustrative. Meta leads for undergraduate and open-day briefs, otherwise LinkedIn leads. The top channel receives leftover cents. The estimate sums whole registrations per selected channel. Unselected spend is excluded. Overspend blocks approval to respect the budget. A shortfall warns because estimates are uncertain.

Drafts can be saved with policy issues. Checks count NFC-normalized Unicode code points, require meaningful fields, inspect brief and rendered event text and reject promises of admission, acceptance, employment or salary. Forms require an email field and a separate, initially unchecked permission box (allowing benign privacy clauses like "no spam" while blocking negated consent). English phrase matching may miss subtle paraphrases. Human review and richer policies are necessary before any real use.

## Verification

| Command | Purpose |
| --- | --- |
| `npm run lint` | Next.js rules, braces and statement spacing |
| `npm run format:check` | Prettier consistency |
| `npm run check` | Strict TypeScript |
| `npm test` | Migrate and seed the isolated test database, then run Vitest |
| `npm run build` | Generate Prisma client and build for production |
| `npm start -- -H 127.0.0.1 -p 3100` | Serve the local production build |
| `node tests/browser.mjs` | Exercise the production server on port 3100 using installed Chrome |

The 36 automated tests cover domain rules and real handler calls against PostgreSQL, including brief compliance and reset lifecycle, proxy-aware origin checks, logout, stale revisions during async generation, cross-campaign access, rollback, missing slots, no-op save idempotency, approval invalidation and duplicate launches. Tests create fictional records and do not reset the database. The Chrome walkthrough creates a sample campaign in the running app. Use a disposable local instance for it.

The production Chrome walkthrough verified desktop planning, mobile-width editing and review, consent and length feedback, cancellation, reload and Advisor denial. These checks were automated. The same Chrome walkthrough passed against the hosted Render service with Neon PostgreSQL. No manual accessibility audit was performed.

## Delivery and authorship

The supplied planning documents guided the implementation. OpenAI Codex wrote and refactored the application, tests and documentation and ran the local checks. The provenance of the supplied planning text was not independently verified. The application uses deterministic templates. Optional chat and external AI generation are omitted.

See [milestone evidence](docs/PLAN.md), [API contracts](docs/CONTRACTS.md) and [evaluation cases](docs/EVALS.md). Render runs the application from commit 9136654 with automatic deployments disabled. The build installs dependencies, generates Prisma Client, builds Next.js, applies migrations and upserts the two demo users. The production service uses a separate Neon database and server-only session secret.

