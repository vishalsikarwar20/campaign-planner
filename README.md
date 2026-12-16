# Yieldline

[Open the live demo](https://campaign-planner-lovat.vercel.app) · [Build checks](https://github.com/vishalsikarwar20/campaign-planner/actions)

An interactive campaign budget planner for agencies. Try three fictional clients, edit the budget and quality threshold, and inspect the decision for each ad. Forecasts use simulated observations. This app does not connect to an ad account or spend money.

![Yieldline dashboard](docs/dashboard.png)

## Run locally

Use Node 24 and Python 3.13. Create and activate a Python virtual environment first.

```sh
python -m pip install -r requirements.txt
npm ci
npm run build
python -m uvicorn api.index:app --port 8000
```

Open [the dashboard](http://localhost:8000). For frontend development run `npm run dev` alongside the API. Vite proxies requests to port 8000.

## Explore

- **Overview** shows the client, historical performance and recommended spend. Select an ad to inspect its review and source IDs.
- **Budget planner** takes a dollar budget and a maximum adverse event rate. Eligible ads are ranked by estimated cost per result, with stable ID ordering for ties. The server fills each placement up to its cap in integer cents. An incomplete review prevents funding. The remaining balance can stay unallocated.
- **Forecasts** presents estimated costs and an empirical range. Constant efficiency within a placement cap is a simplifying assumption. A small change in budget does not imply a change in ad effectiveness.
- **Compare** shows two ads side by side. This is descriptive evidence, not a controlled experiment.
- **Insights** shows reviewed Gemini suggestions for the original budget and quality limit. Editing either replaces the suggestions with an explanation of the recalculated amounts. Export any plan to CSV or print to PDF.

## Model and evidence

Twenty-eight weekly rows per placement are generated deterministically in `demo.py`. The public dataset, frozen model and three prepared briefs are independent of any external challenge material. Earlier observations must already have been published. The recent four-period spend per confirmed result is compared with ridge regression on log historical costs. Chronological validation chooses the lower mean absolute error. The later test set is reserved for reporting.

On 90 held-out fictional observations the selected ridge model had $1.52 mean absolute error and 8.06% median absolute percentage error. The simpler recent-rate baseline achieved $1.47 on that test. The validation-calibrated ranges covered 76.7% of test observations. These figures measure the simulated examples only and do not establish real-world accuracy. Zero-result periods contribute spend to history but have no finite cost label.

## Development

```sh
python -m pip install -r requirements-dev.txt
npm run check
python evaluate.py
python tests/browser.py http://127.0.0.1:8000
```

Browser tests require Chrome and a running app. Use `python evaluate.py --challenge PATH_TO_LOCAL_CHECKOUT` only with a separately available compatible local campaign_agent implementation and its authorized data. That mode prints aggregate evaluation diagnostics and does not overwrite the public model. It uses the date a decision became available, excludes the current case, and broadens from matching placement to same ad to same campaign and event when needed.

The demo runs without credentials. Only the maintainer's explicit `python prepare.py` command uses the Gemini API, with a local GEMINI_API_KEY environment variable. It sends fictional summaries once, validates references, then updates `briefs.json`. Inspect prose against the data before publishing. Confirm the provider's quota and billing settings before regenerating. Never add API keys to client code or source control.

## API

The FastAPI service exposes GET routes under /api for health, clients, campaigns, campaigns/{id} and insights/{id}. POST /api/optimize or /api/predict with the following input. Budget and allocated amounts are cents. Limit is percentage points. Unit costs are dollars.

```json
{"campaign":"forma","budget":1000000,"limit":8}
```

POST /api/compare accepts the same input with an additional `ads` array of two distinct placement IDs. The app uses no persistent user storage.

## Deployment

Import the repository into Vercel using the Vite framework preset. The frontend builds to dist and api/index.py serves the same-origin API. No secrets are needed. Run the browser smoke test against the resulting URL. Review hosting terms and validate with consented business data before commercial use.
