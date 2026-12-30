import { z } from "zod";
import { briefSchema } from "../domain/brief";
import { checkBrief } from "../domain/compliance";
import {
  commitAssetRegeneration,
  commitPlanApproval,
  editAsset,
  prepareAssetRegeneration,
  preparePlanApproval,
} from "./assets";
import { db } from "./db";
import {
  RequestError,
  json,
  parseInput,
  requireNoIssues,
  requireThat,
} from "./http";
import { generateOptions, updateAllocations, updateBrief } from "./planning";
import { approveAsset, launchCampaign } from "./review";
import {
  createAuditWriter,
  readAuditLogs,
  readWorkspace,
  type ChangeContext,
} from "./workspace";

export async function listCampaignSummaries() {
  const rows = await db.campaign.findMany({
    select: {
      id: true,
      title: true,
      startsAt: true,
      timezone: true,
      phase: true,
      program: true,
      paidBudgetCents: true,
      registrationGoal: true,
      updatedAt: true,
    },
    orderBy: { updatedAt: "desc" },
    take: 100,
  });

  return rows.map((row) => ({
    ...row,
    startsAt: row.startsAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }));
}

export type CampaignSummary = Awaited<
  ReturnType<typeof listCampaignSummaries>
>[number];

export async function readCampaignSnapshot(id: string) {
  return db.$transaction((tx) => readWorkspace(tx, id), {
    isolationLevel: "RepeatableRead",
  });
}

async function createCampaign(actorId: string, body: unknown) {
  const brief = parseInput(briefSchema, body);
  requireNoIssues(checkBrief(brief));

  return db.$transaction(async (tx) => {
    const campaign = await tx.campaign.create({
      data: { ...brief, createdBy: actorId },
    });
    await createAuditWriter(tx, campaign.id, actorId)("BRIEF_CREATED");

    return readWorkspace(tx, campaign.id);
  });
}

async function runGuardedMutation(
  actorId: string,
  id: string,
  revision: number,
  mutate: (context: ChangeContext) => Promise<void>,
) {
  return db.$transaction(async (tx) => {
    // Serialize every parent and child write through the parent revision lock.
    const result = await tx.campaign.updateMany({
      where: { id, revision, phase: { not: "LAUNCHED" } },
      data: { revision: { increment: 1 } },
    });
    if (!result.count) {
      requireThat(
        await tx.campaign.findUnique({ where: { id }, select: { id: true } }),
        404,
        "Campaign not found.",
      );
      throw new RequestError(
        409,
        "This campaign changed or launched. Reload before continuing.",
      );
    }
    const campaign = await readWorkspace(tx, id, { includeLogs: false });
    await mutate({
      tx,
      campaign,
      actorId,
      record: createAuditWriter(tx, id, actorId),
    });

    return readWorkspace(tx, id);
  });
}

async function preflightForGeneration(id: string, revision: number) {
  const campaign = await readWorkspace(db, id, { includeLogs: false });
  if (campaign.phase === "LAUNCHED" || campaign.revision !== revision) {
    throw new RequestError(
      409,
      "This campaign changed or launched. Reload before continuing.",
    );
  }

  return campaign;
}

async function changeCampaign(
  actorId: string,
  id: string,
  route: string,
  payload: unknown,
) {
  const { revision, ...body } = parseInput(
    z.looseObject({ revision: z.int().nonnegative() }),
    payload,
  );
  const [method, resource, assetId, action, ...extra] = route.split("/");

  // Execute async ContentGenerator calls outside the DB transaction so external
  // providers cannot hold row locks or trigger interactive transaction timeouts.
  if (route === "POST/approve") {
    const snapshot = await preflightForGeneration(id, revision);
    const drafts = await preparePlanApproval(snapshot, body);

    return runGuardedMutation(actorId, id, revision, (context) =>
      commitPlanApproval(context, drafts),
    );
  }

  if (
    method === "POST" &&
    resource === "assets" &&
    assetId &&
    action === "regenerate" &&
    !extra.length
  ) {
    const snapshot = await preflightForGeneration(id, revision);
    const prepared = await prepareAssetRegeneration(snapshot, assetId, body);

    return runGuardedMutation(actorId, id, revision, (context) =>
      commitAssetRegeneration(context, assetId, prepared),
    );
  }

  return runGuardedMutation(actorId, id, revision, async (context) => {
    if (resource === "assets" && assetId && !extra.length) {
      if (method === "PATCH" && !action) {
        return editAsset(context, assetId, body);
      }
      if (method === "POST" && action === "approve") {
        return approveAsset(context, assetId, body);
      }
    }
    switch (route) {
      case "POST/launch":
        return launchCampaign(context, body);
      case "PATCH":
        return updateBrief(context, body);
      case "POST/recommendations":
        return generateOptions(context, body);
      case "PATCH/plan":
        return updateAllocations(context, body);
      default:
        throw new RequestError(404, "Unknown operation.");
    }
  });
}

export async function handleCampaignRequest(
  actorId: string,
  method: string,
  path: string,
  body: unknown,
) {
  const [resource, id, ...segments] = path.split("/");
  requireThat(resource === "campaigns", 404, "Unknown resource.");
  if (!id && method === "GET") {
    return json(await listCampaignSummaries());
  }
  if (!id && method === "POST") {
    return json(await createCampaign(actorId, body), 201);
  }
  requireThat(id, 404, "Missing campaign.");
  if (method === "GET") {
    requireThat(
      !segments.length || segments.join("/") === "audit",
      404,
      "Unknown resource.",
    );
    if (segments.length) {
      return json(await readAuditLogs(db, id));
    }

    return json(await readCampaignSnapshot(id));
  }

  return json(
    await changeCampaign(actorId, id, [method, ...segments].join("/"), body),
  );
}
