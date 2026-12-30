import { NextRequest } from "next/server";
import { beforeAll, expect, test, vi } from "vitest";
import { sampleBrief } from "../lib/domain/sample";
import { TemplateGenerator } from "../lib/generation/TemplateGenerator";
import { db } from "../lib/server/db";
import { handleRequest } from "../lib/server/router";
import type { Workspace } from "../lib/server/workspace";

let marketing = "";
let advisor = "";

async function requestApi(
  path = "",
  body?: unknown,
  cookie = marketing,
  method = body ? "POST" : "GET",
  extraHeaders: Record<string, string> = {},
) {
  const request = new NextRequest(
    "http://localhost/api/" +
      (path.startsWith("auth/") ? path : "campaigns" + path),
    {
      headers: {
        cookie,
        origin: "http://localhost",
        host: "localhost",
        ...extraHeaders,
      },
      method,
      body:
        method === "GET" || method === "HEAD"
          ? undefined
          : JSON.stringify(body),
    },
  );
  const response = await handleRequest(request);

  return {
    status: response.status,
    data: await response.json(),
    cookie: response.headers.get("set-cookie")?.split(";")[0] ?? "",
  };
}

beforeAll(async () => {
  if (
    !process.env.TEST_DATABASE_URL ||
    process.env.DATABASE_URL !== new URL(process.env.TEST_DATABASE_URL).href ||
    !new URL(process.env.TEST_DATABASE_URL).pathname.endsWith("_test")
  ) {
    throw Error("Run npm test using an isolated database.");
  }
  marketing = (await requestApi("auth/login", { demoAccount: "marketing" }))
    .cookie;
  advisor = (await requestApi("auth/login", { demoAccount: "advisor" })).cookie;
});

test("marketing list and anonymous denial", async () => {
  const response = await requestApi();
  expect(response.status).toBe(200);
  expect(Array.isArray(response.data)).toBe(true);
  expect((await requestApi("", undefined, "")).status).toBe(401);
});

test("logout clears session and origin checks support reverse proxies", async () => {
  const loggedOut = await requestApi("auth/logout", {});
  expect(loggedOut.status).toBe(200);
  expect(loggedOut.cookie).toBe("session=");
  expect(
    (
      await requestApi("", sampleBrief, marketing, "POST", {
        origin: "https://evil.example.org",
      })
    ).status,
  ).toBe(403);
  const proxied = await requestApi("", undefined, marketing, "GET", {
    "x-forwarded-proto": "https",
    "x-forwarded-host": "planner.example.edu",
  });
  expect(proxied.status).toBe(200);
  const proxiedWrite = await requestApi("auth/logout", {}, marketing, "POST", {
    origin: "https://planner.example.edu",
    "x-forwarded-proto": "https",
    "x-forwarded-host": "planner.example.edu",
  });
  expect(proxiedWrite.status).toBe(200);
});

test("advisors cannot read or write", async () => {
  expect((await requestApi("", undefined, advisor)).status).toBe(403);
  expect((await requestApi("", { role: "MARKETING" }, advisor)).status).toBe(
    403,
  );
});

test("reject forged demo role", async () =>
  expect(
    (
      await requestApi("auth/login", {
        demoAccount: "advisor",
        role: "MARKETING",
      })
    ).status,
  ).toBe(400));

async function createPlan(): Promise<Workspace> {
  const created = await requestApi("", sampleBrief);
  expect(created.status).toBe(201);
  const plan = await requestApi("/" + created.data.id + "/recommendations", {
    revision: 0,
  });
  expect(plan.status).toBe(200);

  return plan.data;
}

async function selectChannels(plan: Workspace, exclude: string[]) {
  const items = plan.recommendations.map((option) => ({
    recommendationId: option.id,
    selected: !exclude.includes(option.channel),
    budgetCents: option.budgetCents,
  }));

  return requestApi(
    "/" + plan.id + "/plan",
    { revision: plan.revision, items },
    marketing,
    "PATCH",
  );
}

