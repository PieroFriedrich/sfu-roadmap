---
name: add-program
description: Add an SFU program's graduation requirements for one calendar
arguments: [calendar, path]
disable-model-invocation: true
---
Add the program at $path to `src/data/programs.json`, for the $calendar calendar.
1. Run `npm run program:fetch -- $calendar $path`. If it fails, stop and report the error.
2. If it says ALREADY COVERED, tell the user and stop. Nothing needs translating or checking.
3. Otherwise write `requirements` from the program's `text`. If the script names a closest version, start from that one's `requirements` and update what changed.
4. Run `npm test`.
5. List required courses missing from `src/data/courses.json`, but do not add them.
6. Use the program-checker agent on $path for the $calendar calendar. Report what it finds, and ask before fixing anything.