import { useRef } from "react";
import { formatMoney } from "../lib/domain/brief";
import { slotLabel } from "../lib/domain/content";
import { channels } from "../lib/domain/plan";
import { assetName } from "./AssetEditor";
import { AssetPreview } from "./AssetPreview";
import type { EditorProps } from "./Planner";

function formatUtc(value: string | Date) {
  return new Date(value).toISOString().slice(0, 19).replace("T", " ") + " UTC";
}

function formatAuditDetail(metadata: unknown) {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    return "";
  }
  const record = metadata as Record<string, unknown>;
  const parts: string[] = [];
  if (typeof record.version === "number") {
    parts.push("v" + record.version);
  }
  if (Array.isArray(record.fields) && record.fields.length > 0) {
    parts.push(record.fields.map(String).join(", "));
  }
  if (Array.isArray(record.slots) && record.slots.length > 0) {
    parts.push(record.slots.length + " assets");
  }
  if (Array.isArray(record.changedIds) && record.changedIds.length > 0) {
    parts.push(
      record.changedIds.length +
        (record.changedIds.length === 1 ? " channel" : " channels"),
    );
  }
  if (typeof record.revision === "number") {
    parts.push("rev " + record.revision);
  }

  return parts.length ? " (" + parts.join(" · ") + ")" : "";
}

export function Review({
  campaign,
  save,
  edit,
}: EditorProps & { edit: (id: string) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const launched = campaign.phase === "LAUNCHED";
  const snapshot = launched ? campaign.launchSnapshot : null;
  const selectedChannels = snapshot
    ? snapshot.channels
    : campaign.recommendations.filter((option) => option.selected);
  const totals = snapshot ? snapshot.totals : campaign.totals;
  const previewBrief = snapshot ?? campaign;
  const names = selectedChannels
    .map((option) => channels[option.channel].name)
    .join(", ");
  const spend = formatMoney(totals.spend);
  const launchedTimestamp =
    snapshot?.launchedAt ??
    (campaign.launchedAt ? String(campaign.launchedAt) : null);

  return (
    <>
      <section className="panel">
        <small>
          {launched
            ? "Simulated launch"
            : campaign.ready
              ? "Ready to launch"
              : "Review required"}
        </small>
        <h2>{names}</h2>
        <p>
          {spend} selected · {totals.registrations} /{" "}
          {campaign.registrationGoal} estimated registrations
        </p>
        <div className="breakdown">
          {selectedChannels.map((option) => (
            <span className="chip" key={option.id}>
              {channels[option.channel].name} ·{" "}
              {formatMoney(option.budgetCents)} ·{" "}
              {Math.floor(option.budgetCents / option.cprCents)} est.
            </span>
          ))}
        </div>
        {launched && launchedTimestamp ? (
          <strong>Simulated launch · {formatUtc(launchedTimestamp)}</strong>
        ) : (
          <button
            type="button"
            disabled={!campaign.ready}
            onClick={() => dialog.current?.showModal()}
          >
            Simulate launch →
          </button>
        )}
        <p>No ads or emails are sent. No registrations are collected.</p>
        <dialog ref={dialog} aria-labelledby="confirm-title">
          <h2 id="confirm-title">Confirm simulated launch?</h2>
          <p>
            {names} · {spend}
          </p>
          <p>
            Includes the shared landing page and registration form. Launch locks
            this campaign.
          </p>
          <div className="row">
            <button
              type="button"
              className="secondary"
              onClick={() => dialog.current?.close()}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                dialog.current?.close();
                void save("/launch", { confirmed: true });
              }}
            >
              Confirm launch
            </button>
          </div>
        </dialog>
        {snapshot
          ? snapshot.assets.map((asset) => (
              <details key={asset.slot} open>
                <summary>
                  {slotLabel(asset.slot)} · Approved (v{asset.version})
                </summary>
                <AssetPreview content={asset.content} brief={previewBrief} />
              </details>
            ))
          : campaign.assets.map((asset) => (
              <details key={asset.id}>
                <summary>
                  {assetName(asset.content)} ·{" "}
                  {asset.approved ? "Approved" : "Pending"} (v{asset.version})
                </summary>
                <AssetPreview content={asset.content} brief={previewBrief} />
                {!launched && (
                  <button type="button" onClick={() => edit(asset.id)}>
                    Open editor
                  </button>
                )}
              </details>
            ))}
        {!launched &&
          campaign.assets
            .filter((asset) => !asset.approved)
            .map((asset) => (
              <button
                type="button"
                className="secondary"
                key={asset.id}
                onClick={() => edit(asset.id)}
              >
                Review {assetName(asset.content)} →
              </button>
            ))}
      </section>
      <section className="panel history">
        <h2>Activity</h2>
        {campaign.logs
          .slice()
          .reverse()
          .map((log) => {
            const targetAsset = campaign.assets.find(
              (asset) => asset.id === log.entityId,
            );
            const targetName = targetAsset
              ? slotLabel(targetAsset.slot)
              : "Campaign";

            return (
              <div className="row" key={log.id}>
                <strong>
                  {log.action.replaceAll("_", " ").toLowerCase()} · {targetName}
                  {formatAuditDetail(log.metadata)}
                </strong>
                <em>
                  {log.actor.name} · {formatUtc(log.timestamp)}
                </em>
              </div>
            );
          })}
      </section>
    </>
  );
}
