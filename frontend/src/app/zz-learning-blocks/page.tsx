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

Drag an S-curve over yes and no (chapter 8.2):

${T}canvas
renderer: plot
title: From a score to a chance
limits: Twelve made-up customers. The top row said yes, the bottom row said no.
x: { label: Minutes on the last call, min: 0, max: 12 }
y: { label: Chance of a yes }
points: [[1, 0], [2, 0], [2.6, 0], [3.4, 0], [4, 1], [4.8, 0], [5.6, 0], [6.4, 1], [7.2, 0], [8, 1], [9.4, 1], [10.6, 1]]
chance: { middle: 2, sure: 10 }
say: "The chance is 50 percent at {middle} minutes and 90 percent at {sure}. {right} of {count} customers are on the right side."
done: "This curve fits the answers about as well as any S-curve can. The chance is 50 percent at {middle} minutes."
${T}

Drag a cut-off and watch the money (chapter 8.6):

${T}canvas
renderer: plot
title: Choose the cut-off from the cost
limits: Twelve made-up customers. A call costs 5 dollars and a yes earns 40.
x: { label: "Chance of a yes, from the model", min: 0, max: 1 }
y: { label: Did they say yes? }
points: [[0.03, 0], [0.06, 0], [0.09, 0], [0.12, 0], [0.18, 1], [0.24, 0], [0.31, 0], [0.38, 0], [0.47, 1], [0.58, 0], [0.7, 1], [0.86, 1]]
profit: { at: 0.5, cost: 5, gain: 40 }
say: "Call everyone from {x} up: {calls} calls, {yes} yes. Profit: {profit} dollars."
done: "The most profit: {profit} dollars, with a cut-off of {x}. That is {calls} calls for {yes} yes."
${T}

Add trees one by one (chapter 9.3):

${T}canvas
renderer: plot
title: Many trees, one average
limits: Ten made-up houses and small trees. The dice are fixed, so everyone sees the same trees.
x: { label: Area in square feet, min: 600, max: 2200 }
y: { label: Price in dollars, max: 345000 }
points: [[700, 98000], [850, 131000], [1000, 128000], [1150, 175000], [1300, 168000], [1450, 214000], [1600, 205000], [1750, 262000], [1900, 251000], [2050, 304000]]
trees: { depth: 2 }
say: "{count} trees. The newest tree moved the average by {move} dollars."
${T}

Move the test year forward (chapter 10.5):

${T}canvas
renderer: plot
title: A model goes out of date
limits: Made-up numbers. Only the growth is the point here.
x: { label: Test year, min: 2021, max: 2026 }
y: { label: Usual miss in thousands of dollars, max: 240 }
points: [[2021, 30], [2022, 60], [2023, 95], [2024, 130], [2025, 170], [2026, 210]]
path: { at: 2021 }
say: "Tested on {x}, the usual miss is {y} thousand dollars. That is {times} times the first year."
hint: Drag the ring to a later year.
${T}

Add neurons to a border (chapter 11.4):

${T}canvas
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
${T}

Drag a border through ten houses (chapter 9.2):

${T}canvas
renderer: plot
title: How a tree picks its question
limits: Ten made-up houses and one split. A real tree makes many splits.
x: { label: Area in square feet, min: 600, max: 2200 }
y: { label: Price in dollars, max: 345000 }
points: [[700, 98000], [850, 131000], [1000, 128000], [1150, 175000], [1300, 168000], [1450, 214000], [1600, 205000], [1750, 262000], [1900, 251000], [2050, 304000]]
cut: { at: 900 }
say: "Smaller houses cost {left} on average, and the others {right}. Average squared miss: {error}."
done: "Best question: is it smaller than {x} square feet? No other border leaves smaller misses."
${T}

Read an estimate off the line (chapter 4.3):

${T}canvas
renderer: plot
title: The line is a function
limits: Six made-up houses. The line gives an estimate for every area, also for houses nobody has seen.
x: { label: Area in square feet, min: 600, max: 2200 }
y: { label: Price in dollars, max: 345000 }
points: [[1000, 150000], [1500, 215000], [800, 105000], [2000, 300000], [1200, 178000], [1700, 255000]]
read: { at: 1400 }
say: "Put in {x} square feet, and the function gives back {y} dollars."
${T}

Drag one arrow and watch its cosine with another:

${T}canvas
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
${T}

Drag a threshold and watch precision and recall:

${T}canvas
renderer: plot
title: Catch more, or be right more often
limits: Twelve made-up tickets with a score from a model. A real set has hundreds.
x: { label: "Score: how urgent the model thinks it is", min: 0, max: 1 }
y: { label: Is it urgent? }
points: [[0.05, 0], [0.12, 0], [0.2, 0], [0.28, 1], [0.36, 0], [0.44, 0], [0.52, 1], [0.6, 0], [0.68, 1], [0.77, 0], [0.86, 1], [0.94, 1]]
threshold: { at: 0.5 }
say: "Caught {caught}, missed {missed}, false alarms {alarms}. Precision {precision} percent, recall {recall} percent."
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

Shuffle one column and watch the misses (chapter 10.2):

${T}canvas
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
${T}

Type a message and see its counts (chapter 11.6):

${T}canvas
renderer: grid
title: A message is a row of counts
limits: Eight words only. A real model counts thousands, and the order of the words is lost.
words:
  list: [free, win, prize, call, now, you, home, love]
  start: "You win! Call now for a free prize. Free entry, call now!"
say: { row: "For the model, this message is only the row {values}." }
${T}

Tap two words and see where they match (chapter 2.5):

${T}canvas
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
