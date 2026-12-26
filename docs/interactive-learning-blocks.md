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
| `plot` | Show how a line, a curve or an average answers to the data | Drag an end of the line, a dot, a ball, a border, a group or a curve; Step, Try it, Draw, or add a tree or a neuron |
| `grid` | Teach a table as rows, columns, a sum of products, a picture or word counts | Tap a row, a column or a cell; type a message |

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

Pull one group of prices apart (chapter 3.2):

```canvas
renderer: plot
title: Same average, different street
limits: Ten made-up prices. The spread is the standard deviation, worked out as np.std does.
x: { label: Two streets }
y: { label: Price in thousands of dollars, max: 400 }
spread:
  groups:
    - { label: Street A, values: [190, 195, 200, 205, 210] }
    - { label: Street B, values: [190, 195, 200, 205, 210] }
say: "Both streets have a mean of {mean}. Spread of street A: {first}. Spread of street B: {second}."
hint: Drag the most expensive house on street B up.
```

Try slopes, and let each one leave a dot (chapter 5.1):

```canvas
renderer: plot
title: Every slope has an error
limits: Six made-up houses. The starting value of the line stays fixed, so only the slope changes.
x: { label: "Slope: dollars for each square foot", min: 80, max: 220 }
y: { label: Error }
valley:
  points: [[1, 150], [1.5, 215], [0.8, 105], [2, 300], [1.2, 178], [1.7, 255]]
  start: -14.615
  at: 100
  tries: true
say: "A slope of {x} gives an error of {error}."
done: "A slope of {x} gives an error of {error}. That is close to the bottom of the valley."
```

Bend a curve until it knows every dot (chapter 6.1):

```canvas
renderer: plot
title: A curve that memorises
limits: Twelve made-up houses to learn from and five new ones. Hollow dots are the new houses.
x: { label: Area in square feet, min: 600, max: 2200 }
y: { label: Price in dollars, max: 400000 }
points: [[700, 112000], [800, 98000], [950, 152000], [1050, 138000], [1200, 196000], [1300, 168000], [1450, 231000], [1550, 205000], [1700, 262000], [1800, 241000], [1950, 318000], [2100, 292000]]
bend:
  fresh: [[850, 118000], [1120, 164000], [1400, 190000], [1620, 246000], [1880, 281000]]
  max: 11
say: "Area columns: {columns}. Usual miss on the houses it knows: {known}. On new houses: {fresh}."
hint: Drag the ring up to give the line more area columns.
```

Draw the test houses again and again (chapter 6.5):

```canvas
renderer: plot
title: One model, many scores
limits: Forty made-up misses. The dice are fixed, so everyone sees the same draws.
x: { label: Usual miss in thousands of dollars, min: 40, max: 220 }
y: { label: Draws }
draw:
  misses: [12, 18, 25, 31, 36, 40, 44, 48, 53, 57, 61, 66, 70, 75, 80, 84, 89, 94, 99, 104, 109, 115, 121, 127, 133, 140, 147, 155, 163, 172, 182, 193, 206, 220, 237, 258, 285, 320, 372, 460]
  size: 10
say: "Draw {count} scores {score}. So far the same model scored from {low} to {high}."
```

Switch the price axis to percent (chapter 7.3):

```canvas
renderer: plot
title: The same percentage, small and large
limits: Six made-up houses. Each bar adds 25 percent to the price of its house.
x: { label: Area in square feet, min: 500, max: 4500 }
y: { label: Price in dollars, min: 80000, max: 2500000 }
points: [[800, 105000], [1200, 178000], [1700, 255000], [2400, 480000], [3100, 900000], [4200, 1900000]]
percent: { size: 25 }
say: "Every bar is 25 percent. It is {small} dollars on the cheapest house and {large} on the most expensive one."
done: "Now every bar has the same height, because each step up the axis is the same percentage."
```

Drag an S-curve over yes and no (chapter 8.2):

