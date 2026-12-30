import { formatEvent, type Brief } from "./brief";
import type { Content } from "./content";
import { channels } from "./plan";

export type Issue = { field: string; message: string };

export function countChars(value: string) {
  return Array.from(value.normalize("NFC")).length;
}

function normalize(value: string) {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replaceAll("%", " percent ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

const outcomes =
  "(admissions?|acceptances?|accepted|placements?|placed|employments?|employed|jobs?|hired|salaries|salary|incomes?|earnings|outcomes?)";

const promisePatterns = [
  new RegExp(
    `\\b(guarantee[ds]?|assure[ds]?|promise[ds]?|promising|certain|100 percent) (your |a |an |the )?${outcomes}\\b`,
  ),
  new RegExp(
    `\\b${outcomes} (is |are |will be )?(100 percent |fully )?(guaranteed|assured|promised|certain)\\b`,
  ),
  new RegExp(
    `\\b(you |students? |graduates? |attendees? )?(will|ll) (get|land|secure|receive|be offered) (your |a |an )?${outcomes}\\b`,
  ),
  new RegExp(
    `\\b(guarantee\\w*|promise\\w*|assure\\w*) (\\w+ ){0,4}${outcomes}\\b`,
  ),
  new RegExp(`\\b100 percent (\\w+ ){0,4}${outcomes}\\b`),
];

const affirmativeConsentPattern =
  /\b(i agree|i consent|i authorize|i opt in|i give permission|i would like|send me|email me)\b/;

const negatedConsentPattern =
  /\b(do not|don t|does not|doesn t|never|not|refuse to|decline to) (i )?(agree\w*|consent\w*|authoriz\w*|opt\w* in|giv\w* permission|want\w*|wish\w*|like|send\w*|email\w*|receiv\w*)\b|\bno e ?mails?\b/;

function hasProhibitedPromise(normalized: string) {
  return promisePatterns.some((pattern) => pattern.test(normalized));
}

export function checkBrief(
  brief: Pick<Brief, "title" | "program" | "eventType" | "audience">,
): Issue[] {
  const issues: Issue[] = [];
  const entries: [string, string][] = [
    ["title", brief.title],
    ["program", brief.program],
    ["eventType", brief.eventType],
    ["audience", brief.audience],
  ];
  for (const [field, value] of entries) {
    if (hasProhibitedPromise(normalize(value))) {
      issues.push({
        field,
        message: "Remove the promise of admission or a guaranteed outcome.",
      });
    }
  }

  return issues;
}

export function checkContent(content: Content, brief: Brief) {
  const issues: Issue[] = [];

  function check(field: string, value: string, limit?: number) {
    const normalized = normalize(value);
    if (!normalized) {
      issues.push({ field, message: "Enter meaningful text." });
    }
    if (limit && countChars(value) > limit) {
      issues.push({ field, message: "Use " + limit + " characters or fewer." });
    }
    if (hasProhibitedPromise(normalized)) {
      issues.push({
        field,
        message: "Remove the promise of admission or a guaranteed outcome.",
      });
    }
  }
  if (content.kind === "FORM") {
    check("title", content.title);
    content.fields.forEach((field) => check(field.type, field.label));
    if (!content.fields.some((field) => field.type === "EMAIL")) {
      issues.push({ field: "EMAIL", message: "Include an email input." });
    }
    const consent = normalize(
      content.fields.find((field) => field.type === "EMAIL_CONSENT")?.label ??
        "",
    );
    if (
      !/\be ?mails?\b/.test(consent) ||
      !affirmativeConsentPattern.test(consent) ||
      negatedConsentPattern.test(consent)
    ) {
      issues.push({
        field: "EMAIL_CONSENT",
        message: "Include a checkbox with explicit permission to send email.",
      });
    }

    return issues;
  }
  check("cta", content.cta);
  if (content.kind === "AD") {
    const limits = channels[content.channel];
    check("headline", content.headline, limits.headline);
    check("description", content.description, limits.description);
  } else {
    check("headline", content.headline);
    check("intro", content.intro);
    content.highlights.forEach((text, index) =>
      check("highlight " + (index + 1), text),
    );
    check("event title", brief.title);
    check("program", brief.program);
    check("event time", formatEvent(brief));
  }

  return issues;
}
