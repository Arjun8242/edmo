# Product brief

Connected University is fictional. A marketing employee plans one event, chooses a mix of channels, reviews generated copy, and confirms a simulated launch. An admissions advisor must be unable to use the planner. The assignment allows two days. Target a usable build today.

## Required user journey

| Stage | What the reviewer must be able to do |
|---|---|
| Brief | Enter event type, program, title, date and time, audience, registration goal and paid budget. Save, reload and resume. |
| Recommendations | Get 4–6 options from the brief. Each shows audience, rationale, editable budget and estimated registrations using that channel's cost per registration. Select a subset, see selected estimates against goal and approve the plan. |
| Drafts | For selected options generate one ad per channel, one shared landing page and one shared registration form. Edit, regenerate and approve each asset independently. |
| Checks | Block approval on channel length violations, promises of admission or outcomes, and forms missing email consent. Enforce on the server. Google headline max 30 and description max 90. |
| Launch | Require all expected assets approved. Show explicit confirmation, simulate launch and list what went live. |
| Roles and audit | Marketing has full access. Deny advisors in both UI and API. Persist every edit, approval and launch with actor, timestamp and action. |

Durable storage, an offline template generator behind a common interface, and at least eight meaningful automated tests are required. An LLM implementation is optional. A stretch chat panel must use the same workflow and ask for confirmation before each approval and launch. Leave chat out of the initial build.

## Suggested design for this prototype

- Login with two clearly labelled fictional demo identities. After login show a resumable campaign list with title, date, status and next action. Give advisors an access-denied screen with sign-out.
- Use one workspace with Brief, Plan, Assets and Review steps. Open the last valid step after refresh. Keep event title, timezone and status visible. Offer a sample brief button. Use accessible labels, keyboard controls, visible focus, text alongside status colors and inline errors.
- Show four paid channel cards. Each shows the audience, why it fits this event, cost assumption, spend input, selection and estimated signups. Pin selected spend, remaining budget and progress toward goal. Warn below goal and block overspend. Neither rule is specified by EDMO. Explain these choices in the README.
- In Assets, show a queue with status, editable fields, live preview, length counters and specific validation feedback. On mobile stack these regions. Mark unsaved edits and disable approval until saved. Warn that editing or regenerating clears approval. Allow removing and restoring the consent field to demonstrate validation.
- Review shows the approved content, selected spend, expected signups and unresolved items with links back to editors. Confirmation lists channels and spend. Cancel has no side effects. The final screen says “Simulated launch” and shows channels, spend, shared assets, timestamp and activity. No ads, emails or submissions leave the app.
- Use plain language and a restrained navy/teal palette. Include loading, empty, saving, retry and stale-data states. Avoid ornamental analytics with invented results.

## Example brief

Online MBA webinar, “Explore the Online MBA”, January 14, 2027 at 6 pm America/New_York. Audience is working professionals exploring part-time study. Goal 200 registrations, paid budget USD 4,000. Use a future date when demonstrating later. Only use example.edu for email addresses.
