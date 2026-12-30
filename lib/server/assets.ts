import { z } from "zod";
import { checkBrief } from "../domain/compliance";
import {
  contentSchema,
  contentSlot,
  expectedSlots,
  type Content,
  type Slot,
} from "../domain/content";
import { planProblem } from "../domain/plan";
import {
  TemplateGenerator,
  type ContentGenerator,
} from "../generation/TemplateGenerator";
import { parseInput, requireNoIssues, requireThat } from "./http";
import type { ChangeContext, Workspace } from "./workspace";

const defaultGenerator: ContentGenerator = new TemplateGenerator();

export type PreparedDraft = {
  slot: Slot;
  kind: Content["kind"];
  content: Content;
};

export type PreparedRegeneration = {
  content: Content;
  variantIndex: number;
};

function changedFields(previous: Content, next: Content) {
  return Object.entries(previous)
    .filter(
      ([key, value]) =>
        JSON.stringify(Reflect.get(next, key)) !== JSON.stringify(value),
    )
    .map(([key]) => key);
}

export async function preparePlanApproval(
  campaign: Workspace,
  body: unknown,
  generator: ContentGenerator = defaultGenerator,
): Promise<PreparedDraft[]> {
  parseInput(z.strictObject({}), body);
  requireThat(
    campaign.phase === "PLANNING",
    409,
    "Only a saved plan can be approved.",
  );
  requireNoIssues(checkBrief(campaign));
  const problem = planProblem(
    campaign.recommendations,
    campaign.paidBudgetCents,
  );
  requireThat(!problem, 422, problem);

  return Promise.all(
    expectedSlots(campaign.recommendations).map(async (slot) => {
      const content = contentSchema.parse(
        await generator.generate(campaign, slot, 0),
      );
      requireThat(
        contentSlot(content) === slot,
        422,
        "Generated content does not match its slot.",
      );

      return { slot, kind: content.kind, content };
    }),
  );
}

export async function commitPlanApproval(
  { campaign, tx, record, actorId }: ChangeContext,
  drafts: PreparedDraft[],
) {
  requireThat(
    campaign.phase === "PLANNING",
    409,
    "Only a saved plan can be approved.",
  );
  requireNoIssues(checkBrief(campaign));
  const problem = planProblem(
    campaign.recommendations,
    campaign.paidBudgetCents,
  );
  requireThat(!problem, 422, problem);
  await tx.campaign.update({
    where: { id: campaign.id },
    data: {
      phase: "REVIEW",
      planApprovedBy: actorId,
      planApprovedAt: new Date(),
      assets: { create: drafts },
    },
  });
  await record("PLAN_APPROVED");
  await record("ASSETS_GENERATED", campaign.id, {
    slots: drafts.map((draft) => draft.slot),
  });
}

export async function prepareAssetRegeneration(
  campaign: Workspace,
  id: string,
  body: unknown,
  generator: ContentGenerator = defaultGenerator,
): Promise<PreparedRegeneration> {
  parseInput(z.strictObject({}), body);
  requireThat(campaign.phase === "REVIEW", 409, "Assets are locked.");
  const asset = campaign.assets.find((item) => item.id === id);
  requireThat(asset, 404, "Asset not found.");
  const variantIndex = asset.variantIndex + 1;
  const content = contentSchema.parse(
    await generator.generate(
      campaign,
      contentSlot(asset.content),
      variantIndex,
    ),
  );
  requireThat(
    contentSlot(content) === asset.slot,
    422,
    "Cannot change the asset slot.",
  );

  return { content, variantIndex };
}

export async function commitAssetRegeneration(
  { campaign, tx, record }: ChangeContext,
  id: string,
  prepared: PreparedRegeneration,
) {
  requireThat(campaign.phase === "REVIEW", 409, "Assets are locked.");
  const asset = campaign.assets.find((item) => item.id === id);
  requireThat(asset, 404, "Asset not found.");
  requireThat(
    contentSlot(prepared.content) === asset.slot,
    422,
    "Cannot change the asset slot.",
  );
  const version = asset.version + 1;
  await tx.asset.update({
    where: { id },
    data: {
      content: prepared.content,
      variantIndex: prepared.variantIndex,
      version,
      approvedBy: null,
      approvedAt: null,
      approvedVersion: null,
    },
  });
  await record("ASSET_REGENERATED", id, {
    version,
    fields: changedFields(asset.content, prepared.content),
  });
}

export async function editAsset(
  { campaign, tx, record }: ChangeContext,
  id: string,
  body: unknown,
) {
  requireThat(campaign.phase === "REVIEW", 409, "Assets are locked.");
  const asset = campaign.assets.find((item) => item.id === id);
  requireThat(asset, 404, "Asset not found.");
  const { content } = parseInput(
    z.strictObject({ content: contentSchema }),
    body,
  );
  requireThat(
    contentSlot(content) === asset.slot,
    422,
    "Cannot change the asset slot.",
  );
  const fields = changedFields(asset.content, content);
  if (fields.length === 0) {
    return;
  }
  const version = asset.version + 1;
  await tx.asset.update({
    where: { id },
    data: {
      content,
      version,
      approvedBy: null,
      approvedAt: null,
      approvedVersion: null,
    },
  });
  await record("ASSET_EDITED", id, {
    version,
    fields,
  });
}
