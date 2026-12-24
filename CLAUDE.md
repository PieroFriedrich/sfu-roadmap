# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Purpose
A React + TypeScript (Vite) app that shows which SFU courses can be taken next and suggests a term-by-term order. It is also a project for learning Claude Code: the user writes `CLAUDE.md` and everything in `.claude/` (rules, skills, agents), and Claude reviews those files rather than writing them unless asked. Claude writes the app code. `PLAN.md` holds the steps and current progress.

## Commands
```bash
npm run dev                              # start the app
npm run build                            # type-check, then build
npm run lint
npm test                                 # run all tests once
npx vitest run src/lib/prereqs.test.ts   # one test file
npx vitest run -t "planTerms"            # tests matching a name
npm run course:fetch -- CMPT 225         # copy a course from SFU into courses.json
```

## Architecture
Course data flows one way: SFU API → `scripts/fetch-course.mjs` → `src/data/courses.json` → `src/lib/prereqs.ts` → `src/App.tsx`.

- **Two authors for each course.** The script owns every field except `prereq`, which is written by hand from `prereqText`. The script deletes `prereq` when a course is new or SFU's text changed, and `npm test` fails until it is rewritten.
- **`src/lib/prereqs.ts` is pure logic** with no React or storage. `Prereq` (in `src/types.ts`) is a recursive tree, and `isUnlocked` and `planTerms` share one evaluator, `isMet`.
- **`courses.json` is cast, not type-checked** (`src/data/courses.ts`). `src/data/courses.test.ts` validates its real shape, so update that test whenever `Prereq` or `Course` changes.
- **Progress is stored in localStorage** by `src/lib/progress.ts`: grades, ticked-off `other` requirements, and planning choices. Course status is always derived, never stored.
