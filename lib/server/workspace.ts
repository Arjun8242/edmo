import type { Prisma, PrismaClient } from "@prisma/client";
import { checkBrief, checkContent } from "../domain/compliance";
import {
  channelSchema,
  contentSchema,
  contentSlot,
  expectedSlots,
} from "../domain/content";
import { calculateTotals, planProblem } from "../domain/plan";
import { snapshotSchema } from "../domain/snapshot";
import { requireThat } from "./http";

export type DbClient = Prisma.TransactionClient | PrismaClient;

export async function readAuditLogs(tx: DbClient, id: string) {
  const exists = await tx.campaign.findUnique({
    where: { id },
    select: { id: true },
  });
  requireThat(exists, 404, "Campaign not found.");

  return tx.auditLog.findMany({
    where: { campaignId: id },
    include: { actor: { select: { name: true } } },
    orderBy: [{ timestamp: "asc" }, { id: "asc" }],
  });
}

export type AuditEntry = Awaited<ReturnType<typeof readAuditLogs>>[number];

export async function readWorkspace(
  tx: DbClient,
  id: string,
  options?: { includeLogs?: boolean },
) {
  const includeLogs = options?.includeLogs ?? true;
  const campaign = await tx.campaign.findUnique({
    where: { id },
    include: {
      recommendations: { orderBy: { rank: "asc" } },
      assets: { orderBy: { slot: "asc" } },
    },
  });
  requireThat(campaign, 404, "Campaign not found.");
  const logs: AuditEntry[] = includeLogs
    ? await tx.auditLog.findMany({
        where: { campaignId: id },
        include: { actor: { select: { name: true } } },
        orderBy: [{ timestamp: "asc" }, { id: "asc" }],
      })
    : [];
  const brief = { ...campaign, startsAt: campaign.startsAt.toISOString() };
  const recommendations = campaign.recommendations.map((rec) => ({
    ...rec,
    channel: channelSchema.parse(rec.channel),
  }));
  const assets = campaign.assets.map((asset) => {
    const content = contentSchema.parse(asset.content);
    requireThat(
      contentSlot(content) === asset.slot && asset.kind === content.kind,
      422,
      "Invalid stored asset.",
    );
    const approved =
      asset.approvedVersion === asset.version &&
      !!asset.approvedBy &&
      !!asset.approvedAt;

    return {
      ...asset,
      content,
      approved,
      issues: checkContent(content, brief),
    };
  });
  const expected = expectedSlots(recommendations);
  const ready =
    campaign.phase === "REVIEW" &&
    !!campaign.planApprovedBy &&
    !!campaign.planApprovedAt &&
    checkBrief(brief).length === 0 &&
    !planProblem(recommendations, campaign.paidBudgetCents) &&
    expected.length === assets.length &&
    expected.every((slot) =>
      assets.some(
        (asset) =>
          asset.slot === slot && asset.approved && !asset.issues.length,
      ),
    );

  return {
    ...brief,
    recommendations,
    launchSnapshot: snapshotSchema.nullable().parse(campaign.launchSnapshot),
    assets,
    logs,
    ready,
    totals: calculateTotals(recommendations),
  };
}

export type Workspace = Awaited<ReturnType<typeof readWorkspace>>;

export function createAuditWriter(
  tx: Prisma.TransactionClient,
  campaignId: string,
  actorId: string,
) {
  return async function recordAction(
    action: string,
    entityId = campaignId,
    metadata: Prisma.InputJsonObject = {},
  ) {
    await tx.auditLog.create({
      data: { campaignId, actorId, action, entityId, metadata },
    });
  };
}

export type ChangeContext = {
  actorId: string;
  tx: Prisma.TransactionClient;
  campaign: Workspace;
  record: ReturnType<typeof createAuditWriter>;
};
