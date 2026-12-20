import test from "node:test";
import { answer } from "../src/questions.ts";

test("chat previews preserve the current plan and enforce the planner bounds", () => {
  const c = campaign();
  const plan = localPlan(c, 200000, 8);
  assert.deepEqual(answer("What if $2,500 at 5%?", c, plan).scenario, {
    budget: 250000,
    limit: 5,
  });
  assert.deepEqual(answer("0%", c, plan).scenario, {
    budget: 200000,
    limit: 0,
  });
  assert.equal(answer("$1,000,001", c, plan).scenario, undefined);
  assert.equal(answer("101%", c, plan).scenario, undefined);
  assert.equal(plan.budget, 200000);
});
test("answers use the current rows, including follow-ups and held ads", () => {
  const c = campaign();
  const plan = localPlan(c, 200000, 5);
  const best = answer("Which ad is best?", c, plan);
  assert.match(best.text, /Canvas tote/);
  assert.match(
    answer("Why it?", c, plan, undefined, best.rows[0].id).text,
    /Canvas tote/,
  );
  assert.match(answer("Why Google?", c, plan).text, /exceeds 5%/);
  assert.match(answer("Why hold funds?", c, plan).text, /800.00 left/);
});
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseHistory, localPlan, backtest } from "../src/importer.ts";

const pilot = (delayWeeks = 0) => ({
  ads: parseHistory(readFileSync("src/pilot.csv", "utf8"), "2026-06-21"),
  delayWeeks,
});
test("rolling costs use only the four available earlier weeks", () => {
  const c = pilot();
  const result = backtest(c);
  assert.equal(result.count, 8);
  const first = result.checks[0];
  assert.equal(first.predicted, 10);
  assert.equal(first.actual, 12);
  assert.equal(first.error, -2);
  c.ads[0].history[4].cents = 50000;
  assert.equal(backtest(c).checks[0].predicted, 10);
  const delayed = backtest({ ...c, delayWeeks: 1 });
  assert.equal(delayed.count, 6);
  assert.equal(delayed.checks[0].date, "2026-06-07");
  assert.equal(delayed.checks[0].predicted, 10);
});
test("missing cost labels are excluded and insufficient data gives no score", () => {
  const c = pilot(3);
  c.ads[0].history[7].results = 0;
  const scores = backtest(c);
  assert.equal(scores.count, 1);
  assert.equal(scores.mae, 1);
  assert.equal(scores.bias, 1);
  assert.equal(backtest(pilot(4)).mae, null);
});
import { reportText } from "../src/api.ts";

const template = readFileSync("public/yieldline-template.csv", "utf8")
  .trim()
  .replaceAll("\r", "");
const [header, ...rows] = template.split("\n");
const parse = (csv) => parseHistory(csv, "2026-06-01");
const campaign = (csv = template) => ({
  id: "import",
  client: "May",
  guard: "Return rate",
  event: "orders",
  ads: parse(csv),
  local: true,
});

test("accepts a BOM, quoted commas, out-of-order records and CRLF", () => {
  const csv =
    "\uFEFF" +
    [header, ...[...rows].reverse()]
      .join("\r\n")
      .replaceAll("Canvas tote", '"Canvas, tote"');
  const { ads } = campaign(csv);
  assert.equal(ads[1].name, "Canvas, tote");
  assert.equal(ads[1].history[0].date, "2026-05-03");
});
test("reports bad columns, dates, counts, prices and mixed caps", () => {
  for (const [a, b, reason] of [
    ["reviewed", "wrong", /Missing columns/],
    ["2026-05-03", "2026-02-30", /Record 2: week_end/],
    ["2026-05-03", "2027-01-03", /Record 2: week_end/],
    ["225.00", "-1", /Record 2: spend/],
    ["225.00", "1.234", /Record 2: spend/],
    ["25,25,1", "25,25,26", /Adverse/],
    ["10000,350", "100,350", /Clicks/],
    ["1200", "1500", /same forward/],
  ]) {
    assert.throws(() => parse(template.replace(a, b)), reason);
  }
});
test("rejects duplicates, rows outside the weekly calendar and insufficient history", () => {
  assert.throws(() => parse(template + "\n" + rows[0]), /Duplicate/);
  assert.throws(
    () => parse(template.replace("2026-05-03", "2026-05-01")),
    /consecutive/,
  );
  assert.throws(
    () => parse([header, ...rows.slice(1)].join("\n")),
    /consecutive/,
  );
  assert.throws(
    () => parse([header, ...rows.slice(0, -1)].join("\n")),
    /same weeks/,
  );
});
test("allocates in cents and enforces weighted quality limits", () => {
  const c = campaign();
  const plan = localPlan(c, 200001, 7.5);
  assert.equal(plan.rows[1].rate, 7.5);
  assert.deepEqual(
    plan.rows.map((r) => [r.cpa, r.amount]),
    [
      [10, 120000],
      [12, 80001],
    ],
  );
  assert.equal(localPlan(c, 200001, 7.49).remaining, 80001);
  assert.equal(localPlan(c, 200001, 4.99).remaining, 200001);
  assert.equal(localPlan(c, 300001, 100).remaining, 30001);
  assert.equal(localPlan(c, 0, 100).expected, 0);
});
test("uses only recent four weeks, leaves missing reviews pending and holds zero-result ads", () => {
  const text = [
    header,
    rows[0].replace("05-03", "04-26").replace("225.00", "999.00"),
    ...rows.slice(0, 4),
  ].join("\n");
  const c = campaign(text);
  assert.equal(localPlan(c, 10, 100).rows[0].cpa, 10);
  c.ads[0].history[4].reviewed = 0;
  assert.equal(localPlan(c, 10, 100).remaining, 10);
  assert.equal(localPlan(c, 10, 100).rows[0].rate, null);
  for (const w of c.ads[0].history) {
    w.results = 0;
    w.reviewed = 10;
  }
  assert.equal(localPlan(c, 10, 100).cpa, null);
  assert.equal(localPlan(c, 10, 100).remaining, 10);
});
test("CSV output distinguishes the imported source and escapes spreadsheet formulas", () => {
  const c = campaign(template.replaceAll("Canvas tote", "=10+20"));
  c.client = "@Name";
  const csv = reportText(c, localPlan(c, 1000, 8));
  assert.ok(csv.includes('"Imported campaign"'));
  assert.ok(csv.includes('"' + "'=10+20" + '"'));
  assert.ok(csv.includes('"' + "'@Name" + '"'));
});
