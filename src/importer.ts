import Papa from "papaparse";
import type { Ad, Campaign, Plan, Row, Week } from "./api";

const fields = [
  "week_end",
  "ad",
  "channel",
  "placement",
  "audience",
  "spend_usd",
  "impressions",
  "clicks",
  "confirmed_results",
  "reviewed",
  "adverse",
  "cap_usd",
] as const;
const maxRows = 5000;
const day = 86400000;
export const maxBytes = 1024 * 1024;

type Period = Week & {
  cents: number;
  impressions: number;
  clicks: number;
  reviewed: number;
  adverse: number;
};
type Placement = Omit<Ad, "history"> & { history: Period[] };
export type LocalCampaign = Omit<Campaign, "ads"> & {
  ads: Placement[];
  local: true;
  delayWeeks: number;
  example: boolean;
};
export function isLocal(c: Campaign): c is LocalCampaign {
  return "local" in c && c.local === true;
}

export function parseHistory(text: string, today: string): Placement[] {
  const { data, errors } = Papa.parse<string[]>(text.replace(/^\uFEFF/, ""), {
    delimiter: ",",
    skipEmptyLines: "greedy",
    preview: maxRows + 2,
  });
  if (errors.length)
    throw Error(
      "Check CSV quoting near record " + ((errors[0].row ?? 0) + 1) + ".",
    );
  const header = data.shift()?.map((k) => k.trim().toLowerCase()) ?? [];
  const missing = fields.filter((k) => !header.includes(k));
  if (missing.length)
    throw Error(
      "Missing columns: " + missing.join(", ") + ". Use the template.",
    );
  if (header.length !== fields.length)
    throw Error(
      "Remove extra or duplicate columns. Use only the template headings.",
    );
  if (!data.length || data.length > maxRows)
    throw Error("Include 1 to 5,000 weekly records.");
  const groups = new Map<string, Placement>();
  const seen = new Set<string>();
  for (const [index, row] of data.entries()) {
    const fail = (reason: string): never => {
      throw Error("Record " + (index + 2) + ": " + reason);
    };
    if (row.length !== fields.length)
      fail("Column count does not match the header.");
    const value = (key: (typeof fields)[number]) =>
      row[header.indexOf(key)].trim();
    const label = (key: (typeof fields)[number]) => {
      const s = value(key);
      if (!s || s.length > 80 || /[\u0000-\u001f\ufffd]/.test(s))
        fail(key + " needs 1–80 characters of text.");
      return s;
    };
    const count = (key: (typeof fields)[number]) => {
      const s = value(key);
      if (!/^\d+$/.test(s) || Number(s) > 1e9)
        fail(key + " must be a whole count from 0 to 1 billion.");
      return Number(s);
    };
    const cents = (key: "spend_usd" | "cap_usd") => {
      const s = value(key);
      if (!/^\d+(\.\d{1,2})?$/.test(s) || Number(s) > 1e6)
        fail(key + " must be 0 to 1,000,000 USD with up to two decimals.");
      return Math.round(Number(s) * 100);
    };
    const date = value("week_end");
    const time = Date.parse(date + "T00:00:00Z");
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !Number.isFinite(time) ||
      new Date(time).toISOString().slice(0, 10) !== date ||
      date > today
    )
      fail("week_end must be a valid completed date in YYYY-MM-DD format.");
    const name = label("ad"),
      channel = label("channel"),
      placement = label("placement"),
      audience = label("audience");
    const key = JSON.stringify([
      name,
      channel,
      placement,
      audience,
    ]).toLowerCase();
    const cap = cents("cap_usd") / 100;
    if (!groups.has(key))
      groups.set(key, {
        id: "ad-" + (groups.size + 1),
        channel,
        name,
        placement,
        audience,
        cap,
        history: [],
      });
    if (groups.size > 50) fail("This pilot supports up to 50 placements.");
    const ad = groups.get(key)!;
    if (ad.cap !== cap)
      fail("Use the same forward spending cap every week for each placement.");
    if (seen.has(key + date)) fail("Duplicate week for this placement.");
    seen.add(key + date);
    const impressions = count("impressions"),
      clicks = count("clicks"),
      results = count("confirmed_results");
    if (clicks > impressions) fail("Clicks cannot exceed impressions.");
    const reviewed = count("reviewed"),
      adverse = count("adverse");
    if (adverse > reviewed)
      fail("Adverse events cannot exceed reviewed cases.");
    const spend = cents("spend_usd");
    ad.history.push({
      id: "record-" + (index + 2),
      date,
      spend: spend / 100,
      cents: spend,
      results,
      impressions,
      clicks,
      reviewed,
      adverse,
    });
  }
  const ads = Array.from(groups.values());
  for (const ad of ads) ad.history.sort((a, b) => a.date.localeCompare(b.date));
  const weeks = ads[0].history;
  if (
    weeks.length < 4 ||
    weeks.some(
      (r, i) =>
        i > 0 && Date.parse(r.date) - Date.parse(weeks[i - 1].date) !== 7 * day,
    )
  )
    throw Error(
      "Include at least four consecutive weeks ending seven days apart.",
    );
  for (const ad of ads) {
    if (
      ad.history.length !== weeks.length ||
      ad.history.some((r, i) => r.date !== weeks[i].date)
    )
      throw Error(
        ad.name + " must cover the same weeks as " + ads[0].name + ".",
      );
  }
  return ads;
}

