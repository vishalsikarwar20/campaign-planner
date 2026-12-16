"""Same-origin JSON API. No model keys or writeable database required."""
from typing import Annotated
from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, Field
from demo import DATA
from planner import ROOT, summarize
from insights import load_insights

app = FastAPI(title="Yieldline", docs_url=None, redoc_url=None)


class Scenario(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    campaign: str
    budget: Annotated[int, Field(ge=0, le=100_000_000)]  # cents
    limit: Annotated[float, Field(ge=0, le=100, allow_inf_nan=False)]


class Compare(Scenario):
    ads: list[str] = Field(min_length=2, max_length=2)


@app.get("/api/health")
def health():
    return {"status":"ok"}


@app.get("/api/clients")
def clients():
    return [{"id":k, "name":c["client"]} for k,c in DATA.items()]


@app.get("/api/campaigns")
def campaigns():
    return [{k:v for k,v in c.items() if k!="ads"} for c in DATA.values()]


@app.get("/api/campaigns/{key}")
def campaign(key:str):
    if key not in DATA:
        raise HTTPException(404, "Unknown campaign")
    return DATA[key]


@app.post("/api/predict")
@app.post("/api/optimize")
def optimize(s:Scenario):
    return summarize(campaign(s.campaign),s.budget,s.limit)


@app.post("/api/compare")
def compare(s:Compare):
    rows = {r["id"]:r for r in optimize(s)["rows"]}
    if len(set(s.ads)) != 2 or not set(s.ads) <= rows.keys():
        raise HTTPException(422,"Choose two different ads from this campaign")
    return [rows[k] for k in s.ads]


@app.get("/api/insights/{key}")
def insights(key:str):
    campaign(key)
    return load_insights()[key]


if (ROOT/"dist").is_dir():
    app.mount("/",StaticFiles(directory=ROOT/"dist", html=True), name="dashboard")
