import { backtest, type LocalCampaign } from "./importer";
import { money } from "./format";
import { useMemo, useState } from "react";

export function Validation({
  campaign,
  summary = false,
}: {
  campaign: LocalCampaign;
  summary?: boolean;
}) {
  const { checks, count, mae, bias, minimum } = useMemo(
    () => backtest(campaign),
    [campaign],
  );
  const [page, setPage] = useState(0);
  const size = 10;
  return (
    <section className="panel validation">
      <div className="row">
        <h3>Forecast accuracy</h3>
        <span className="demo localBadge">
          {campaign.example ? "Fictional sample" : "Local CSV"}
        </span>
      </div>
      {!checks.length ? (
        <p>
          Use at least {minimum} weeks for a forecast check with your reporting
          delay. You provided {campaign.ads[0].history.length} weeks. Your
          current plan still uses the latest four weeks.
        </p>
      ) : (
        <>
          <p>
            Each estimate uses the four preceding available weeks for that
            placement, allowing {campaign.delayWeeks} weeks for reporting. We
            compare it with the following target week’s actual cost per result.
          </p>
          <div className="checkStats">
            <div>
              Mean absolute error<strong>{money(mae, true)}</strong>
            </div>
            <div>
              Average bias
              <strong>
                {bias === null
                  ? "—"
                  : (bias > 0 ? "+" : "") + money(bias, true)}
              </strong>
            </div>
            <div>
              Placements × weeks scored
              <strong>
                {count} / {checks.length}
              </strong>
            </div>
          </div>
          <small>
            Positive bias means the forecast was too high. Cases without
            positive spend and results in both periods are excluded. This checks
            cost estimates only, independent of allocation or quality limits.
          </small>
          {!summary && (
            <>
              <div className="scroll">
                <table>
                  <thead>
                    <tr>
                      {[
                        "Placement",
                        "Four weeks ending",
                        "Target week ending",
                        "Forecast",
                        "Actual",
                        "Absolute error",
                      ].map((k) => (
                        <th key={k}>{k}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {checks.slice(page * size, (page + 1) * size).map((r) => (
                      <tr key={r.id + r.date}>
                        <td>
                          {r.name}
                          <small>
                            {r.channel} · {r.placement} · {r.audience}
                          </small>
                        </td>
                        <td>{r.through}</td>
                        <td>{r.date}</td>
                        <td>{money(r.predicted, true)}</td>
                        <td>{money(r.actual, true)}</td>
                        <td>
                          {r.error === null
                            ? "Excluded"
                            : money(Math.abs(r.error), true)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {checks.length > size && (
                <div className="row">
                  <button
                    className="btn outline"
                    disabled={!page}
                    onClick={() => setPage(page - 1)}
                  >
                    Previous
                  </button>
                  <small>
                    {page + 1} / {Math.ceil(checks.length / size)}
                  </small>
                  <button
                    className="btn outline"
                    disabled={(page + 1) * size >= checks.length}
                    onClick={() => setPage(page + 1)}
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}
          {campaign.example && (
            <p className="note">
              These fictional results demonstrate the calculation. Real campaign
              accuracy has yet to be measured.
            </p>
          )}
        </>
      )}
    </section>
  );
}