test("brief edits enforce compliance, reset confirmation, and lock after plan approval", async () => {
  const rejected = await requestApi("", {
    ...sampleBrief,
    title: "Guaranteed Admission Webinar",
  });
  expect(rejected.status).toBe(422);
  expect(rejected.data.issues[0].field).toBe("title");

  const created = await requestApi("", sampleBrief);
  expect(created.status).toBe(201);
  const draftEdit = await requestApi(
    "/" + created.data.id,
    {
      revision: created.data.revision,
      brief: { ...sampleBrief, title: "Updated MBA Info Session" },
    },
    marketing,
    "PATCH",
  );
  expect(draftEdit.status).toBe(200);
  expect(draftEdit.data.title).toBe("Updated MBA Info Session");

  const planned = await requestApi("/" + created.data.id + "/recommendations", {
    revision: draftEdit.data.revision,
  });
  expect(planned.status).toBe(200);
  expect(planned.data.phase).toBe("PLANNING");

  // Equivalent UTC offset representation with no field changes does not wipe recommendations
  const noopPlanSave = await requestApi(
    "/" + created.data.id,
    {
      revision: planned.data.revision,
      brief: {
        ...sampleBrief,
        title: "Updated MBA Info Session",
        startsAt: "2027-01-14T18:00:00-05:00",
      },
    },
    marketing,
    "PATCH",
  );
  expect(noopPlanSave.status).toBe(200);
  expect(noopPlanSave.data.phase).toBe("PLANNING");
  expect(noopPlanSave.data.recommendations).toHaveLength(4);

  const missingConfirm = await requestApi(
    "/" + created.data.id,
    {
      revision: noopPlanSave.data.revision,
      brief: { ...sampleBrief, title: "Executive MBA Preview" },
    },
    marketing,
    "PATCH",
  );
  expect(missingConfirm.status).toBe(409);

  const confirmedReset = await requestApi(
    "/" + created.data.id,
    {
      revision: noopPlanSave.data.revision,
      confirmReset: true,
      brief: { ...sampleBrief, title: "Executive MBA Preview" },
    },
    marketing,
    "PATCH",
  );
  expect(confirmedReset.status).toBe(200);
  expect(confirmedReset.data.phase).toBe("DRAFT");
  expect(confirmedReset.data.recommendations).toHaveLength(0);

  const approved = await approveSelection();
  const lockedEdit = await requestApi(
    "/" + approved.id,
    {
      revision: approved.revision,
      confirmReset: true,
      brief: { ...sampleBrief, title: "Changed After Approval" },
    },
    marketing,
    "PATCH",
  );
  expect(lockedEdit.status).toBe(409);
});

test("deselecting Meta persists the reference totals after reload", async () => {
  const plan = await createPlan();
  expect(plan.totals).toEqual({ spend: 400000, registrations: 200 });
  expect((await selectChannels(plan, ["META"])).status).toBe(200);
  const saved = await requestApi("/" + plan.id);
  expect(saved.data.totals).toEqual({ spend: 300000, registrations: 150 });
  expect((await selectChannels(plan, [])).status).toBe(409);
});

async function approveSelection(exclude: string[] = []): Promise<Workspace> {
  const plan = await createPlan();
  const selected = await selectChannels(plan, exclude);
  const approved = await requestApi("/" + plan.id + "/approve", {
    revision: selected.data.revision,
  });
  expect(approved.status).toBe(200);

  return approved.data;
}

test("two ads and shared assets persist independently across regeneration and no-op saves preserve approval", async () => {
  const campaign = await approveSelection(["META", "RETARGETING"]);
  expect(campaign.assets).toHaveLength(4);
  const [first, second] = campaign.assets;
  const path = "/" + campaign.id + "/assets/";
  const content = { ...first.content, headline: "Custom title" };
  const saved = await requestApi(
    path + first.id,
    { revision: campaign.revision, content },
    marketing,
    "PATCH",
  );
  expect(saved.status).toBe(200);
  const refreshed = await requestApi("/" + campaign.id);
  expect(refreshed.data.assets[0].content).toEqual(content);
  const regenerated = await requestApi(path + second.id + "/regenerate", {
    revision: saved.data.revision,
  });
  expect(regenerated.data.assets[0]).toEqual(refreshed.data.assets[0]);
  expect(regenerated.data.assets[1].content).not.toEqual(second.content);

  const approvedFirst = await requestApi(path + first.id + "/approve", {
    revision: regenerated.data.revision,
  });
  expect(approvedFirst.status).toBe(200);
  expect(approvedFirst.data.assets[0].approved).toBe(true);

  const noopSave = await requestApi(
    path + first.id,
    { revision: approvedFirst.data.revision, content },
    marketing,
    "PATCH",
  );
  expect(noopSave.status).toBe(200);
  expect(noopSave.data.assets[0].approved).toBe(true);
  expect(noopSave.data.assets[0].version).toBe(
    approvedFirst.data.assets[0].version,
  );
});

