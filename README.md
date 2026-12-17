# Two centuries of learning to read

An interactive data story about the share of the world's adults who can read, from 1820 to 2024. Made by Tideline Learning Studio for teacher professional development and high school world history classes.

Open `index.html` in a browser. It works straight from disk; no build step or server is needed.

## The story

A scroll-driven story in 5 steps around one line chart that stays on screen:

1. The starting point: the 1820 world value as a big number.
2. The line draws itself forward to 1900.
3. The line continues to 2024, with notes at 1910, 1950 (a dip that reflects how hard literacy is to measure) and 1975.
4. Italy, Mexico and India: very different starting points.
5. Explore: learners pick up to 3 countries from a searchable list.

Every chart state has a one-sentence summary (shown under each step and announced to screen readers) and a Show table button.

Hover over or tap any dot to see its exact value. In step 5, the picked countries are saved in the page address, so a link like `index.html#explore=Egypt,India&highlight=Egypt` opens straight to that comparison. The Copy a link button copies it.

## For teachers

The **For teachers** section on the page has learning goals, a discussion question for each step, a claim, evidence and caveat activity, and a suggested lesson sequence. `worksheet.html` is a student worksheet that prints on 2 Letter pages, and `answer-key.html` is its answer key.

## Files

| File | What it is |
| --- | --- |
| `index.html`, `story.css`, `story.js` | The story page. Plain HTML, CSS and JavaScript with inline SVG. No libraries. |
| `worksheet.html`, `worksheet.js` | The printable student worksheet. `worksheet.js` also runs the answer key page. |
| `answer-key.html` | The worksheet answer key, kept off the student pages. |
| `docs/PILOT.md` | Plan for a first classroom trial: setup, lesson flow, what to watch for, feedback questions. |
| `data.js` | Shared data helpers: parses the CSV and fills every number on both pages from it. |
| `tokens.css`, `components.css`, `CLAUDE.md`, `scripts/check.cjs` | From the Tideline brand kit (`jettonmeador/brand-kit`). `tokens.css` and `CLAUDE.md` include the new chart tokens from its `claude/chart-tokens` branch. |
| `assets/logo-lockup.svg`, `favicon.*` | Brand assets, also from the brand kit. |
| `data/` | The CSV, the OWID download it's built from, and a note on source and license. See `data/README.md`. |
| `data/NUMBERS.md` | Every number on the page and the CSV row it comes from. |
| `scripts/build-data.cjs` | Builds `data/literacy.csv` from the OWID download. |
| `scripts/audit-numbers.cjs` | Fails if any number on the story page or worksheet doesn't trace to the CSV. |

## Checks

```bash
npm install
npm test            # brand check on both pages (contrast, phone width, tokens) and number audit
```

Data: Our World in Data, CC BY 4.0.
