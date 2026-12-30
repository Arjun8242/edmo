import type { Brief } from "./brief";

export const channelIds = [
  "LINKEDIN",
  "GOOGLE_SEARCH",
  "META",
  "RETARGETING",
] as const;

export type Channel = (typeof channelIds)[number];

export const channels: Record<
  Channel,
  {
    name: string;
    share: number;
    cprCents: number;
    headline: number;
    description: number;
    fit: string;
    lead: string;
  }
> = {
  LINKEDIN: {
    name: "LinkedIn",
    share: 30,
    cprCents: 3000,
    headline: 70,
    description: 150,
    fit: "Reach professionals by industry and job interest",
    lead: "Plan your next career step",
  },
  GOOGLE_SEARCH: {
    name: "Google Search",
    share: 30,
    cprCents: 2400,
    headline: 30,
    description: 90,
    fit: "Capture active searches for related programs",
    lead: "Explore study options",
  },
  META: {
    name: "Meta",
    share: 25,
    cprCents: 2000,
    headline: 40,
    description: 125,
    fit: "Introduce the event through interest-based discovery",
    lead: "Meet our community",
  },
  RETARGETING: {
    name: "Retargeting",
    share: 15,
    cprCents: 1000,
    headline: 40,
    description: 125,
    fit: "Reconnect with program visitors. Requires an existing audience",
    lead: "Continue your research",
  },
};

export type Allocation = {
  selected: boolean;
  budgetCents: number;
  cprCents: number;
};

export function recommendChannels(brief: Brief) {
  const isUndergradOrOpenDay = /undergrad|open day/i.test(
    [brief.eventType, brief.program, brief.audience].join(" "),
  );
  const order: Channel[] = isUndergradOrOpenDay
    ? ["META", ...channelIds.filter((channel) => channel !== "META")]
    : [...channelIds];
  const options = order.map((channel, rank) => {
    const config = channels[channel];

    return {
      channel,
      rank,
      selected: true,
      cprCents: config.cprCents,
      budgetCents: Math.floor((brief.paidBudgetCents * config.share) / 100),
      audience: brief.audience,
      reason:
        config.fit +
        ". Target " +
        brief.audience +
        " for the " +
        brief.program +
        " " +
        brief.eventType +
        ".",
    };
  });
  options[0].budgetCents +=
    brief.paidBudgetCents - calculateTotals(options).spend;

  return options;
}

export function calculateTotals(options: Allocation[]) {
  let spend = 0;
  let registrations = 0;
  for (const option of options.filter((item) => item.selected)) {
    spend += option.budgetCents;
    registrations += Math.floor(option.budgetCents / option.cprCents);
  }

  return { spend, registrations };
}

export function planProblem(options: Allocation[], limit: number) {
  const selected = options.filter((option) => option.selected);
  if (!selected.length) {
    return "Select at least one channel.";
  }
  if (
    selected.some(
      (option) =>
        !Number.isInteger(option.budgetCents) || option.budgetCents <= 0,
    )
  ) {
    return "Enter positive budgets for selected channels.";
  }
  if (calculateTotals(selected).spend > limit) {
    return "Reduce spend to fit the paid budget.";
  }

  return "";
}
