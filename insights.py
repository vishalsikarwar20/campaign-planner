"""Bind cached suggestions to one version of the default evidence and budget."""
import hashlib
import json
import re
from demo import DATA
from planner import ROOT, summarize

MODEL_ID = "gemini-3.5-flash-lite"
CACHE_PATH = ROOT/"briefs.json"


def inputs():
    result = {}
    for key,c in DATA.items():
        plan = summarize(c,c["budget"]*100,c["limit"])
        result[key] = dict(goal=c["event"], guard=c["guard"], limit=c["limit"],
                           placements=[{k:r[k] for k in ("id","name","channel","cpa","rate","reason","amount")}
                                       for r in plan["rows"]])
    return result


def digest(payload):
    return hashlib.sha256(json.dumps(payload, sort_keys=True).encode()).hexdigest()


def validate(payload, briefs):
    if not isinstance(briefs, dict) or set(briefs) != set(payload):
        raise ValueError("Incomplete campaign coverage")
    for key,brief in briefs.items():
        ads = {a["id"]:a for a in payload[key]["placements"]}
        if not isinstance(brief,dict) or set(brief) != {"focus","risk","test","rationale"}:
            raise ValueError("Invalid insight fields")
        if not ads.get(brief["focus"],{}).get("amount") or ads.get(brief["risk"],{}).get("amount") != 0:
            raise ValueError("Unsupported placement reference")
        for name in ("test","rationale"):
            s = brief[name]
            if not isinstance(s,str) or not 15 <= len(s) <= 350 or re.search(r"[\d<>$%]",s):
                raise ValueError("Unverified figures or invalid text")
    return briefs


def load_insights():
    payload = inputs()
    if CACHE_PATH.exists():
        try:
            cache = json.loads(CACHE_PATH.read_text(encoding="utf-8"))
            if cache["hash"] == digest(payload) and cache["model"] == MODEL_ID:
                briefs = validate(payload,cache["briefs"])
                return {k:dict(**v,source=MODEL_ID) for k,v in briefs.items()}
        except (ValueError, TypeError, KeyError):
            pass
    return {k:dict(source="rules",focus=next(a["id"] for a in v["placements"] if a["amount"]),
                   risk=next(a["id"] for a in v["placements"] if not a["amount"]),
                   rationale="Prioritize confirmed results within the quality limit and each placement cap.",
                   test="Compare a benefit-led headline against the current headline with the same audience, offer and placement.")
            for k,v in payload.items()}
