"""Explicit one-shot local preparation, never invoked by the web service or CI."""
import argparse
import json
import os
import re
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.error import HTTPError

from insights import MODEL_ID, CACHE_PATH, digest, inputs, validate


def prepare(env_file):
    key = os.environ.get("GEMINI_API_KEY")
    if not key and env_file:
        match = re.search(r"(?m)^\s*GEMINI_API_KEY\s*=\s*(\S+)", env_file.read_text(encoding="utf-8-sig"))
        key = match[1].strip("\"'") if match else None
    if not key:
        raise SystemExit("Supply GEMINI_API_KEY or --env-file")
    data = inputs()
    prompt = """Consider these fictional ad placements. Return a JSON object keyed by campaign id.
Each value has precisely four string fields: focus (the id of a funded placement worth testing),
risk (the id of a held placement to monitor), rationale (one plain-English sentence explaining the
focus choice using only the evidence), test (one specific, actionable future copy or creative A/B
test for that focus, keeping offer, placement and audience fixed). Amounts in cents. No invented
facts, causal claims, numeric figures, IDs or percentages in the prose. No markdown. Use English.
""" + json.dumps(data)
    if len(prompt.encode()) > 9500:
        raise SystemExit("Prompt exceeds budget")
    body = dict(contents=[dict(parts=[dict(text=prompt)])],
                generationConfig=dict(responseMimeType="application/json", maxOutputTokens=1600,
                                      thinkingConfig=dict(thinkingLevel="MINIMAL")))
    req = Request(f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL_ID}:generateContent",
                  data=json.dumps(body).encode(),headers={"Content-Type":"application/json","x-goog-api-key":key})
    try:
        with urlopen(req, timeout=60) as response:
            result = json.load(response)
    except HTTPError as exc:
        raise SystemExit(f"Gemini HTTP {exc.code}. Cache unchanged.") from None
    raw = "".join(p.get("text","") for p in result["candidates"][0]["content"]["parts"] if not p.get("thought"))
    briefs = validate(data,json.loads(raw))
    output = dict(model=MODEL_ID,hash=digest(data),briefs=briefs,usage=result.get("usageMetadata",{}))
    CACHE_PATH.write_text(json.dumps(output,indent=2)+"\n",encoding="utf-8")
    print(json.dumps(output,indent=2))


if __name__ == "__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--env-file",type=Path)
    prepare(parser.parse_args().env_file)
