# Implementation progress

The standalone demo includes the campaign catalog, benchmark and ridge evaluation, tested allocation rules, offline Gemini preparation, API, frontend, print view, CSV export and CI. The public artifact uses only original simulated inputs. Review README.md before regenerating the model or the cached briefs.

## CSV pilot · 20 December 2026

Implemented an in-memory CSV importer with a downloadable template, preview, validation and local planning. It uses four completed weekly periods, independent caps and confirmed quality counts. Imported inputs never enter the demo model or Gemini cache. The acceptance checks use fictional records and cover browser network traffic, CSV output, printing, invalid records and clearing data.

Verified the production build locally with six Node import tests and seven Python API tests. Browser tests passed for the CSV workflow at 390px and 1366px and for the demo at 390px, 768px and 1366px. The template allocated $1,200 and $800 at an 8% limit. A 5% limit held $800 back.

## Forecast validation · 20 December 2026

Added an eight-week fictional example and in-browser rolling accuracy checks for imported campaigns. Forecasts and printed reports include mean absolute error, signed bias and coverage. The detailed table shows forecast and target dates. Eight Node tests, seven Python tests and the desktop and mobile import checks passed. No real-world accuracy claim follows from this pilot.

## Campaign assistant · 20 December 2026

Added in-tab campaign Q&A, ad evidence, contextual follow-ups and budget previews with explicit application. Uses the active plan and precomputed demo insights. No free-form questions are submitted to an external model. Imported previews run locally. A live Gemini integration remains deferred until usage and data handling are agreed.

## Client proposal · 20 December 2026

Agencies can brand the printable proposal, add a client note and compare their current scenario against the starting plan. These changes are projections only. Agency notes stay with their campaign in the current tab.

## Next milestone

Prepare a repeatable agency sales demo and pilot offer using the fictional example, then validate with a consenting agency. Confirm the outcome definition, review windows, cap policy, retention agreement and hosting terms before client use. Compare forecasts against held-out agency observations before making performance claims. No agency data has been collected.
