---
artifact: canvas-spec
course: shared (general-purpose renderer)
chapter: shared primitive
slug: plot
version: 1
owner: interactive-canvas-builder
---

# Canvas spec: Plot

## Teaching claim
A line, a curve or an average is an answer to the data. Move one thing, and see at once how the answer moves with it.

## Why a canvas
A still picture shows one line. The learner needs to feel why another line is worse. They drag the picture itself, so there is no slider above a table of numbers.

## Model
A plot has dots on two axes and exactly one thing to move:

| Key | What the learner drags | What answers |
| --- | --- | --- |
| `line` | either end of a straight line | an optional square on each miss, the slope, the average square |
| `drag` | one more dot, up and down | the mean, the median or both, or the best line with and without that dot |
| `drag` with `follow: [correlation]` | one more dot, in every direction | a scale from -1 to 1 |
| `valley` | a ball on the curve of errors, or Step | an optional tangent, a trail of past steps |
| `cut` | a border between the dots | the average of each side, the average squared miss |
| `valley` with `tries` | a ball under a hidden curve, then Try it | a dot at the error of each try |
| `spread` | the top dot of a group | the whole group stretches, its band grows, the average stays |
| `bend` | a ring on a short track | a curve from stiff to bendy, its usual miss on known and on new dots |
| `draw` | nothing: a Draw button | one more score on the pile, and the range so far |
| `percent` | nothing: a switch | bars of one percentage, equal only on the percent axis |
| `chance` | the 50 and the 90 percent point of an S-curve | the curve, and how many dots are on the right side |
| `profit` | a cut-off between yes and no dots | the calls, the yes answers and the money |
| `trees` | nothing: an Add a tree button | the newest tree, the average, and how far it moved |
| `path` | a ring from dot to dot | the value there, and how many times the first one |
| `threshold` | a cut-off between yes and no dots | caught, missed, false alarms, precision and recall |
| `read` | a ring under the line | the path up to the line and left to the estimate |
| `arrow` | the tip of one of two arrows | the angle between them, and the cosine on a scale |
| `neurons` | nothing: an Add a neuron button | the yes area of the next network, with a cross on each wrong dot |

- The best line has the smallest average squared miss, as in scikit-learn. The correlation is the one pandas `corr` gives. It reads 1 only for a perfect line, so 0.997 stays 0.997.
- A miss is the prediction minus the real value. The error is the average of the squared misses.
- The valley: x is a slope, the starting value stays fixed, and the curve is the error of that line on `valley.points`. One step is `slope - size * derivative`, where the derivative is twice the average of miss times x.
- The spread is the standard deviation that `np.std` gives. The usual miss is the average distance, up or down.
- The bendy curve is built from shapes at right angles to each other, because a direct solve loses its digits at 11 columns. It matches numpy's fit.
- A draw picks without repeats and uses fixed dice, so every learner sees the same 40 draws and the check knows the range.
- Handles move in round numbers, about 500 across their range. Arrow keys move about a hundredth of it.
- "Best place" (`done`): a line whose error is at most 1.6 times the smallest one; a ball within one two-hundredth of the width from the bottom (one seven-hundredth after a step, because steps land closer than a finger); a cut that no other cut beats.
- `checkPlot` refuses: none or more than one thing to drag, a dot or a handle outside the axes, a valley whose lowest place is outside x, a cut with an empty side, `line` or `correlation` together with another `follow`, and an unknown name in braces.
- The best S-curve is the one logistic regression finds with no penalty. A curve counts as best when its log loss is within 2 percent of that.
- A tree takes the split with the smallest squared error at each question. Its dots are picked with repeats.
- Yes dots are filled and no dots are hollow, so colour is never the only signal.
- Limits of the schema: 2 to 12 dots, 40 draws, 12 tries, and at most 11 columns in a curve.

## Rendering
Inline SVG in which one unit is one pixel, so text stays 12px on a phone and 13px on a desktop. The height is fixed (290px, 380px from the `sm` width), so nothing jumps when it loads. The handles are HTML elements over the picture, because phones ignore `touch-action` inside an SVG.

## Controls
- Drag a ring. Its target is 44px. A touch anywhere else scrolls the page.
- Arrow keys, Page Up, Page Down, Home and End on a focused ring. When the dot also moves sideways, the left and right arrows do that and the other keys move it up and down.
- Valley with `step`: Step, and an optional Big steps switch. Step becomes Start again at the bottom or when the ball leaves the picture. Every other plot has one Start again button.

## Accessibility
Each ring is a `slider` with a name and a spoken value. A dot that moves both ways says both values, but a slider has one value, so a phone's screen reader can swipe it up and down only. The picture has a text alternative with every dot. The correlation scale is hidden from screen readers, because the sentence says the number. The sentence under it is a polite live region. The best place is said in words, not only in green. The glide after a step is off under `prefers-reduced-motion`.

## Acceptance criteria
- [x] Model tested (`frontend/tests/unit/canvas/plot.test.ts`), with the course's six houses.
- [x] Checked in a browser at 375px and 1280px, in light and dark. Drags, steps and keys give the numbers in the model test.
- [ ] Checked with a finger on a real phone (not done yet).

## Examples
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