```canvas
renderer: plot
title: From a score to a chance
limits: Twelve made-up customers. The top row said yes, the bottom row said no.
x: { label: Minutes on the last call, min: 0, max: 12 }
y: { label: Chance of a yes }
points: [[1, 0], [2, 0], [2.6, 0], [3.4, 0], [4, 1], [4.8, 0], [5.6, 0], [6.4, 1], [7.2, 0], [8, 1], [9.4, 1], [10.6, 1]]
chance: { middle: 2, sure: 10 }
say: "The chance is 50 percent at {middle} minutes and 90 percent at {sure}. {right} of {count} customers are on the right side."
done: "This curve fits the answers about as well as any S-curve can. The chance is 50 percent at {middle} minutes."
```

Drag a cut-off and watch the money (chapter 8.6):

```canvas
renderer: plot
title: Choose the cut-off from the cost
limits: Twelve made-up customers. A call costs 5 dollars and a yes earns 40.
x: { label: "Chance of a yes, from the model", min: 0, max: 1 }
y: { label: Did they say yes? }
points: [[0.03, 0], [0.06, 0], [0.09, 0], [0.12, 0], [0.18, 1], [0.24, 0], [0.31, 0], [0.38, 0], [0.47, 1], [0.58, 0], [0.7, 1], [0.86, 1]]
profit: { at: 0.5, cost: 5, gain: 40 }
say: "Call everyone from {x} up: {calls} calls, {yes} yes. Profit: {profit} dollars."
done: "The most profit: {profit} dollars, with a cut-off of {x}. That is {calls} calls for {yes} yes."
```

Add trees one by one (chapter 9.3):

```canvas
renderer: plot
title: Many trees, one average
limits: Ten made-up houses and small trees. The dice are fixed, so everyone sees the same trees.
x: { label: Area in square feet, min: 600, max: 2200 }
y: { label: Price in dollars, max: 345000 }
points: [[700, 98000], [850, 131000], [1000, 128000], [1150, 175000], [1300, 168000], [1450, 214000], [1600, 205000], [1750, 262000], [1900, 251000], [2050, 304000]]
trees: { depth: 2 }
say: "{count} trees. The newest tree moved the average by {move} dollars."
```

Move the test year forward (chapter 10.5):

```canvas
renderer: plot
title: A model goes out of date
limits: Made-up numbers. Only the growth is the point here.
x: { label: Test year, min: 2021, max: 2026 }
y: { label: Usual miss in thousands of dollars, max: 240 }
points: [[2021, 30], [2022, 60], [2023, 95], [2024, 130], [2025, 170], [2026, 210]]
path: { at: 2021 }
say: "Tested on {x}, the usual miss is {y} thousand dollars. That is {times} times the first year."
hint: Drag the ring to a later year.
```

Add neurons to a border (chapter 11.4):

```canvas
renderer: plot
title: One neuron draws a line, three can close a shape
limits: Twelve made-up customers. The borders come from three small networks trained on these dots.
x: { label: Visits a month, min: 0, max: 10 }
y: { label: Minutes per visit, max: 10 }
points: [[8.1, 6.1], [6.1, 8.1], [3.4, 7.8], [1.9, 5.3], [2.9, 2.6], [5.5, 1.7], [7.8, 3.3]]
neurons:
  yes: [[4.2, 5.3], [5.2, 6], [6.1, 5.2], [4.7, 4.2], [5.8, 4.2]]
  steps:
    - [[9.3, 0], [10, 0], [10, 10], [0, 10], [0, 9.3]]
    - [[10, 2.5], [10, 4.8], [6.6, 6.1], [0, 8.5], [0, 6.1], [4.8, 4.3]]
    - [[5.4, 2.7], [6.4, 3.6], [7, 4.4], [7.2, 5.2], [7.1, 6], [6.7, 6.4], [5.2, 6.8], [4.1, 6.8], [3.2, 6.4], [3, 5.6], [3.2, 4.8], [3.7, 4], [4.4, 3.1], [5.1, 2.7]]
say: "Neurons: {neurons}. {right} of {count} customers are on the right side."
done: "Neurons: {neurons}. All {count} customers are on the right side."
```

