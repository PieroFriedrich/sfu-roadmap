---
paths:
  - "src/data/programs.json"
---
- Get program facts with `npm run program:fetch -- <YEAR>/<TERM> <PATH>`. Never edit a program's `text` or `calendars`, or `catalog.json`, and never fill in a requirement from memory.
- Write `requirements` from `text`, using only these rules: `all`, `count`, `units`, `areas`, `either` and `manual`.
- If SFU's wording is unclear, or the app can't check it (GPA, electives, writing credits), use `manual`. Never guess.
- Recommendations are not requirements. Leave them out.
- For a new version of a saved program, start from the closest version's `requirements`, then update every requirement affected by the lines the script lists as changed. Keep the same `id` for the same requirement.
- In each requirement, `text` must quote whole lines from the program's `text`, copied exactly. Quote the version you are writing, not the one you started from.
