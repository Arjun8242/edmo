import { z } from "zod";
import { channelSchema, contentSchema, contentSlot } from "./content";

const snapshotAsset = z
  .strictObject({
    slot: z.string(),
    content: contentSchema,
    version: z.int().positive(),
  })
  .refine((asset) => asset.slot === contentSlot(asset.content));

export const snapshotSchema = z.strictObject({
  title: z.string(),
  program: z.string(),
  timezone: z.string(),
  startsAt: z.iso.datetime(),
  launchedAt: z.iso.datetime(),
  channels: z
    .array(
      z.strictObject({
        id: z.string(),
        campaignId: z.string(),
        channel: channelSchema,
        rank: z.int(),
        selected: z.literal(true),
        audience: z.string(),
        reason: z.string(),
        budgetCents: z.int().positive(),
        cprCents: z.int().positive(),
      }),
    )
    .min(1),
  assets: z.array(snapshotAsset).min(3),
  totals: z.strictObject({
    spend: z.int().positive(),
    registrations: z.int().nonnegative(),
  }),
});
