import { cookies } from "next/headers";
import AccountGateway from "../components/AccountGateway";
import type { InitialPlannerData } from "../components/Planner";
import { RequestError } from "../lib/server/http";
import {
  listCampaignSummaries,
  readCampaignSnapshot,
} from "../lib/server/service";
import { getSessionUser } from "../lib/server/session";
import type { Workspace } from "../lib/server/workspace";
import "./style.css";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ campaign?: string }>;
}) {
  const user = await getSessionUser((await cookies()).get("session")?.value);
  const campaignId = (await searchParams).campaign ?? null;
  let initialData: InitialPlannerData | undefined;

  if (user?.role === "MARKETING") {
    if (!campaignId) {
      initialData = {
        campaignId: null,
        list: await listCampaignSummaries(),
        campaign: null,
        error: "",
      };
    } else if (campaignId === "new") {
      initialData = {
        campaignId: "new",
        list: [],
        campaign: null,
        error: "",
      };
    } else {
      try {
        const snapshot = await readCampaignSnapshot(campaignId);
        const serialized = JSON.parse(JSON.stringify(snapshot)) as Workspace;
        initialData = {
          campaignId,
          list: [],
          campaign: serialized,
          error: "",
        };
      } catch (cause) {
        initialData = {
          campaignId,
          list: [],
          campaign: null,
          error:
            cause instanceof RequestError
              ? cause.message
              : "Unable to load campaigns. Reload or return to the list.",
        };
      }
    }
  }

  return (
    <AccountGateway
      key={campaignId ?? "dashboard"}
      user={user ? { name: user.name, role: user.role } : null}
      initialData={initialData}
    />
  );
}
