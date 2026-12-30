import { test, expect } from "vitest";
import { sampleBrief } from "../lib/domain/sample";
import { parseCents } from "../lib/domain/brief";
import { recommendChannels, calculateTotals } from "../lib/domain/plan";

test("allocates every cent to a ranked channel", () => {
  const options = recommendChannels({
    ...sampleBrief,
    eventType: "Open day",
    paidBudgetCents: 400001,
  });
  expect(options[0]).toMatchObject({ channel: "META", budgetCents: 100001 });
  expect(calculateTotals(options)).toEqual({
    spend: 400001,
    registrations: 200,
  });
});

test("currency parsing preserves cents and rejects fractions of a cent", () => {
  expect(parseCents("1.15")).toBe(115);
  expect(parseCents("1.155")).toBeNaN();
  expect(parseCents("-1")).toBeNaN();
});
