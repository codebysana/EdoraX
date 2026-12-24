# General-purpose learning blocks

Ten portable canvas renderers that any course can use, from cloud architecture to fitness, sales or finance. Each one is a ```` ```canvas ```` fence in the chapter: plain YAML (or JSON) data, no JSX, no code. The chapter is stored in the database as text, so every block is stored as code, never as a picture.

Preview them all at `/zz-learning-blocks` (dev page, no login).

| Renderer | Use it to | Interaction |
| --- | --- | --- |
| `architecture` | Show a system: parts, arrows, networks inside networks | Tap a part for details, drag to move, moving traffic dots |
| `chart` | Show data as a pie, bar or line chart | View only, or guess the hidden values, then reveal |
| `guess-reveal` | Make the learner commit to a number before the answer | Slider, lock, then see the gap |
| `scale-picker` | Teach "how much": tone, effort, detail, risk | Explore each point, then pick the best one for a situation |
| `log-explorer` | Practise finding the cause in a log | Filter by level, search, tap the line, check |
| `command-explainer` | Explain a command part by part | Tap a part, arrow keys, "Explain all" |
| `role-play` | Practise a conversation (customer, manager, patient) | Branching chat, read aloud, answer by voice |
| `self-check-cards` | Recall practice | Flip, "I knew it" or "Not yet", review the misses |
| `plot` | Show how a line, a curve or an average answers to the data | Drag an end of the line, a dot, a ball or a border; Step |
| `grid` | Teach a table as rows, columns, a sum of products or a picture | Tap a row, a column or a cell |

The step-by-step diagram is not a new renderer: a ```` ```flow ```` fence with a `packet:` line already steps through with Back and Next (see `diagram-components-plan.md`).

## Rules that apply to every block

- `title` and `limits` are required. `limits` says what the picture leaves out, in one or two sentences.
- Publishing (`courses:check`) refuses an unknown `renderer` or a missing `title` or `limits`.
- The reader checks the data against the renderer's schema and its cross-checks (for example, "an arrow points to a part that does not exist"). Bad data shows a quiet note instead of a broken block, and the problems are listed in the browser console in development.
- Every block works at 375 px, in light and dark mode, with the keyboard, and with reduced motion.
- A wrong answer is amber, never red.

## architecture

AI or an author writes the system as data. The reader lays it out left to right, or top to bottom when the panel is narrow (a phone).

```canvas
renderer: architecture
title: Web app with a load balancer
limits: One region only. It leaves out DNS, backups and monitoring.
nodes:
  - { id: users, type: client, label: Users }
  - { id: lb, type: balancer, label: Load balancer, tech: ALB, desc: Spreads requests across the app servers. }
  - { id: app1, type: compute, label: App server 1, tech: Node.js }
  - { id: app2, type: compute, label: App server 2, tech: Node.js }
  - { id: db, type: database, label: Managed database, tech: PostgreSQL }
  - { id: mail, type: external, label: Email service }
edges:
  - { from: users, to: lb, label: HTTPS }
  - { from: lb, to: app1 }
  - { from: lb, to: app2 }
  - { from: app1, to: db, label: SQL }
  - { from: app2, to: db, label: SQL }
  - { from: app2, to: mail }
groups:
  - { id: private, label: Private subnet, members: [app1, app2] }
  - { id: vpc, label: VPC, members: [lb, private, db] }
```

- `type`: `client`, `dns`, `cdn`, `firewall`, `limiter`, `balancer`, `gateway`, `compute`, `function`, `worker`, `cache`, `database`, `nosql`, `search`, `queue`, `stream`, `storage`, or `external`. The icons are the design lab's icons, so diagrams and labs match.
- Limits: 2 to 30 parts, up to 60 arrows, up to 12 groups. Names up to 40 characters, arrow labels up to 24.
- Groups can hold groups. A part can be in only one group.
- `x` and `y` (grid units: column and row) fix a part's place. An author can drag parts in the reader, then press "Copy code" to get the same diagram with `x` and `y` filled in.
- Cards grow to fit their names, so text never leaves a card.

