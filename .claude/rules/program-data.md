---
paths:
  - "src/data/programs.json"
---
- Get program facts with `npm run program:fetch -- <YEAR>/<TERM> <PATH>`. Never edit the program's `text` or `catalog.json`, or fill in a requirement from memory.
- Write `requirements` from `text`, using only these rules: `all`, `count`, `units`, `areas`, `either` and `manual`.
- If SFU's wording is unclear, or the app can't check it (GPA, electives, writing credits), use `manual`. Never guess.
- Recommendations are not requirements. Leave them out.
- In each requirement, `text` must quote whole lines from the program's `text`, copied exactly.
