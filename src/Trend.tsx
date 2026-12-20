import { useState } from "react";
import { ChevronDown } from "lucide-react";
import type { Campaign } from "./api";
import { date, money, num } from "./format";
import {
  AreaChart,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
export default function Trend({ c }: { c: Campaign }) {
  const [metric, setMetric] = useState("Cost / result");
  const data = c.ads[0].history.map((w, i) => {
    const rows = c.ads.map((a) => a.history[i]);
    const spend = rows.reduce((s, r) => s + r.spend, 0),
      results = rows.reduce((s, r) => s + r.results, 0);
    return {
      label:
        date(w.date) +
        (c.ads[0].history.length > 52 ? ", " + w.date.slice(0, 4) : ""),
      value:
        metric === "Cost / result"
          ? results
            ? Number((spend / results).toFixed(2))
            : null
          : results,
    };
  });
  return (
    <section className="panel growth">
      <div className="row">
        <h3>Historical performance</h3>
        <div className="picker">
          <select
            aria-label="Performance metric"
            value={metric}
            onChange={(e) => setMetric(e.target.value)}
          >
            <option>Cost / result</option>
            <option>Results</option>
          </select>
          <ChevronDown />
        </div>
      </div>
      <small>Weekly observations · All ads · {data.length} weeks</small>
      <div className="trend">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={data}
            margin={{ top: 12, right: 18, left: 0, bottom: 4 }}
          >
            <defs>
              <linearGradient id="wash" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#8475ed" stopOpacity=".35" />
                <stop offset="100%" stopColor="#8475ed" stopOpacity=".02" />
              </linearGradient>
            </defs>
            <CartesianGrid
              vertical={false}
              strokeDasharray="3 4"
              stroke="#dedfe7"
            />
            <XAxis
              dataKey="label"
              minTickGap={36}
              tickLine={false}
              axisLine={false}
              dy={9}
            />
            <YAxis
              width={48}
              tickFormatter={(n) => (metric === "Results" ? num(n) : "$" + n)}
              tickLine={false}
              axisLine={false}
              domain={["auto", "auto"]}
            />
            <Tooltip
              formatter={(n) => [
                metric === "Results" ? num(Number(n)) : money(Number(n), true),
                metric,
              ]}
            />
            <Area
              dataKey="value"
              type="monotone"
              fill="url(#wash)"
              stroke="#6555ce"
              strokeWidth={2.3}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
