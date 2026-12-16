export type Week = { id: string; date: string; spend: number; results: number };
export type Ad = {
  id: string;
  name: string;
  channel: string;
  placement: string;
  cap: number;
  audience: string;
  history: Week[];
};
export type Campaign = {
  id: string;
  client: string;
  name: string;
  event: string;
  guard: string;
  budget: number;
  limit: number;
  as_of: string;
  ads: Ad[];
};
export type Row = Omit<Ad, "history"> & {
  rate: number | null;
  cpa: number | null;
  observed: number | null;
  range: [number, number] | null;
  reason: string;
  amount: number;
  expected: number;
  sources: string[];
  review: string;
  clicks: number;
  impressions: number;
  spend: number;
  results: number;
};
export type Plan = {
  campaign: string;
  budget: number;
  limit: number;
  remaining: number;
  expected: number;
  cpa: number | null;
  rows: Row[];
  model: string;
  mae: number;
  coverage: number;
  test_count: number;
};
export type Insight = {
  focus: string;
  risk: string;
  test: string;
  rationale: string;
  source: string;
};

export async function api<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(
    "/api/" + path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {},
  );
  if (!res.ok) throw Error("Request failed");
  return res.json();
}
export function csv(c: Campaign, p: Plan) {
  const data = [
    [
      "Fictional demo",
      "As of",
      "Budget USD",
      "Unallocated USD",
      c.guard + " limit (%)",
      "Ad",
      "Channel",
      "Placement",
      "Assigned USD",
      "Forecast cost per result USD",
      "Expected " + c.event,
      "Observed cost USD",
      c.guard + " (%)",
      "Reason",
      "Review ID",
      "History IDs",
    ],
    ...p.rows.map((r) => [
      c.client,
      c.as_of,
      p.budget / 100,
      p.remaining / 100,
      p.limit,
      r.name,
      r.channel,
      r.placement,
      r.amount / 100,
      r.cpa,
      r.expected,
      r.observed,
      r.rate ?? "Pending",
      r.reason,
      r.review,
      r.sources.join(" "),
    ]),
  ];
  const url = URL.createObjectURL(
    new Blob(
      [
        data
          .map((line) =>
            line
              .map((x) => '"' + String(x ?? "").replaceAll('"', '""') + '"')
              .join(","),
          )
          .join("\r\n"),
      ],
      { type: "text/csv;charset=utf-8" },
    ),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = c.id + "-plan.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
