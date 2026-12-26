import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  addedRow,
  addedSum,
  addSentence,
  compareSentence,
  countWords,
  gaps,
  gridDataSchema,
  gridTable,
  isLit,
  MAX_ADDS,
  moveFocus,
  nextValue,
  paintCell,
  paintSentence,
  pickTwo,
  products,
  rowTotal,
  rowsSentence,
  runningSum,
  shapeText,
  showSentence,
  shuffledRows,
  shuffleScore,
  shuffleSentence,
  squaresBetween,
  sumText,
  tapAdd,
  weightsSentence,
  wordsSentence,
} from "@buildment/learning-ui/canvas/models/grid";
import { Grid } from "@buildment/learning-ui/canvas/primitives/grid";

const showRaw = {
  title: "Six houses",
  limits: "Made-up houses.",
  columns: ["Area", "Rooms", "Carports", "Age"],
  rows: [
    { label: "House A", values: [1000, 3, 1, 20] },
    { label: "House B", values: [1500, 4, 1, 10] },
    { label: "House C", values: [800, 2, 0, 35] },
    { label: "House D", values: [2000, 5, 2, 5] },
    { label: "House E", values: [1200, 3, 1, 15] },
    { label: "House F", values: [1700, 4, 2, 8] },
  ],
  addRow: { button: "Add a house", label: "House G", values: [1400, 3, 1, 12] },
  addColumn: { button: "Add a fact", label: "Baths", values: [1, 2, 1, 3, 2, 2, 2] },
};
const weightsRaw = {
  title: "Build the price",
  limits: "Made-up weights.",
  columns: showRaw.columns,
  rows: [showRaw.rows[0]],
  weights: { start: 10000, values: [120, 8000, 5000, -300], result: "Price" },
};
const rowsRaw = { ...weightsRaw, title: "Price every house", rows: showRaw.rows };
const addRaw = {
  ...weightsRaw,
  weights: { start: 2188.1188, values: [124.7525, 3356.4356, 15089.1089, -99.0099], add: [0, 1, 1, 0], result: "Price" },
};
const shuffleRaw = {
  ...weightsRaw,
  columns: ["Area", "Rooms", "Age", "Door no."],
  rows: [[1000, 3, 20, 14], [1500, 4, 10, 3], [800, 2, 35, 27], [2000, 5, 5, 8], [1200, 3, 15, 19], [1700, 4, 8, 5]].map((values, i) => ({ label: `House ${"ABCDEF"[i]}`, values })),
  weights: {
    start: 10000,
    values: [120, 8000, -300, 0],
    result: "Guess",
    shuffle: { order: [3, 0, 4, 1, 5, 2], answers: [150000, 215000, 105000, 300000, 178000, 255000] },
  },
};
const wordsRaw = { title: "Counts", limits: "Three words.", words: { list: ["free", "call", "you're"], start: "Free! Call, free CALLS." } };
const compareRaw = {
  title: "Words",
  limits: "Marks chosen by hand.",
  columns: ["Power", "Rich", "Human", "Female"],
  rows: [{ label: "king", values: [9, 9, 10, 0] }, { label: "queen", values: [9, 9, 10, 10] }, { label: "lion", values: [8, 0, 0, 5] }],
  compare: {},
};
const cells = Array.from({ length: 8 }, (_, r) => Array.from({ length: 8 }, (_, c) => (r === c ? 13 : 0)));
const paintRaw = { title: "A digit", limits: "Drawn by hand.", paint: { cells, max: 16, tap: [0, 8, 16] } };

const show = gridDataSchema.parse(showRaw);
const weights = gridDataSchema.parse(weightsRaw);
const rows = gridDataSchema.parse(rowsRaw);
const adding = gridDataSchema.parse(addRaw);
const shuffling = gridDataSchema.parse(shuffleRaw);
const words = gridDataSchema.parse(wordsRaw);
const comparing = gridDataSchema.parse(compareRaw);
const paint = gridDataSchema.parse(paintRaw);

const problems = (raw: unknown) => {
  const r = gridDataSchema.safeParse(raw);
  return r.success ? [] : r.error.issues.map((i) => i.message);
};

