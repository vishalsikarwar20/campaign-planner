"""Portable estimators. Only as-of histories cross this boundary."""
from math import exp, log
from statistics import median

FEATURES = ("recent", "pooled", "last", "group")


def cost(rows):
    count = sum(r["results"] for r in rows)
    spend = sum(r["spend"] for r in rows)
    return spend/count if spend > 0 and count > 0 else None


def features(history, group):
    if not history or not cost(history):
        return None
    pooled = cost(history)
    return [log(n or pooled) for n in (cost(history[-4:]), pooled, cost(history[-1:]), cost(group))]


def estimate(x, model):
    if model["method"] == "recent":
        return exp(x[0])
    return exp(model["intercept"] + sum(a*b for a, b in zip(x, model["weights"], strict=True)))


def metrics(predicted, actual):
    error = [abs(p-a) for p, a in zip(predicted, actual, strict=True)]
    return {"mae": round(sum(error)/len(error), 3),
            "mdape": round(100*median(e/a for e, a in zip(error, actual)), 2)}


def demo_rows(data):
    for campaign in data.values():
        for ad in campaign["ads"]:
            for r in ad["history"]:
                yield dict(**r, campaign=campaign["id"], event=campaign["event"], ad=ad["id"],
                           platform=ad["channel"], channel=ad["placement"], country="US",
                           audience=ad["audience"], case=r["id"])
