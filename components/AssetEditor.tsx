import { useEffect, useState } from "react";
import { checkContent } from "../lib/domain/compliance";
import { contentSlot, slotLabel, type Content } from "../lib/domain/content";
import { AssetPreview } from "./AssetPreview";
import { ContentFields } from "./ContentFields";
import type { EditorProps } from "./Planner";

export function assetName(content: Content) {
  return slotLabel(contentSlot(content));
}

export function AssetEditor({
  campaign,
  save,
  initialId,
  onReview,
  onDirtyChange,
}: EditorProps & { initialId?: string; onReview: () => void }) {
  const firstAsset = campaign.assets[0];
  const [activeId, setActiveId] = useState(initialId ?? firstAsset?.id ?? "");
  const asset =
    campaign.assets.find((item) => item.id === activeId) ?? firstAsset;
  const [draft, setDraft] = useState<Content>();
  const content = draft ?? asset?.content;
  const dirty =
    !!asset &&
    !!content &&
    JSON.stringify(content) !== JSON.stringify(asset.content);

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  if (!asset || !content) {
    return (
      <section className="panel">
        <p role="alert">No campaign assets exist for this plan.</p>
      </section>
    );
  }

  const path = "/assets/" + asset.id;
  const issues = checkContent(content, campaign);
  const locked = campaign.phase === "LAUNCHED";

  return (
    <div className="studio">
      <section className="panel queue">
        <small>Campaign assets</small>
        {campaign.assets.map((item) => (
          <button
            type="button"
            key={item.id}
            className={item.id === asset.id ? "" : "secondary"}
            onClick={() => {
              if (dirty && !confirm("Discard unsaved edits?")) {
                return;
              }
              setDraft(undefined);
              setActiveId(item.id);
            }}
          >
            {assetName(item.content)} · {item.approved ? "Approved" : "Draft"}
          </button>
        ))}
      </section>
      <section className="panel">
        <h2>{assetName(content)}</h2>
        <em>
          Version {asset.version} · {dirty ? "Unsaved changes" : "Saved"}
        </em>
        <fieldset disabled={locked}>
          <ContentFields content={content} onChange={setDraft} />
          <p>Saving edits or regenerating clears this approval.</p>
          <div className="row">
            <button
              type="button"
              disabled={!dirty}
              onClick={async () => {
                if (await save(path, { content }, "PATCH")) {
                  setDraft(undefined);
                }
              }}
            >
              Save edits
            </button>
            <button
              type="button"
              className="secondary"
              disabled={dirty}
              onClick={async () => {
                if (
                  confirm("Replace this draft with another version?") &&
                  (await save(path + "/regenerate", {}))
                ) {
                  setDraft(undefined);
                }
              }}
            >
              Regenerate
            </button>
          </div>
          {issues.map((issue) => (
            <p role="alert" key={issue.field + issue.message}>
              {issue.field} · {issue.message}
            </p>
          ))}
          <button
            type="button"
            disabled={dirty || asset.approved || issues.length > 0}
            onClick={() => void save(path + "/approve", {})}
          >
            {asset.approved ? "Approved" : "Approve asset"}
          </button>
        </fieldset>
      </section>
      <div>
        <AssetPreview content={content} brief={campaign} />
        <button
          type="button"
          className="secondary"
          disabled={dirty}
          onClick={onReview}
        >
          Review campaign →
        </button>
      </div>
    </div>
  );
}
