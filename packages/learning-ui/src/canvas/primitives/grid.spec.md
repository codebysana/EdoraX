---
artifact: canvas-spec
course: shared (general-purpose renderer)
chapter: shared primitive
slug: grid
version: 1
owner: interactive-canvas-builder
---

# Canvas spec: Grid

## Teaching claim
A table of numbers has a meaning in each direction. A row, a column, a sum of products and a picture are all ways to read the same kind of table.

## Why a canvas
Learners mix up rows and columns when they only read about them. Here they tap one and see all of it light up. The table is the control.

## Model
A grid is one of five kinds, and weights work in four ways:

| Kind | Keys | What a tap does |
| --- | --- | --- |
| Show | `columns`, `rows`, optional `addRow` and `addColumn` | lights a row, a column or one number, and reads it out; the shape is always shown |
| Weights, one row | `columns`, one row, `weights` | multiplies a column by its weight and adds it to the running sum; a second tap takes it out |
| Weights with `add` | one row | makes one number larger, up to five taps, and works out the whole sum again |
| Weights, several rows | the same keys, 2 to 8 rows, at most 4 columns | multiplies the whole row by the weights, shows each product under the table, and leaves the answer at the end of the row |
| Weights with `shuffle` | 3 to 8 rows | puts one column in another order and works out the usual miss again |
| Compare | `columns`, 3 to 8 rows, `compare` | holds two rows next to each other and shows the gap in each column |
| Words | `words` | counts each word of the list while the learner types |
| Paint | `paint` | moves a square to the next value in `paint.tap` |

- The sum is `start` plus every tapped value times its weight, in any order.
- Rows and columns count from 0 in the sentences, as in Python.
- `checkGrid` refuses: a row with the wrong number of values, more than 8 rows or 5 columns with the added ones, weights on several rows with 5 columns or a long `result`, a mix of kinds, and an unknown name in braces.
- Limits of the schema: 8 rows, 5 columns, names of 8 letters for columns and 10 for rows, and pictures of 8 by 8.

## Rendering
An HTML table, so text, focus and screen readers work without extra code. Rows are 44px high. The paint picture uses the full width of its card on a phone, because eight 44px squares need 352px.

## Controls
- Tap a row name, a column name, a number or a square. A swipe over the table scrolls the page, so a finger paints with taps. A mouse can also drag to paint.
- One tab stop for the table. Arrow keys, Home and End move inside it, and Enter or Space taps.
- At most two buttons: the author's add buttons; Start again; or Numbers and Clear.

## Accessibility
Show and paint are `grid` tables, and weights uses one pressed button for each column, or for each row when there are several. Each square has a name such as "Row 0, column 3: 13". The sentence is a polite live region. A lit part is also named in that sentence, and a tapped weight column shows its product, so colour is never the only signal.

## Acceptance criteria
- [x] Model tested (`frontend/tests/unit/canvas/grid.test.ts`).
- [x] Checked in a browser at 375px and 1280px, in light and dark. Taps, mouse painting and keys work, and every number from 0 to 16 passes 4.5 to 1 on its square.
- [ ] Checked with a finger on a real phone (not done yet).

## Examples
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
