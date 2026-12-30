import { expect, test } from "vitest";
import { checkBrief, checkContent, countChars } from "../lib/domain/compliance";
import { consentField, expectedSlots } from "../lib/domain/content";
import { channels, recommendChannels, type Channel } from "../lib/domain/plan";
import { sampleBrief } from "../lib/domain/sample";
import { TemplateGenerator } from "../lib/generation/TemplateGenerator";
import { sessionSecret } from "../lib/server/session";

const ad = {
  kind: "AD",
  channel: "GOOGLE_SEARCH",
  headline: "Study with us",
  description: "Explore career options",
  cta: "Learn more",
} as const;

test.each([
  ["headline", 30],
  ["description", 90],
] as const)("Google %s counts Unicode code points", (field, limit) => {
  const value = "📚" + "a".repeat(limit - 1);
  expect(checkContent({ ...ad, [field]: value }, sampleBrief)).toEqual([]);
  expect(
    checkContent({ ...ad, [field]: value + "b" }, sampleBrief)[0].field,
  ).toBe(field);
});

test("NFC normalization counts decomposed accents consistently", () => {
  const decomposed = "Cafe\u0301 " + "a".repeat(25);
  expect(countChars(decomposed)).toBe(30);
  expect(checkContent({ ...ad, headline: decomposed }, sampleBrief)).toEqual(
    [],
  );
  expect(
    checkContent({ ...ad, headline: decomposed + "b" }, sampleBrief)[0].field,
  ).toBe("headline");
});

test.each(["LINKEDIN", "META", "RETARGETING"] as Channel[])(
  "%s enforces channel-specific headline and description limits",
  (channel) => {
    const limits = channels[channel];
    const valid = {
      ...ad,
      channel,
      headline: "h".repeat(limits.headline),
      description: "d".repeat(limits.description),
    };
    expect(checkContent(valid, sampleBrief)).toEqual([]);
    expect(
      checkContent(
        { ...valid, headline: "h".repeat(limits.headline + 1) },
        sampleBrief,
      )[0].field,
    ).toBe("headline");
    expect(
      checkContent(
        { ...valid, description: "d".repeat(limits.description + 1) },
        sampleBrief,
      )[0].field,
    ).toBe("description");
  },
);

test.each([
  "GuArAnTeEd... admission",
  "Admission is assured",
  "100% placement",
  "You will get a job",
  "Guaranteed salary",
  "We promise admission",
  "Guaranteed MBA acceptance",
  "100% of graduates get jobs",
])("blocks %s in visible copy and brief fields", (claim) => {
  expect(checkContent({ ...ad, cta: claim }, sampleBrief)[0].field).toBe("cta");
  expect(checkContent(ad, sampleBrief)).toEqual([]);
  const landing = {
    kind: "LANDING" as const,
    headline: "Study",
    intro: "Join",
    highlights: [claim],
    cta: "Register",
  };
  expect(checkContent(landing, sampleBrief)[0].field).toBe("highlight 1");
  expect(
    checkContent(
      { ...landing, highlights: ["Apply"] },
      { ...sampleBrief, title: claim },
    )[0].field,
  ).toBe("event title");
  expect(checkBrief({ ...sampleBrief, title: claim })[0].field).toBe("title");
});

test("email consent allows privacy disclosures and blocks negated consent", () => {
  const baseForm = {
    kind: "FORM" as const,
    title: "Register",
    fields: [{ type: "EMAIL" as const, label: "Email address" }, consentField],
  };
  expect(
    checkContent(
      {
        ...baseForm,
        fields: [
          baseForm.fields[0],
          {
            type: "EMAIL_CONSENT",
            label:
              "I agree to receive event updates by email (no spam, we never sell your data).",
          },
        ],
      },
      sampleBrief,
    ),
  ).toEqual([]);

  for (const rejected of [
    "I do not agree to receive event emails.",
    "Never send me emails about programs.",
    "I agree to receive no emails.",
  ]) {
    expect(
      checkContent(
        {
          ...baseForm,
          fields: [
            baseForm.fields[0],
            { type: "EMAIL_CONSENT", label: rejected },
          ],
        },
        sampleBrief,
      )[0]?.field,
    ).toBe("EMAIL_CONSENT");
  }
});

test("rejects placeholder session secrets even when 32+ characters", () => {
  const previous = process.env.SESSION_SECRET;
  try {
    process.env.SESSION_SECRET = "replace-with-random-32-byte-secret";
    expect(() => sessionSecret()).toThrow();
  } finally {
    process.env.SESSION_SECRET = previous;
  }
});

test("all offline variants differ and long program names fit", async () => {
  const generator = new TemplateGenerator();
  const brief = {
    ...sampleBrief,
    program: "International leadership and organizational development",
  };
  for (const slot of expectedSlots(recommendChannels(brief))) {
    const first = await generator.generate(brief, slot, 0);
    const second = await generator.generate(brief, slot, 1);
    expect(first).not.toEqual(second);
    expect(checkContent(first, brief)).toEqual([]);
    expect(checkContent(second, brief)).toEqual([]);
  }
});
