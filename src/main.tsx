import { lazy, Suspense } from "react";
import { date, money, num } from "./format";
import { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { motion, MotionConfig } from "framer-motion";
import {
  ArrowUpRight,
  ArrowRight,
  ArrowDown,
  ChevronDown,
  SlidersHorizontal,
  Download,
  Upload,
  Trash2,
  RotateCcw,
  Printer,
  Menu,
  X,
  Info,
  Sparkles,
  ChartNoAxesCombined,
  Wallet,
  Target,
  Coins,
  ChevronRight,
  ArrowLeftRight,
} from "lucide-react";
import * as Tabs from "@radix-ui/react-tabs";
import { Ribbon } from "./Ribbon";
import {
  api,
  csv,
  type Plan,
  type Row,
  type Campaign,
  type Insight,
} from "./api";
import "@fontsource-variable/inter";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "./style.css";
import "./import.css";
import { ImportDialog } from "./ImportDialog";
import { Validation } from "./Validation";
import { Assistant } from "./Assistant";
import { isLocal, localPlan } from "./importer";

const Trend = lazy(() => import("./Trend"));
const pct = (n: number | null) =>
  n === null ? "Pending" : Number(n.toFixed(3)) + "%";
const views = [
  "Overview",
  "Budget planner",
  "Forecasts",
  "Compare",
  "Insights",
  "Assistant",
];
const colors = ["#6757d8", "#fe7942", "#ac62ce", "#1c9790", "#555c72"];
function Logo() {
  return (
    <a
      href="#"
      onClick={(e) => {
        e.preventDefault();
        window.scrollTo({ top: 0, behavior: "smooth" });
      }}
      className="logo"
      aria-label="Yieldline home"
    >
      <svg
        width="35"
        height="29"
        viewBox="0 0 35 29"
        fill="currentColor"
        aria-hidden="true"
      >
        <path d="M0 26 6 12h6L6 26zm9 0L18 5h6l-9 21zm9 0L29 1h6L24 26z" />
      </svg>
      Yieldline
    </a>
  );
}

function Hero({ go }: { go: (index: number) => void }) {
  return (
    <section className="hero">
      <Ribbon />
      <div className="wrap relative">
        <motion.div
          className="copy"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
        >
          <div className="eyebrow">
            <span className="line" />
            Campaign intelligence
          </div>
          <h1>
            Make every ad
            <br />
            dollar count.
          </h1>
          <p>
            Forecast results, compare ads, and see where your next dollar can go
            further.
          </p>
          <div className="buttons">
            <button className="btn mint" onClick={() => go(1)}>
              Plan budget <ArrowUpRight />
            </button>
            <button className="btn ghost" onClick={() => go(0)}>
              Explore demo <ArrowDown />
            </button>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

function Controls({
  c,
  p,
  onApply,
  busy,
}: {
  c: Campaign;
  p: Plan;
  onApply: (budget: number, limit: number) => void;
  busy: boolean;
}) {
  const [budget, setBudget] = useState(String(p.budget / 100));
  const [limit, setLimit] = useState(String(p.limit));
  const changed =
    Math.round(Number(budget) * 100) !== p.budget || Number(limit) !== p.limit;
  return (
    <form
      className="panel controls"
      onSubmit={(e) => {
        e.preventDefault();
        onApply(Math.round(Number(budget) * 100), Number(limit));
      }}
    >
      <label>
        Available budget (USD)
        <div className="field">
          <span>$</span>
          <input
            type="number"
            required
            max={1000000}
            min={0}
            step=".01"
            value={budget}
            onChange={(e) => setBudget(e.target.value)}
          />
        </div>
      </label>
      <label>
        Max {c.guard.toLowerCase()}
        <div className="field">
          <input
            type="number"
            required
            min={0}
            max={100}
            step=".01"
            value={limit}
            onChange={(e) => setLimit(e.target.value)}
          />
          <span>%</span>
        </div>
      </label>
      <button disabled={busy} className="btn black">
        {busy ? "Calculating…" : changed ? "Update plan" : "Recalculate"}
        <ArrowRight />
      </button>
      <button
        className="btn outline"
        type="button"
        disabled={busy}
        onClick={() => {
          setBudget(String(c.budget));
          setLimit(String(c.limit));
          onApply(Math.round(c.budget * 100), c.limit);
        }}
      >
        <RotateCcw />
        Reset
      </button>
    </form>
  );
}

function Metrics({ p, c }: { p: Plan; c: Campaign }) {
  const items = [
    {
      label: "Total budget",
      value: money(p.budget / 100),
      icon: Wallet,
      sub: money(p.remaining / 100) + " unallocated",
    },
    {
      label: "Recommended spend",
      value: money((p.budget - p.remaining) / 100),
      icon: Coins,
      sub:
        p.rows.filter((r) => r.amount > 0).length +
        " of " +
        p.rows.length +
        " ads funded",
    },
    {
      label: "Expected results",
      value: num(p.expected),
      icon: Target,
      sub: c.event,
    },
    {
      label: "Forecast cost / result",
      value: money(p.cpa, true),
      icon: ChartNoAxesCombined,
      sub: "Blended across funded ads",
    },
  ];
  return (
    <div aria-live="polite" className="metrics">
      {items.map(({ label, value, icon: Icon, sub }) => (
        <div key={label} className="metric">
          <div>
            <Icon size={18} />
            {label}
          </div>
          <strong>{value}</strong>
          <small>{sub}</small>
        </div>
      ))}
    </div>
  );
}

function Split({ p }: { p: Plan }) {
  const channels = new Map<string, number>();
  for (const r of p.rows)
    channels.set(r.channel, (channels.get(r.channel) ?? 0) + r.amount);
  const entries = [
    ...Array.from(channels, ([name, value], i) => ({
      name,
      value,
      color: colors[i % colors.length],
    })),
    { name: "Unallocated", value: p.remaining, color: "#dedfe6" },
  ].filter((r) => r.value);
  return (
    <section className="panel">
      <h3>Budget allocation</h3>
      <small>Recommended spend by channel</small>
      <div className="split">
        {entries.map((r, i) => (
          <div
            key={i}
            style={{
              width: (r.value / p.budget) * 100 + "%",
              background: r.color,
            }}
          />
        ))}
      </div>
      {entries.length ? (
        entries.map((r, i) => (
          <div key={i} className="legend">
            <i style={{ background: r.color }} />
            {r.name}
            <b>{money(r.value / 100)}</b>
            <span>{((r.value / p.budget) * 100).toFixed(1)}%</span>
          </div>
        ))
      ) : (
        <p>Set a budget to allocate spend.</p>
      )}
    </section>
  );
}

function Table({
  c,
  p,
  inspect,
}: {
  c: Campaign;
  p: Plan;
  inspect: (r: Row) => void;
}) {
  return (
    <section className="panel tablePanel">
      <div className="row">
        <h3>Ad recommendations</h3>
        <small>
          {c.guard} ≤ {p.limit}%{isLocal(c) ? " · Latest four weeks" : ""}
        </small>
      </div>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {[
                "Ad & placement",
                "Observed cost",
                "Forecast cost",
                c.guard,
                "Budget",
                "Results",
                "Decision",
              ].map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {p.rows.map((r) => (
              <tr key={r.id} onClick={() => inspect(r)}>
                <td>
                  <button
                    className="name"
                    onClick={(e) => {
                      e.stopPropagation();
                      inspect(r);
                    }}
                  >
                    {r.name}
                    <ChevronRight size={14} />
                  </button>
                  <small>
                    {r.channel} · {r.placement}
                    {isLocal(c) ? " · " + r.audience : ""}
                  </small>
                </td>
                <td>{money(r.observed, true)}</td>
                <td>{money(r.cpa, true)}</td>
                <td>{pct(r.rate)}</td>
                <td>{money(r.amount / 100)}</td>
                <td>{num(r.expected)}</td>
                <td>
                  <span className={"status " + (r.amount ? "fund" : "")}>
                    {r.amount ? "Fund" : r.rate === null ? "Review" : "Hold"}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <small className="hint">
        Select an ad to review evidence and spending limits. Costs are per
        result.
      </small>
    </section>
  );
}
function Forecast({ p }: { p: Plan }) {
  const local = p.model === "import";
  return (
    <section className="panel">
      <h3>Forecast cost per result</h3>
      {local ? (
        <p>
          Estimated from total spend divided by confirmed results over the
          latest four weeks. These are historical estimates without a validated
          prediction range.
        </p>
      ) : (
        <p>
          Each range uses past prediction errors on fictional campaigns. It
          describes uncertainty under similar conditions.
        </p>
      )}
      {p.rows.map((r) => (
        <div className="forecast" key={r.id}>
          <b>
            {r.name}
            {local && (
              <small>
                {r.channel} · {r.placement} · {r.audience}
              </small>
            )}
          </b>
          <span>{money(r.cpa, true)}</span>
          <small>
            {r.range
              ? r.range.map((n) => money(n, true)).join(" – ")
              : r.cpa !== null
                ? "4-week rate"
                : "Insufficient data"}
          </small>
          <span>{r.expected ? num(r.expected) + " results" : "No spend"}</span>
        </div>
      ))}
      {!local && (
        <p className="note">
          {p.model === "ridge" ? "Ridge regression" : "Recent historical rate"}{" "}
          · {p.test_count} held-out demo observations · Mean absolute error{" "}
          {money(p.mae, true)} · {p.coverage}% of observed costs fell inside the
          estimated ranges. Estimates assume similar performance as spending
          changes.
        </p>
      )}
    </section>
  );
}

function Compare({ p, c }: { p: Plan; c: Campaign }) {
  const [pair, setPair] = useState(p.rows.slice(0, 2).map((r) => r.id));
  const rows = pair.map((k) => p.rows.find((r) => r.id === k)!);
  const fields: [string, (r: Row) => string][] = [
    ["Channel", (r) => r.channel],
    ["Audience", (r) => r.audience],
    ["Impressions", (r) => num(r.impressions)],
    ["Clicks", (r) => num(r.clicks)],
    ["Historical spend", (r) => money(r.spend)],
    ["Confirmed results", (r) => num(r.results)],
    [
      "Cost per click",
      (r) => money(r.clicks ? r.spend / r.clicks : null, true),
    ],
    [
      "Cost per 1,000 views",
      (r) =>
        money(r.impressions ? (r.spend / r.impressions) * 1000 : null, true),
    ],
    [
      "Click-to-result rate",
      (r) => (r.clicks ? ((r.results / r.clicks) * 100).toFixed(2) + "%" : "—"),
    ],
    [c.guard, (r) => pct(r.rate)],
    ["Forecast cost", (r) => money(r.cpa, true)],
    ["Recommendation", (r) => r.reason],
  ];
  if (rows.length < 2)
    return (
      <section className="panel">
        <h3>Compare ads</h3>
        <p>Import at least two placements to compare performance.</p>
      </section>
    );
  return (
    <section className="panel">
      <h3>Compare ads</h3>
      <p>
        Differences reflect the whole ad and its audience. These placements were
        not randomized.
      </p>
      <div className="scroll">
        <table className="compare">
          <thead>
            <tr>
              <th>Metric</th>
              {pair.map((k, i) => (
                <th key={i}>
                  <div className="picker">
                    <select
                      aria-label={"Ad " + (i + 1)}
                      value={k}
                      onChange={(e) =>
                        setPair(
                          pair.map((id, j) => (i === j ? e.target.value : id)),
                        )
                      }
                    >
                      {p.rows.map((r) => (
                        <option
                          key={r.id}
                          value={r.id}
                          disabled={pair[1 - i] === r.id}
                        >
                          {r.name} · {r.channel} / {r.placement} · {r.audience}
                        </option>
                      ))}
                    </select>
                    <ChevronDown />
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {fields.map(([title, format]) => (
              <tr key={title}>
                <td>{title}</td>
                {rows.map((r) => (
                  <td key={r.id}>{format(r)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Insights({ p, c, brief }: { p: Plan; c: Campaign; brief?: Insight }) {
  const preset = brief && c.limit === p.limit && c.budget * 100 === p.budget;
  const focus = p.rows.find((r) => r.id === brief?.focus)!;
  const risk = p.rows.find((r) => r.id === brief?.risk)!;
  return (
    <section className="panel insights">
      <div className="eyebrow">
        <Sparkles size={16} />
        {preset && brief.source !== "rules"
          ? "Prepared with Gemini 3.5 Flash-Lite"
          : "Planner analysis"}
      </div>
      <h3>
        {p.remaining
          ? money(p.remaining / 100) + " remains unallocated"
          : p.budget
            ? "Budget fully assigned"
            : "No budget assigned"}
      </h3>
      {preset ? (
        <>
          <p>
            <b>{focus.name} · </b>
            {brief.rationale}
          </p>
          <p>
            <b>Watch {risk.name} · </b>
            {risk.reason}.
          </p>
          <p>
            <b>Next experiment · </b>
            {brief.test} Hold the placement, offer and audience fixed. Compare
            cost per result and keep {c.guard.toLowerCase()} at or below{" "}
            {p.limit}% before expanding.
          </p>
          <small>
            Default scenario · Reviews {focus.review}, {risk.review}
          </small>
        </>
      ) : (
        <>
          <p>
            Custom scenario. Ads with confirmed reviews at or below {p.limit}%
            are ranked by projected cost per result.
          </p>
          {p.rows.map((r) => (
            <p key={r.id}>
              <b>
                {r.name}
                {isLocal(c)
                  ? " / " + r.channel + " · " + r.placement + " · " + r.audience
                  : ""}{" "}
                · {money(r.amount / 100)} ·{" "}
              </b>
              {r.reason}.
            </p>
          ))}
        </>
      )}
    </section>
  );
}
function Modal({
  close,
  children,
}: {
  close: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      onClose={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="dialog">
        <button className="icon close" aria-label="Close" onClick={close}>
          <X />
        </button>
        {children}
      </div>
    </dialog>
  );
}

type Bundle = {
  c: Campaign;
  p: Plan;
  original: Plan;
  brief?: Insight;
  agency?: string;
  note?: string;
};
function Changes({ data }: { data: Bundle }) {
  const { original, p, c } = data;
  if (original.budget === p.budget && original.limit === p.limit) return null;
  return (
    <div className="proposalChanges">
      <b>Original vs. proposed</b>
      <p>
        Budget {money(original.budget / 100)} → {money(p.budget / 100)} ·{" "}
        {c.guard} limit {original.limit}% → {p.limit}%
      </p>
      <p>
        Planned spend {money((original.budget - original.remaining) / 100)} →{" "}
        {money((p.budget - p.remaining) / 100)} · Estimated results{" "}
        {num(original.expected)} → {num(p.expected)}
      </p>
      <small>
        Both scenarios use the same historical evidence. Changes are estimates,
        not realized gains.
      </small>
    </div>
  );
}
function App() {
  const [list, setList] = useState<Campaign[]>([]);
  const [data, setData] = useState<Bundle>();
  const [view, setView] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [modal, setModal] = useState<
    Row | "report" | "about" | "import" | null
  >(null);
  const previousDemo = useRef<Bundle | null>(null);
  const [menu, setMenu] = useState(false);
  const target = useRef<HTMLElement>(null);
  function go(i: number) {
    setMenu(false);
    setView(i);
    target.current?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  async function load(key: string) {
    setBusy(true);
    setError(false);
    try {
      const [c, brief] = await Promise.all([
        api<Campaign>("campaigns/" + key),
        api<Insight>("insights/" + key),
      ]);
      const p = await api<Plan>("optimize", {
        campaign: key,
        budget: c.budget * 100,
        limit: c.limit,
      });
      setData({ c, p, original: p, brief });
      previousDemo.current = null;
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  async function start() {
    try {
      setList(await api<Campaign[]>("campaigns"));
      await load("forma");
    } catch {
      setError(true);
    }
  }
  useEffect(() => {
    void start();
  }, []);
  async function update(budget: number, limit: number) {
    if (!data) return;
    if (isLocal(data.c)) {
      setError(false);
      setData({ ...data, p: localPlan(data.c, budget, limit) });
      return;
    }
    setBusy(true);
    setError(false);
    try {
      const p = await api<Plan>(view === 2 ? "predict" : "optimize", {
        campaign: data.c.id,
        budget,
        limit,
      });
      setData({ ...data, p });
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  const { p, c, brief } = data || {};
  const links = views.filter((n) => n !== "Forecasts");
  return (
    <>
      <header>
        <div className="wrap nav">
          <Logo />
          <nav className={menu ? "open" : ""}>
            {links.map((n) => (
              <button key={n} onClick={() => go(views.indexOf(n))}>
                {n}
              </button>
            ))}
          </nav>
          <button
            className="navExport"
            disabled={!data}
            onClick={() => setModal("report")}
          >
            Export report <Download size={16} />
          </button>
          <button
            className="hamburger icon"
            aria-label="Toggle menu"
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      <Hero go={go} />
      <main className="wrap" ref={target}>
        {error && (
          <div role="alert">
            Could not load the latest plan.{" "}
            {data ? "Your previous plan is still shown." : ""}{" "}
            <button
              className="btn outline"
              onClick={() => (data ? setError(false) : start())}
            >
              {data ? "Dismiss" : "Retry"}
            </button>
          </div>
        )}
        {data && p && c ? (
          <>
            <div className="heading">
              <div>
                <div className="title">
                  <h2>{view === 0 ? "Campaign overview" : views[view]}</h2>
                  {isLocal(c) ? (
                    <span className="demo localBadge">Local CSV</span>
                  ) : (
                    <button className="demo" onClick={() => setModal("about")}>
                      <span />
                      Demo data
                      <Info size={13} />
                    </button>
                  )}
                </div>
                <small>
                  {isLocal(c) ? c.client : c.name} · {c.event} · As of{" "}
                  {date(c.as_of)}, {c.as_of.slice(0, 4)}
                </small>
              </div>
              <div className="sourceTools">
                <div className="picker client">
                  <select
                    aria-label="Select client"
                    value={c.id}
                    disabled={busy}
                    onChange={(e) => load(e.target.value)}
                  >
                    {isLocal(c) && <option value={c.id}>{c.client}</option>}
                    {list.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.client}
                      </option>
                    ))}
                  </select>
                  <ChevronDown />
                </div>
                {isLocal(c) ? (
                  <button
                    className="btn outline"
                    disabled={busy}
                    onClick={() => {
                      setData(previousDemo.current!);
                      previousDemo.current = null;
                      setView(0);
                      setError(false);
                    }}
                  >
                    <Trash2 />
                    Remove CSV
                  </button>
                ) : (
                  <button
                    className="btn outline"
                    disabled={busy}
                    onClick={() => setModal("import")}
                  >
                    <Upload />
                    Import CSV
                  </button>
                )}
              </div>
            </div>
            <Tabs.Root
              value={String(view)}
              onValueChange={(s) => setView(Number(s))}
            >
              <Tabs.List aria-label="Workspace views">
                {views.map((n, i) => (
                  <Tabs.Trigger value={String(i)} key={n}>
                    {n}
                  </Tabs.Trigger>
                ))}
              </Tabs.List>
              <div className="workspace" key={c.id}>
                {(view === 1 || view === 2) && (
                  <Controls
                    key={c.id + ":" + p.budget + ":" + p.limit}
                    c={c}
                    p={p}
                    onApply={update}
                    busy={busy}
                  />
                )}
                {view < 3 && <Metrics p={p} c={c} />}
                {view === 0 && (
                  <div className="charts">
                    <Suspense
                      fallback={<div className="panel">Loading chart…</div>}
                    >
                      <Trend c={c} />
                    </Suspense>
                    <Split p={p} />
                  </div>
                )}
                {view === 2 && isLocal(c) && <Validation campaign={c} />}
                {view === 2 && <Forecast p={p} />}
                {view === 3 && <Compare p={p} c={c} />}
                {view === 4 && <Insights p={p} c={c} brief={brief} />}
                <div hidden={view !== 5}>
                  <Assistant
                    key={c.id + ":" + p.budget + ":" + p.limit}
                    c={c}
                    p={p}
                    brief={brief}
                    inspect={setModal}
                    apply={(preview) => {
                      if (!busy) {
                        setData({ ...data, p: preview });
                        go(1);
                      }
                    }}
                  />
                </div>
                {view < 2 && <Table p={p} c={c} inspect={setModal} />}
                <div className="actions">
                  {view !== 1 && (
                    <button className="btn black" onClick={() => go(1)}>
                      Adjust budget <SlidersHorizontal />
                    </button>
                  )}
                  <button
                    className="btn outline"
                    onClick={() => go(view === 3 ? 0 : 3)}
                  >
                    {view === 3 ? "Overview" : "Compare ads"}
                    <ArrowLeftRight />
                  </button>
                </div>
              </div>
            </Tabs.Root>
            <article className="printOnly">
              <div className="proposalBrand">
                {data.agency?.trim() || "Yieldline"} · Media budget proposal
              </div>
              <h2>{c.client}</h2>
              <p>
                {isLocal(c) && !c.example
                  ? "Local CSV"
                  : "Fictional demonstration"}{" "}
                · {c.name} · {c.as_of} · {c.event}
              </p>
              {data.note?.trim() && <p className="agencyNote">{data.note}</p>}
              <Changes data={data} />
              <Metrics p={p} c={c} />
              <Table p={p} c={c} inspect={() => {}} />
              <Insights c={c} p={p} brief={brief} />
              <Forecast p={p} />
              {isLocal(c) && <Validation campaign={c} summary />}
            </article>
            {modal && (
              <Modal close={() => setModal(null)}>
                {modal === "import" ? (
                  <ImportDialog
                    onImport={(campaign) => {
                      previousDemo.current = data!;
                      const initial = localPlan(
                        campaign,
                        Math.round(campaign.budget * 100),
                        campaign.limit,
                      );
                      setData({ c: campaign, p: initial, original: initial });
                      setError(false);
                      setView(campaign.example ? 2 : 0);
                      setModal(null);
                      target.current?.scrollIntoView();
                    }}
                  />
                ) : modal === "report" ? (
                  <>
                    <h3>Export report</h3>
                    <p>
                      {c.client} · {money(p.budget / 100)} budget · {c.guard} ≤{" "}
                      {p.limit}%
                    </p>
                    <Changes data={data} />
                    <div className="proposalFields">
                      <label>
                        Agency name
                        <input
                          placeholder="Yieldline"
                          maxLength={70}
                          value={data.agency ?? ""}
                          onChange={(e) =>
                            setData({ ...data, agency: e.target.value })
                          }
                        />
                      </label>
                      <label>
                        Note for the client
                        <textarea
                          rows={3}
                          maxLength={500}
                          placeholder="Explain the recommendation or decision needed."
                          value={data.note ?? ""}
                          onChange={(e) =>
                            setData({ ...data, note: e.target.value })
                          }
                        />
                      </label>
                      <small>
                        Shown in the PDF only. These details stay in this tab.
                      </small>
                    </div>
                    <div className="buttons">
                      <button
                        className="btn black"
                        onClick={() => {
                          csv(c, p);
                          setModal(null);
                        }}
                      >
                        Download CSV
                        <Download />
                      </button>
                      <button
                        className="btn outline"
                        onClick={() => {
                          setModal(null);
                          setTimeout(() => window.print(), 100);
                        }}
                      >
                        Print / PDF
                        <Printer />
                      </button>
                    </div>
                  </>
                ) : modal === "about" ? (
                  <>
                    <h3>About the demo</h3>
                    <p>
                      Explore three fictional clients. Each has 28 weeks of
                      simulated ad performance and a separate quality review for
                      each placement. No money is spent and changes reset when
                      you switch clients or reload.
                    </p>
                    <p>
                      Forecasts use historical costs. The planner funds the
                      lowest projected cost first within your quality limit and
                      the available ad caps.
                    </p>
                  </>
                ) : (
                  <>
                    <h3>{modal.name}</h3>
                    <p>
                      {modal.channel} · {modal.placement} · {modal.audience}
                    </p>
                    <b>
                      {money(modal.amount / 100)} assigned · {modal.reason}
                    </b>
                    <p>
                      Spending cap {money(modal.cap)}. {modal.results} results
                      from {money(modal.spend)} in historical spend. Forecast
                      cost {money(modal.cpa, true)} per result.
                    </p>
                    <p>
                      {c.guard} · {pct(modal.rate)} against {p.limit}% maximum.
                    </p>
                    <small>
                      {isLocal(c) ? "CSV quality records" : "Demo evidence"} ·{" "}
                      {modal.review} ·{" "}
                      {isLocal(c)
                        ? modal.sources.length + " weekly records"
                        : modal.sources[0] + " through " + modal.sources.at(-1)}
                    </small>
                  </>
                )}
              </Modal>
            )}
          </>
        ) : (
          !error && <p role="status">Loading campaigns…</p>
        )}
      </main>
      <footer className="wrap">
        <Logo />
        <small>
          {c && isLocal(c)
            ? "Local CSV · USD · Cleared on reload or client switch"
            : "Fictional campaigns · USD · For demonstration only"}
        </small>
      </footer>
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  <MotionConfig reducedMotion="user">
    <App />
  </MotionConfig>,
);
