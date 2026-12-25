---
paths:
  - "src/data/courses.json"
---
- Get course facts with `npm run course:fetch -- <DEPT> <NUMBER>`. Never edit `prereqText` or fill in a prerequisite from memory.
- Write `prereq` from `prereqText`, using only `course`, `other`, `all` and `any`. "A, B or C" means `any`.
- Use `other` for requirements that aren't a specific course, and `"concurrent": true` for courses that may be taken in the same term.
- Recommendations are not requirements. Leave them out of `prereq`, and use `null` if nothing is required.
- Give every prerequisite a `minGrade`, or `null` if SFU states none. "All with a minimum grade of X" applies to each one.