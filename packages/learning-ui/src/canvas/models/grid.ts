// Grid as a pure model: a table of numbers the learner taps. A grid is one of
// five kinds: a table to read by row, column or cell (`rows` and `columns`),
// rows that meet their weights (add `weights`), a picture made of numbers
// (`paint`), a message turned into word counts (`words`) or two rows held next to
// each other (`compare`). No React here, and no import but zod: the publisher in
// Edorax-core copies this file whole.
import { z } from "zod";

const num = z.number().finite();
/** Eight letters is what fits above a column on a phone when there are five columns. */
const columnLabel = z.string().min(1).max(8);
const rowLabel = z.string().min(1).max(10);
const values = z.array(num.min(-9_999_999).max(9_999_999)).min(1).max(5);
const template = z.string().min(1).max(200);

const gridBaseSchema = z
  .object({
    title: z.string().min(1),
    purpose: z.string().default(""),
    limits: z.string().min(1),
    columns: z.array(columnLabel).min(2).max(5).optional(),
    rows: z.array(z.object({ label: rowLabel, values }).passthrough()).min(1).max(8).optional(),
    /** Buttons that add one more row or column. A new column needs a value for every row, the new row last. */
    addRow: z.object({ button: z.string().min(1).max(20), label: rowLabel, values }).passthrough().optional(),
    addColumn: z
      .object({ button: z.string().min(1).max(20), label: columnLabel, values: z.array(num).min(1).max(9) })
      .passthrough()
      .optional(),
    /**
     * One weight for each column, and the number the sum starts from. `result` names the finished sum. With one
     * row the learner builds that sum column by column. With more, a tap on a row works out its whole sum.
     */
    weights: z
      .object({
        start: num,
        values,
        result: z.string().min(1).max(24),
        /** What one tap adds to each number, with 0 for a number that stays. The whole sum is always worked out. */
        add: z.array(num.min(0)).min(1).max(5).optional(),
        /** Several rows: a tap on a column puts its values in this `order`, and the answers get worse or not. */
        shuffle: z
          .object({ order: z.array(z.number().int().min(0)).min(3).max(8), answers: z.array(num).min(3).max(8) })
          .passthrough()
          .optional(),
      })
      .passthrough()
      .optional(),
    /** An 8 by 8 picture. A tap moves a square to the next value in `tap`, then back to the first. */
    paint: z
      .object({ cells: z.array(z.array(num.min(0)).length(8)).length(8), max: num.positive(), tap: z.array(num.min(0)).min(2).max(4) })
      .passthrough()
      .optional(),
    /** The learner types a message, and each word of the list gets its count. */
    words: z
      .object({ list: z.array(z.string().regex(/^[\p{L}\p{N}']+$/u, "one word, letters and digits only").max(9)).min(3).max(8), start: z.string().min(1).max(120) })
      .passthrough()
      .optional(),
    /** The learner taps two rows, and each column shows how far apart they are. */
    compare: z.object({ gap: z.string().min(1).max(10).default("Gap") }).passthrough().optional(),
    /** The sentence after a tap. Names in braces are filled in: see GRID_WORDS. */
    say: z.object({ row: template.optional(), column: template.optional(), cell: template.optional() }).passthrough().default({}),
    hint: z.string().max(140).optional(),
  })
  .passthrough();

type GridBase = z.infer<typeof gridBaseSchema>;
export type GridKind = "show" | "weights" | "paint" | "words" | "compare";

/** The names each sentence can fill in. Rows and columns count from 0, as Python does. */
export const GRID_WORDS: Record<GridKind, Partial<Record<"row" | "column" | "cell", readonly string[]>>> = {
  show: { row: ["index", "label", "values"], column: ["index", "label", "values"], cell: ["row", "column", "value"] },
  weights: { row: ["label", "total"], column: ["label", "value", "weight", "product"] },
  paint: { cell: ["row", "column", "value"] },
  words: { row: ["values", "total", "zeros"] },
  compare: { row: ["first", "second", "same", "columns", "total"] },
};

/** The names for a column when a tap changes its number. `change` is what one tap does to the sum. */
const ADD_WORDS = ["label", "value", "change", "total"];
/** The names for a column when a tap shuffles it: the usual miss before and after. */
const SHUFFLE_WORDS = ["label", "before", "after"];
/** After this many taps a number goes back to where it started. */
export const MAX_ADDS = 5;

const SAY: Record<GridKind, { row: string; column: string; cell: string }> = {
  show: { row: "Row {index} is {label}: {values}.", column: "Column {index} is {label}: {values}.", cell: "{row}, {column}: {value}." },
  weights: { row: "{label} times the weights: {total}.", column: "{label}: {value} times {weight} is {product}.", cell: "" },
  paint: { row: "", column: "", cell: "Row {row}, column {column} is now {value}." },
  words: { row: "The message is now the row {values}.", column: "", cell: "" },
  compare: { row: "{first} and {second} are the same on {same} of {columns}. The gaps add up to {total}.", column: "", cell: "" },
};

/** Problems with the data in plain English. Empty when fine. */
export function checkGrid(data: GridBase): string[] {
  const problems: string[] = [];
  const kind = gridKind(data);
  if (data.compare) {
    for (const key of ["weights", "addRow", "addColumn", "paint", "words"] as const) if (data[key] !== undefined) problems.push(`compare works on rows alone, so leave out ${key}`);
    if ((data.rows?.length ?? 0) < 3) problems.push("compare needs 3 rows or more, or there is nothing to choose");
  }
  if (data.paint || data.words) {
    for (const key of ["columns", "rows", "weights", "addRow", "addColumn"] as const) {
      if (data[key] !== undefined) problems.push(`${data.paint ? "a picture uses paint.cells" : "a message uses words.list"}, so leave out ${key}`);
    }
  }
  if (data.paint && data.words) problems.push("use paint or words, not both");
  if (data.words) {
    if (new Set(data.words.list.map((w) => w.toLowerCase())).size < data.words.list.length) problems.push("words.list has the same word twice");
  } else if (data.paint) {
    const { cells, max, tap } = data.paint;
    if (cells.flat().some((v) => v > max)) problems.push(`paint.cells: a value is above max ${max}`);
    if (tap.some((v, i) => v > max || (i > 0 && v <= tap[i - 1]))) problems.push("paint.tap must go up and stay at or below max");
  } else {
    const columns = data.columns ?? [];
    const rows = data.rows ?? [];
    if (!columns.length) problems.push("columns is missing");
    if (!rows.length) problems.push("rows is missing");
    const all = [...rows, ...(data.addRow ? [data.addRow] : [])];
    for (const row of all) {
      if (row.values.length !== columns.length) problems.push(`row ${row.label}: ${row.values.length} values, need one per column (${columns.length})`);
    }
    if (all.length > 8) problems.push(`${all.length} rows with addRow, at most 8`);
    if (data.addColumn) {
      if (columns.length + 1 > 5) problems.push(`${columns.length + 1} columns with addColumn, at most 5`);
      if (data.addColumn.values.length !== all.length) problems.push(`addColumn: ${data.addColumn.values.length} values, need one per row (${all.length})`);
    }
    if (data.weights) {
      if (rows.length > 1) {
        // The answers are one more column, so they need its room and a name that fits above it.
        if (columns.length > 4) problems.push(`weights on several rows leave room for 4 columns, found ${columns.length}`);
        if (data.weights.result.length > 8) problems.push("weights.result heads a column when there are several rows, so at most 8 letters");
      }
      if (data.addRow || data.addColumn) problems.push("weights do not go with addRow or addColumn");
      const { add, shuffle } = data.weights;
      if (add && shuffle) problems.push("weights: use add or shuffle, not both");
      if (shuffle) {
        const n = rows.length;
        if (n < 3) problems.push(`weights.shuffle needs 3 rows or more, found ${n}`);
        if (shuffle.answers.length !== n) problems.push(`weights.shuffle.answers: ${shuffle.answers.length} values, need one per row (${n})`);
        if ([...shuffle.order].sort((a, b) => a - b).join() !== rows.map((_, i) => i).join()) problems.push(`weights.shuffle.order must hold each row number from 0 to ${n - 1} once`);
        else if (shuffle.order.some((v, i) => v === i)) problems.push("weights.shuffle.order leaves a row in its place, so move every row");
      }
      if (add && rows.length > 1) problems.push(`weights.add works on one row, found ${rows.length}`);
      if (add && add.length !== columns.length) problems.push(`weights.add: ${add.length} values, need one per column (${columns.length})`);
      if (add && add.every((v) => v === 0)) problems.push("weights.add: every value is 0, so no tap changes anything");
      if (data.weights.values.length !== columns.length) problems.push(`weights: ${data.weights.values.length} values, need one per column (${columns.length})`);
    }
  }
  for (const key of ["row", "column", "cell"] as const) {
    const text = data.say[key];
    if (text === undefined) continue;
    // With weights, one row is tapped by column and several rows are tapped by row.
    const byColumn = (data.rows?.length ?? 0) < 2 || data.weights?.shuffle !== undefined;
    const other = kind === "weights" && byColumn !== (key === "column");
    const special = key !== "column" ? undefined : data.weights?.add ? ADD_WORDS : data.weights?.shuffle ? SHUFFLE_WORDS : undefined;
    const words = other ? undefined : (special ?? GRID_WORDS[kind][key]);
    if (!words) {
      problems.push(`say.${key} is not used here`);
      continue;
    }
    for (const [, name] of text.matchAll(/\{([^}]*)\}/g)) {
      if (!words.includes(name)) problems.push(`say.${key}: unknown name {${name}}, use ${words.map((w) => `{${w}}`).join(", ")}`);
    }
  }
  return problems;
}

/** The schema for a ```canvas fence with `renderer: grid`. It also runs checkGrid, so bad data never reaches the picture. */
export const gridDataSchema = gridBaseSchema.superRefine((data, ctx) => {
  for (const message of checkGrid(data)) ctx.addIssue({ code: "custom", message });
});

export type GridData = z.infer<typeof gridDataSchema>;

export function gridKind(data: GridBase): GridKind {
  return data.compare ? "compare" : data.words ? "words" : data.paint ? "paint" : data.weights ? "weights" : "show";
}

// ---------- words ----------

/** A number in a cell: "1,500", "-300", "0.5". From 100 up the decimals go, because they do not fit and say little. */
export function cellText(value: number): string {
  const digits = Math.abs(value) >= 100 ? 0 : 2;
  return Number(value.toFixed(digits)).toLocaleString("en-US", { maximumFractionDigits: digits });
}

/** A number in a sentence: "minus 300", not "-300". */
export function sayCell(value: number): string {
  return value < 0 ? `minus ${cellText(-value)}` : cellText(value);
}

function fill(text: string, words: Record<string, string>): string {
  return text.replace(/\{([^}]*)\}/g, (_, name: string) => words[name] ?? "");
}

// ---------- show: a row, a column or a cell ----------

/** A place in the table. A row name has col -1, and a column name has row -1. */
export type Place = { row: number; col: number };
export type Table = { columns: string[]; rows: { label: string; values: number[] }[] };

/** The table on screen, with the extra row and column when the learner added them. */
export function gridTable(data: GridData, withRow: boolean, withColumn: boolean): Table {
  const rows = [...(data.rows ?? []), ...(withRow && data.addRow ? [data.addRow] : [])];
  const extra = withColumn ? data.addColumn : undefined;
  return {
    columns: [...(data.columns ?? []), ...(extra ? [extra.label] : [])],
    rows: rows.map((r, i) => ({ label: r.label, values: [...r.values, ...(extra ? [extra.values[i]] : [])] })),
  };
}

/** "6 rows and 4 columns: the shape is (6, 4)." */
export function shapeText(table: Table): string {
  const r = table.rows.length;
  const c = table.columns.length;
  return `${r} ${r === 1 ? "row" : "rows"} and ${c} columns: the shape is (${r}, ${c}).`;
}

/** True when a place is lit by what the learner picked: a whole row, a whole column, or one cell. */
export function isLit(place: Place, picked: Place | null): boolean {
  if (!picked) return false;
  if (picked.col < 0) return place.row === picked.row;
  if (picked.row < 0) return place.col === picked.col;
  return place.row === picked.row && place.col === picked.col;
}

/** The sentence for a tap on a row name, a column name or a number. */
export function showSentence(data: GridData, table: Table, picked: Place): string {
  const say = { ...SAY.show, ...data.say };
  if (picked.col < 0) {
    const row = table.rows[picked.row];
    return fill(say.row, { index: String(picked.row), label: row.label, values: row.values.map(sayCell).join(", ") });
  }
  const label = table.columns[picked.col];
  if (picked.row < 0) {
    return fill(say.column, { index: String(picked.col), label, values: table.rows.map((r) => sayCell(r.values[picked.col])).join(", ") });
  }
  const row = table.rows[picked.row];
  return fill(say.cell, { row: row.label, column: label, value: sayCell(row.values[picked.col]) });
}

// ---------- weights: multiply, then add ----------

/** Each value of a row times its weight. */
export function products(data: GridData, row = 0): number[] {
  const numbers = data.rows?.[row]?.values ?? [];
  return numbers.map((v, i) => v * (data.weights?.values[i] ?? 0));
}

/** The running sum, in the order the learner tapped. */
export function runningSum(data: GridData, taken: number[], row = 0): number {
  const p = products(data, row);
  return taken.reduce((sum, i) => sum + p[i], data.weights?.start ?? 0);
}

/** The whole sum of one row: matrix times vector gives one of these for each row. */
export function rowTotal(data: GridData, row: number): number {
  return runningSum(data, everyColumn(data), row);
}

export function everyColumn(data: GridData): number[] {
  return (data.columns ?? []).map((_, i) => i);
}

/** "10,000 + 120,000 - 6,000 = 124,000". */
export function sumText(data: GridData, taken: number[], row = 0): string {
  const p = products(data, row);
  const terms = taken.map((i) => ` ${p[i] < 0 ? "-" : "+"} ${cellText(Math.abs(p[i]))}`).join("");
  return `${cellText(data.weights?.start ?? 0)}${terms}${taken.length ? ` = ${cellText(runningSum(data, taken, row))}` : ""}`;
}

/** The sentence after a tap on a column. */
export function weightsSentence(data: GridData, taken: number[]): string {
  const w = data.weights!;
  if (!taken.length) return `The sum starts at ${sayCell(w.start)}. Tap a column to multiply it and add it.`;
  const i = taken[taken.length - 1];
  const last = fill(data.say.column ?? SAY.weights.column, {
    label: data.columns![i],
    value: sayCell(data.rows![0].values[i]),
    weight: sayCell(w.values[i]),
    product: sayCell(products(data)[i]),
  });
  return taken.length === w.values.length ? `${last} ${w.result}: ${sayCell(runningSum(data, taken))}.` : last;
}

/** The sentence after a tap on one of several rows. `met` holds every row tapped so far, the last tap last. */
export function rowsSentence(data: GridData, met: number[]): string {
  if (!met.length) return `Every sum starts at ${sayCell(data.weights!.start)}. Tap a row to multiply it by the weights.`;
  const row = met[met.length - 1];
  const last = fill(data.say.row ?? SAY.weights.row, { label: data.rows![row].label, total: sayCell(rowTotal(data, row)) });
  return met.length === data.rows!.length ? `${last} All ${met.length} rows met the same weights.` : last;
}

/** The row after some taps: each tap adds the same amount to one number. */
export function addedRow(data: GridData, taps: number[]): number[] {
  return data.rows![0].values.map((v, i) => v + (taps[i] ?? 0) * (data.weights!.add?.[i] ?? 0));
}

/** What each number adds to the sum, and the sum, in whole numbers. */
export function addedSum(data: GridData, taps: number[]): { adds: number[]; total: number } {
  const { start, values: weights } = data.weights!;
  const adds = addedRow(data, taps).map((v, i) => v * weights[i]);
  return { adds: adds.map(Math.round), total: Math.round(adds.reduce((a, v) => a + v, start)) };
}

/** One tap on a column. After MAX_ADDS taps it goes back to the start. */
export function tapAdd(taps: number[], column: number): number[] {
  return taps.map((n, i) => (i === column ? (n >= MAX_ADDS ? 0 : n + 1) : n));
}

/** The sentence after a tap that changes a number. */
export function addSentence(data: GridData, taps: number[], last: number | null): string {
  if (last === null) return "Tap a number with a plus to make it larger.";
  const label = data.columns![last];
  const value = sayCell(addedRow(data, taps)[last]);
  if (!taps[last]) return `${label} is back to ${value}.`;
  const change = sayCell(Math.round(data.weights!.values[last] * data.weights!.add![last]));
  return fill(data.say.column ?? "{label} is now {value}. One more adds {change}.", { label, value, change, total: sayCell(addedSum(data, taps).total) });
}

/** The rows with one column shuffled, or as they are when `column` is null. */
export function shuffledRows(data: GridData, column: number | null): number[][] {
  const rows = data.rows!.map((r) => r.values);
  if (column === null) return rows;
  return rows.map((row, r) => row.map((v, c) => (c === column ? rows[data.weights!.shuffle!.order[r]][c] : v)));
}

/** What the model answers for some rows, and how far it is from the real answers on average. */
export function shuffleScore(data: GridData, rows: number[][]): { guesses: number[]; miss: number } {
  const { start, values, shuffle } = data.weights!;
  const guesses = rows.map((row) => row.reduce((sum, v, c) => sum + v * values[c], start));
  return { guesses, miss: guesses.reduce((sum, g, r) => sum + Math.abs(g - shuffle!.answers[r]), 0) / guesses.length };
}

/** The sentence for a table with one column shuffled, or none. */
export function shuffleSentence(data: GridData, column: number | null): string {
  const before = sayCell(Math.round(shuffleScore(data, shuffledRows(data, null)).miss));
  if (column === null) return `The usual miss is ${before}. Tap a column name to shuffle that column.`;
  const after = sayCell(Math.round(shuffleScore(data, shuffledRows(data, column)).miss));
  return fill(data.say.column ?? "{label} is shuffled. The usual miss was {before} and is now {after}.", { label: data.columns![column], before, after });
}

// ---------- compare: two rows next to each other ----------

/** The two rows after a tap: a new row pushes out the older one, and a tap on a picked row lets it go. */
export function pickTwo(picked: number[], row: number): number[] {
  return picked.includes(row) ? picked.filter((r) => r !== row) : [...picked, row].slice(-2);
}

/** How far apart two rows are in each column. */
export function gaps(data: GridData, [a, b]: number[]): number[] {
  const [first, second] = [data.rows![a].values, data.rows![b].values];
  return first.map((v, i) => Math.abs(v - second[i]));
}

export function compareSentence(data: GridData, picked: number[]): string {
  if (picked.length < 2) return picked.length ? `Now tap a second row to hold next to ${data.rows![picked[0]].label}.` : "Tap two rows to compare them.";
  const g = gaps(data, picked);
  return fill(data.say.row ?? SAY.compare.row, {
    first: data.rows![picked[0]].label,
    second: data.rows![picked[1]].label,
    same: String(g.filter((v) => v === 0).length),
    columns: String(g.length),
    total: sayCell(g.reduce((sum, v) => sum + v, 0)),
  });
}

// ---------- words: a message as a row of counts ----------

/** How often each word of the list is in a message. Capitals do not matter, and only whole words count. */
export function countWords(message: string, list: string[]): number[] {
  const found = message.toLowerCase().match(/[\p{L}\p{N}']+/gu) ?? [];
  return list.map((word) => found.filter((w) => w === word.toLowerCase()).length);
}

export function wordsSentence(data: GridData, message: string): string {
  const counts = countWords(message, data.words!.list);
  return fill(data.say.row ?? SAY.words.row, {
    values: counts.join(", "),
    total: String(counts.reduce((a, v) => a + v, 0)),
    zeros: String(counts.filter((v) => v === 0).length),
  });
}

// ---------- paint: a picture made of numbers ----------

/** The value a tap gives a square: the next one in `tap`, then back to the first. */
export function nextValue(value: number, tap: number[]): number {
  return tap.find((v) => v > value) ?? tap[0];
}

export function paintCell(cells: number[][], place: Place, value: number): number[][] {
  return cells.map((row, r) => (r === place.row ? row.map((v, c) => (c === place.col ? value : v)) : row));
}

/** The squares on a straight way from one to another, without the first. A fast mouse skips some of them. */
export function squaresBetween(from: Place, to: Place): Place[] {
  const n = Math.max(Math.abs(to.row - from.row), Math.abs(to.col - from.col));
  return Array.from({ length: n }, (_, i) => ({
    row: Math.round(from.row + ((to.row - from.row) * (i + 1)) / n),
    col: Math.round(from.col + ((to.col - from.col) * (i + 1)) / n),
  }));
}

export function paintSentence(data: GridData, cells: number[][], last: Place | null): string {
  if (!last) return `This picture is 64 numbers, from 0 to ${cellText(data.paint?.max ?? 0)}.`;
  return fill(data.say.cell ?? SAY.paint.cell, { row: String(last.row), column: String(last.col), value: sayCell(cells[last.row][last.col]) });
}

// ---------- keyboard ----------

/** Where an arrow key, Home or End goes from a place. Null for any other key. */
export function moveFocus(from: Place, key: string, min: Place, max: Place): Place | null {
  const to = { ...from };
  if (key === "ArrowUp") to.row -= 1;
  else if (key === "ArrowDown") to.row += 1;
  else if (key === "ArrowLeft") to.col -= 1;
  else if (key === "ArrowRight") to.col += 1;
  else if (key === "Home") to.col = min.col;
  else if (key === "End") to.col = max.col;
  else return null;
  to.row = Math.min(max.row, Math.max(min.row, to.row));
  to.col = Math.min(max.col, Math.max(min.col, to.col));
  // The corner above the row names is empty.
  return to.row < 0 && to.col < 0 ? from : to;
}