Drag a border through ten houses (chapter 9.2):

```canvas
renderer: plot
title: How a tree picks its question
limits: Ten made-up houses and one split. A real tree makes many splits.
x: { label: Area in square feet, min: 600, max: 2200 }
y: { label: Price in dollars, max: 345000 }
points: [[700, 98000], [850, 131000], [1000, 128000], [1150, 175000], [1300, 168000], [1450, 214000], [1600, 205000], [1750, 262000], [1900, 251000], [2050, 304000]]
cut: { at: 900 }
say: "Smaller houses cost {left} on average, and the others {right}. Average squared miss: {error}."
done: "Best question: is it smaller than {x} square feet? No other border leaves smaller misses."
```

Read an estimate off the line (chapter 4.3):

```canvas
renderer: plot
title: The line is a function
limits: Six made-up houses. The line gives an estimate for every area, also for houses nobody has seen.
x: { label: Area in square feet, min: 600, max: 2200 }
y: { label: Price in dollars, max: 345000 }
points: [[1000, 150000], [1500, 215000], [800, 105000], [2000, 300000], [1200, 178000], [1700, 255000]]
read: { at: 1400 }
say: "Put in {x} square feet, and the function gives back {y} dollars."
```

Drag one arrow and watch its cosine with another:

```canvas
renderer: plot
title: Same direction, similar meaning
limits: Two numbers for each text, so that you can see them. A real model gives each text hundreds of numbers.
x: { label: First number, min: -5, max: 7 }
y: { label: Second number, min: -5, max: 7 }
arrow:
  fixed: { label: Question, to: [3, 4] }
  moving: { label: Chunk, to: [4, 3] }
say: "Cosine: {cosine}. The chunk arrow is {length} long, and its length changes nothing."
hint: Drag the ringed tip. Try the same direction, longer.
```

Drag a threshold and watch precision and recall:

```canvas
renderer: plot
title: Catch more, or be right more often
limits: Twelve made-up tickets with a score from a model. A real set has hundreds.
x: { label: "Score: how urgent the model thinks it is", min: 0, max: 1 }
y: { label: Is it urgent? }
points: [[0.05, 0], [0.12, 0], [0.2, 0], [0.28, 1], [0.36, 0], [0.44, 0], [0.52, 1], [0.6, 0], [0.68, 1], [0.77, 0], [0.86, 1], [0.94, 1]]
threshold: { at: 0.5 }
say: "Caught {caught}, missed {missed}, false alarms {alarms}. Precision {precision} percent, recall {recall} percent."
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
- `points`: 2 to 12 dots as `[x, y]`. Fewer is easier to read on a phone.
- `line: { left, right, squares }`: `left` and `right` are the heights of the line at `x.min` and `x.max`.
- `drag: { label, from, follow }`: one more dot that moves up and down. `follow` is what answers to it: `[mean]`, `[median]`, `[mean, median]`, `[line]` (the best straight line with this dot, and a dashed one without it) or `[correlation]` (a scale from -1 to 1, and the dot also moves sideways). A drag has no `done`.
- `valley: { points, start, at, tangent, step }`: x is the slope of a line whose starting value is fixed, and the curve is the average squared miss on `points`. Write these points in small units (thousands), or the step size has to be tiny. `step.big` adds a "Big steps" switch with its own size and a wider x. A valley has no `y.max` and must have `done`. With `tries: true` the curve stays hidden and each press of Try it leaves a dot, so leave out `tangent` and `step`.
- `spread: { groups }`: two groups, each with a `label` and 3 to 6 `values`, and the same average. The learner drags the top dot of the second one and the whole group stretches. No `points`, and `x` needs only a label.
- `bend: { fresh, max }`: the best curve through `points`, made from 1 to `max` columns (x, x squared and so on). `fresh` are dots it never saw. `max` must be smaller than the number of dots.
- `draw: { misses, size, back }`: 5 to 60 misses. Each press of Draw averages `size` of them into one score. With `back: true` each one goes back in the bag, so it can come twice (redrawing, or the bootstrap), and `size` can be as large as the bag. The dice are fixed, and `x` must hold every score (the check says the range). No `points` and no `y.max`.
- `percent: { size }`: a bar of that percentage on each dot, and a switch to an axis that counts in percent (a logarithm). `y.min` must be above 0, and `done` is the sentence after the switch.
- `chance: { middle, sure }`: an S-curve over `points` whose y is 1 for yes and 0 for no, with a ring where the chance is 50 percent and one where it is 90. Yes and no must overlap, or no best curve exists. No `y.max`.
- `profit: { at, cost, gain }`: the same yes and no dots in two rows. Every dot at or right of the ring costs `cost`, and each yes among them earns `gain`. No `y.max`.
- `trees: { depth }`: each press adds a small tree that learned from its own random pick of the dots, with 1 to 3 questions in a row. The thick line is the average. The dice are fixed.
- `path: { at }`: the dots joined by a line, with a ring that stops on each one. They go left to right with even gaps.
- `neurons: { yes, steps }`: `points` are the no dots, and each step is the yes area of a network with one more neuron, as a closed shape of 3 to 24 corners. Take the shapes from a real run.
- `threshold: { at }`: the same picture as a profit, with precision and recall in place of money. No `y.max`.
- `read: { at }`: a dashed path up to the line and left to the answer. The line is the best one for `points`, or give both `left` and `right`.
- `arrow: { fixed, moving }`: two arrows from (0, 0), each with a `label` and `to: [x, y]`. The scale shows their cosine. No `points`, and both axes must include 0.
- `cut: { at }`: a border at one x value. Each side is predicted by its own average.
- `say` is the sentence under the picture, and `done` replaces it at the best place. They can use `{slope}`, `{start}` and `{error}` for a line; `{value}`, `{mean}` and `{median}` for a dot, or `{value}`, `{slope}` and `{without}` with `[line]`, or `{value}`, `{correlation}` and `{without}` with `[correlation]`, where `{without}` is the same number without the dragged dot; `{x}`, `{way}`, `{error}` and `{derivative}` for a valley; `{x}`, `{left}`, `{right}` and `{error}` for a cut; `{mean}`, `{first}` and `{second}` (the two spreads) for a spread; `{columns}`, `{known}` and `{fresh}` (the usual misses) for a bend; `{score}`, `{low}`, `{high}` and `{count}` for a draw; `{small}` and `{large}` (the shortest and longest bar) for percent; `{middle}`, `{sure}`, `{right}` and `{count}` for a chance; `{x}`, `{calls}`, `{yes}` and `{profit}` for a profit; `{count}` and `{move}` (how far the average moved) for trees; `{x}`, `{y}`, `{first}` and `{times}` for a path; `{neurons}`, `{right}` and `{count}` for neurons; `{x}`, `{caught}`, `{missed}`, `{alarms}`, `{precision}` and `{recall}` for a threshold; `{x}`, `{y}`, `{slope}` and `{start}` for a read; `{cosine}`, `{length}`, `{x}` and `{y}` for an arrow. A negative number reads "minus 171".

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

Tap to add a room or a carport (chapter 1.3):

```canvas
renderer: grid
title: Change a house, get a new price
limits: The model learned from only six made-up houses.
columns: [Area, Rooms, Carports, Age]
rows:
  - { label: House A, values: [1000, 3, 1, 20] }
weights: { start: 2188.1188, values: [124.7525, 3356.4356, 15089.1089, -99.0099], add: [0, 1, 1, 0], result: Predicted price }
say: { column: "{label} is now {value}. One more adds {change} dollars." }
hint: Tap Rooms or Carports to add one more.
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

Shuffle one column and watch the misses (chapter 10.2):