async function approveAssets(campaign: Workspace) {
  let current = campaign;
  for (const asset of campaign.assets.filter((item) => !item.approved)) {
    const result = await requestApi(
      "/" + campaign.id + "/assets/" + asset.id + "/approve",
      { revision: current.revision },
    );
    expect(result.status).toBe(200);
    current = result.data;
  }

  return current;
}

test("approval, regeneration, confirmation and single launch use current versions", async () => {
  const campaign = await approveSelection(["META"]);
  expect(campaign.assets.map((asset) => asset.slot)).toEqual([
    "AD:GOOGLE_SEARCH",
    "AD:LINKEDIN",
    "AD:RETARGETING",
    "FORM",
    "LANDING",
  ]);
  const path = "/" + campaign.id;
  const launch = path + "/launch";
  expect(
    (await requestApi(launch, { revision: campaign.revision, confirmed: true }))
      .status,
  ).toBe(422);
  const ready = await approveAssets(campaign);
  expect(ready.ready).toBe(true);
  const assetPath = path + "/assets/" + ready.assets[0].id;
  const changed = await requestApi(assetPath + "/regenerate", {
    revision: ready.revision,
  });
  expect(changed.data.ready).toBe(false);
  expect(changed.data.assets[1]).toEqual(ready.assets[1]);
  const repaired = await approveAssets(changed.data);
  expect(
    (await requestApi(launch, { revision: repaired.revision })).status,
  ).toBe(400);
  const payload = { revision: repaired.revision, confirmed: true };
  const launched = await requestApi(launch, payload);
  expect(launched.data.phase).toBe("LAUNCHED");
  expect(launched.data.launchSnapshot.assets).toHaveLength(5);
  expect((await requestApi(launch, payload)).status).toBe(409);
  const audit = await requestApi(path + "/audit");
  expect(
    audit.data.filter(
      (log: Workspace["logs"][number]) => log.action === "LAUNCHED",
    ),
  ).toHaveLength(1);
  expect(audit.data.at(-1)).toMatchObject({
    actor: { name: "Maya Chen" },
    timestamp: expect.any(String),
  });
}, 20000);

test("noncompliant edits persist but cannot be approved or launched", async () => {
  const ready = await approveAssets(await approveSelection());
  expect(ready.assets).toHaveLength(6);
  const path = "/" + ready.id + "/assets/" + ready.assets[0].id;
  const content = { ...ready.assets[0].content, headline: "a".repeat(31) };
  const edited = await requestApi(
    path,
    { revision: ready.revision, content },
    marketing,
    "PATCH",
  );
  expect(edited.data.assets[0].approved).toBe(false);
  const attempt = await requestApi(path + "/approve", {
    revision: edited.data.revision,
  });
  expect(attempt.status).toBe(422);
  expect(attempt.data.issues[0].field).toBe("headline");
  expect(
    (
      await requestApi("/" + ready.id + "/launch", {
        revision: edited.data.revision,
        confirmed: true,
      })
    ).status,
  ).toBe(422);
}, 20000);

test.each(["empty", "overspend", "zero"] as const)(
  "rejects %s plan without side effects",
  async (reason) => {
    const plan = await createPlan();
    const partial = await requestApi(
      "/" + plan.id + "/plan",
      {
        revision: plan.revision,
        items: [
          {
            recommendationId: plan.recommendations[0].id,
            selected: true,
            budgetCents: 100000,
          },
        ],
      },
      marketing,
      "PATCH",
    );
    expect(partial.status).toBe(400);

    const items = plan.recommendations.map((item) => ({
      recommendationId: item.id,
      selected: reason !== "empty",
      budgetCents: reason === "zero" ? 0 : 400000,
    }));
    const saved = await requestApi(
      "/" + plan.id + "/plan",
      { revision: plan.revision, items },
      marketing,
      "PATCH",
    );
    const failed = await requestApi("/" + plan.id + "/approve", {
      revision: saved.data.revision,
    });
    expect(failed.status).toBe(422);
    const fresh = await requestApi("/" + plan.id);
    expect(fresh.data).toEqual(saved.data);
  },
);

