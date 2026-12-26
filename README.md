# SFU Roadmap

Shows which Simon Fraser University courses you can take next, suggests an order term by term, and tracks what your program still requires.

**[Try it with example progress](https://sfu-roadmap.vercel.app/?example)** or [start your own](https://sfu-roadmap.vercel.app). No account needed.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/roadmap-dark.png">
  <img src="docs/roadmap-light.png" alt="Courses as boxes connected by lines, coloured by completed, available and locked, with a progress circle at the side">
</picture>

> A personal project, not affiliated with SFU. It is a planning aid: confirm your plan with SFU's calendar or an advisor.

## What it does

### Roadmap
Draws your program's courses and what leads to what. Click a course to see what it needs, what it leads to and when it usually runs, and to enter your grade.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/course-dark.png">
  <img src="docs/course-light.png" alt="CMPT 354 selected: its prerequisites and the course it leads to are highlighted, with details at the side">
</picture>

### Requirements
Shows how far your grades, and your plan, go toward each graduation requirement.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/requirements-dark.png">
  <img src="docs/requirements-light.png" alt="Graduation requirements with progress bars, 3 of 15 met">
</picture>

### Plan
Puts your remaining courses in order, in the terms SFU usually offers them. You choose the first term, how many courses to take per term, and whether to study in summer.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/plan-dark.png">
  <img src="docs/plan-light.png" alt="Suggested courses for each term, from Spring 2027 to Fall 2028">
</picture>

### On any device
On a phone, the roadmap becomes a list of steps. Your progress stays in your browser, and you can save it to a file. Sign in with Google if you want the same progress on every device.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/phone-dark.png">
  <img src="docs/phone-light.png" width="300" alt="The roadmap on a phone, with courses grouped into steps">
</picture>

### Courses covered
It covers two programs, Computing Science and Software Systems (both BSc), and 79 courses. Requirements are included for every calendar from Fall 2023 to Spring 2027, so you can pick the term you started.

## How it works

Scripts copy facts from SFU's course outlines and calendar into JSON files, and SFU's sentences are then translated into data. For example, "MACM 101 and (CMPT 125 or CMPT 135)" becomes a tree of `all` and `any` groups. Tests check the shape of that data, and a separate review compares its meaning with SFU's text.

| Part | Where |
|---|---|
| Prerequisites and the suggested order | [`src/lib/prereqs.ts`](src/lib/prereqs.ts) |
| Graduation requirements | [`src/lib/programs.ts`](src/lib/programs.ts) |
| Which terms a course usually runs in | [`src/lib/offerings.ts`](src/lib/offerings.ts) |
| What the roadmap shows | [`src/lib/graph.ts`](src/lib/graph.ts) |
| Keeping progress the same on every device | [`src/lib/sync.ts`](src/lib/sync.ts) |
| Database table and its security | [`db/001_progress.sql`](db/001_progress.sql) |

There is no server of our own: the browser talks to a Neon Postgres database directly, and row-level security limits each person to their own row. If two devices change the same progress, the app asks which to keep instead of choosing silently.

Built with React, TypeScript, Vite, React Flow, Vitest and Neon, and hosted on Vercel.

## Run it

You need a recent version of [Node.js](https://nodejs.org).

```bash
npm install
npm run dev     # then open http://localhost:5173
npm test
```

To update the course data from SFU:

```bash
npm run offerings:fetch            # terms each course was listed in
npm run course:fetch -- CMPT 225   # one course
```

After a course is added, or SFU changes its prerequisites, `npm test` fails until they are translated again by hand.

Signing in on `localhost` uses a separate test database, which may be cleared at any time.

## Limits

- Terms are a guess from past listings. SFU can cancel a course or change when it runs.
- Some requirements, such as GPA and transfer credit, have to be ticked off by hand.
- A few courses are left out because SFU has no recent outline for them. Others are marked "Not listed" because SFU hasn't offered them for two years.

## Built with Claude Code

I built this to learn [Claude Code](https://claude.com/claude-code). Claude wrote the app code. I directed the project, and wrote the [rules](.claude/rules), [skills](.claude/skills), [agents](.claude/agents) and [hook](.claude/hooks) that guide how Claude works on it, with Claude reviewing them. [PLAN.md](PLAN.md) records the steps.
