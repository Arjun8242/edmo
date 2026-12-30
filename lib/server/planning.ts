import { z } from "zod";
import { amountSchema, briefSchema } from "../domain/brief";
import { checkBrief } from "../domain/compliance";
import { channelIds, recommendChannels } from "../domain/plan";
import { parseInput, requireNoIssues, requireThat } from "./http";
import type { ChangeContext } from "./workspace";

const planSchema = z.strictObject({
  items: z
    .array(
      z.strictObject({
        recommendationId: z.string(),
        selected: z.boolean(),
        budgetCents: amountSchema,
      }),
    )
    .min(1)
    .max(channelIds.length),
});

export async function updateBrief(
  { tx, campaign, record }: ChangeContext,
  body: unknown,
) {
  const { brief, confirmReset } = parseInput(
    z.strictObject({
      brief: briefSchema,
      confirmReset: z.boolean().optional(),
    }),
    body,
  );
  requireThat(
    campaign.phase === "DRAFT" || campaign.phase === "PLANNING",
    409,
    "Approved briefs are locked.",
  );
  requireNoIssues(checkBrief(brief));
  const fields = (Object.keys(brief) as (keyof typeof brief)[]).filter(
    (field) => {
      if (field === "startsAt") {
        return (
          new Date(brief.startsAt).getTime() !==
          new Date(campaign.startsAt).getTime()
        );
      }

      return brief[field] !== campaign[field];
    },
  );
  if (fields.length === 0) {
    return;
  }
  requireThat(
    campaign.phase === "DRAFT" || confirmReset,
    409,
    "Confirm resetting recommendations before changing this brief.",
  );
  await tx.recommendation.deleteMany({ where: { campaignId: campaign.id } });
  await tx.campaign.update({
    where: { id: campaign.id },
    data: { ...brief, phase: "DRAFT" },
  });
  await record("BRIEF_EDITED", campaign.id, { fields });
}

export async function generateOptions(
  { tx, campaign, record }: ChangeContext,
  body: unknown,
) {
  parseInput(z.strictObject({}), body);
  requireThat(
    campaign.phase === "DRAFT",
    409,
    "Recommendations require a draft brief.",
  );
  requireNoIssues(checkBrief(campaign));
  await tx.campaign.update({
    where: { id: campaign.id },
    data: {
      phase: "PLANNING",
      recommendations: { create: recommendChannels(campaign) },
    },
  });
  await record("OPTIONS_GENERATED");
}

export async function updateAllocations(
  { tx, campaign, record }: ChangeContext,
  body: unknown,
) {
  const { items } = parseInput(planSchema, body);
  requireThat(campaign.phase === "PLANNING", 409, "Plan is locked.");
  requireThat(
    new Set(items.map((item) => item.recommendationId)).size === items.length,
    400,
    "Duplicate channel.",
  );
  requireThat(
    items.length === campaign.recommendations.length,
    400,
    "Include every channel recommendation.",
  );
  const changedIds: string[] = [];
  for (const { recommendationId, ...allocation } of items) {
    const previous = campaign.recommendations.find(
      (option) => option.id === recommendationId,
    );
    requireThat(previous, 404, "Channel not found.");
    if (
      previous.selected === allocation.selected &&
      previous.budgetCents === allocation.budgetCents
    ) {
      continue;
    }
    await tx.recommendation.update({
      where: { id: previous.id },
      data: allocation,
    });
    changedIds.push(previous.id);
  }
  if (changedIds.length > 0) {
    await record("PLAN_EDITED", campaign.id, { changedIds });
  }
}