## chart

```canvas
renderer: chart
title: Online sales catch up
limits: Made-up shop data. One year only.
chart: line            # pie | bar | line
mode: guess            # view (default) | guess
prefix: "$"
unit: k
categories: [Jan, Feb, Mar, Apr, May, Jun, Jul, Aug]
series:
  - { id: online, label: Online, values: [42, 45, 51, 48, 56, 61, 64, 70] }
  - { id: store, label: In store, values: [58, 55, 57, 60, 59, 62, 60, 58] }
guess: { series: online, from: 6 }
answerNote: Online kept growing and passed in-store sales in July.
source: Example data
```

- Pie: `slices: [{ id, label, value }]` (2 to 6). In guess mode the learner splits 100%.
- Bar: `categories` (2 to 8) and `series` (1 to 3). Line: `categories` (3 to 24) and `series` (1 to 3).
- Guess mode hides values from `guess.from` and asks the learner to set them with sliders or by dragging. `tolerance` sets what counts as close.
- Colours follow a fixed order, there is a legend for 2 or more series, and a hidden table gives the values to screen readers.

## guess-reveal

```canvas
renderer: guess-reveal
title: Guess the number
limits: Rounded numbers. A real line rarely reaches its full speed.
questions:
  - question: "You download a 1 GB file on a 100 Mbit/s line. How many seconds, at best?"
    min: 0
    max: 300
    step: 5
    unit: " s"
    answer: 80
    tolerance: 10
    explanation: "1 GB is 8,000 megabits. 8,000 divided by 100 is 80 seconds."
    source: Example
```

1 to 6 questions. The slider starts at `min`, so the learner has to move it. A single question shows no counter.

## scale-picker

```canvas
renderer: scale-picker
title: Message tone
limits: Two situations only. Real readers vary.
ends: [More blunt, More polite]
frame: Your message
keys: { good: Clear ask, weak: Hedging, bad: Harsh }
points:
  - { label: Blunt, text: "[[bad:Release is late. Not my problem.]]", result: They feel blamed., mood: bad }
  - { label: Direct, text: "It moves to Thursday. [[good:Can you tell the client?]]", result: Fast and clear., mood: good }
  - { label: Over-polite, text: "[[weak:So sorry to bother you,]] maybe a delay?", result: They are not sure what to do., mood: weak }
situations:
  - { label: To a teammate, prompt: Your teammate needs to know the release is late. How do you say it?, best: [1], why: A teammate wants the facts and the ask. }
```

3 to 7 points, 1 to 6 situations. `[[good:...]]`, `[[weak:...]]` and `[[bad:...]]` mark words in an example. `code: true` shows the example in a monospace panel (for commit messages or config).

## log-explorer

```canvas
renderer: log-explorer
title: Find the first failure
limits: A real log has thousands of lines.
lines:
  - { id: l1, time: "14:09:41", level: info, source: deploy, text: checkout v2.3 rolled out }
  - { id: l2, time: "14:09:58", level: error, source: checkout, text: "db pool exhausted: 20 of 20 in use" }
  - { id: l3, time: "14:10:02", level: error, source: web, text: POST /checkout 500 5012ms }
question: { prompt: Which line shows the real cause?, answer: [l2], why: The pool ran out first. The 500s come after it. }
```

3 to 80 lines; `level` is `debug`, `info`, `warn` or `error`; 1 to 3 answer lines.

## command-explainer

```canvas
renderer: command-explainer
title: Read a copy command
limits: Only the common flags.
prompt: "$"
parts:
  - { text: cp, kind: command, explain: Copy files. }
  - { text: "-r", kind: flag, explain: Copy folders and everything inside them. }
  - { text: notes/, kind: path, explain: The folder to copy. }
```

