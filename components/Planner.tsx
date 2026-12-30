"use client";
import Link from "next/link";
import { ArrowRight, CalendarDays, Layers, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { formatEvent, formatMoney } from "../lib/domain/brief";
import type { CampaignSummary } from "../lib/server/service";
import type { Workspace } from "../lib/server/workspace";
import { AssetEditor } from "./AssetEditor";
import { BriefEditor } from "./BriefEditor";
import { ChannelPlan } from "./ChannelPlan";
import { Review } from "./Review";

export type SaveChange = (
  path: string,
  body: object,
  method?: "POST" | "PATCH",
  step?: number,
) => Promise<boolean>;

export type EditorProps = {
  campaign: Workspace;
  save: SaveChange;
  onDirtyChange?: (dirty: boolean) => void;
};

export type InitialPlannerData = {
  campaignId: string | null;
  list: CampaignSummary[];
  campaign: Workspace | null;
  error: string;
};

const stages = { DRAFT: 0, PLANNING: 1, REVIEW: 2, LAUNCHED: 3 };
const steps = ["Brief", "Plan", "Assets", "Review"];
const actions = {
  DRAFT: "Finish brief",
  PLANNING: "Review plan",
  REVIEW: "Review assets",
  LAUNCHED: "View launch",
};

function initialStep(data?: InitialPlannerData) {
  if (!data || !data.campaignId) {
    return -1;
  }
  if (data.campaignId === "new") {
    return 0;
  }

  return data.campaign ? stages[data.campaign.phase] : -1;
}

export default function Planner({
  initialData,
}: {
  initialData?: InitialPlannerData;
}) {
  const [initialId, setInitialId] = useState<string>();
  const [campaign, setCampaign] = useState<Workspace | undefined>(
    initialData?.campaign ?? undefined,
  );
  const [list, setList] = useState<CampaignSummary[]>(initialData?.list ?? []);
  const [step, setStep] = useState(() => initialStep(initialData));
  const [loading, setLoading] = useState(!initialData);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState(initialData?.error ?? "");

  useEffect(() => {
    if (initialData) {
      return;
    }

    async function loadPlanner() {
      try {
        const id = new URLSearchParams(location.search).get("campaign");
        if (id === "new") {
          setStep(0);

          return;
        }
        const response = await fetch(
          "/api/campaigns" + (id ? "/" + encodeURIComponent(id) : ""),
        );
        if (!response.ok) {
          throw Error(
            "Could not open campaigns. Check your account or return to the list.",
          );
        }
        if (id) {
          const saved: Workspace = await response.json();
          setCampaign(saved);
          setStep(stages[saved.phase]);
        } else {
          setList(await response.json());
        }
      } catch {
        setError("Unable to load campaigns. Reload or return to the list.");
      } finally {
        setLoading(false);
      }
    }
    void loadPlanner();
  }, [initialData]);

  const save: SaveChange = async (path, body, method = "POST", nextStep) => {
    setSaving(true);
    setError("");
    try {
      const response = await fetch(
        "/api/campaigns" + (campaign ? "/" + campaign.id : "") + path,
        {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            campaign ? { ...body, revision: campaign.revision } : body,
          ),
        },
      );
      const result = await response.json();
      if (!response.ok) {
        throw Error(
          result.issues
            .map((issue: { field?: string; message: string }) =>
              [issue.field, issue.message].filter(Boolean).join(" · "),
            )
            .join(" "),
        );
      }
      const updated: Workspace = result;
      setCampaign(updated);
      setDirty(false);
      history.replaceState(null, "", "/?campaign=" + updated.id);
      setStep(nextStep ?? stages[updated.phase]);

      return true;
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to save. Retry.",
      );

      return false;
    } finally {
      setSaving(false);
    }
  };

  function startNewCampaign() {
    setCampaign(undefined);
    setInitialId(undefined);
    setDirty(false);
    setError("");
    setStep(0);
    history.replaceState(null, "", "/?campaign=new");
  }

  if (loading) {
    return <main role="status">Loading campaigns…</main>;
  }
  const stage = campaign ? stages[campaign.phase] : 0;

  return (
    <main className="workspace">
      {error && (
        <aside role="alert">
          {error}{" "}
          <button type="button" onClick={() => location.reload()}>
            Reload
          </button>{" "}
          · <Link href="/">All campaigns</Link>
        </aside>
      )}
      {step < 0 ? (
        <Dashboard campaigns={list} />
      ) : (
        <>
          <Link
            href="/"
            onClick={(event) => {
              if (dirty && !confirm("Discard unsaved edits?")) {
                event.preventDefault();
              }
            }}
          >
            ← All campaigns
          </Link>
          <div className="row heading">
            <h1>{campaign?.title ?? "New campaign"}</h1>
            <span className="badge">{campaign?.phase ?? "DRAFT"}</span>
          </div>
          {campaign && <p>{formatEvent(campaign)}</p>}
          <nav aria-label="Campaign steps">
            {steps.map((name, index) => (
              <button
                type="button"
                key={name}
                aria-current={index === step ? "step" : undefined}
                disabled={
                  saving || (index > stage && !(index === 3 && stage === 2))
                }
                onClick={() => {
                  if (
                    index !== step &&
                    dirty &&
                    !confirm("Discard unsaved edits?")
                  ) {
                    return;
                  }
                  setDirty(false);
                  if (index !== 2) {
                    setInitialId(undefined);
                  }
                  setStep(index);
                  setError("");
                }}
              >
                {index + 1} · {name}
              </button>
            ))}
          </nav>
          {saving && <span role="status">Saving…</span>}
          {/* Key by revision on Brief/Plan/Review so saved server snapshots reset local form state; keep "editor" stable on Step 2 so AssetEditor preserves the selected asset slot across saves. */}
          <fieldset
            disabled={saving}
            key={step === 2 ? "editor" : (campaign?.revision ?? "new")}
          >
            {step === 0 && (
              <BriefEditor
                campaign={campaign}
                save={save}
                onDirtyChange={setDirty}
                onNewCampaign={startNewCampaign}
              />
            )}
            {step === 1 && campaign && (
              <ChannelPlan
                campaign={campaign}
                save={save}
                onDirtyChange={setDirty}
              />
            )}
            {step === 2 && campaign && (
              <AssetEditor
                initialId={initialId}
                onReview={() => {
                  setDirty(false);
                  setStep(3);
                }}
                campaign={campaign}
                save={save}
                onDirtyChange={setDirty}
              />
            )}
            {step === 3 && campaign && (
              <Review
                campaign={campaign}
                save={save}
                edit={(id) => {
                  setInitialId(id);
                  setStep(2);
                }}
              />
            )}
          </fieldset>
        </>
      )}
    </main>
  );
}

function Dashboard({ campaigns }: { campaigns: CampaignSummary[] }) {
  return (
    <>
      <div className="row heading">
        <div>
          <small>Marketing workspace</small>
          <h1>Campaigns</h1>
        </div>
        <Link className="primary" href="/?campaign=new">
          <Plus size={18} /> New campaign
        </Link>
      </div>
      <section className="panel">
        {!campaigns.length ? (
          <div className="empty">
            <Layers />
            <h2>Plan your first event</h2>
            <p>Start with a blank brief or try the Online MBA sample.</p>
            <Link href="/?campaign=new">Create a campaign →</Link>
          </div>
        ) : (
          campaigns.map((item) => (
            <Link
              className="row listing"
              href={"/?campaign=" + item.id}
              key={item.id}
            >
              <div>
                <strong>{item.title}</strong>
                <em>
                  <CalendarDays size={14} /> {formatEvent(item)} ·{" "}
                  {item.program} · {formatMoney(item.paidBudgetCents)} · Goal{" "}
                  {item.registrationGoal}
                </em>
              </div>
              <span className="badge">{item.phase}</span>
              <span>
                {actions[item.phase]} <ArrowRight size={15} />
              </span>
            </Link>
          ))
        )}
      </section>
    </>
  );
}
