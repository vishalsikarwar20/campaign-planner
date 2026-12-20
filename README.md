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

Choose **Import CSV** beside the client selector or [download the sample template](public/yieldline-template.csv). The sample uses two placements. At $2,000 and an 8% return limit, the planner funds $1,200 and $800. Lower the limit to 5% and $800 stays unallocated.

### Local CSV pilot

To try the accuracy check without a file, select **Import CSV → Try eight-week sample → Use campaign**. The Forecasts tab compares each placement's four-week pooled cost per confirmed result to the cost actually observed in a later week. For example, the first sample prediction uses $1,000 and 100 results through May 24 to forecast $10 per result. The following week cost $12 per result, an absolute error of $2.

Enter the number of whole weeks required to finalize results, rounded up. The check skips that many weeks before each target, so a one-week reporting delay requires at least six weeks of history. This assumes a consistent delay and finalized historical totals. Revised figures that were unavailable at prediction time could bias results. Mean absolute error and average signed bias give equal weight to each scorable placement-week. Zero spend or zero outcomes make a period unscorable. Historical checks cover all placements and do not measure the effect of reallocating spend.

Use an authorized, aggregate UTF-8 file for one campaign. Keep the template headers and use the same four or more consecutive week-ending dates for each eligible ad, channel, placement and audience combination. Supply USD spend, impressions, clicks and one consistent confirmed event. Use the same completed review period throughout. For returns, `reviewed` counts orders reviewed and `adverse` counts returns. Repeat a single forward cap per placement in `cap_usd`. Limits are 1 MB, 5,000 rows and 50 placements.

The browser computes cost per result and the adverse rate from summed counts over the latest four weeks. Any week without reviews in that window blocks funding, as do zero aggregate spend or results. Earlier weeks still appear in the history. Estimates assume steady efficiency within approved caps. Neither demo accuracy statistics nor Gemini briefs apply to imports.

Yieldline keeps the import in tab memory. Switching clients, removing the CSV or reloading clears the active import. Reports you download or print remain under your control. Use fictional examples until the agency agrees on the qualifying event, review policy and data handling. The importer does not validate agency permissions or retain a client database.

### Dashboard tools

- **Client proposal** starts in Export report. Enter your agency name and a recommendation, then choose Print / PDF. If you changed the budget or quality limit, the report compares the starting scenario and the proposal. Estimates are calculated from the same evidence. Agency details stay in the tab and are excluded from the CSV.

- **Assistant** answers focused questions about the active plan. Try “Which ad is best?”, “Why Google?”, “What should I test?” or “$2,500 at 5%”. Check the evidence or preview a change, then choose **Apply to planner** to update the budget. Each preview starts from the applied plan. Changing clients or plan settings clears the conversation.

Answers use local rules and prepared Gemini suggestions for matching demo scenarios. There is no live model call. Demo previews send only the campaign ID, budget and quality limit to the existing API. Imported plans and their previews stay in the browser.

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
python tests/import_browser.py http://127.0.0.1:8000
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