`kind`: `command`, `flag`, `argument`, `pipe`, `path` or `other`. `tight: true` joins a part to the one before it with no space. `examples` adds more commands behind a switcher; `output` shows sample output.

## role-play

```canvas
renderer: role-play
title: Calm an upset customer
limits: A real customer does not pick from three lines.
character: { name: Sara Khan, role: Customer }
learnerRole: You, the support agent
goal: Keep Sara as a customer.
start: open
nodes:
  open:
    says: My order is two weeks late.
    choices:
      - { text: I am sorry. Let me check it now., next: happy, tone: good, feedback: You own the problem. }
      - { text: Delays happen., next: lost, tone: weak, feedback: This brushes her off. }
  happy: { says: Thank you., ending: { verdict: Customer kept, tone: good, summary: You said sorry, then acted. } }
  lost: { says: I want to cancel., ending: { verdict: Customer lost, tone: warn, summary: She felt ignored. } }
```

2 to 30 nodes. A node has 2 to 4 `choices` or an `ending`. The check refuses unknown `next` ids, unreachable nodes and dead ends. "Read aloud" uses the browser's speech; "Answer by voice" uses speech recognition and picks the closest reply by word overlap. Both appear only in browsers that support them. No AI call is made.

## self-check-cards

```canvas
renderer: self-check-cards
title: HTTP status codes
limits: Recall on a card is not the same as using it at work.
deckLabel: Status codes
cards:
  - { id: "200", front: What does 200 mean?, back: OK. The request worked. }
  - { id: "404", front: What does 404 mean?, back: Not found., hint: The page is missing. }
```

2 to 20 cards. At the end the learner can review only the "Not yet" cards.

## plot

A plot has dots on two axes and exactly one thing to drag.

Drag either end of a line, with a square on each miss (chapter 4.4):

```canvas
renderer: plot
title: Drag the line until it fits
limits: Six made-up houses. Real prices depend on much more than area.
x: { label: Area in square feet, min: 600, max: 2200 }
y: { label: Price in dollars, max: 345000 }
points: [[1000, 150000], [1500, 215000], [800, 105000], [2000, 300000], [1200, 178000], [1700, 255000]]
line: { left: 210000, right: 170000, squares: true }
say: "Slope: {slope} dollars for each square foot. Average square: {error}."
done: "This is as good as a straight line gets here. Slope: {slope} dollars for each square foot."
```

Drag a ball along the error curve, or press Step (chapter 5.3):

```canvas
renderer: plot
title: Walk down the valley
limits: Six made-up houses. The starting value of the line stays fixed, so only the slope moves.
x: { label: "Slope: dollars for each square foot", min: -20, max: 335 }
y: { label: Error }
valley:
  points: [[1, 150], [1.5, 215], [0.8, 105], [2, 300], [1.2, 178], [1.7, 255]]
  start: -14.615
  at: 0
  tangent: true
  step: { size: 0.1, big: { size: 0.6, min: -600, max: 700 } }
say: "Slope {x}. The way down is to the {way}."
done: "Slope {x}. The valley is flat here, so no step goes lower."
```

Drag one house up into a mansion (chapter 3.1):

```canvas
renderer: plot
title: One mansion moves in
limits: Seven made-up houses. A real street has many more.
x: { label: Area in square feet, min: 600, max: 2800 }
y: { label: Price in dollars, max: 2000000 }
points: [[1000, 150000], [1500, 215000], [800, 105000], [2000, 300000], [1200, 178000], [1700, 255000]]
drag: { label: House G, from: [2500, 200000], follow: [mean, median] }
say: "House G costs {value}. The mean is {mean}. The median is {median}."
hint: Drag house G up until it is a mansion.
```

Drag one house up and watch the best line swing (chapter 4.5):