describe("grid: rows and columns", () => {
  const table = gridTable(show, false, false);

  it("says what a row, a column and a cell hold, counting from 0", () => {
    expect(showSentence(show, table, { row: 0, col: -1 })).toBe("Row 0 is House A: 1,000, 3, 1, 20.");
    expect(showSentence(show, table, { row: -1, col: 1 })).toBe("Column 1 is Rooms: 3, 4, 2, 5, 3, 4.");
    expect(showSentence(show, table, { row: 3, col: 0 })).toBe("House D, Area: 2,000.");
  });

  it("goes from (6, 4) to (7, 4) to (7, 5)", () => {
    expect(shapeText(table)).toContain("(6, 4)");
    expect(shapeText(gridTable(show, true, false))).toContain("(7, 4)");
    const both = gridTable(show, true, true);
    expect(shapeText(both)).toContain("(7, 5)");
    expect(both.rows[6].values).toEqual([1400, 3, 1, 12, 2]);
    expect(gridTable(show, false, true).rows).toHaveLength(6);
  });

  it("lights a whole row, a whole column or one cell", () => {
    const lit = (picked: { row: number; col: number }) => {
      let n = 0;
      for (let r = -1; r < 6; r += 1) for (let c = -1; c < 4; c += 1) if (isLit({ row: r, col: c }, picked)) n += 1;
      return n;
    };
    expect([lit({ row: 2, col: -1 }), lit({ row: -1, col: 2 }), lit({ row: 2, col: 2 })]).toEqual([5, 7, 1]);
    expect(isLit({ row: 0, col: 0 }, null)).toBe(false);
  });
});

describe("grid: weights", () => {
  it("multiplies, then adds, in any order", () => {
    expect(products(weights)).toEqual([120000, 24000, 5000, -6000]);
    expect(runningSum(weights, [])).toBe(10000);
    expect(runningSum(weights, [0, 1, 2, 3])).toBe(153000);
    expect(runningSum(weights, [3, 1, 0, 2])).toBe(153000);
    expect(sumText(weights, [0, 3])).toBe("10,000 + 120,000 - 6,000 = 124,000");
  });

  it("names the result only when every column is in", () => {
    expect(weightsSentence(weights, [])).toContain("starts at 10,000");
    expect(weightsSentence(weights, [3])).toBe("Age: 20 times minus 300 is minus 6,000.");
    expect(weightsSentence(weights, [0, 1, 3, 2])).toBe("Carports: 1 times 5,000 is 5,000. Price: 153,000.");
  });
});

describe("grid: a tap adds to a number", () => {
  const none = [0, 0, 0, 0];
  it("gives the course's prices: 150,119, one more carport 165,208, one more room 3,356 more", () => {
    expect(addedSum(adding, none).total).toBe(150119);
    expect(addedSum(adding, tapAdd(none, 2)).total).toBe(165208);
    expect(addSentence(adding, tapAdd(none, 1), 1)).toBe("Rooms is now 4. One more adds 3,356.");
    expect(addedRow(adding, [0, 2, 1, 0])).toEqual([1000, 5, 2, 20]);
  });

  it("goes back to the start after five taps", () => {
    let taps = none;
    for (let i = 0; i < MAX_ADDS; i += 1) taps = tapAdd(taps, 1);
    expect(addedRow(adding, taps)[1]).toBe(8);
    taps = tapAdd(taps, 1);
    expect(taps).toEqual(none);
    expect(addSentence(adding, taps, 1)).toBe("Rooms is back to 3.");
    expect(addSentence(adding, none, null)).toMatch(/Tap a number/);
  });

  it("refuses an add that does not fit", () => {
    const w = addRaw.weights;
    expect(problems({ ...addRaw, weights: { ...w, add: [1] } })[0]).toMatch(/one per column/);
    expect(problems({ ...addRaw, weights: { ...w, add: [0, 0, 0, 0] } })[0]).toMatch(/no tap changes/);
    expect(problems({ ...addRaw, rows: showRaw.rows })[0]).toMatch(/weights.add works on one row/);
    expect(problems({ ...addRaw, say: { column: "{product}" } })[0]).toMatch(/unknown name \{product\}/);
  });

  it("has a button only on the numbers that change", () => {
    const html = renderToString(createElement(Grid, adding));
    expect(html.slice(html.indexOf("<table"), html.indexOf("</table>")).match(/<button/g)).toHaveLength(2);
    expect(html).toContain("Rooms: 3. Add 1");
  });
});

