# SFU prerequisite roadmap: learn Claude Code by building it

## Context
You applied to SFU for Computing Science and want an app that puts your courses in a valid order. The real goal is learning Claude Code's rules, skills and agents. **Claude writes the app code. You write `CLAUDE.md`, the rule, the skill and the agent, and Claude reviews them.**

**Progress:** Steps 1 to 7 and Step 9 are done. In Step 8, accounts work on the live site. `courses.json` has 77 courses, covering both programs up to graduation.

**What's left, in order:**
1. **Look and usability:** a NeetCode-style roadmap in SFU's colours, done in three stages:
   - Stage 1, built: tabs, theme button, full-screen graph, course details at the side.
   - Your exercise, done: `.claude/rules/design.md`, a rule that loads only for interface files.
   - Stage 2, built: progress circle and a new Requirements tab.
   - Stage 3, built: Plan and Courses tabs, and a phone version of the roadmap that shows courses in steps.
2. **Terms offered**, done: `npm run offerings:fetch` saves the terms SFU listed each course in, and the Plan tab uses them. Sections and professors are not included.
   - Your exercise, done: a `/refresh-offerings` skill that you or Claude can start. It runs `npm test` itself, because the hook only runs after Claude's Edit and Write tools.
3. **Launch safety:** done, except that Neon doesn't enforce which websites may reach the live data. See Step 8.
4. **Example, README and going public**, done:
   - Built: "See an example" button, the `?example` link, the date the course data was updated, and a README.
   - Done: searched every commit for secrets, then made the GitHub repository public. Every upload is now public right away. Never upload the old backup file, which contains a previous email address.
   - Your exercise, done: `deny` rules in `.claude/settings.json`, so Claude can't use Neon's most destructive tools.
5. **Limits the app doesn't check:**
   - Unit counts in prerequisites, done: "15 upper division CMPT units" for CMPT 473 is counted from grades and the plan. CMPT 494 also needs an approved project proposal, which you tick off.
   - Your exercise, done: the `units` format in `.claude/rules/course-data.md`.
   - The 2.40 CGPA for 200-level and higher CMPT courses.
   - That CMPT 495 comes in the term right after CMPT 494.
6. **Older calendars and first impressions**, done:
   - Every calendar from Fall 2023 to Spring 2027, for both programs. Fall 2022 would add five more versions, in the same way.
   - Courses SFU hasn't listed for two years, such as CMPT 300 and MSE 110, show as "Not listed" and stay out of the suggested order.
   - "Start here" steps for new visitors, a new icon, a picture for shared links, and slimmer finished requirements.

**To confirm with an advisor:** SFU's wording for CMPT 420 is unclear: "CMPT 310, CMPT 410 or CMPT 419 (Machine Learning), both with a minimum grade of C-". The app uses the stricter reading, CMPT 310 plus either 410 or 419. It also can't tell which topic of CMPT 419 you took.

**Left out, because SFU has no outline for them in the last five years:** CMPT 406, 411, 456 and 499, and MACM 300. They still count toward requirements.

## The three concepts

| | What it is | When it is used | In this project |
|---|---|---|---|
| **Rule** | Standing instructions | Automatically: always, or when Claude touches matching files | How course data must be written |
| **Skill** | A command you write: a saved procedure | You type `/name`, or Claude picks it from its description | `/add-course CMPT 225` |
| **Agent** | A separate worker with its own context and tools | Claude delegates, or you ask for it | Checks your data against SFU's text |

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

## Step 2: Build the small core (done, written by Claude)
- `src/types.ts`: the shape of a course and its prerequisites
- `scripts/fetch-course.mjs`: copies a course's facts from SFU with `npm run course:fetch -- CMPT 225`
- `src/data/courses.json`: CMPT 120, CMPT 125, CMPT 225 and MACM 101
- `src/lib/prereqs.ts`: `meetsGrade`, `isUnlocked` and `planTerms`, with tests
- `src/App.tsx`: courses shown as completed, available or locked, with a suggested order. The graph was added in Step 9.
- `src/Backup.tsx`: exports your progress to a file and imports it again. Progress is otherwise saved only in your browser.

**Who does what with course data:** the script copies SFU's text exactly, Claude translates it into `prereq`, and your agent checks the translation.

`prereq` is `null` when nothing is required. Otherwise it nests these:

| Form | Meaning |
|---|---|
| `{ "course": "MACM 101", "minGrade": "C-" }` | A course. `minGrade` is `null` if SFU states none |
| `{ "course": "MATH 152", "minGrade": "C-", "concurrent": true }` | May also be taken in the same term |
| `{ "other": "One W course" }` | Not a specific course; you tick it off in the app |
| `{ "all": [...] }` | Every item is required |
| `{ "any": [...] }` | One item is enough |

For example, CMPT 125 needs "CMPT 120 or CMPT 130, with a minimum grade of C-":
```json
{ "any": [
  { "course": "CMPT 120", "minGrade": "C-" },
  { "course": "CMPT 130", "minGrade": "C-" }
] }
```

## Step 3: CLAUDE.md and your first rule
Run `/init`, then trim the result to the commands, the folder layout and the app's purpose.

Write `.claude/rules/course-data.md`:
```markdown
---
paths:
  - "src/data/**/*.json"
---
- Get course facts with `npm run course:fetch -- <DEPT> <NUMBER>`. Never edit `prereqText` or fill in a prerequisite from memory.
- Write `prereq` from `prereqText`, using only `course`, `other`, `all` and `any`. "A, B or C" means `any`.
- Use `other` for requirements that aren't a specific course, and `"concurrent": true` for courses that may be taken in the same term.
- Recommendations are not requirements. Leave them out of `prereq`, and use `null` if nothing is required.
- Give every prerequisite a `minGrade`, or `null` if SFU states none. "All with a minimum grade of X" applies to each one.
```
**Try it:** in a new session, ask Claude to add CMPT 201 without mentioning the format. Then remove the rule, repeat, and compare.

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
1. Run `npm run course:fetch -- $dept $number`. If it fails, stop and report the error.
2. If it says `prereq` is needed, write it from `prereqText`, in the same format as the other courses.
   Mention any corequisites it printed.