```canvas
renderer: grid
title: What does the model rely on?
limits: Six made-up houses and rounded weights. A real test shuffles each column many times.
columns: [Area, Rooms, Age, Door no.]
rows:
  - { label: House A, values: [1000, 3, 20, 14] }
  - { label: House B, values: [1500, 4, 10, 3] }
  - { label: House C, values: [800, 2, 35, 27] }
  - { label: House D, values: [2000, 5, 5, 8] }
  - { label: House E, values: [1200, 3, 15, 19] }
  - { label: House F, values: [1700, 4, 8, 5] }
weights:
  start: 10000
  values: [120, 8000, -300, 0]
  result: Guess
  shuffle: { order: [3, 0, 4, 1, 5, 2], answers: [150000, 215000, 105000, 300000, 178000, 255000] }
```

Type a message and see its counts (chapter 11.6):

```canvas
renderer: grid
title: A message is a row of counts
limits: Eight words only. A real model counts thousands, and the order of the words is lost.
words:
  list: [free, win, prize, call, now, you, home, love]
  start: "You win! Call now for a free prize. Free entry, call now!"
say: { row: "For the model, this message is only the row {values}." }
```

Tap two words and see where they match (chapter 2.5):

```canvas
renderer: grid
title: How are king and queen related?
limits: Marks that we chose by hand, from 0 to 10. A real model finds its numbers in text, and they have no names.
columns: [Power, Rich, Human, Female]
rows:
  - { label: king, values: [9, 9, 10, 0] }
  - { label: queen, values: [9, 9, 10, 10] }
  - { label: man, values: [2, 3, 10, 0] }
  - { label: woman, values: [2, 3, 10, 10] }
  - { label: doctor, values: [5, 6, 10, 5] }
  - { label: lion, values: [8, 0, 0, 5] }
compare: { gap: Gap }
say: { row: "{first} and {second} match on {same} of {columns}. The gaps add up to {total}." }
hint: Tap king, then queen. Then try king and lion.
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
- `weights: { start, values, result }`: the sum begins at `start`, and `result` names the finished sum. With one row, the learner taps the columns one by one. With 2 to 8 rows, a tap on a row works out its whole sum: use at most 4 columns, and a `result` of at most 8 letters, because it heads the column of answers. With one row, `add` says what a tap adds to each number (0 for a number that stays), and the whole sum is always worked out. With several rows, `shuffle: { order, answers }` lets a tap put one column in another order: `order` holds each row number once and moves every row, and `answers` are the real answers that the usual miss is measured against.
- `words: { list, start }`: 3 to 8 words and a first message. The learner types, and each word gets its count. Whole words only, and capitals do not matter.
- `compare: { gap }`: with `rows` and `columns`. The learner taps two rows, and a last row named `gap` shows how far apart they are in each column.
- `paint: { cells, max, tap }`: 8 rows of 8 numbers from 0 to `max`. A tap moves a square to the next value in `tap`.
- `say.row`, `say.column` and `say.cell` replace the built-in sentences. Rows and columns count from 0, as in Python. With `weights`, one row uses `say.column` (`{label}`, `{value}`, `{weight}`, `{product}`, or with `add`: `{label}`, `{value}`, `{change}`, `{total}`), and several rows use `say.row` (`{label}`, `{total}`), or with `shuffle` `say.column` (`{label}`, `{before}`, `{after}`). A message uses `say.row` (`{values}`, `{total}`, `{zeros}`), and so does `compare` (`{first}`, `{second}`, `{same}`, `{columns}`, `{total}`).

## Where the code is

- Model (schema, checks, pure functions): `packages/learning-ui/src/canvas/models/<renderer>.ts`
- Component: `packages/learning-ui/src/canvas/primitives/<renderer>.tsx`, with a spec next to it (`<renderer>.spec.md`)
- Tests: `frontend/tests/unit/canvas/<renderer>.test.ts`
- Registration: `PORTABLE_CANVAS_RENDERERS` in `models/portable.ts`, the switch in `canvas/InteractiveCanvas.tsx`, and `PORTABLE_CANVAS_RENDERER_NAMES` in `server/src/shared/mdx/canvas-tags.ts` (run `pnpm sync-shared` in `server/`).
