# Implementation contracts

These are proposed internal contracts. Keep frontend, server and tests consistent if you change them.

## Payloads

```ts
type Brief = {
  eventType: string
  program: string
  title: string
  startsAt: string // ISO instant with offset or Z
  timezone: string // IANA
  audience: string
  registrationGoal: number
  paidBudgetCents: number
}
type Channel = 'LINKEDIN' | 'META' | 'GOOGLE_SEARCH' | 'RETARGETING'
type Content =
  | { kind: 'AD', channel: Channel, headline: string, description: string, cta: string }
  | { kind: 'LANDING', headline: string, intro: string, highlights: string[], cta: string }
  | { kind: 'FORM', title: string, fields: Array<{
      type: 'NAME' | 'EMAIL' | 'PHONE' | 'EMAIL_CONSENT', label: string
    }> }
type Slot = `AD:${Channel}` | 'LANDING' | 'FORM'
interface ContentGenerator {
  generate(brief: Brief, slot: Slot, variantIndex: number): Promise<Content>
}
```

Trim inputs. Require nonempty brief fields, valid date/time and timezone, positive integer goal and positive safe integer budget. Parse currency to cents without floating point drift. Enforce reasonable input bounds and reject unknown keys. Render the event date, program and timezone on the landing preview from the frozen brief. Render consent as a distinct unchecked checkbox with a clear email permission label.

## Recommendation engine

Use deterministic rules to rank four options and personalize rationale with event type, program and audience. For working professionals prioritize LinkedIn for professional interests, Google Search for active program research, Meta for event discovery, and retargeting for previous program visitors. For an undergraduate open day lead with Meta. Flag retargeting's existing-audience assumption. Show users that estimates are illustrative.

| Channel | Default share | CPR in cents | Headline / description limits |
|---|---:|---:|---|
| LINKEDIN | 30% | 3000 | 70 / 150 |
| META | 25% | 2000 | 40 / 125 |
| GOOGLE_SEARCH | 30% | 2400 | 30 / 90 |
| RETARGETING | 15% | 1000 | 40 / 125 |

Only Google's limits come from the assignment. Other caps, channel choices, shares and CPRs are fictional prototype assumptions. Keep one configuration module. Floor each allocation and assign leftover cents to the top ranked channel. Default all selected. Use sum of floor(budgetCents / cprCents) per selected option. Ignore deselected options in both totals. Allow incomplete allocations while editing. At plan approval require at least one selected channel, positive selected budgets and selected total within budget. Missing the goal triggers a warning only.

## Generation and approval

Use TemplateGenerator with at least two meaningful variants per slot, cycling on regenerate. For Google use short fallback copy when program names are long. Example headlines include “Explore Our Online MBA” and “Join Our MBA Webinar”. Avoid cutting words or inventing statistics. All text generation goes through ContentGenerator. Keep recommendation reasons rule-based or route generated prose through an additional adapter method. Optional LLM uses server environment keys only, a timeout, schema validation and template fallback. No key means no remote generation calls.

Validate content shape and slot identity on save. Allow saving noncompliant drafts so users can repair them. Apply the same authoritative checks on approval and launch.

- Count Unicode code points consistently, including spaces. Reject lengths above the configured maximum. Require meaningful nonblank fields.
- Check all visible copy including CTA, landing highlights, rendered event text and form labels. Normalize case, whitespace and punctuation. Cover “guaranteed admission”, “admission is assured”, “100% placement”, “you will get a job” and guaranteed salary claims. Include safe examples such as “Explore career options”. Document limits of phrase matching. Return field-specific messages.
- Require an email field and a distinct EMAIL_CONSENT checkbox with meaningful consent wording. An email input or ordinary text label alone cannot satisfy consent. Limit each field type to one occurrence.

## HTTP routes

Prefix paths with /api. Except login and logout require Marketing. Every existing campaign write includes revision in its JSON body. Return the refreshed campaign view including revision, computed totals, readiness and validation issues. Resolve all nested IDs under the stated campaign.

| Method and path | Body beyond revision / result |
|---|---|
| POST /auth/login | demoAccount equal to marketing or advisor, set cookie |
| POST /auth/logout | clear cookie |
| GET /campaigns | list summaries |
| POST /campaigns | Brief, no revision, return 201 |
| GET /campaigns/:id | complete workspace |
| PATCH /campaigns/:id | brief, confirmReset if replacing recommendations |
| POST /campaigns/:id/recommendations | create four options from DRAFT |
| PATCH /campaigns/:id/plan | items with recommendationId, selected and budgetCents only |
| POST /campaigns/:id/approve | approve plan and create all drafts |
| PATCH /campaigns/:id/assets/:assetId | content matching immutable slot |
| POST /campaigns/:id/assets/:assetId/regenerate | next variant |
| POST /campaigns/:id/assets/:assetId/approve | approve current saved content |
| POST /campaigns/:id/launch | confirmed must equal true |
| GET /campaigns/:id/audit | ordered history with actor, action and UTC time |

Use 400 for malformed requests, 401 missing session, 403 advisor, 404 missing record, 409 stale revision or wrong phase and 422 failed business checks. Example response follows.

```json
{"code":"VALIDATION_FAILED","issues":[{"field":"headline","message":"Use 30 characters or fewer."}]}
```

Record BRIEF_CREATED, BRIEF_EDITED, OPTIONS_GENERATED, PLAN_EDITED, PLAN_APPROVED, ASSETS_GENERATED, ASSET_EDITED, ASSET_REGENERATED, ASSET_APPROVED and LAUNCHED as appropriate. Log changed option IDs for batch edits. Never log secrets.

## Implemented details

- Brief creation and edits reject prohibited admission/outcome promises upfront (422) so invalid titles or program names cannot freeze at plan approval. Brief creation accepts the brief directly; a brief edit wraps it in `brief` alongside `revision` and optional `confirmReset`. No-op edits preserve existing recommendations, asset versions and approvals without writing empty audit entries. Dollar amounts accept up to two decimal places in the UI. Integer cents are limited to 2,000,000,000 and the registration goal to 10,000,000.
- Complete workspace responses contain typed `recommendations`, `assets`, `logs`, `ready` and `totals`. The totals fields are `spend` in cents and `registrations`. Assets include derived `approved` and `issues`. Only REVIEW can be ready, and LAUNCHED views render from `launchSnapshot`.
- Malformed client payloads including missing or false launch confirmation return 400; internal server or stored-schema errors return 500. Approval and brief policy failures return 422. Stale or locked writes return 409. The audit endpoint is ordered oldest first. The review screen presents newest first with human-readable slot labels and version metadata.