```canvas
renderer: plot
title: One mansion pulls the line
limits: Seven made-up houses. With thousands of sales, one mansion pulls much less.
x: { label: Area in square feet, min: 600, max: 2400 }
y: { label: Price in dollars, max: 2000000 }
points: [[1000, 150000], [1500, 215000], [800, 105000], [2000, 300000], [1200, 178000], [1700, 255000]]
drag: { label: House G, from: [2100, 315000], follow: [line] }
say: "With house G, the best slope is {slope} dollars for each square foot. Without it: {without}."
hint: Drag house G up until it is a mansion.
```

Drag one dot away from the others (chapter 3.5):

```canvas
renderer: plot
title: One house changes the correlation
limits: Seven made-up houses. With thousands of sales, one house changes much less.
x: { label: Area in square feet, min: 600, max: 2200 }
y: { label: Price in dollars, max: 345000 }
points: [[1000, 150000], [1500, 215000], [800, 105000], [2000, 300000], [1200, 178000], [1700, 255000]]
drag: { label: House G, from: [1400, 205000], follow: [correlation] }
say: "Correlation with house G: {correlation}. Without it: {without}."
hint: Drag house G away from the other houses.
```

Drag a border between the dots:

```canvas
renderer: plot
title: Split the houses in two
limits: Six made-up houses and one split. A real tree makes many splits.
x: { label: Area in square feet, min: 600, max: 2200 }
y: { label: Price in dollars, max: 345000 }
points: [[1000, 150000], [1500, 215000], [800, 105000], [2000, 300000], [1200, 178000], [1700, 255000]]
cut: { at: 900 }
say: "Smaller houses cost {left} on average, and the others {right}. Average squared miss: {error}."
done: "Best split: {x} square feet. No other border leaves smaller misses. Averages: {left} and {right}."
```

- `x: { label, min, max }` and `y: { label, min, max }`. `y.min` starts at 0. Tick marks are chosen for you.
- `points`: 2 to 8 dots as `[x, y]`.
- `line: { left, right, squares }`: `left` and `right` are the heights of the line at `x.min` and `x.max`.
- `drag: { label, from, follow }`: one more dot that moves up and down. `follow` is what answers to it: `[mean]`, `[median]`, `[mean, median]`, `[line]` (the best straight line with this dot, and a dashed one without it) or `[correlation]` (a scale from -1 to 1, and the dot also moves sideways). A drag has no `done`.
- `valley: { points, start, at, tangent, step }`: x is the slope of a line whose starting value is fixed, and the curve is the average squared miss on `points`. Write these points in small units (thousands), or the step size has to be tiny. `step.big` adds a "Big steps" switch with its own size and a wider x. A valley has no `y.max` and must have `done`.
- `cut: { at }`: a border at one x value. Each side is predicted by its own average.
- `say` is the sentence under the picture, and `done` replaces it at the best place. They can use `{slope}`, `{start}` and `{error}` for a line; `{value}`, `{mean}` and `{median}` for a dot, or `{value}`, `{slope}` and `{without}` with `[line]`, or `{value}`, `{correlation}` and `{without}` with `[correlation]`, where `{without}` is the same number without the dragged dot; `{x}`, `{way}` and `{error}` for a valley; `{x}`, `{left}`, `{right}` and `{error}` for a cut. A negative number reads "minus 171".

## grid

Tap a row, a column or a number, then add a house and a fact (chapter 2.3):

```canvas
renderer: grid
title: Six houses, four facts each
limits: Made-up houses. The price is left out, because it is the answer to predict.
columns: [Area, Rooms, Carports, Age]
rows:
  - { label: House A, values: [1000, 3, 1, 20] }
  - { label: House B, values: [1500, 4, 1, 10] }
  - { label: House C, values: [800, 2, 0, 35] }
  - { label: House D, values: [2000, 5, 2, 5] }
  - { label: House E, values: [1200, 3, 1, 15] }
  - { label: House F, values: [1700, 4, 2, 8] }
addRow: { button: Add a house, label: House G, values: [1400, 3, 1, 12] }
addColumn: { button: Add a fact, label: Baths, values: [1, 2, 1, 3, 2, 2, 2] }
say:
  row: "Row {index} is {label}: {values}. One row is one house."
  column: "Column {index} is {label}: {values}. One column is one fact."
```

