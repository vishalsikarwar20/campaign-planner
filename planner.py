"""One budget pool. Rank confirmed, eligible options, then fill each cap in cents."""
import json
from decimal import Decimal
from pathlib import Path

from forecast import cost, estimate, features

ROOT = Path(__file__).resolve().parent
MODEL = json.loads((ROOT/"model.json").read_text())


def summarize(campaign, budget_cents, limit):
    cutoff = campaign["as_of"]
    visible = {a["id"]: [r for r in a["history"] if r["published"] <= cutoff and r["date"] <= cutoff]
               for a in campaign["ads"]}
    group = [r for rows in visible.values() for r in rows]
    options = []
    for ad in campaign["ads"]:
        rows = visible[ad["id"]]
        totals = {k: sum(r[k] for r in rows) for k in ("spend", "results", "clicks", "impressions")}
        x = features(rows, group)
        cpa = round(estimate(x, MODEL), 2) if x and len(rows) >= 4 else None
        rate = 100*ad["adverse"]/ad["reviewed"] if ad["reviewed"] and ad["status"] == "confirmed" else None
        reason = ""
        if not ad.get("eligible", True):
            reason = "Outside the approved audience"
        elif not cpa:
            reason = "Insufficient history"
        elif rate is None:
            reason = "Awaiting a completed quality review"
        elif Decimal(100*ad["adverse"]) > Decimal(str(limit))*ad["reviewed"]:
            reason = f'{campaign["guard"]} of {rate:g}% exceeds {limit:g}%'
        options.append({**{k:ad[k] for k in ("id","name","channel","placement","cap","audience","review")},
                        **totals, "rate":rate, "observed":round(cost(rows),2) if cost(rows) else None,
                        "cpa":cpa, "range":[round(cpa*(1+sign*MODEL["spread"]),2) for sign in (-1,1)] if cpa else None,
                        "reason":reason, "sources":[r["id"] for r in rows]})
    remaining = budget_cents
    total = Decimal(0)
    for option in sorted(options, key=lambda x:(x["cpa"] or float("inf"), x["id"])):
        ceiling = option["cap"]*100
        amount = 0 if option["reason"] else min(remaining, ceiling)
        remaining -= amount
        option["amount"] = amount
        expected = Decimal(amount) / 100 / Decimal(str(option["cpa"])) if amount else Decimal(0)
        total += expected
        option["expected"] = float(round(expected, 6))
        if not option["reason"]:
            option["reason"] = ("Placement cap reached" if amount == ceiling else
                                "Remaining budget assigned" if amount else "Budget used by lower-cost ads")
    return dict(campaign=campaign["id"], budget=budget_cents, limit=limit, remaining=remaining,
                expected=float(round(total, 6)),
                cpa=float(round(Decimal(budget_cents-remaining)/100/total,2)) if total else None,
                rows=options, model=MODEL["method"], coverage=MODEL["coverage_pct"],
                test_count=MODEL["counts"][2], mae=MODEL["held_out"][MODEL["method"]]["mae"])
