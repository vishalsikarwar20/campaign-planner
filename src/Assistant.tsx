import { useRef, useState } from "react";
import { ArrowUp, MessageCircle } from "lucide-react";
import { answer, summary, type Answer } from "./questions";
import { isLocal, localPlan } from "./importer";
import { api, type Plan, type Insight, type Campaign, type Row } from "./api";
import { money } from "./format";
import "./assistant.css";

type Turn = Answer & { question: string; preview?: Plan };
export function Assistant({
  c,
  p,
  brief,
  apply,
  inspect,
}: {
  c: Campaign;
  p: Plan;
  brief?: Insight;
  apply: (plan: Plan) => void;
  inspect: (row: Row) => void;
}) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const log = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  async function ask(raw: string) {
    const question = raw.trim();
    if (!question || busy) return;
    const previous = turns.at(-1)?.rows;
    const response = answer(
      question,
      c,
      p,
      brief,
      previous?.length === 1 ? previous[0].id : undefined,
    );
    const turn: Turn = { question, ...response };
    setValue("");
    if (response.scenario) {
      const { budget, limit } = response.scenario;
      setBusy(true);
      try {
        const preview = isLocal(c)
          ? localPlan(c, budget, limit)
          : await api<Plan>("optimize", { campaign: c.id, budget, limit });
        turn.preview = preview;
        turn.text =
          "Preview · " +
          c.guard +
          " ≤ " +
          limit +
          "%\n" +
          summary(c, preview) +
          "\n" +
          preview.rows
            .filter((r) => r.amount)
            .map(
              (r) => r.name + " · " + r.channel + " · " + money(r.amount / 100),
            )
            .join("\n");
      } catch {
        turn.text =
          "Preview unavailable. Your plan is unchanged. Please try again.";
      } finally {
        setBusy(false);
      }
    }
    setTurns((prev) => [...prev.slice(-19), turn]);
    requestAnimationFrame(() => {
      if (log.current) log.current.scrollTop = log.current.scrollHeight;
      input.current?.focus({ preventScroll: true });
    });
  }
  return (
    <section className="panel assistant">
      <div className="row">
        <div className="eyebrow">
          <MessageCircle size={18} />
          Campaign assistant
        </div>
        <button
          disabled={busy || !turns.length}
          onClick={() => {
            setTurns([]);
            setValue("");
          }}
        >
          Clear chat
        </button>
      </div>
      <h3>{c.client}</h3>
      <small>
        {money(p.budget / 100)} budget · {c.guard} ≤ {p.limit}% ·{" "}
        {isLocal(c)
          ? "Local CSV, browser only"
          : "Plan calculations and prepared insights"}
      </small>
      <div
        ref={log}
        role="log"
        aria-label="Campaign conversation"
        className="chatLog"
      >
        {!turns.length && (
          <p>
            Which part of your plan would you like to explore? Ask about an ad
            or try a different budget.
          </p>
        )}
        {turns.map((t, i) => (
          <div key={i}>
            <div className="question">{t.question}</div>
            <p>{t.text}</p>
            {t.rows?.length ? (
              <div className="suggestions">
                {t.rows.map((r) => (
                  <button key={r.id} onClick={() => inspect(r)}>
                    Evidence · {r.name} / {r.channel}
                  </button>
                ))}
              </div>
            ) : null}
            {t.preview && (
              <button className="btn black" onClick={() => apply(t.preview!)}>
                Apply to planner
              </button>
            )}
          </div>
        ))}
      </div>
      <div className="suggestions">
        {[
          "Which ad is best?",
          "Why hold funds?",
          "What if $2,500 at 5%?",
          "What should I test?",
        ].map((q) => (
          <button disabled={busy} key={q} onClick={() => ask(q)}>
            {q}
          </button>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void ask(value);
        }}
      >
        <input
          ref={input}
          aria-label="Ask about this campaign"
          placeholder="Ask about this campaign…"
          maxLength={300}
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
        <button
          className="btn black"
          aria-label="Send question"
          disabled={busy || !value.trim()}
        >
          <ArrowUp />
        </button>
      </form>
      <small>
        {busy
          ? "Calculating preview…"
          : "Rule-based answers. Questions stay in this tab. Chat resets when you change plans or clients."}
      </small>
    </section>
  );
}