Tap each column to multiply it by its weight and add it (chapter 4.6):

```canvas
renderer: grid
title: Build the price of house A
limits: The weights are made up and rounded. A real model finds them from many sales.
columns: [Area, Rooms, Carports, Age]
rows:
  - { label: House A, values: [1000, 3, 1, 20] }
weights: { start: 10000, values: [120, 8000, 5000, -300], result: Price in dollars }
```

Tap each house to multiply its row by the same weights (chapter 4.7):

```canvas
renderer: grid
title: Price every house with the same weights
limits: The weights are made up and rounded. A real model finds them from many sales.
columns: [Area, Rooms, Carports, Age]
rows:
  - { label: House A, values: [1000, 3, 1, 20] }
  - { label: House B, values: [1500, 4, 1, 10] }
  - { label: House C, values: [800, 2, 0, 35] }
  - { label: House D, values: [2000, 5, 2, 5] }
  - { label: House E, values: [1200, 3, 1, 15] }
  - { label: House F, values: [1700, 4, 2, 8] }
weights: { start: 10000, values: [120, 8000, 5000, -300], result: Price }
say: { row: "{label} costs {total} dollars." }
```

Tap squares to paint a picture (chapter 11.1):

```canvas
renderer: grid
title: A picture is a table of numbers
limits: A digit drawn by hand for this page, not one from a real dataset.
paint:
  max: 16
  tap: [0, 8, 16]
  cells:
    - [0, 3, 14, 16, 16, 16, 9, 0]
    - [0, 2, 8, 8, 8, 14, 15, 0]
    - [0, 0, 0, 0, 1, 14, 9, 0]
    - [0, 0, 0, 0, 9, 15, 2, 0]
    - [0, 0, 0, 2, 15, 8, 0, 0]
    - [0, 0, 0, 8, 15, 1, 0, 0]
    - [0, 0, 0, 13, 10, 0, 0, 0]
    - [0, 0, 2, 16, 6, 0, 0, 0]
say: { cell: "Row {row}, column {column} is now {value}. The picture is still 64 numbers." }
```

- `columns`: 2 to 5 names of up to 8 letters. `rows`: 1 to 8, each with a `label` of up to 10 letters and one value per column.
- `addRow` and `addColumn` each add a button. `addColumn.values` needs a value for every row, with the added row last.
- `weights: { start, values, result }`: the sum begins at `start`, and `result` names the finished sum. With one row, the learner taps the columns one by one. With 2 to 8 rows, a tap on a row works out its whole sum: use at most 4 columns, and a `result` of at most 8 letters, because it heads the column of answers.
- `paint: { cells, max, tap }`: 8 rows of 8 numbers from 0 to `max`. A tap moves a square to the next value in `tap`.
- `say.row`, `say.column` and `say.cell` replace the built-in sentences. Rows and columns count from 0, as in Python. With `weights`, one row uses `say.column` (`{label}`, `{value}`, `{weight}`, `{product}`), and several rows use `say.row` (`{label}`, `{total}`).

## Where the code is

- Model (schema, checks, pure functions): `packages/learning-ui/src/canvas/models/<renderer>.ts`
- Component: `packages/learning-ui/src/canvas/primitives/<renderer>.tsx`, with a spec next to it (`<renderer>.spec.md`)
- Tests: `frontend/tests/unit/canvas/<renderer>.test.ts`
- Registration: `PORTABLE_CANVAS_RENDERERS` in `models/portable.ts`, the switch in `canvas/InteractiveCanvas.tsx`, and `PORTABLE_CANVAS_RENDERER_NAMES` in `server/src/shared/mdx/canvas-tags.ts` (run `pnpm sync-shared` in `server/`).
