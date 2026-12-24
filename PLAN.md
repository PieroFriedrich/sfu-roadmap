# SFU prerequisite roadmap: learn Claude Code by building it

## Context
You applied to SFU for Computing Science and want an app that puts your courses in a valid order. The real goal is learning Claude Code's rules, skills and agents. **You write the files; Claude guides and reviews.** `Pre-requisites-Roadmap/` is empty, so this starts from zero.

## The three concepts

| | What it is | When it is used | In this project |
|---|---|---|---|
| **Rule** | Standing instructions | Automatically: always, or when Claude touches matching files | How course data must be written |
| **Skill** | A command you write: a saved procedure | You type `/name`, or Claude picks it from its description | `/add-course CMPT 225` |
| **Agent** | A separate worker with its own context and tools | Claude delegates, or you ask for it | Checks your data against SFU |

`CLAUDE.md` is the project-wide version of a rule: short facts Claude needs every session.

## Step 1: Set up the project
In a terminal:
```bash
cd ~/Documents/Antigravity/Pre-requisites-Roadmap
node -v
npm create vite@latest . -- --template react-ts
npm install && npm install -D vitest
git init && git add . && git commit -m "Initial scaffold"
claude
```
Always start Claude **in this folder**, so it finds this project's `.claude/`.

## Step 2: Build the small core
Ask Claude in plan mode (Shift+Tab cycles modes) to guide you through:
- `src/data/courses.json`: start with CMPT 125, CMPT 225 and MACM 101
- `src/lib/prereqs.ts`: `meetsGrade(earned, minimum)`, `isUnlocked(course, grades)` and a term-by-term ordering, with Vitest tests
- `src/App.tsx`: courses shown as completed, available or locked. The graph comes in Step 7.

Prerequisites need nested AND/OR, not a flat list. SFU's Fall 2025 text for CMPT 225 is:
> (MACM 101 and (CMPT 125, CMPT 129 or CMPT 135)) or (ENSC 251 and ENSC 252), all with a minimum grade of C-.

```json
{
  "id": "CMPT 225",
  "title": "Data Structures and Programming",
  "units": 3,
  "prereqText": "<exact SFU text>",
  "prereq": { "any": [
    { "all": [
      { "course": "MACM 101", "minGrade": "C-" },
      { "any": [
        { "course": "CMPT 125", "minGrade": "C-" },
        { "course": "CMPT 129", "minGrade": "C-" },
        { "course": "CMPT 135", "minGrade": "C-" }
      ] }
    ] },
    { "all": [
      { "course": "ENSC 251", "minGrade": "C-" },
      { "course": "ENSC 252", "minGrade": "C-" }
    ] }
  ] },
  "source": "2025/fall/cmpt/225/d100"
}
```

`minGrade` sits on each prerequisite because grades can differ within one course's requirements. Use `null` when SFU states no grade.

Your progress stores the grade you earned, such as `{ "MACM 101": "B+" }`. A course counts only if that grade meets `minGrade`.

## Step 3: CLAUDE.md and your first rule
Run `/init`, then trim the result to the commands, the folder layout and the app's purpose.

Write `.claude/rules/course-data.md`:
```markdown
---
paths:
  - "src/data/**/*.json"
---
- Copy `prereqText` word for word from SFU. Never fill in a prerequisite from memory.
- Write `prereq` using only nested `all` and `any`. "A, B or C" means `any`.
- Give every prerequisite a `minGrade`, or `null` if SFU states none. "All with a minimum grade of X" applies to each one.
- Every course needs a `source`.
```
**Try it:** in a new session, ask Claude to add a course without mentioning the format. Then remove the rule, repeat, and compare.

## Step 4: Your first skill
Write `.claude/skills/add-course/SKILL.md`:
```markdown
---
name: add-course
description: Add an SFU course and its prerequisites to the roadmap
arguments: [dept, number]
disable-model-invocation: true
---
Add $dept $number to `src/data/courses.json`.
1. With curl, list sections: `https://www.sfu.ca/bin/wcm/course-outlines?<year>/<term>/<dept>/<number>` (lowercase).
   Start with the current term and go back until one exists.
