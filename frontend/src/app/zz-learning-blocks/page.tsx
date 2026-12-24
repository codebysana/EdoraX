import { ChapterMdx } from "@/mdx/compile";

// Dev-only specimen sheet of the general-purpose canvas renderers, like
// /zz-diagram-gallery. Public, no auth, no data. Each example is a ```canvas
// fence that goes through the real chapter pipeline (transformVisualFences,
// then <InteractiveCanvas renderer=...>). See docs/interactive-learning-blocks.md.

const T = "```";

const SOURCE = `## Architecture

${T}canvas
renderer: architecture
title: Web app with a load balancer
limits: One region only. It leaves out DNS, backups and monitoring.
nodes:
  - { id: users, type: client, label: Users }
  - { id: cdn, type: cdn, label: CDN, tech: CloudFront, desc: Serves images and scripts from a server near the user. }
  - { id: lb, type: balancer, label: Load balancer, tech: ALB, desc: Spreads requests across the app servers and skips one that is down. }
  - { id: app1, type: compute, label: App server 1, tech: Node.js }
  - { id: app2, type: compute, label: App server 2, tech: Node.js }
  - { id: cache, type: cache, label: Cache, tech: Redis }
  - { id: db, type: database, label: Managed database, tech: PostgreSQL, desc: Keeps users and orders. One writer, daily backups. }
  - { id: mail, type: external, label: Email service }
edges:
  - { from: users, to: cdn, label: HTTPS }
  - { from: cdn, to: lb, label: cache miss }
  - { from: lb, to: app1 }
  - { from: lb, to: app2 }
  - { from: app1, to: cache }
  - { from: app2, to: cache }
  - { from: app1, to: db, label: SQL }
  - { from: app2, to: db, label: SQL }
  - { from: app2, to: mail }
groups:
  - { id: private, label: Private subnet, members: [app1, app2] }
  - { id: data, label: Data subnet, members: [cache, db] }
  - { id: vpc, label: VPC 10.0.0.0/16, members: [lb, private, data] }
${T}

## Chart

${T}canvas
renderer: chart
title: Online sales catch up
limits: Made-up shop data. One year only.
chart: line
mode: guess
prefix: "$"
unit: k
categories: [Jan, Feb, Mar, Apr, May, Jun, Jul, Aug]
series:
  - { id: online, label: Online, values: [42, 45, 51, 48, 56, 61, 64, 70] }
  - { id: store, label: In store, values: [58, 55, 57, 60, 59, 62, 60, 58] }
guess: { series: online, from: 6 }
answerNote: Online kept growing and passed in-store sales in July.
source: Example data
${T}

${T}canvas
renderer: chart
title: Where the monthly budget goes
limits: One example budget. Your split depends on where you live.
chart: pie
unit: "%"
slices:
  - { id: needs, label: Needs, value: 50 }
  - { id: wants, label: Wants, value: 30 }
  - { id: save, label: Savings, value: 20 }
${T}

## Guess, then reveal

${T}canvas
renderer: guess-reveal
title: Guess the number
limits: Rounded numbers. A real line rarely reaches its full speed.
questions:
  - { question: "You download a 1 GB file on a 100 Mbit/s line. How many seconds, at best?", min: 0, max: 300, step: 5, unit: " s", answer: 80, tolerance: 10, explanation: "1 GB is 8,000 megabits. 8,000 divided by 100 is 80 seconds." }
${T}

## Scale picker

${T}canvas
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
${T}

## Log explorer

${T}canvas
renderer: log-explorer
title: Find the first failure
limits: A real log has thousands of lines.
lines:
  - {id: l1, time: "14:09:41", level: info, source: deploy, text: checkout v2.3 rolled out}
  - {id: l2, time: "14:09:50", level: debug, source: checkout, text: pool size 20}
  - {id: l3, time: "14:09:58", level: error, source: checkout, text: "db pool exhausted: 20 of 20 in use"}
  - {id: l4, time: "14:10:02", level: error, source: web, text: POST /checkout 500 5012ms}
  - {id: l5, time: "14:10:03", level: warn, source: web, text: retrying request}
question: {prompt: Which line shows the real cause?, answer: [l3], why: The pool ran out first. The 500 errors come after it.}
${T}

## Command explainer

${T}canvas
renderer: command-explainer
title: Read a copy command
limits: Only the common flags.
prompt: "$"
parts:
  - {text: cp, kind: command, explain: Copy files.}
  - {text: "-r", kind: flag, explain: Copy folders and everything inside them.}
  - {text: notes/, kind: path, explain: The folder to copy.}
  - {text: backup/, kind: path, explain: Where the copy goes.}
${T}

## Role-play

${T}canvas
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
${T}

## Self-check cards

${T}canvas
renderer: self-check-cards
title: HTTP status codes
limits: Recall on a card is not the same as using it at work.
deckLabel: Status codes
cards:
  - { id: "200", front: What does 200 mean?, back: OK. The request worked. }
  - { id: "404", front: What does 404 mean?, back: Not found., hint: The page is missing. }
  - { id: "500", front: What does 500 mean?, back: Server error. The server failed. }
${T}

## Plot

Drag either end of a line, with a square on each miss (chapter 4.4):

${T}canvas
renderer: plot
title: Drag the line until it fits
limits: Six made-up houses. Real prices depend on much more than area.
x: { label: Area in square feet, min: 600, max: 2200 }
y: { label: Price in dollars, max: 345000 }
points: [[1000, 150000], [1500, 215000], [800, 105000], [2000, 300000], [1200, 178000], [1700, 255000]]
line: { left: 210000, right: 170000, squares: true }
say: "Slope: {slope} dollars for each square foot. Average square: {error}."
done: "This is as good as a straight line gets here. Slope: {slope} dollars for each square foot."
${T}

Drag a ball along the error curve, or press Step (chapter 5.3):

${T}canvas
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
${T}

Drag one house up into a mansion (chapter 3.1):

${T}canvas
renderer: plot
title: One mansion moves in
limits: Seven made-up houses. A real street has many more.
x: { label: Area in square feet, min: 600, max: 2800 }
y: { label: Price in dollars, max: 2000000 }
points: [[1000, 150000], [1500, 215000], [800, 105000], [2000, 300000], [1200, 178000], [1700, 255000]]
drag: { label: House G, from: [2500, 200000], follow: [mean, median] }
say: "House G costs {value}. The mean is {mean}. The median is {median}."
hint: Drag house G up until it is a mansion.
${T}

Drag one house up and watch the best line swing (chapter 4.5):

${T}canvas
renderer: plot
title: One mansion pulls the line
limits: Seven made-up houses. With thousands of sales, one mansion pulls much less.
x: { label: Area in square feet, min: 600, max: 2400 }
y: { label: Price in dollars, max: 2000000 }
points: [[1000, 150000], [1500, 215000], [800, 105000], [2000, 300000], [1200, 178000], [1700, 255000]]
drag: { label: House G, from: [2100, 315000], follow: [line] }
say: "With house G, the best slope is {slope} dollars for each square foot. Without it: {without}."
hint: Drag house G up until it is a mansion.
${T}

Drag one dot away from the others (chapter 3.5):

${T}canvas
renderer: plot
title: One house changes the correlation
limits: Seven made-up houses. With thousands of sales, one house changes much less.
x: { label: Area in square feet, min: 600, max: 2200 }
y: { label: Price in dollars, max: 345000 }
points: [[1000, 150000], [1500, 215000], [800, 105000], [2000, 300000], [1200, 178000], [1700, 255000]]
drag: { label: House G, from: [1400, 205000], follow: [correlation] }
say: "Correlation with house G: {correlation}. Without it: {without}."
hint: Drag house G away from the other houses.
${T}

Pull one group of prices apart (chapter 3.2):

${T}canvas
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
${T}

Try slopes, and let each one leave a dot (chapter 5.1):

${T}canvas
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
${T}

Bend a curve until it knows every dot (chapter 6.1):

${T}canvas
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
${T}

Draw the test houses again and again (chapter 6.5):

${T}canvas
renderer: plot
title: One model, many scores
limits: Forty made-up misses. The dice are fixed, so everyone sees the same draws.
x: { label: Usual miss in thousands of dollars, min: 40, max: 220 }
y: { label: Draws }
draw:
  misses: [12, 18, 25, 31, 36, 40, 44, 48, 53, 57, 61, 66, 70, 75, 80, 84, 89, 94, 99, 104, 109, 115, 121, 127, 133, 140, 147, 155, 163, 172, 182, 193, 206, 220, 237, 258, 285, 320, 372, 460]
  size: 10
say: "Draw {count} scores {score}. So far the same model scored from {low} to {high}."
${T}

Switch the price axis to percent (chapter 7.3):

${T}canvas
renderer: plot
title: The same percentage, small and large
limits: Six made-up houses. Each bar adds 25 percent to the price of its house.
x: { label: Area in square feet, min: 500, max: 4500 }
y: { label: Price in dollars, min: 80000, max: 2500000 }
points: [[800, 105000], [1200, 178000], [1700, 255000], [2400, 480000], [3100, 900000], [4200, 1900000]]
percent: { size: 25 }
say: "Every bar is 25 percent. It is {small} dollars on the cheapest house and {large} on the most expensive one."
done: "Now every bar has the same height, because each step up the axis is the same percentage."
${T}

Drag a border between the dots:

${T}canvas
renderer: plot
title: Split the houses in two
limits: Six made-up houses and one split. A real tree makes many splits.
x: { label: Area in square feet, min: 600, max: 2200 }
y: { label: Price in dollars, max: 345000 }
points: [[1000, 150000], [1500, 215000], [800, 105000], [2000, 300000], [1200, 178000], [1700, 255000]]
cut: { at: 900 }
say: "Smaller houses cost {left} on average, and the others {right}. Average squared miss: {error}."
done: "Best split: {x} square feet. No other border leaves smaller misses. Averages: {left} and {right}."
${T}

## Grid

Tap a row, a column or a number, then add a house and a fact (chapter 2.3):

${T}canvas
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
${T}

Tap each column to multiply it by its weight and add it (chapter 4.6):

${T}canvas
renderer: grid
title: Build the price of house A
limits: The weights are made up and rounded. A real model finds them from many sales.
columns: [Area, Rooms, Carports, Age]
rows:
  - { label: House A, values: [1000, 3, 1, 20] }
weights: { start: 10000, values: [120, 8000, 5000, -300], result: Price in dollars }
${T}

Tap to add a room or a carport (chapter 1.3):

${T}canvas
renderer: grid
title: Change a house, get a new price
limits: The model learned from only six made-up houses.
columns: [Area, Rooms, Carports, Age]
rows:
  - { label: House A, values: [1000, 3, 1, 20] }
weights: { start: 2188.1188, values: [124.7525, 3356.4356, 15089.1089, -99.0099], add: [0, 1, 1, 0], result: Predicted price }
say: { column: "{label} is now {value}. One more adds {change} dollars." }
hint: Tap Rooms or Carports to add one more.
${T}

Tap each house to multiply its row by the same weights (chapter 4.7):

${T}canvas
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
${T}

Tap squares to paint a picture (chapter 11.1):

${T}canvas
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
${T}
`;

export default function LearningBlocksGalleryPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-2xl font-semibold">General learning blocks</h1>
      <div className="mt-6">
        <ChapterMdx source={SOURCE} />
      </div>
    </main>
  );
}
