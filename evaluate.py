"""Offline evaluation. External challenge data is read-only and never exported."""
import argparse
import json
import sys
from math import ceil, log
from pathlib import Path

import pandas as pd
from sklearn.linear_model import Ridge

from demo import DATA
from forecast import demo_rows, estimate, features, metrics


def challenge_rows(root):
    # The original submission is deliberately not a dependency of the public app.
    sys.path.insert(0, str(root / "code"))
    from campaign_agent.requests import load_requests
    from campaign_agent.repository import get_case_context, get_case_deliveries, AdSource
    from campaign_agent.metrics import get_case_metrics
    folder = root / "dataset"
    for manifest in ("marketing_requests.csv", "sample_marketing_requests.csv"):
        for req in load_requests(folder / manifest):
            if req.objective.value == "net_value":
                continue
            ctx = get_case_context(folder, req)
            scopes = {s.scope_id: s for s in ctx.scopes}
            deliveries = {d.delivery_id: d for d in get_case_deliveries(folder, ctx)}
            for metric in get_case_metrics(folder, ctx):
                d = deliveries[metric.delivery_id]
                s = scopes[d.scope_id]
                report = metric.outcome_report
                if (not s.eligible or d.ad_source != AdSource.CAMPAIGN or not report
                        or d.campaign_id != req.campaign_id or d.spend_usd <= 0
                        or metric.outcome_status.value != "confirmed"):
                    continue
                # Freeze each observation only when the source decision was available.
                yield dict(id=d.delivery_id, campaign=req.campaign_id, event=req.success_event,
                           ad=d.ad_id, platform=s.platform, channel=s.channel, country=s.country,
                           audience=s.audience, case=req.case_id, spend=float(d.spend_usd),
                           results=report.count, date=str(d.delivery_date), published=str(req.as_of))


def samples(records):
    ordered = sorted(records, key=lambda row: (row["date"], row["id"]))
    for r in ordered:
        if r["results"] <= 0:
            continue  # cost per outcome undefined. Zeros still count towards historical spend.
        group = [s for s in ordered if s["campaign"] == r["campaign"] and s["event"] == r["event"]
                 and s["case"] != r["case"] and s["published"] < r["date"] and s["date"] < r["date"]]
        same = [s for s in group if all(s[k] == r[k] for k in ("ad", "platform", "channel", "country", "audience"))]
        # Use progressively broader evidence, never a different campaign or outcome.
        same_ad = [s for s in group if s["ad"] == r["ad"]]
        x = features(same or same_ad or group, group)
        if x:
            yield dict(date=r["date"], available=r["published"], x=x, actual=r["spend"]/r["results"])


def evaluate(records, *, challenge=False):
    df = pd.DataFrame(samples(records))
    dates = sorted(df.date.unique())
    val_start, test_start = dates[int(len(dates)*.55)], dates[int(len(dates)*.8)]
    # Keep deliveries in the same calendar block together for irregular challenge history.
    if challenge:
        val_start, test_start = "2026-06-01", "2026-10-01"
    train = df[(df.date < val_start) & (df.available < val_start)]
    val = df[(df.date >= val_start) & (df.date < test_start) & (df.available < test_start)]
    test = df[df.date >= test_start]
    if min(len(train), len(val), len(test)) < 10:
        raise ValueError("Insufficient chronological coverage")
    reg = Ridge(alpha=1).fit(train.x.tolist(), [log(v) for v in train.actual])
    models = [dict(method="recent"), dict(method="ridge", weights=reg.coef_.tolist(),
                                          intercept=float(reg.intercept_))]
    def predictions(frame, model):
        return [estimate(x, model) for x in frame.x]
    def scores(frame):
        return {m["method"]: metrics(predictions(frame, m), frame.actual) for m in models}
    validation = scores(val)
    selected = min(models, key=lambda m: validation[m["method"]]["mae"])
    ratios = sorted(abs(a/p-1) for p, a in zip(predictions(val, selected), val.actual))
    spread = ratios[ceil(.8*len(ratios))-1]
    coverage = sum(abs(a/p-1) <= spread for p, a in zip(predictions(test, selected), test.actual))/len(test)
    return dict(**selected, spread=spread, validation=validation, held_out=scores(test),
                coverage_pct=round(coverage*100, 1), test_start=str(test_start),
                counts=[len(train),len(val),len(test)], records=len(records))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--challenge", type=Path, help="Local parent checkout. Aggregate diagnostics only.")
    args = parser.parse_args()
    records = list(challenge_rows(args.challenge.resolve()) if args.challenge else demo_rows(DATA))
    result = evaluate(records, challenge=bool(args.challenge))
    if args.challenge:
        result.pop("weights", None)
        result.pop("intercept", None)
    else:
        Path(__file__).with_name("model.json").write_text(json.dumps(result, indent=2)+"\n")
    print(json.dumps(result, indent=2))
