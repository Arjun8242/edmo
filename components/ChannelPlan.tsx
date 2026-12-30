import { useEffect, useState } from "react";
import { formatMoney, parseCents } from "../lib/domain/brief";
import { channels, calculateTotals, planProblem } from "../lib/domain/plan";
import type { EditorProps } from "./Planner";

export function ChannelPlan({ campaign, save, onDirtyChange }: EditorProps) {
  const initial = campaign.recommendations.map((option) => ({
    ...option,
    amount: (option.budgetCents / 100).toFixed(2),
  }));
  const [options, setOptions] = useState(initial);
  const dirty = JSON.stringify(options) !== JSON.stringify(initial);
  const locked = !!campaign.planApprovedAt;

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  const allocations = options.map((option) => ({
    ...option,
    budgetCents: parseCents(option.amount),
  }));
  const invalid = allocations.some((item) => Number.isNaN(item.budgetCents));
  const { spend, registrations } = calculateTotals(
    allocations.map((item) => ({
      ...item,
      budgetCents: Number.isNaN(item.budgetCents) ? 0 : item.budgetCents,
    })),
  );
  const problem = invalid
    ? "Use USD amounts with up to two decimal places."
    : planProblem(allocations, campaign.paidBudgetCents);
  const items = allocations.map(({ id, selected, budgetCents }) => ({
    recommendationId: id,
    selected,
    budgetCents,
  }));

  return (
    <div className="split">
      <div className="grid">
        {allocations.map((option, index) => {
          const name = channels[option.channel].name;
          const estimated = Number.isNaN(option.budgetCents)
            ? 0
            : Math.floor(option.budgetCents / option.cprCents);

          function update(fields: Partial<typeof option>) {
            setOptions(
              options.map((item, position) =>
                index === position ? { ...item, ...fields } : item,
              ),
            );
          }

          return (
            <section
              className={"panel " + (option.selected ? "selected" : "")}
              key={option.id}
            >
              <h3>
                <label>
                  <input
                    type="checkbox"
                    checked={option.selected}
                    disabled={locked}
                    onChange={() => update({ selected: !option.selected })}
                  />{" "}
                  {name}
                </label>
              </h3>
              <strong>{option.audience}</strong>
              <p>{option.reason}</p>
              <label>
                Budget (USD)
                <input
                  value={option.amount}
                  inputMode="decimal"
                  disabled={locked}
                  onChange={(event) => update({ amount: event.target.value })}
                />
              </label>
              <em>
                {formatMoney(option.cprCents)} per registration · {estimated}{" "}
                estimated
              </em>
            </section>
          );
        })}
      </div>
      <aside className="panel sticky">
        <small>Selected channels</small>
        <h2>{formatMoney(spend)} allocated</h2>
        <p>{formatMoney(campaign.paidBudgetCents - spend)} remaining</p>
        <progress max={campaign.registrationGoal} value={registrations} />
        <strong>
          {registrations} / {campaign.registrationGoal} registrations
        </strong>
        {registrations < campaign.registrationGoal && (
          <p className="warning">
            Below goal by {campaign.registrationGoal - registrations}. You can
            still approve.
          </p>
        )}
        <p>Estimates use illustrative costs.</p>
        {problem && <p role="alert">{problem}</p>}
        {!locked && (
          <>
            <button
              type="button"
              className="secondary"
              disabled={!dirty || invalid}
              onClick={() => void save("/plan", { items }, "PATCH")}
            >
              {dirty ? "Save changes" : "Plan saved"}
            </button>
            <button
              type="button"
              disabled={dirty || !!problem}
              onClick={() => {
                if (confirm("Lock this brief and plan and create drafts?")) {
                  void save("/approve", {});
                }
              }}
            >
              Approve plan →
            </button>
          </>
        )}
      </aside>
    </div>
  );
}
