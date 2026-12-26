# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Purpose
A React + TypeScript (Vite) app that shows which SFU courses can be taken next, suggests a term-by-term order, and tracks what a chosen program still requires. Signing in is optional and saves progress to an account. It is also a project for learning Claude Code: the user writes `CLAUDE.md` and everything in `.claude/` (rules, skills, agents), and Claude reviews those files rather than writing them unless asked. Claude writes the app code. `PLAN.md` holds the steps and current progress.

## Commands
```bash
npm run dev                              # start the app
npm run build                            # type-check, then build
npm run lint
npm test                                 # run all tests once
npx vitest run src/lib/prereqs.test.ts   # one test file
npx vitest run -t "planTerms"            # tests matching a name
npm run course:fetch -- CMPT 225         # copy a course from SFU into courses.json
npm run program:fetch -- 2027/spring software-systems/major/bachelor-of-science   # copy a program from SFU's calendar
npm run offerings:fetch                  # update the terms SFU listed each course in
```

## Architecture
Course data flows one way: SFU API → `scripts/fetch-course.mjs` → `src/data/courses.json` → `src/lib/prereqs.ts` → `src/lib/useRoadmap.ts` → the tabs in `src/App.tsx`.

- **Two authors for each course.** The script owns every field except `prereq`, which is written by hand from `prereqText`. The script deletes `prereq` when a course is new or SFU's text changed, and `npm test` fails until it is rewritten.
- **Programs work the same way.** `scripts/fetch-program.mjs` owns `catalog.json` and every field of `programs.json` except `requirements` and `note`, which are written from `text`. Each entry is one version of a program, shared by every calendar with identical text; `id` never changes because saved progress refers to it. `src/lib/programs.ts` evaluates requirements and finds the version for a calendar. Anything SFU words ambiguously, or the app can't check, gets a `manual` rule.
- **`catalog.json` is wider than `courses.json`.** It has the title and units of every course a program mentions, so they count toward requirements. Only courses in `courses.json` have prerequisites and can be planned.
- **`offerings.json` belongs entirely to `scripts/fetch-offerings.mjs`**, which replaces it whole. `src/lib/offerings.ts` turns past listings into the seasons a course usually runs in. That is a guess, so the app must say so. A course missing from the file is treated as running every term. One that SFU hasn't listed for two years shows as "Not listed" and is never planned.
- **`src/lib/prereqs.ts` is pure logic** with no React or storage. `Prereq` (in `src/types.ts`) is a recursive tree, and `isUnlocked` and `planTerms` share one evaluator, `isMet`. A `units` requirement counts finished courses through `src/lib/units.ts`, or is ticked off by hand under its `tick`, which never changes because saved progress refers to it.
- **`src/lib/useRoadmap.ts` holds what every tab shares**: progress, everything derived from it, and the functions that change it. `App.tsx` calls it once and passes the result down. The open tab is kept in the address, such as `#plan`.
- **The roadmap is derived from `prereq`.** `src/lib/graph.ts` decides which courses and arrows to show, hides options outside the chosen program, and leaves out arrows that others already lead to. It is drawn twice: as a graph by `src/CourseGraph.tsx`, and in steps by `src/PhoneRoadmap.tsx` below 700px. `CourseGraph.tsx` is loaded only when shown, so don't import it or its libraries from other files.
- **`src/Account.tsx` must stay in the page even while its menu is closed**, because it also starts and stops syncing. Messages nobody should miss go in `notices`, which shows on every tab.
- **JSON data is cast, not type-checked.** `src/data/courses.test.ts` and `programs.test.ts` validate its real shape, so update them whenever the matching types change.
- **Progress is kept in localStorage first** by `src/lib/progress.ts`: grades, the chosen program, requirements ticked off by hand, and planning choices. Course status is always derived, never stored. Accounts are optional, and an account's progress has its own keys, never mixed with the browser's own.
- **The example (`?example`) is kept only in memory** by `openExample` in `progress.ts`. It must never be saved, sent to an account, or open while someone is signed in.
- **`src/data/updated.json` holds the dates the app shows for course data.** The fetch scripts write it.
- **`src/lib/sync.ts` keeps an account's progress the same in the browser and the database.** It has no network or React code, so test changes there. It must never replace changes silently: a conflict is the user's choice. `src/lib/account.ts` runs it, and `src/lib/neon.ts` is the only file that talks to Neon.
- **`npm run dev` uses the Neon branch `test`; builds, including `npm run preview`, use the live database.** Structure changes go in `db/` and are tried on `test` first.
- **Row-level security is the only thing protecting people's progress**, because the browser talks to the database directly.
- **The live site is on Vercel**, which deploys every push to `master`.
