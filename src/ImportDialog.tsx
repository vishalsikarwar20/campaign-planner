import { useState } from "react";
import {
  ArrowRight,
  Download,
  FileSpreadsheet,
  LockKeyhole,
} from "lucide-react";
import { parseHistory, maxBytes, type LocalCampaign } from "./importer";
import { money, num } from "./format";
import sample from "./pilot.csv?raw";

export function ImportDialog({
  onImport,
}: {
  onImport: (c: LocalCampaign) => void;
}) {
  const [error, setError] = useState("");
  const [reading, setReading] = useState(false);
  const [example, setExample] = useState(false);
  const [ads, setAds] = useState<LocalCampaign["ads"]>();
  async function choose(file?: File) {
    setError("");
    setAds(undefined);
    if (!file) return;
    setExample(false);
    if (!/\.csv$/i.test(file.name) || file.size > maxBytes) {
      setError("Choose a CSV file up to 1 MB.");
      return;
    }
    setReading(true);
    try {
      const text = new TextDecoder("utf-8", { fatal: true }).decode(
        await file.arrayBuffer(),
      );
      const now = new Date();
      setAds(
        parseHistory(
          text,
          new Date(now.getTime() - now.getTimezoneOffset() * 60000)
            .toISOString()
            .slice(0, 10),
        ),
      );
    } catch (e) {
      setError(
        e instanceof TypeError
          ? "Save the file as UTF-8 CSV."
          : e instanceof Error
            ? e.message
            : "Could not read file.",
      );
    } finally {
      setReading(false);
    }
  }
  const weeks = ads?.[0].history;
  return (
    <div className="importer">
      <div className="eyebrow">
        <LockKeyhole size={14} />
        Browser only
      </div>
      <h3>Import campaign data</h3>
      {!ads && (
        <>
          <p>
            Use weekly totals for one campaign. Your data stays in this tab and
            clears when you switch clients, remove it or reload.
          </p>
          <button
            className="btn outline"
            onClick={() => {
              setError("");
              setExample(true);
              setAds(parseHistory(sample, "2026-06-21"));
            }}
            disabled={reading}
          >
            Try eight-week sample <ArrowRight />
          </button>
          <a
            style={{ marginTop: 14 }}
            className="sample"
            href="/yieldline-template.csv"
            download
          >
            <Download size={16} />
            Download CSV template
          </a>
          <details>
            <summary>How to prepare your file</summary>
            <p>
              Use the template columns and one row per ad, channel, placement,
              audience and week. Supply the same four or more consecutive weeks
              for every placement, ending on the same weekday.
            </p>
            <p>
              Count only confirmed results for one event. Use the same review
              window throughout. For returns, <b>reviewed</b> is orders reviewed
              and <b>adverse</b> is returns. A zero review count holds that
              placement. Repeat its approved future spending cap in{" "}
              <b>cap_usd</b> on every row.
            </p>
            <p>
              Use only eligible placements and aggregate data you have
              permission to analyze. Leave out personal identifiers. Maximum 50
              placements, 5,000 rows and 1 MB.
            </p>
          </details>
        </>
      )}
      <label className="file">
        <FileSpreadsheet size={20} />
        <span>{ads ? "Change CSV file" : "Choose CSV file"}</span>
        <input
          type="file"
          disabled={reading}
          accept=".csv,text/csv"
          onChange={(e) => {
            void choose(e.currentTarget.files?.[0]);
            e.currentTarget.value = "";
          }}
        />
      </label>
      {reading && <p role="status">Checking file…</p>}
      {error && (
        <p className="problem" role="alert">
          {error}
        </p>
      )}
      {ads && weeks && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            const val = (s: string) => String(data.get(s)).trim();
            onImport({
              local: true,
              example,
              delayWeeks: Number(val("delay")),
              id: "import",
              client: val("client"),
              name: example ? "Fictional pilot" : "Imported campaign",
              event: val("event"),
              guard: val("guard"),
              as_of: weeks.at(-1)!.date,
              budget: Number(val("budget")),
              limit: Number(val("limit")),
              ads,
            });
          }}
        >
          <div className="preview" role="status">
            <b>
              {ads.length} {ads.length === 1 ? "placement" : "placements"} ·{" "}
              {weeks.length} weeks
            </b>
            <small>
              {weeks[0].date} to {weeks.at(-1)!.date}
            </small>
            {ads.slice(0, 3).map((a) => (
              <div key={a.id}>
                <span>{a.name}</span>
                <span>
                  {num(a.history.reduce((n, r) => n + r.results, 0))} results
                </span>
                <span>{money(a.cap)} cap</span>
              </div>
            ))}
            {ads.length > 3 && <small>+ {ads.length - 3} more</small>}
          </div>
          <div className="importFields">
            <label>
              Campaign name
              <input
                name="client"
                defaultValue={example ? "Fictional pilot" : ""}
                required
                pattern=".*\S.*"
                maxLength={60}
                placeholder="e.g. Summer launch"
              />
            </label>
            <label>
              Confirmed event
              <input
                name="event"
                required
                pattern=".*\S.*"
                maxLength={48}
                defaultValue="Fulfilled orders"
              />
            </label>
            <label>
              Quality metric
              <input
                name="guard"
                required
                pattern=".*\S.*"
                maxLength={48}
                defaultValue="Return rate"
              />
            </label>
            <label>
              Maximum rate (%)
              <input
                name="limit"
                type="number"
                min={0}
                max={100}
                step="0.01"
                required
                defaultValue="8"
              />
            </label>
            <label>
              Available budget (USD)
              <input
                name="budget"
                type="number"
                min={0}
                max={1000000}
                step="0.01"
                required
                defaultValue="2000"
              />
            </label>
            <label>
              Reporting delay (weeks)
              <input
                type="number"
                name="delay"
                min="0"
                max="52"
                step="1"
                required
                defaultValue="0"
              />
            </label>
          </div>
          <small>
            For forecast checks, enter the number of weeks until results are
            final, rounded up. Use zero for immediate reporting. Current plans
            use the latest four finalized weeks.
          </small>
          <button className="btn black">
            Use campaign <ArrowRight />
          </button>
        </form>
      )}
    </div>
  );
}