3. Run `npm test`.
4. List prerequisite courses missing from the file, but do not add them.
```
`disable-model-invocation: true` means only you can start it.

**Try it:** `/add-course CMPT 295`, then `/add-course STAT 270`, which has a course you can take at the same time.

## Step 5: Your first agent
Write `.claude/agents/prereq-checker.md`:
```markdown
---
name: prereq-checker
description: Checks that prereq matches prereqText in courses.json. Use after courses are added or changed.
tools: Read, Grep
model: sonnet
---
For each course you are given, read its entry in `src/data/courses.json`.
Work out the and/or logic, minimum grades and same-term courses from `prereqText` first.
Then compare your version with `prereq`. Recommendations should not be in `prereq`.
Report each mismatch with both versions. Never edit files.
```
It has no edit tools, so it can only report. It doesn't need the web, because the script already copied SFU's text exactly. It also starts without the reasoning of the session that added the data, which makes it a better checker.

**Try it:** change one `any` to `all`, then ask "Use the prereq-checker agent on CMPT 225". It should catch the error.

## Step 6: Combine them
1. `/add-course` adds a course, and the rule guides its format.
2. `prereq-checker` verifies it.
3. You run `/code-review`, fix what matters and commit.

Then connect them by adding this last step to `/add-course`:
```markdown
5. Use the prereq-checker agent on $dept $number. Report what it finds, and ask before fixing anything.
```

### Lower-division courses to add
From the [Computing Science Major, Spring 2027 calendar](https://www.sfu.ca/students/calendar/2027/spring/programs/computing-science/major/bachelor-of-science-or-bachelor-of-arts.html). Ticked courses are already in `courses.json`.

**All of:**
- [x] CMPT 105W: Social Issues and Communication Strategies in Computing Science
- [x] CMPT 120: Introduction to Computing Science and Programming I
- [x] CMPT 125: Introduction to Computing Science and Programming II
- [x] CMPT 201: Systems Programming
- [x] CMPT 210: Probability and Computing
- [x] CMPT 225: Data Structures and Programming
- [x] CMPT 276: Introduction to Software Engineering
- [x] CMPT 295: Introduction to Computer Systems
- [x] MACM 101: Discrete Mathematics I
- [x] STAT 271: Probability and Statistics for Computing Science

**One first calculus course:**
- [x] MATH 150: Calculus I with Review
- [x] MATH 151: Calculus I

**One second calculus course:**
- [x] MATH 152: Calculus II

**One linear algebra course:**
- [x] MATH 232: Applied Linear Algebra
- [x] MATH 240: Algebra I: Linear Algebra

- Add both options in a group. In the app, choose your program, then tick "Plan to take" on the option you want.
- SFU also accepts MATH 154 or 157 for first calculus and MATH 155 or 158 for second, but only with a B+ or better and the school's permission. They are left out here.
- SFU requires a CGPA of at least 2.40 for 200-level and higher CMPT courses. The app doesn't check this.
- Requirements can change between calendars. Confirm with an advisor which calendar applies to you.

To check for changes at SFU later, run `course:fetch` on a course again: it tells you if the text changed.

## Step 7: More than one program
Choose a major and see what you still need to graduate. Claude built the app part with the Computing Science major; you build the Claude Code part and use it to add Software Systems.

**How the data works:** `npm run program:fetch -- <calendar> <program path>` copies SFU's calendar page. The path is the end of the page's address, after `/programs/` and without `.html`.

| File | Contents |
|---|---|
| `src/data/programs.json` | SFU's `text`, copied by the script, and `requirements`, written by Claude from that text |
| `src/data/catalog.json` | Title and units of every course the programs mention, written by the script |

**Calendars share versions.** SFU publishes a calendar every term, but often changes nothing. Each entry in `programs.json` is one version, listing every calendar with the same text. Fetching a calendar that matches needs no translation; for one that doesn't, the script lists what changed from the closest version.

Each requirement has an `id`, a `title`, the lines of `text` it comes from, and one `rule`:

| Rule | Meaning |
|---|---|
| `{ "all": [...] }` | Every course |
| `{ "count": 1, "of": [...] }` | At least that many of the courses |
| `{ "units": 12, "minLevel": 400, "subjects": ["CMPT"], "exclude": [...] }` | That many units. Every filter is optional, and `of` limits it to listed courses |
| `{ "areas": 4, "of": { "Area name": [...] }, "mustInclude": [...] }` | Courses from that many different areas |
| `{ "either": [rule, rule] }` | Any one of these rules |
| `{ "manual": true }` | Unclear, or something the app can't check. You tick it off |

**Your exercises**, each modelled on one you already wrote:
1. **Rules (done):** `course-data.md` now covers only `src/data/courses.json`, and `program-data.md` covers `src/data/programs.json`.
2. **Skill:** write `/add-program`, which takes a calendar and a path. Its steps:
   1. Run `program:fetch`. If it fails, stop and report the error.
   2. If it says the calendar is already covered, say so and stop.
   3. Otherwise write `requirements`, starting from the closest version if one is named.
   4. Run `npm test`.
   5. List required courses missing from `courses.json`, but do not add them.
   6. Use the `program-checker` agent on that program and calendar. Report what it finds, and ask before fixing anything.
3. **Agent:** write `program-checker`, which compares `requirements` with `text` for the program and calendar it is given.
4. **Try it:** `/add-program 2027/spring software-systems/major/bachelor-of-science`. Its capstone, "EITHER ... OR two of", is the hard part. Then add `2026/fall`, which should need no translation.

## Step 8: Optional accounts
Nobody has to sign up. It's for you now, and possibly for employers and other students later, so it is built as if strangers will use it.

| | Without an account | With an account |
|---|---|---|
| Progress saved in | This browser (localStorage) | The database, on any device |
| Export and import | Yes | Yes |

**Services**

| Part | Choice | Why |
|---|---|---|
| Code | GitHub | Employers can read it, including `.claude/` |
| Live app | Vercel, free Hobby plan | It can pass sign-in through the app's own address; GitHub Pages can't |
| Sign-in and database | Neon project `sfu-roadmap`, with Google sign-in | The app never handles passwords. Free for up to 60,000 users a month |

**Safari:** Neon's sign-in cookie comes from a different address from the app's, and Safari can block it. Passing sign-in through the app's own address is the usual fix, but it has to be tested.

**Stages**
1. **Prove sign-in works.** Put a small version online and test Google sign-in in Chrome and Safari. If Safari fails, rethink before building more. Also find out how users can delete their own sign-in record (name and email), which Neon doesn't document.
2. **Database.** One table with one row per person, holding only their progress. Row-level security lets each person read and change only their own row. Test with two accounts that neither can see or change the other's.
3. **App.**
   - Sign in, sign out and "Delete my data".
   - On first sign-in, offer to copy this browser's progress into the account. If the account already has progress, ask which to keep.
   - If two devices disagree, ask which to keep. Never overwrite silently.
   - Course data stays in `courses.json`.
4. **For employers.** A "Try with sample progress" button that doesn't replace saved progress, and a real README.

**Before sharing the link**
- **Done:** both Neon branches use your own Google key, and the Google app is published. Google may show the `neon.tech` address instead of the app's name until its branding is verified, which is optional.
- **Done:** the privacy page is live at `/privacy.html`. Update it whenever what the app saves changes.
- **Done:** email sign-up is off, for passwords and for emailed codes, so Google is the only way in.
- **Done:** the live database refuses sign-ins from `localhost`. `npm run dev` uses a separate copy, the Neon branch `test`.
- **Done:** the test accounts are deleted from the live database.
- **Set, but not enforced by Neon yet:** only the app's own address may use the live Data API from a browser. On Dec 25, 2026 it still answered every site. Sign-in and row-level security still protect the data. Check again before launch.
- **Done on the test copy:** a brand-new Google account can sign up. The live database has the same sign-up settings.
- Never commit passwords or secret keys. Anything in a `VITE_` variable is public.

**Your part**
- Create a Vercel account and, later, a Google sign-in key.
- Write a rule in `.claude/rules/` for how Claude may touch the database, such as asking before any change to real data.

## Step 9: Roadmap graph
A NeetCode-style roadmap: courses are boxes, arrows run from prerequisite to course, and color shows completed, available or locked. Claude builds it.

**What it shows**
- With a program chosen: its courses that are in `courses.json`, plus any others you plan to take or have a grade in. Without one: every course.
- Once you pick or complete one option in a group, such as MATH 151, the other option disappears unless you also have a grade in it or plan to take it.
- Options outside the graph, such as ENSC 251 for CMPT 225, are not drawn. The course's details always show SFU's full text.

**Arrows**
- Built from `prereq` each time, never stored.
- Solid means required. Dashed means "one of", and turns solid when only one option is left in the graph.
- Requirements that aren't courses, such as "One W course", appear as a small mark on the box and in its details.

**Using it**
- Click a course to highlight what it needs and what it unlocks, and to open its details: SFU's text, grade, and "Plan to take".
- Switch between Graph and List. The list stays, because it works better on phones and with screen readers.
- Status is also shown in words, not only by color.

**Files**
- `src/lib/graph.ts`: turns courses into boxes and arrows. Pure logic, with tests. Reuses `isUnlocked` and `meetsGrade`.
- `src/CourseGraph.tsx`: draws them with React Flow (`@xyflow/react`) and `@dagrejs/dagre` for layout. Loaded only when the graph is opened, so the list stays fast.
- `src/CourseCard.tsx`: the course card, moved out of `App.tsx` so the list and the details panel share it.

**Check**
- `npm test`: CMPT 225 gets solid arrows from MACM 101 and CMPT 125 in Computing Science, and MATH 150 and 151 are dashed until one is chosen.
- In the browser: both programs and "None chosen" are readable without overlapping boxes, grades recolor the graph, and it works at phone width.

**Your exercise:** a new Claude Code feature, a **hook**. It's a command Claude Code runs by itself at a set moment. Yours will run `npm test` whenever Claude edits a file in `src/data/`, so the check no longer depends on Claude remembering it.

## Step 10: Extra course data (later)
Keep it out of `courses.json`, because it changes often and is less certain than SFU's requirements. Each file is keyed by course ID or professor name:

| File | Contents | Source |
|---|---|---|
| `src/data/offerings.json` | Terms offered (done), later sections and professors | SFU outlines API |
| `src/data/ratings.json` | Course difficulty, professor ratings | Other platforms |

- Record `source` and `fetchedAt`: once for `offerings.json`, which is always replaced whole, and on every entry for ratings.
- Past terms suggest when a course runs; they don't guarantee it.
- Before collecting ratings, check each platform's terms and whether it has an API. If automated collection isn't allowed, enter the few you need by hand.
- Write a separate rule for these files, as you did for programs in Step 7.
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
- `npm test`: CMPT 225 is locked with only MACM 101 completed, and unlocked with MACM 101 + CMPT 125 or with ENSC 251 + ENSC 252, all at C- or better. A D in MACM 101 keeps it locked.
- `npm run dev`: entering grades unlocks the right ones.
- The rule, skill and agent each pass their "Try it" test.
- Before enrolling, confirm the order with SFU's current calendar or an advisor. Outlines describe past offerings, and transfer credit or admission conditions can change your path.