test("consent must be a separate checkbox before approving", async () => {
  const campaign = await approveSelection();
  const form = campaign.assets.find((asset) => asset.slot === "FORM");
  if (!form || form.content.kind !== "FORM") {
    throw Error("Expected form");
  }
  const path = "/" + campaign.id + "/assets/" + form.id;
  const removed = await requestApi(
    path,
    {
      revision: campaign.revision,
      content: {
        ...form.content,
        fields: form.content.fields.filter((field) => field.type === "EMAIL"),
      },
    },
    marketing,
    "PATCH",
  );
  expect(
    (await requestApi(path + "/approve", { revision: removed.data.revision }))
      .status,
  ).toBe(422);
  const restored = await requestApi(
    path,
    { revision: removed.data.revision, content: form.content },
    marketing,
    "PATCH",
  );
  expect(
    (await requestApi(path + "/approve", { revision: restored.data.revision }))
      .status,
  ).toBe(200);
  expect(
    (await requestApi(path + "/approve", { revision: removed.data.revision }))
      .status,
  ).toBe(409);
});

test("asset IDs are scoped to their parent", async () => {
  const first = await approveSelection();
  const second = await approveSelection();
  const attempt = await requestApi(
    "/" + first.id + "/assets/" + second.assets[0].id + "/approve",
    { revision: first.revision },
  );
  expect(attempt.status).toBe(404);
  for (const campaign of [first, second]) {
    expect((await requestApi("/" + campaign.id)).data).toEqual(campaign);
  }
});

test("generator runs outside DB locks and discards stale drafts on concurrent edit", async () => {
  const plan = await createPlan();
  const original = TemplateGenerator.prototype.generate;
  let injectedConcurrentWrite = false;
  const spy = vi
    .spyOn(TemplateGenerator.prototype, "generate")
    .mockImplementation(async function (
      this: TemplateGenerator,
      brief,
      slot,
      variant,
    ) {
      if (!injectedConcurrentWrite) {
        injectedConcurrentWrite = true;
        // Because generation runs outside the DB transaction, this concurrent write
        // succeeds immediately without deadlocking on the Campaign row lock.
        const concurrent = await selectChannels(plan, ["META"]);
        expect(concurrent.status).toBe(200);
      }

      return original.call(this, brief, slot, variant);
    });

  try {
    const staleApprove = await requestApi("/" + plan.id + "/approve", {
      revision: plan.revision,
    });
    expect(staleApprove.status).toBe(409);
    const current = await requestApi("/" + plan.id);
    expect(current.data.phase).toBe("PLANNING");
    expect(current.data.assets).toHaveLength(0);
    expect(current.data.totals).toEqual({ spend: 300000, registrations: 150 });
  } finally {
    spy.mockRestore();
  }
});

test("generator failure aborts plan approval with zero partial state", async () => {
  const plan = await createPlan();
  const failure = vi
    .spyOn(TemplateGenerator.prototype, "generate")
    .mockRejectedValueOnce(Error("Generator unavailable"));
  try {
    expect(
      (
        await requestApi("/" + plan.id + "/approve", {
          revision: plan.revision,
        })
      ).status,
    ).toBe(500);
    expect((await requestApi("/" + plan.id)).data).toEqual(plan);
  } finally {
    failure.mockRestore();
  }
});

test("a missing slot prevents launch despite current remaining approvals", async () => {
  const ready = await approveAssets(await approveSelection());
  await db.asset.delete({ where: { id: ready.assets[0].id } });
  expect(
    (
      await requestApi("/" + ready.id + "/launch", {
        revision: ready.revision,
        confirmed: true,
      })
    ).status,
  ).toBe(422);
}, 20000);
