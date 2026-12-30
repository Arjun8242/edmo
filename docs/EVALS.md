# Acceptance and regression tests

Use Vitest for pure domain rules and integration tests against the actual handlers/services and an isolated test database. Never reset production. Freeze time or use a future fixture. The assignment requires at least eight meaningful automated tests covering checks, approval gates and roles. Implement the core cases below first. Each row is a proposed assertion, not a test result.

## Reference scenario

Use the PRD sample with 400,000 cents (USD 4,000). LinkedIn 120,000 / 3,000 = 40. Meta 100,000 / 2,000 = 50. Google 120,000 / 2,400 = 50. Retargeting 60,000 / 1,000 = 60. Total 200. Deselect Meta to get 300,000 cents, 150 registrations, a warning and five assets on approval. With all four selected expect six assets.

## Core automated suite

| ID | Exercise | Assert |
|---|---|---|
| 01 | Google headline 30 then 31 characters | first valid, second blocked with headline error |
| 02 | Description 90 then 91 | first valid, second blocked |
| 03 | Mixed-case guaranteed admission on landing page | approval denied |
| 04 | 100% placement in ad vs Explore career options | deny claim, allow safe copy |
| 05 | Form with email only, then restore consent | block then approve |
| 06 | Advisor opens planner and calls API directly | no planner data, 403 on read and write |
| 07 | Marketing reads campaign, anonymous user retries | 200 then 401 |
| 08 | Empty selection or overspend | 422, no drafts or approval event |
| 09 | Approve three selected options | exact five unique slots, unselected ad absent |
| 10 | Launch with one pending or missing slot | 409 or 422, no launch |
| 11 | Edit an approved draft | approval cleared, launch blocked |
| 12 | Regenerate an approved asset | changed variant, cleared approval, others unchanged |
| 13 | Ready campaign without confirmation | blocked, remains in REVIEW |
| 14 | Confirm ready campaign, retry launch | one snapshot and one LAUNCHED audit entry |
| 15 | Deselect Meta in reference plan | totals match reference after fresh read |
| 16 | Save edit, approve and launch as Marketing | audit records correct actor, time and actions |

## Further checks

- Two tabs use the same revision. First edit succeeds, stale approval returns 409 and cannot approve unseen copy.
- Directly submit an asset belonging to another campaign. Reject and leave both unchanged.
- Force a generator failure before approval. Verify no partial drafts or plan approval persist.
- Test with no LLM key and generation network calls disabled. Verify template regeneration for each slot and long program names.
- Check rounding per channel, budget remainder, negative amounts and a forged role payload.
- Verify the current phase and saved values survive a new browser request and launched records reject writes.

## Reviewer walkthrough

Sign in as Marketing, load sample, edit selection, approve plan, intentionally break a Google headline, repair and approve. Remove consent, show rejection, restore and approve. Approve remaining assets, then regenerate one to show readiness revoked. Reapprove, cancel once, confirm launch, refresh and inspect history. Switch to Advisor and revisit the same URL and API. Repeat on the deployed app.
