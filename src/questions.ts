import type { Campaign, Plan, Row, Insight } from "./api";

const usd = (dollars: number) =>
  dollars.toLocaleString("en-US", { style: "currency", currency: "USD" });
const name = (r: Row) => r.name + " (" + r.channel + " · " + r.placement + ")";
const explain = (r: Row) =>
  name(r) +
  " receives " +
  usd(r.amount / 100) +
  ". " +
  r.reason +
  ". " +
  (r.cpa !== null ? "Estimated cost per result is " + usd(r.cpa) + ". " : "") +
  (r.rate === null
    ? "Review pending."
    : "Quality rate is " + Number(r.rate.toFixed(3)) + "%.");
export function summary(c: Campaign, p: Plan) {
  return (
    usd((p.budget - p.remaining) / 100) +
    " of " +
    usd(p.budget / 100) +
    " allocated, with " +
    usd(p.remaining / 100) +
    " left. Expected " +
    c.event.toLowerCase() +
    ": " +
    Number(p.expected.toFixed(1)).toLocaleString("en-US") +
    "."
  );
}

export type Answer = {
  text: string;
  rows?: Row[];
  scenario?: { budget: number; limit: number };
};

export function answer(
  question: string,
  c: Campaign,
  p: Plan,
  brief?: Insight,
  previous?: string,
): Answer {
  const q = question.toLowerCase().trim();
  const funded = p.rows
    .filter((r) => r.amount > 0)
    .sort((a, b) => a.cpa! - b.cpa!);
  const held = p.rows.filter((r) => !r.amount);
  const words = (s: string) =>
    " " +
    s
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .trim() +
    " ";
  const normalized = words(q);
  const match = p.rows.filter((r) =>
    [r.name, r.channel].some(
      (s) => words(s).trim() && normalized.includes(words(s)),
    ),
  );
  const follow =
    previous && /\b(it|that ad|this ad|its)\b/.test(q)
      ? p.rows.filter((r) => r.id === previous)
      : [];
  const specific = match.length ? match : follow;
  if (/[$%]/.test(q) || /\b(what if|change|set|increase|reduce)\b/.test(q)) {
    const next = q.match(
      /^(?:what if (?:the )?(?:budget (?:is |was )?|i spend |we spend |limit (?:is |was )?)?|(?:try|preview|set|budget|limit) )?\s*(?:budget |limit )?(\$(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?)?(?:\s*(?:and |at |with )?(?:a )?)?(\d+(?:\.\d{1,2})?%)?(?: (?:limit|budget))?\??$/,
    );
    if (next && (next[1] || next[2])) {
      const budget = next[1]
        ? Math.round(Number(next[1].replace(/[$,]/g, "")) * 100)
        : p.budget;
      const limit = next[2] ? Number(next[2].slice(0, -1)) : p.limit;
      if (budget <= 100000000 && limit <= 100)
        return { text: "", scenario: { budget, limit } };
    }
    return {
      text: "Try “$2,500 at 6%”, “$5,000” or “7%”. Use an absolute budget up to $1,000,000 and a maximum quality rate of 0–100%.",
    };
  }
  if (/\b(test|experiment|creative)\b/.test(q)) {
    if (brief && p.budget === c.budget * 100 && p.limit === c.limit) {
      const focus = p.rows.find((r) => r.id === brief.focus);
      if (focus)
        return {
          text:
            (brief.source === "rules"
              ? "Planner suggestion"
              : "Prepared Gemini suggestion") +
            " for " +
            name(focus) +
            ". " +
            brief.test +
            " Keep the audience, offer and placement fixed.",
          rows: [focus],
        };
    }
    return {
      text: funded.length
        ? "Try a new headline for " +
          name(funded[0]) +
          ". Hold the audience, offer and placement fixed. Look for lower cost per result with " +
          c.guard.toLowerCase() +
          " at or below " +
          p.limit +
          "%."
        : "Resolve the funding constraints before planning a test.",
    };
  }
  if (specific.length)
    return { text: specific.map(explain).join("\n"), rows: specific };
  if (
    /\b(held|hold|excluded|skipped|unfunded|why|unallocated|left|remaining)\b/.test(
      q,
    )
  ) {
    const rows = p.remaining ? [...held, ...funded] : held;
    return {
      text:
        summary(c, p) +
        "\n" +
        (rows.length
          ? rows.map(explain).join("\n")
          : "Every placement is funded."),
      rows,
    };
  }
  if (/\b(best|cheapest|lowest|top|efficient|winner)\b/.test(q)) {
    return funded.length
      ? {
          text: "Lowest estimated cost among funded ads. " + explain(funded[0]),
          rows: [funded[0]],
        }
      : { text: "No ad is funded at the current budget and quality limit." };
  }
  if (/\b(quality|limit|rate|threshold)\b/.test(q))
    return {
      text:
        c.guard +
        " must be at or below " +
        p.limit +
        "%. Missing reviews prevent funding.",
    };
  if (
    /\b(plan|budget|cost|forecast|results|spend|allocation|summary|compare)\b/.test(
      q,
    )
  )
    return {
      text: summary(c, p) + "\n" + funded.map(explain).join("\n"),
      rows: funded,
    };
  return {
    text: "I can explain funding, compare named ads, suggest a test or preview a budget. Try “Why was money held back?” or name a channel.",
  };
}
