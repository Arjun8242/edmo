import Link from "next/link";
import { DateTime } from "luxon";
import { useEffect, useState } from "react";
import { parseCents, type Brief } from "../lib/domain/brief";
import { sampleBrief } from "../lib/domain/sample";
import type { EditorProps } from "./Planner";

function formValues(brief?: Brief) {
  return {
    title: brief?.title ?? "",
    program: brief?.program ?? "",
    eventType: brief?.eventType ?? "",
    date: brief
      ? DateTime.fromISO(brief.startsAt, { zone: brief.timezone }).toFormat(
          "yyyy-MM-dd'T'HH:mm",
        )
      : "",
    timezone: brief?.timezone ?? "America/New_York",
    audience: brief?.audience ?? "",
    goal: brief ? String(brief.registrationGoal) : "",
    budget: brief ? (brief.paidBudgetCents / 100).toFixed(2) : "",
  };
}

const labels = {
  title: "Event title",
  program: "Program",
  eventType: "Event type",
  date: "Local date and time",
  timezone: "Time zone",
  audience: "Target audience",
  goal: "Registration goal",
  budget: "Paid budget (USD)",
};

export function BriefEditor({
  campaign,
  save,
  onDirtyChange,
  onNewCampaign,
}: {
  campaign?: EditorProps["campaign"];
  save: EditorProps["save"];
  onDirtyChange?: EditorProps["onDirtyChange"];
  onNewCampaign?: () => void;
}) {
  const [values, setValues] = useState(() => formValues(campaign));
  const [error, setError] = useState("");
  const locked = !!campaign?.planApprovedAt;
  const dirty = JSON.stringify(values) !== JSON.stringify(formValues(campaign));

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  async function submitBrief() {
    setError("");
    const { date, goal, budget, ...fields } = values;
    const time = DateTime.fromISO(date, { zone: fields.timezone });
    if (!time.isValid || time.toFormat("yyyy-MM-dd'T'HH:mm") !== date) {
      return setError("Check the local date and time zone.");
    }
    const paidBudgetCents = parseCents(budget);
    if (!(paidBudgetCents > 0)) {
      return setError(
        "Enter a positive USD amount with up to two decimal places.",
      );
    }
    const registrationGoal = Number(goal);
    if (!Number.isInteger(registrationGoal) || registrationGoal <= 0) {
      return setError("Enter a whole positive registration goal.");
    }
    const brief = {
      ...fields,
      startsAt: time.toUTC().toISO(),
      registrationGoal,
      paidBudgetCents,
    };
    if (
      campaign?.phase === "PLANNING" &&
      !confirm("Saving clears channel recommendations. Continue?")
    ) {
      return;
    }
    await save(
      "",
      campaign ? { brief, confirmReset: true } : brief,
      campaign ? "PATCH" : "POST",
    );
  }

  return (
    <form
      className="panel"
      onSubmit={(event) => {
        event.preventDefault();
        void submitBrief();
      }}
    >
      <div className="row">
        <h2>Event brief</h2>
        {!locked && (
          <button
            type="button"
            className="secondary"
            onClick={() => {
              setError("");
              setValues(formValues(sampleBrief));
            }}
          >
            Use sample brief
          </button>
        )}
      </div>
      <fieldset className="grid" disabled={locked}>
        {(Object.keys(labels) as (keyof typeof labels)[]).map((key) => (
          <label key={key}>
            {labels[key]}
            <input
              required
              type={
                key === "date"
                  ? "datetime-local"
                  : key === "goal"
                    ? "number"
                    : "text"
              }
              min={key === "goal" ? 1 : undefined}
              step={key === "goal" ? 1 : undefined}
              inputMode={key === "budget" ? "decimal" : undefined}
              list={key === "timezone" ? "zones" : undefined}
              value={values[key]}
              onChange={(event) => {
                if (error) {
                  setError("");
                }
                setValues({ ...values, [key]: event.target.value });
              }}
            />
          </label>
        ))}
        <datalist id="zones">
          {Intl.supportedValuesOf("timeZone").map((zone) => (
            <option key={zone} value={zone} />
          ))}
        </datalist>
      </fieldset>
      {error && <p role="alert">{error}</p>}
      {locked ? (
        <p>
          Approved brief ·{" "}
          <Link
            href="/?campaign=new"
            onClick={(event) => {
              if (onNewCampaign) {
                event.preventDefault();
                onNewCampaign();
              }
            }}
          >
            Create new campaign
          </Link>
        </p>
      ) : (
        <div className="row footer">
          <button type="submit" disabled={!dirty}>
            Save brief
          </button>
          {campaign?.phase === "DRAFT" && (
            <button
              disabled={dirty}
              type="button"
              onClick={() => void save("/recommendations", {})}
            >
              Generate recommendations →
            </button>
          )}
        </div>
      )}
    </form>
  );
}