function unitCost(periods: Period[]) {
  const results = periods.reduce((n, w) => n + w.results, 0);
  const cents = periods.reduce((n, w) => n + w.cents, 0);
  return results > 0 && cents > 0 ? cents / results / 100 : null;
}

// Each forecast is made before the target week starts. Hold back any
// preceding weeks whose outcomes would still be settling at that point.
export function backtest(c: LocalCampaign) {
  const start = 4 + c.delayWeeks;
  const checks = c.ads.flatMap((ad) =>
    ad.history.slice(start).map((week, i) => {
      const prior = ad.history.slice(i, i + 4);
      const predicted = unitCost(prior);
      const actual = unitCost([week]);
      const error =
        predicted !== null && actual !== null ? predicted - actual : null;
      return {
        id: ad.id,
        name: ad.name,
        channel: ad.channel,
        placement: ad.placement,
        audience: ad.audience,
        from: prior[0].date,
        through: prior[3].date,
        date: week.date,
        predicted,
        actual,
        error,
      };
    }),
  );
  const errors = checks.flatMap((r) => (r.error === null ? [] : [r.error]));
  const mae = errors.length
    ? errors.reduce((n, v) => n + Math.abs(v), 0) / errors.length
    : null;
  const bias = errors.length
    ? errors.reduce((n, v) => n + v, 0) / errors.length
    : null;
  return { checks, mae, bias, count: errors.length, minimum: start + 1 };
}

export function localPlan(
  c: LocalCampaign,
  budget: number,
  limit: number,
): Plan {
  const rows: Row[] = c.ads.map(({ history, ...ad }) => {
    const recent = history.slice(-4);
    const sum = (
      key:
        "cents" | "impressions" | "clicks" | "results" | "reviewed" | "adverse",
      periods = history,
    ) => periods.reduce((n, r) => n + r[key], 0);
    const results = sum("results"),
      spend = sum("cents") / 100;
    const reviewed = sum("reviewed", recent),
      adverse = sum("adverse", recent);
    const rate = recent.every((w) => w.reviewed > 0)
      ? (100 * adverse) / reviewed
      : null;
    const cpa = unitCost(recent);
    let reason = "";
    if (!ad.cap) reason = "Placement closed by its spending cap";
    else if (rate === null)
      reason = "Quality review missing in the last four weeks";
    else if (adverse * 10000 > reviewed * Math.round(limit * 100))
      reason = c.guard + " exceeds " + limit + "%";
    else if (cpa === null)
      reason = "No measurable cost per confirmed result in the last four weeks";
    return {
      ...ad,
      results,
      spend,
      impressions: sum("impressions"),
      clicks: sum("clicks"),
      rate,
      cpa,
      reason,
      observed: results ? spend / results : null,
      range: null,
      amount: 0,
      expected: 0,
      sources: history.map((w) => w.id),
      review: recent.map((w) => w.id).join(", "),
    };
  });
  let remaining = budget,
    expected = 0;
  for (const r of [...rows].sort(
    (a, b) => (a.cpa ?? Infinity) - (b.cpa ?? Infinity),
  )) {
    if (r.reason || !r.cpa) continue;
    const cap = Math.round(r.cap * 100);
    r.amount = Math.min(remaining, cap);
    remaining -= r.amount;
    r.expected = r.amount / 100 / r.cpa;
    expected += r.expected;
    r.reason = !r.amount
      ? "Budget exhausted"
      : r.amount === cap
        ? "Placement cap reached"
        : "Remaining budget assigned";
  }
  return {
    campaign: c.id,
    budget,
    limit,
    rows,
    remaining,
    expected,
    cpa: expected ? (budget - remaining) / 100 / expected : null,
    model: "import",
    mae: null,
    coverage: null,
    test_count: 0,
  };
}
