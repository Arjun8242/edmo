import { z } from "zod";
import { checkBrief } from "../domain/compliance";
import { snapshotSchema } from "../domain/snapshot";
import { parseInput, requireNoIssues, requireThat } from "./http";
import type { ChangeContext } from "./workspace";

export async function approveAsset(
  { campaign, tx, actorId, record }: ChangeContext,
  id: string,
  body: unknown,
) {
  parseInput(z.strictObject({}), body);
  requireThat(campaign.phase === "REVIEW", 409, "Assets are locked.");
  const asset = campaign.assets.find((item) => item.id === id);
  requireThat(asset, 404, "Asset not found.");
  requireThat(!asset.approved, 409, "This version is already approved.");
  requireNoIssues(asset.issues);
  await tx.asset.update({
    where: { id },
    data: {
      approvedVersion: asset.version,
      approvedBy: actorId,
      approvedAt: new Date(),
    },
  });
  await record("ASSET_APPROVED", id, { version: asset.version });
}

export async function launchCampaign(
  { campaign, tx, actorId, record }: ChangeContext,
  body: unknown,
) {
  parseInput(z.strictObject({ confirmed: z.literal(true) }), body);
  requireNoIssues(checkBrief(campaign));
  requireThat(
    campaign.ready,
    422,
    "Approve every required asset and resolve compliance issues first.",
  );
  const launchedAt = new Date();
  const launchSnapshot = snapshotSchema.parse({
    title: campaign.title,
    program: campaign.program,
    timezone: campaign.timezone,
    startsAt: campaign.startsAt,
    channels: campaign.recommendations.filter((item) => item.selected),
    assets: campaign.assets.map(({ slot, content, version }) => ({
      slot,
      content,
      version,
    })),
    totals: campaign.totals,
    launchedAt: launchedAt.toISOString(),
  });
  await tx.campaign.update({
    where: { id: campaign.id },
    data: {
      phase: "LAUNCHED",
      launchedAt,
      launchedBy: actorId,
      launchSnapshot,
    },
  });
  await record("LAUNCHED", campaign.id, { revision: campaign.revision });
}
