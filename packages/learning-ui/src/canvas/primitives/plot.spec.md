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
A plot has dots on two axes and exactly one thing to drag:

| Key | What the learner drags | What answers |
| --- | --- | --- |
| `line` | either end of a straight line | an optional square on each miss, the slope, the average square |
| `drag` | one more dot, up and down | the mean, the median or both, or the best line with and without that dot |
| `drag` with `follow: [correlation]` | one more dot, in every direction | a scale from -1 to 1 |
| `valley` | a ball on the curve of errors, or Step | an optional tangent, a trail of past steps |
| `cut` | a border between the dots | the average of each side, the average squared miss |

- The best line has the smallest average squared miss, as in scikit-learn. The correlation is the one pandas `corr` gives. It reads 1 only for a perfect line, so 0.997 stays 0.997.
- A miss is the prediction minus the real value. The error is the average of the squared misses.
- The valley: x is a slope, the starting value stays fixed, and the curve is the error of that line on `valley.points`. One step is `slope - size * derivative`, where the derivative is twice the average of miss times x.
- Handles move in round numbers, about 500 across their range. Arrow keys move about a hundredth of it.
- "Best place" (`done`): a line whose error is at most 1.6 times the smallest one; a ball within one two-hundredth of the width from the bottom (one seven-hundredth after a step, because steps land closer than a finger); a cut that no other cut beats.
- `checkPlot` refuses: none or more than one thing to drag, a dot or a handle outside the axes, a valley whose lowest place is outside x, a cut with an empty side, `line` or `correlation` together with another `follow`, and an unknown name in braces.
- Limits of the schema: 2 to 8 dots (7 with `drag`), one group of dots, and curves made only from a slope and its error.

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