2. Fetch one section by adding `/<section>`, such as `/d100`.
   Use `info.title`, `info.units`, `info.prerequisites` and `info.corequisites`.
3. Read `src/data/courses.json`, then add the course in the same format. Mention any corequisites.
4. Run the tests. List prerequisite courses missing from the file, but do not add them.
```
`disable-model-invocation: true` means only you can start it.

**Try it:** `/add-course MACM 101`, then `/add-course CMPT 295`.

## Step 5: Your first agent
Write `.claude/agents/prereq-checker.md`:
```markdown
---
name: prereq-checker
description: Checks courses.json against SFU outlines. Use after courses are added or changed.
tools: Read, Grep, Glob, WebFetch
model: sonnet
---
For each course you are given, fetch the outline named in `source` from
`https://www.sfu.ca/bin/wcm/course-outlines?<source>`.
Compare `prereqText` with SFU's text, and `prereq` with its and/or logic and minimum grades.
Report each mismatch with both versions. Never edit files.
```
It has no edit tools, so it can only report. It also starts without the reasoning of the session that added the data, which makes it a better checker.

**Try it:** change one `any` to `all`, then ask "Use the prereq-checker agent on CMPT 225". It should catch the error.

## Step 6: Combine them
1. `/add-course` adds a course, and the rule guides its format.
2. `prereq-checker` verifies it.
3. You run `/code-review`, fix what matters and commit.

Repeat for the Computing Science lower-division courses.

## Step 7: Roadmap graph (after the course data is in)
A NeetCode-style roadmap: courses are boxes, arrows run from prerequisite to course, and color shows completed, available or locked. Clicking a course opens its details.
- Use React Flow (`@xyflow/react`) for the graph and `@dagrejs/dagre` for automatic layout.
- Build the arrows from `prereq`; never store them separately.
- Draw `any` groups differently, such as dashed arrows labelled "one of", so options don't look like requirements.

## Step 8: Extra course data (later)
Keep it out of `courses.json`, because it changes often and is less certain than SFU's requirements. Each file is keyed by course ID or professor name:

| File | Contents | Source |
|---|---|---|
| `src/data/offerings.json` | Terms offered, sections, professors | SFU outlines API |
| `src/data/ratings.json` | Course difficulty, professor ratings | Other platforms |

- Record `source` and `fetchedAt` on every entry.
- Past terms suggest when a course runs; they don't guarantee it.
- Before collecting ratings, check each platform's terms and whether it has an API. If automated collection isn't allowed, enter the few you need by hand.
- When you add these files, narrow the Step 3 rule to `src/data/courses.json` and write a second rule for them.
- **Your exercise:** write a `/refresh-offerings` skill without a template.

## Commands to know

| Command | Use |
|---|---|
| `/init` | Draft `CLAUDE.md` |
| `/context all` | See what is loaded, including rules loaded at launch |
| `/memory` | Open memory and instruction files |
| `/reload-skills` | Pick up a skill that does not appear |
| `/clear` | Start fresh between tasks |
| `/compact` | Summarize a long conversation |
| `/code-review` | Look for bugs in your changes |
| `/permissions` | Manage what Claude may do without asking |
| `@path/to/file` | Point Claude at a file |
| `claude -c` | Continue the last session |

On your version (2.1.358), `/agents` no longer opens a creation wizard; you edit files in `.claude/agents/`.

## Verification
- `npx vitest run`: CMPT 225 is locked with only MACM 101 completed, and unlocked with MACM 101 + CMPT 125 or with ENSC 251 + ENSC 252, all at C- or better. A D in MACM 101 keeps it locked.
- `npm run dev`: entering grades unlocks the right ones.
- The rule, skill and agent each pass their "Try it" test.
- Before enrolling, confirm the order with SFU's current calendar or an advisor. Outlines describe past offerings, and transfer credit or admission conditions can change your path.

## After approval
Claude starts with Step 1, one step at a time. You run the commands and write the files; Claude reviews each before moving on.