describe("grid: one column shuffled", () => {
  const miss = (c: number | null) => Math.round(shuffleScore(shuffling, shuffledRows(shuffling, c)).miss);
  it("matches numpy: area matters most, and the door number not at all", () => {
    expect([null, 0, 1, 2, 3].map(miss)).toEqual([6650, 79150, 13817, 8483, 6650]);
    expect(shuffleSentence(shuffling, null)).toMatch(/^The usual miss is 6,650/);
    expect(shuffleSentence(shuffling, 3)).toBe("Door no. is shuffled. The usual miss was 6,650 and is now 6,650.");
  });

  it("moves one column and leaves the rest", () => {
    const next = shuffledRows(shuffling, 1);
    expect(next.map((r) => r[1])).toEqual([5, 3, 3, 4, 4, 2]);
    expect(next.map((r) => r[0])).toEqual([1000, 1500, 800, 2000, 1200, 1700]);
  });

  it("refuses an order that is not a real shuffle", () => {
    const bad = (shuffle: object) => problems({ ...shuffleRaw, weights: { ...shuffleRaw.weights, shuffle: { ...shuffleRaw.weights.shuffle, ...shuffle } } })[0];
    expect(bad({ order: [0, 1, 2, 3, 4, 4] })).toMatch(/each row number from 0 to 5 once/);
    expect(bad({ order: [0, 2, 1, 4, 5, 3] })).toMatch(/move every row/);
    expect(bad({ answers: [1, 2, 3] })).toMatch(/one per row \(6\)/);
  });
});

describe("grid: a message as counts", () => {
  it("counts whole words in any case, in any language", () => {
    expect(countWords("Free! Call, free CALLS.", ["free", "call", "calls"])).toEqual([2, 1, 1]);
    expect(countWords("Você é \u00e9 grátis", ["é", "grátis"])).toEqual([2, 1]);
    expect(countWords("", ["free"])).toEqual([0]);
    expect(wordsSentence(words, words.words!.start)).toBe("The message is now the row 2, 1, 0.");
  });

  it("refuses two words in one place, a word twice and a mix", () => {
    expect(problems({ ...wordsRaw, words: { list: ["free", "two words", "x"], start: "a" } })[0]).toMatch(/one word/);
    expect(problems({ ...wordsRaw, words: { list: ["free", "Free", "x"], start: "a" } })[0]).toMatch(/twice/);
    expect(problems({ ...wordsRaw, rows: showRaw.rows })[0]).toMatch(/leave out rows/);
  });
});

describe("grid: two rows compared", () => {
  it("shows where king and queen match, and that a lion is further away", () => {
    expect(gaps(comparing, [0, 1])).toEqual([0, 0, 0, 10]);
    expect(compareSentence(comparing, [0, 1])).toBe("king and queen are the same on 3 of 4. The gaps add up to 10.");
    expect(compareSentence(comparing, [0, 2])).toContain("25");
    expect(compareSentence(comparing, [])).toMatch(/Tap two rows/);
    expect(compareSentence(comparing, [1])).toMatch(/second row to hold next to queen/);
  });

  it("keeps the last two taps, and lets a row go", () => {
    expect(pickTwo([0, 1], 2)).toEqual([1, 2]);
    expect(pickTwo([0, 1], 0)).toEqual([1]);
    expect(problems({ ...compareRaw, rows: compareRaw.rows.slice(0, 2) })[0]).toMatch(/3 rows or more/);
    expect(problems({ ...compareRaw, addRow: showRaw.addRow })[0]).toMatch(/leave out addRow/);
  });
});

describe("grid: several rows meet the same weights", () => {
  it("shows weights with decimals as whole numbers that still add up", () => {
    const real = gridDataSchema.parse({ ...rowsRaw, weights: { start: 2188.1188, values: [124.7525, 3356.4356, 15089.1089, -99.0099], result: "Price" } });
    expect(rowsSentence(real, [0])).toContain("150,119");
    expect(sumText(real, [0, 1, 2, 3], 0)).toBe("2,188 + 124,753 + 10,069 + 15,089 - 1,980 = 150,119");
  });

  it("gives one price for each house, the same sum every time", () => {
    expect([0, 1, 2, 3, 4, 5].map((r) => rowTotal(rows, r))).toEqual([153000, 224000, 111500, 298500, 178500, 253600]);
    expect(rowTotal(rows, 0)).toBe(runningSum(weights, [0, 1, 2, 3]));
    expect(sumText(rows, [0, 1, 2, 3], 2)).toBe("10,000 + 96,000 + 16,000 + 0 - 10,500 = 111,500");
  });

  it("says the last row, and that every row met the weights at the end", () => {
    expect(rowsSentence(rows, [])).toContain("starts at 10,000");
    expect(rowsSentence(rows, [3, 0])).toBe("House A times the weights: 153,000.");
    expect(rowsSentence(rows, [0, 1, 2, 3, 4, 5])).toMatch(/253,600\. All 6 rows met the same weights\.$/);
  });
});

