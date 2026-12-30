import { z } from "zod";
import { IANAZone } from "luxon";

export const amountSchema = z.int().min(0).max(2_000_000_000);

export const briefSchema = z.strictObject({
  eventType: z.string().trim().min(1).max(80),
  program: z.string().trim().min(1).max(150),
  title: z.string().trim().min(1).max(160),
  startsAt: z.iso
    .datetime({ offset: true })
    .refine((value) => Number.isFinite(Date.parse(value))),
  timezone: z
    .string()
    .trim()
    .max(100)
    .refine((value) => IANAZone.isValidZone(value), "Use an IANA timezone."),
  audience: z.string().trim().min(1).max(400),
  registrationGoal: z.int().positive().max(10_000_000),
  paidBudgetCents: amountSchema.positive(),
});

export type Brief = z.infer<typeof briefSchema>;

export function parseCents(input: string) {
  const match = /^(\d{1,8})(?:\.(\d{1,2}))?$/.exec(input.trim());
  if (!match) {
    return NaN;
  }

  return Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
}

export function formatMoney(cents: number) {
  return (cents / 100).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: cents % 100 ? 2 : 0,
  });
}

export function formatEvent(brief: Pick<Brief, "startsAt" | "timezone">) {
  return (
    new Date(brief.startsAt).toLocaleString("en-US", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: brief.timezone,
    }) +
    " · " +
    brief.timezone
  );
}
