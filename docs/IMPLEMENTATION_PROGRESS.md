# Implementation progress

The standalone demo includes the campaign catalog, benchmark and ridge evaluation, tested allocation rules, offline Gemini preparation, API, frontend, print view, CSV export and CI. The public artifact uses only original simulated inputs. Review README.md before regenerating the model or the cached briefs.

## CSV pilot · 20 December 2026

Implemented an in-memory CSV importer with a downloadable template, preview, validation and local planning. It uses four completed weekly periods, independent caps and confirmed quality counts. Imported inputs never enter the demo model or Gemini cache. The acceptance checks use fictional records and cover browser network traffic, CSV output, printing, invalid records and clearing data.

Verified the production build locally with six Node import tests and seven Python API tests. Browser tests passed for the CSV workflow at 390px and 1366px and for the demo at 390px, 768px and 1366px. The template allocated $1,200 and $800 at an 8% limit. A 5% limit held $800 back.

## Next milestone

Validate the importer with one consenting agency. Confirm its outcome definition, review windows, cap policy and retention agreement. Compare forecasts against held-out agency observations before making performance claims. No agency data has been collected.