describe("grid: paint", () => {
  it("moves a square through the tap values and leaves the others alone", () => {
    expect([0, 3, 8, 13, 16].map((v) => nextValue(v, [0, 8, 16]))).toEqual([8, 8, 16, 16, 0]);
    const next = paintCell(cells, { row: 0, col: 7 }, 16);
    expect(next[0][7]).toBe(16);
    expect(next.flat().filter((v, i) => v !== cells.flat()[i])).toEqual([16]);
    expect(cells[0][7]).toBe(0);
    expect(paintSentence(paint, next, { row: 0, col: 7 })).toBe("Row 0, column 7 is now 16.");
    expect(squaresBetween({ row: 2, col: 2 }, { row: 2, col: 5 })).toEqual([3, 4, 5].map((col) => ({ row: 2, col })));
    expect(squaresBetween({ row: 2, col: 2 }, { row: 2, col: 2 })).toEqual([]);
    expect(paintSentence(paint, cells, null)).toBe("This picture is 64 numbers, from 0 to 16.");
  });
});

describe("grid: keyboard", () => {
  const min = { row: -1, col: -1 };
  const max = { row: 5, col: 3 };
  it("moves inside the table, skips the empty corner and ignores other keys", () => {
    expect(moveFocus({ row: 0, col: 0 }, "ArrowRight", min, max)).toEqual({ row: 0, col: 1 });
    expect(moveFocus({ row: 5, col: 3 }, "ArrowDown", min, max)).toEqual({ row: 5, col: 3 });
    expect(moveFocus({ row: 0, col: -1 }, "ArrowUp", min, max)).toEqual({ row: 0, col: -1 });
    expect(moveFocus({ row: 2, col: 2 }, "Home", min, max)).toEqual({ row: 2, col: -1 });
    expect(moveFocus({ row: 2, col: 2 }, "a", min, max)).toBeNull();
  });
});

describe("grid: checks", () => {
  it("needs title and limits, and a value for every column", () => {
    expect(problems({ ...showRaw, title: "" })).not.toEqual([]);
    expect(problems({ ...showRaw, limits: undefined })).not.toEqual([]);
    expect(problems({ ...showRaw, rows: undefined }).join()).toMatch(/rows is missing/);
    expect(problems({ ...showRaw, columns: ["Area", "Rooms"] })[0]).toMatch(/House A: 4 values/);
    expect(problems({ ...showRaw, addColumn: { ...showRaw.addColumn, values: [1, 2] } })[0]).toMatch(/one per row \(7\)/);
  });

  it("refuses a mix of kinds, weights that do not fit and unknown names", () => {
    expect(problems({ ...paintRaw, rows: showRaw.rows })[0]).toMatch(/leave out rows/);
    const five = { columns: [...showRaw.columns, "Baths"], rows: showRaw.rows.map((r) => ({ ...r, values: [...r.values, 1] })) };
    expect(problems({ ...rowsRaw, ...five, weights: { ...weightsRaw.weights, values: [1, 2, 3, 4, 5] } })[0]).toMatch(/room for 4 columns, found 5/);
    expect(problems({ ...rowsRaw, weights: { ...weightsRaw.weights, result: "Price in dollars" } })[0]).toMatch(/at most 8 letters/);
    expect(problems({ ...rowsRaw, say: { row: "{label}: {total}" } })).toEqual([]);
    expect(problems({ ...rowsRaw, say: { column: "{label}" } })[0]).toMatch(/say.column is not used here/);
    expect(problems({ ...weightsRaw, say: { row: "{label}" } })[0]).toMatch(/say.row is not used here/);
    expect(problems({ ...weightsRaw, weights: { ...weightsRaw.weights, values: [1, 2] } })[0]).toMatch(/one per column/);
    expect(problems({ ...showRaw, say: { row: "{price}" } })[0]).toMatch(/unknown name \{price\}/);
    expect(problems({ ...weightsRaw, say: { cell: "x" } })[0]).toMatch(/not used here/);
    expect(problems({ ...paintRaw, paint: { cells, max: 10, tap: [0, 8] } })[0]).toMatch(/above max/);
    expect(problems({ ...paintRaw, paint: { cells, max: 16, tap: [8, 0] } })[0]).toMatch(/go up/);
  });
});

describe("grid: the picture", () => {
  it("renders each kind with one tab stop in the table", () => {
    for (const data of [show, weights, rows, shuffling, comparing, paint]) {
      const html = renderToString(createElement(Grid, data));
      const table = html.slice(html.indexOf("<table"), html.indexOf("</table>"));
      expect(table.match(/tabindex="0"/gi)).toHaveLength(1);
      expect(html).toContain(data.limits);
    }
    expect(renderToString(createElement(Grid, paint)).match(/role="gridcell"/g)).toHaveLength(64);
  });
});
