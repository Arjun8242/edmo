import { z } from "zod";
import { channelIds, channels, type Channel } from "./plan";

export const channelSchema = z.enum(channelIds);
const copy = z.string().trim().max(2000);
const fieldSchema = z.strictObject({
  type: z.enum(["NAME", "EMAIL", "PHONE", "EMAIL_CONSENT"]),
  label: copy,
});

export const contentSchema = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("AD"),
    channel: channelSchema,
    headline: copy,
    description: copy,
    cta: copy,
  }),
  z.strictObject({
    kind: z.literal("LANDING"),
    headline: copy,
    intro: copy,
    highlights: z.array(copy).min(1).max(6),
    cta: copy,
  }),
  z.strictObject({
    kind: z.literal("FORM"),
    title: copy,
    fields: z
      .array(fieldSchema)
      .max(4)
      .refine(
        (fields) =>
          new Set(fields.map((field) => field.type)).size === fields.length,
        "Duplicate form field.",
      ),
  }),
]);

export type Content = z.infer<typeof contentSchema>;

export type Slot = "LANDING" | "FORM" | `AD:${Channel}`;

export function contentSlot(content: Content): Slot {
  return content.kind === "AD" ? `AD:${content.channel}` : content.kind;
}

export function slotLabel(slot: string) {
  if (slot === "FORM") {
    return "Registration form";
  }
  if (slot === "LANDING") {
    return "Landing page";
  }
  if (slot.startsWith("AD:")) {
    const parsed = channelSchema.safeParse(slot.slice(3));
    if (parsed.success) {
      return channels[parsed.data].name + " ad";
    }
  }

  return slot;
}

export function expectedSlots(
  options: { selected: boolean; channel: string }[],
): Slot[] {
  const ads = options
    .filter((option) => option.selected)
    .map((option) => `AD:${channelSchema.parse(option.channel)}` as const);

  return [...ads, "LANDING", "FORM"];
}

export const consentField = {
  type: "EMAIL_CONSENT" as const,
  label: "I agree to receive event updates by email.",
};
