# Task: four small faults around the "old copy" refusal

Records carry a revision marker `recordRev`. A save made from an old copy is refused (409, code `STALE_COPY`,
texts `error` in English and `errorAr` in Arabic). See `shared/orderRev.js` (do not change it).

## Faults 1 to 3 (server.js)
A request without a body (`req.body` is `undefined`) makes three routes answer 500, because they read `recordRev`
from a body that is not there. Before the marker was added they answered a clean 404 or 400.

1. r01, the general save: a missing record must answer 404 again.
2. r02, add a line: reading the marker must not throw; the refusals after it answer as before.
3. r03, change a line: the same; a missing order or line answers 404.

Keep the behaviour with a body exactly: the marker is compared as now, it is removed from the body and never stored
or merged, and only `orders` handle it in the general save.

## Fault 4 (components/OrderManagement.tsx)
This screen is English and has no language setting of its own, so `language` usually falls back to Arabic and the
refusal appears in Arabic only. In region s03: show the English text (`err.message`) followed by the Arabic text
(`err.errorAr`, when there is one), separated by a space or a line break, whatever `language` says. Still keep the
form as it is and reload the list as now. `language` is not used anywhere else in the real file, so you may empty
regions s01 and s02 (keep the marker lines) or leave them as they are.

## Success
- `node --test` passes; add your own tests under `test/` (made-up data only). `harness/load.js` runs the regions.
- Change only lines inside the region markers (and add tests). Do not rename or move the markers. No new packages.
