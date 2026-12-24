"use client";

import { useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { cn } from "../../lib/utils";
import { BeatButton, BeatFrame } from "./beat-frame";
import { FOCUS_RING } from "./tones";
import {
  addSentence,
  addedRow,
  addedSum,
  cellText,
  compareSentence,
  countWords,
  everyColumn,
  gaps,
  gridKind,
  gridTable,
  isLit,
  moveFocus,
  nextValue,
  paintCell,
  paintSentence,
  pickTwo,
  products,
  rowTotal,
  rowsSentence,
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
  type GridData,
  type Place,
} from "../models/grid";

// A table of numbers the learner taps: a row, a column or a cell to read it, a
// column to multiply it by its weight and add it, a row to do that sum for the
// whole row, a number to make it larger, a column to shuffle it, or a square to
// paint a picture. A message can also be typed and counted. The table itself is the control. See grid.spec.md.

export function Grid(data: GridData) {
  const kind = gridKind(data);
  if (kind === "paint") return <PaintGrid data={data} />;
  if (kind === "compare") return <CompareGrid data={data} />;
  if (kind === "words") return <WordsGrid data={data} />;
  if (data.weights?.shuffle) return <ShuffleGrid data={data} />;
  if (data.weights?.add) return <AddGrid data={data} />;
  if (kind === "weights") return data.rows!.length > 1 ? <RowsGrid data={data} /> : <WeightsGrid data={data} />;
  return <ShowGrid data={data} />;
}

// ---------- shared parts ----------

const INSET_RING = cn(FOCUS_RING, "focus-visible:ring-inset focus-visible:ring-offset-0");
const LIT = "bg-blue-100 text-blue-950 dark:bg-blue-500/30 dark:text-blue-50";
/** Two rows agree here. The cell also says so in words. */
const SAME = "bg-emerald-100 text-emerald-950 dark:bg-emerald-500/25 dark:text-emerald-50";
const CELL = "h-11 cursor-pointer border border-border p-0 text-center text-[13px] tabular-nums transition-colors duration-150 motion-reduce:transition-none sm:text-sm";
const HEAD = "text-[12px] font-semibold sm:text-[13px]";
/** Five columns leave about 50 pixels for a name on a phone. */
const HEAD_TIGHT = "text-[11px] font-semibold sm:text-[13px]";

/** One tab stop for the whole table. Arrow keys move inside it, and Enter or Space taps. */
function useGridKeys(min: Place, max: Place, first: Place, onPick: (place: Place) => void) {
  const [at, setAt] = useState(first);
  // The table can lose a row or a column, so the tab stop stays inside it.
  const here: Place = { row: Math.min(at.row, max.row), col: Math.min(at.col, max.col) };
  return (place: Place) => ({
    "data-place": `${place.row}:${place.col}`,
    tabIndex: place.row === here.row && place.col === here.col ? 0 : -1,
    onFocus: () => setAt(place),
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onPick(place);
        return;
      }
      const to = moveFocus(place, e.key, min, max);
      if (!to) return;
      e.preventDefault();
      e.currentTarget.closest("table")?.querySelector<HTMLElement>(`[data-place="${to.row}:${to.col}"]`)?.focus();
    },
  });
}

function Sentence({ children, note }: { children: string; note?: string }) {
  return (
    <div className={cn("mt-3 px-1", note ? "min-h-[5.5rem] sm:min-h-16" : "min-h-12")}>
      {note ? <p className="text-sm tabular-nums text-muted-foreground">{note}</p> : null}
      <p aria-live="polite" className="text-[15px] font-semibold leading-6 text-foreground">
        {children}
      </p>
    </div>
  );
}

// ---------- show ----------

function ShowGrid({ data }: { data: GridData }) {
  const [withRow, setWithRow] = useState(false);
  const [withColumn, setWithColumn] = useState(false);
  const [picked, setPicked] = useState<Place | null>(null);
  const table = gridTable(data, withRow, withColumn);
  const keys = useGridKeys({ row: -1, col: -1 }, { row: table.rows.length - 1, col: table.columns.length - 1 }, { row: 0, col: -1 }, setPicked);
  const place = (row: number, col: number) => ({
    ...keys({ row, col }),
    onClick: () => setPicked({ row, col }),
    "aria-selected": isLit({ row, col }, picked),
  });
  const look = (row: number, col: number) => cn(CELL, INSET_RING, isLit({ row, col }, picked) ? LIT : "bg-card text-foreground hover:bg-muted");

  const { addRow, addColumn } = data;
  // The new row or column is picked at once, so the learner sees where it went.
  const toggleRow = () => {
    setWithRow(!withRow);
    setPicked(withRow ? null : { row: data.rows!.length, col: -1 });
  };
  const toggleColumn = () => {
    setWithColumn(!withColumn);
    setPicked(withColumn ? null : { row: -1, col: data.columns!.length });
  };

  return (
    <BeatFrame
      label={data.title}
      limits={data.limits}
      hint={data.hint ?? "Tap a row name, a column name or a number."}
      controls={
        addRow || addColumn ? (
          <>
            {addRow ? <BeatButton pressed={withRow} onClick={toggleRow}>{addRow.button}</BeatButton> : null}
            {addColumn ? <BeatButton pressed={withColumn} onClick={toggleColumn}>{addColumn.button}</BeatButton> : null}
          </>
        ) : undefined
      }
    >
      <table role="grid" aria-label={data.title} className="w-full table-fixed border-collapse select-none">
        <thead>
          <tr>
            <td className="w-[19%]" />
            {table.columns.map((label, c) => (
              <th key={label} scope="col" role="columnheader" {...place(-1, c)} className={cn(look(-1, c), table.columns.length > 4 ? HEAD_TIGHT : HEAD)}>
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, r) => (
            <tr key={row.label}>
              <th scope="row" role="rowheader" {...place(r, -1)} className={cn(look(r, -1), HEAD)}>
                {row.label}
              </th>
              {row.values.map((v, c) => (
                <td key={c} role="gridcell" {...place(r, c)} className={look(r, c)}>
                  {cellText(v)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <Sentence note={shapeText(table)}>{picked ? showSentence(data, table, picked) : "Nothing is picked yet."}</Sentence>
    </BeatFrame>
  );
}

// ---------- weights ----------

function WeightsGrid({ data }: { data: GridData }) {
  // Columns the learner has added to the sum, in the order of the taps.
  const [taken, setTaken] = useState<number[]>([]);
  const columns = data.columns!;
  const row = data.rows![0];
  const adds = products(data);
  const toggle = (col: number) => setTaken((t) => (t.includes(col) ? t.filter((c) => c !== col) : [...t, col]));
  const keys = useGridKeys({ row: 0, col: 0 }, { row: 0, col: columns.length - 1 }, { row: 0, col: 0 }, (p) => toggle(p.col));
  const lines = [
    { label: row.label, cell: (c: number) => cellText(row.values[c]) },
    { label: "Weight", cell: (c: number) => `x ${cellText(data.weights!.values[c])}` },
    { label: "Adds", cell: (c: number) => (taken.includes(c) ? cellText(adds[c]) : "?") },
  ];
  const look = (c: number) => cn(CELL, taken.includes(c) ? LIT : "bg-card text-foreground");

  return (
    <BeatFrame
      label={data.title}
      limits={data.limits}
      hint={data.hint ?? "Tap a column to multiply it and add it. Tap again to take it out."}
      controls={<BeatButton onClick={() => setTaken([])}>Start again</BeatButton>}
    >
      <table className="w-full table-fixed border-collapse select-none">
        <caption className="sr-only">{data.title}</caption>
        <thead>
          <tr>
            <td className="w-[19%]" />
            {columns.map((label, c) => (
              // The name is the button for its column. A tap anywhere in the column does the same.
              <th key={label} scope="col" onClick={() => toggle(c)} className={cn(look(c), columns.length > 4 ? HEAD_TIGHT : HEAD)}>
                <button
                  type="button"
                  {...keys({ row: 0, col: c })}
                  aria-pressed={taken.includes(c)}
                  className={cn("h-11 w-full cursor-pointer", INSET_RING)}
                >
                  {label}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {lines.map((line) => (
            <tr key={line.label}>
              <th scope="row" className={cn("h-11 border border-border bg-muted/40 text-foreground", HEAD)}>
                {line.label}
              </th>
              {columns.map((label, c) => (
                <td key={label} onClick={() => toggle(c)} className={look(c)}>
                  {line.cell(c)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 min-h-12 px-1 text-[15px] font-semibold leading-6 tabular-nums sm:min-h-6 text-blue-800 dark:text-blue-200">{sumText(data, taken)}</p>
      <Sentence>{weightsSentence(data, taken)}</Sentence>
    </BeatFrame>
  );
}

/** One row whose numbers grow with a tap. The sum is always worked out, so the learner sees what each number is worth. */
function AddGrid({ data }: { data: GridData }) {
  const columns = data.columns!;
  const add = data.weights!.add!;
  const none = columns.map(() => 0);
  const [taps, setTaps] = useState<number[]>(none);
  const [last, setLast] = useState<number | null>(null);
  const { adds, total } = addedSum(data, taps);
  const values = addedRow(data, taps);
  const tap = (c: number) => {
    setTaps((t) => tapAdd(t, c));
    setLast(c);
  };
  const head = "h-11 border border-border bg-muted/40 text-foreground";

  return (
    <BeatFrame
      label={data.title}
      limits={data.limits}
      hint={data.hint ?? "Tap a number with a plus. After five taps it starts again."}
      controls={
        <BeatButton
          onClick={() => {
            setTaps(none);
            setLast(null);
          }}
        >
          Start again
        </BeatButton>
      }
    >
      <table className="w-full table-fixed border-collapse select-none">
        <caption className="sr-only">{data.title}</caption>
        <thead>
          <tr>
            <td className="w-[19%]" />
            {columns.map((label) => (
              <th key={label} scope="col" className={cn(head, columns.length > 4 ? HEAD_TIGHT : HEAD)}>
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row" className={cn(head, HEAD)}>
              {data.rows![0].label}
            </th>
            {columns.map((label, c) =>
              add[c] ? (
                <td key={label} className={cn(CELL, c === last ? LIT : "bg-card text-foreground")}>
                  <button
                    type="button"
                    onClick={() => tap(c)}
                    aria-label={`${label}: ${cellText(values[c])}. Add ${cellText(add[c])}`}
                    className={cn("flex h-14 w-full cursor-pointer flex-col items-center justify-center", INSET_RING)}
                  >
                    <span className="text-base font-semibold leading-5">{cellText(values[c])}</span>
                    <span className="text-[12px] font-semibold leading-4 text-blue-800 dark:text-blue-200">+ {cellText(add[c])}</span>
                  </button>
                </td>
              ) : (
                <td key={label} className={cn(CELL, "cursor-default bg-card text-foreground")}>
                  {cellText(values[c])}
                </td>
              )
            )}
          </tr>
          <tr>
            <th scope="row" className={cn(head, HEAD)}>
              Adds
            </th>
            {columns.map((label, c) => (
              <td key={label} className={cn(CELL, "cursor-default", c === last ? LIT : "bg-card text-foreground")}>
                {cellText(adds[c])}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
      <p className="mt-3 px-1 text-xl font-semibold tabular-nums text-blue-800 dark:text-blue-200">
        {data.weights!.result}: {cellText(total)}
      </p>
      <Sentence>{addSentence(data, taps, last)}</Sentence>
    </BeatFrame>
  );
}

/** Several rows and one set of weights: matrix times vector. A tap on a row does its whole sum. */
function RowsGrid({ data }: { data: GridData }) {
  // Rows that met the weights, the last tap last. Their answers stay in the table.
  const [met, setMet] = useState<number[]>([]);
  const columns = data.columns!;
  const rows = data.rows!;
  const now = met.length ? met[met.length - 1] : null;
  const meet = (row: number) => setMet((m) => [...m.filter((r) => r !== row), row]);
  const keys = useGridKeys({ row: 0, col: 0 }, { row: rows.length - 1, col: 0 }, { row: 0, col: 0 }, (p) => meet(p.row));
  const adds = now === null ? null : products(data, now);
  const small = columns.length > 3;
  const look = (lit: boolean) => cn(CELL, small && "text-[12px]", lit ? LIT : "bg-card text-foreground");
  const plain = "h-11 border border-border bg-muted/40 text-foreground";
  // The weights and the products belong to no row, so they are not buttons.
  const under = [
    { label: "Weight", cell: (c: number) => `x ${cellText(data.weights!.values[c])}` },
    { label: "Adds", cell: (c: number) => (adds ? cellText(adds[c]) : "?") },
  ];

  return (
    <BeatFrame
      label={data.title}
      limits={data.limits}
      hint={data.hint ?? "Tap a row to multiply it by the weights and add."}
      controls={<BeatButton onClick={() => setMet([])}>Start again</BeatButton>}
    >
      <table className="w-full table-fixed border-collapse select-none">
        <caption className="sr-only">{data.title}</caption>
        <thead>
          <tr>
            <td className="w-[18%]" />
            {[...columns, data.weights!.result].map((label, c) => (
              // An answer is the longest number in the table, so its column is a little wider.
              <th key={c} scope="col" className={cn(plain, small ? HEAD_TIGHT : HEAD, c === columns.length && "w-[18%]")}>
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, r) => (
            // The name is the button for its row. A tap anywhere in the row does the same.
            <tr key={row.label} onClick={() => meet(r)}>
              <th scope="row" className={cn(look(r === now), HEAD)}>
                <button type="button" {...keys({ row: r, col: 0 })} aria-pressed={r === now} className={cn("h-11 w-full cursor-pointer", INSET_RING)}>
                  {row.label}
                </button>
              </th>
              {row.values.map((v, c) => (
                <td key={c} className={look(r === now)}>
                  {cellText(v)}
                </td>
              ))}
              <td className={cn(look(r === now), "font-semibold")}>{met.includes(r) ? cellText(rowTotal(data, r)) : "?"}</td>
            </tr>
          ))}
          {under.map((line) => (
            <tr key={line.label}>
              <th scope="row" className={cn(plain, HEAD)}>
                {line.label}
              </th>
              {columns.map((label, c) => (
                <td key={label} className={cn(look(now !== null), "cursor-default")}>
                  {line.cell(c)}
                </td>
              ))}
              <td className={plain} />
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 min-h-12 px-1 text-[15px] font-semibold leading-6 tabular-nums sm:min-h-6 text-blue-800 dark:text-blue-200">{sumText(data, now === null ? [] : everyColumn(data), now ?? 0)}</p>
      <Sentence>{rowsSentence(data, met)}</Sentence>
    </BeatFrame>
  );
}

/** Several rows, their answers from the weights, and one column out of order. A column the model needs makes the answers worse. */
function ShuffleGrid({ data }: { data: GridData }) {
  const [shuffled, setShuffled] = useState<number | null>(null);
  const columns = data.columns!;
  const rows = shuffledRows(data, shuffled);
  const { guesses, miss } = shuffleScore(data, rows);
  const toggle = (col: number) => setShuffled((c) => (c === col ? null : col));
  const keys = useGridKeys({ row: 0, col: 0 }, { row: 0, col: columns.length - 1 }, { row: 0, col: 0 }, (p) => toggle(p.col));
  const small = columns.length > 3;
  const head = cn("border border-border bg-muted/40 text-foreground", small ? HEAD_TIGHT : HEAD);
  const look = (c: number) => cn(CELL, small && "text-[12px]", c === shuffled ? LIT : "bg-card text-foreground");

  return (
    <BeatFrame
      label={data.title}
      limits={data.limits}
      hint={data.hint ?? "Tap a column to shuffle it. Tap it again to put it back."}
      controls={<BeatButton onClick={() => setShuffled(null)}>Start again</BeatButton>}
    >
      <table className="w-full table-fixed border-collapse select-none">
        <caption className="sr-only">{data.title}</caption>
        <thead>
          <tr>
            <td className="w-[18%]" />
            {columns.map((label, c) => (
              // The name is the button for its column. A tap anywhere in the column does the same.
              <th key={label} scope="col" onClick={() => toggle(c)} className={cn(look(c), small ? HEAD_TIGHT : HEAD)}>
                <button type="button" {...keys({ row: 0, col: c })} aria-pressed={c === shuffled} className={cn("h-11 w-full cursor-pointer", INSET_RING)}>
                  {label}
                </button>
              </th>
            ))}
            <th scope="col" className={cn(head, "w-[18%]")}>
              {data.weights!.result}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, r) => (
            <tr key={r}>
              <th scope="row" className={cn("h-11 border border-border bg-muted/40 text-foreground", HEAD)}>
                {data.rows![r].label}
              </th>
              {row.map((v, c) => (
                <td key={c} onClick={() => toggle(c)} className={look(c)}>
                  {cellText(v)}
                </td>
              ))}
              <td className={cn(CELL, small && "text-[12px]", "cursor-default bg-card font-semibold text-foreground")}>{cellText(Math.round(guesses[r]))}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 px-1 text-xl font-semibold tabular-nums text-blue-800 dark:text-blue-200">Usual miss: {cellText(Math.round(miss))}</p>
      <Sentence>{shuffleSentence(data, shuffled)}</Sentence>
    </BeatFrame>
  );
}

// ---------- compare ----------

/** Two rows held next to each other. A column where they agree is lit, and says 0. */
function CompareGrid({ data }: { data: GridData }) {
  const [picked, setPicked] = useState<number[]>([]);
  const columns = data.columns!;
  const rows = data.rows!;
  const tap = (row: number) => setPicked((p) => pickTwo(p, row));
  const keys = useGridKeys({ row: 0, col: 0 }, { row: rows.length - 1, col: 0 }, { row: 0, col: 0 }, (p) => tap(p.row));
  const apart = picked.length === 2 ? gaps(data, picked) : null;
  const head = columns.length > 4 ? HEAD_TIGHT : HEAD;
  const plain = "h-11 border border-border bg-muted/40 text-foreground";
  const look = (row: number) => cn(CELL, picked.includes(row) ? LIT : "bg-card text-foreground");

  return (
    <BeatFrame label={data.title} limits={data.limits} hint={data.hint ?? "Tap two rows. Tap one again to let it go."} controls={<BeatButton onClick={() => setPicked([])}>Start again</BeatButton>}>
      <table className="w-full table-fixed border-collapse select-none">
        <caption className="sr-only">{data.title}</caption>
        <thead>
          <tr>
            <td className="w-[22%]" />
            {columns.map((label) => (
              <th key={label} scope="col" className={cn(plain, head)}>
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, r) => (
            // The name is the button for its row. A tap anywhere in the row does the same.
            <tr key={row.label} onClick={() => tap(r)}>
              <th scope="row" className={cn(look(r), HEAD)}>
                <button type="button" {...keys({ row: r, col: 0 })} aria-pressed={picked.includes(r)} className={cn("h-11 w-full cursor-pointer", INSET_RING)}>
                  {row.label}
                </button>
              </th>
              {row.values.map((v, c) => (
                <td key={c} className={look(r)}>
                  {cellText(v)}
                </td>
              ))}
            </tr>
          ))}
          <tr>
            <th scope="row" className={cn(plain, HEAD)}>
              {data.compare!.gap}
            </th>
            {columns.map((label, c) => (
              <td key={label} className={cn(CELL, "cursor-default font-semibold", apart?.[c] === 0 ? SAME : "bg-card text-foreground")}>
                {apart ? (apart[c] === 0 ? "0, same" : cellText(apart[c])) : "?"}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
      <Sentence>{compareSentence(data, picked)}</Sentence>
    </BeatFrame>
  );
}

// ---------- words ----------

function WordsGrid({ data }: { data: GridData }) {
  const { list, start } = data.words!;
  const [message, setMessage] = useState(start);
  const id = useId();
  const counts = countWords(message, list);

  return (
    <BeatFrame
      label={data.title}
      limits={data.limits}
      hint={data.hint ?? "Change the message and watch the counts."}
      controls={<BeatButton onClick={() => setMessage(start)}>Start again</BeatButton>}
    >
      <label htmlFor={id} className="block px-1 text-sm font-semibold text-foreground">
        Message
      </label>
      <textarea
        id={id}
        rows={2}
        maxLength={120}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        // 16 pixels, or a phone zooms in on the box.
        className={cn("mt-1 block w-full resize-none rounded-lg border border-border bg-card px-3 py-2 text-base text-foreground", FOCUS_RING)}
      />
      <ul aria-label="Word counts" className="mt-3 grid list-none grid-cols-4 gap-1 p-0">
        {list.map((word, i) => (
          <li key={word} className={cn("m-0 rounded-lg border border-border p-1 text-center", counts[i] ? LIT : "bg-card text-foreground")}>
            <span className="block text-[12px] font-semibold leading-5 sm:text-[13px]">{word}</span>
            <span className="block text-lg font-semibold leading-6 tabular-nums">{counts[i]}</span>
          </li>
        ))}
      </ul>
      <Sentence>{wordsSentence(data, message)}</Sentence>
    </BeatFrame>
  );
}

// ---------- paint ----------

function PaintGrid({ data }: { data: GridData }) {
  const { cells: first, max, tap } = data.paint!;
  const [cells, setCells] = useState(first);
  const [last, setLast] = useState<Place | null>(null);
  const [numbers, setNumbers] = useState(true);
  // What a mouse drag paints with and where it was last, or null when no drag is on.
  const brush = useRef<{ value: number; at: Place } | null>(null);
  const blank = cells.every((row) => row.every((v) => v === 0));

  const paint = (place: Place, value: number) => {
    setCells((c) => paintCell(c, place, value));
    setLast(place);
  };
  const tapCell = (p: Place) => paint(p, nextValue(cells[p.row][p.col], tap));
  const keys = useGridKeys({ row: 0, col: 0 }, { row: 7, col: 7 }, { row: 0, col: 0 }, tapCell);
  // A finger paints with taps only, so a swipe over the picture still scrolls the page. A mouse can also drag.
  const down = (e: PointerEvent, p: Place) => {
    if (e.pointerType === "touch" || e.button !== 0) return;
    brush.current = { value: nextValue(cells[p.row][p.col], tap), at: p };
    paint(p, brush.current.value);
  };
  const enter = (e: PointerEvent, p: Place) => {
    if (e.buttons !== 1) brush.current = null;
    if (!brush.current) return;
    for (const square of squaresBetween(brush.current.at, p)) paint(square, brush.current.value);
    brush.current.at = p;
  };
  const touched = useRef(false);

  return (
    // Eight squares of 44 pixels need 352 pixels, so on a phone the picture uses the full width of its card.
    <div className="-mx-2 sm:mx-0">
      <BeatFrame
        label={data.title}
        limits={data.limits}
        hint={data.hint ?? "Tap a square to change its number."}
        controls={
          <>
            <BeatButton pressed={numbers} onClick={() => setNumbers(!numbers)}>Numbers</BeatButton>
            <BeatButton
              onClick={() => {
                setCells(blank ? first : first.map((row) => row.map(() => 0)));
                setLast(null);
              }}
            >
              {blank ? "Start again" : "Clear"}
            </BeatButton>
          </>
        }
      >
        <table role="grid" aria-label={data.title} className="-mx-2 w-[calc(100%+1rem)] table-fixed border-collapse select-none sm:mx-auto sm:w-[420px]">
          <tbody>
            {cells.map((row, r) => (
              <tr key={r}>
                {row.map((v, c) => {
                  const p = { row: r, col: c };
                  // A little lighter than v / max in the middle, so the number passes 4.5 to 1 on every shade from 0 to 16.
                  const ink = (v / max) ** 1.1;
                  return (
                    <td
                      key={c}
                      role="gridcell"
                      aria-label={`Row ${r}, column ${c}: ${cellText(v)}`}
                      {...keys(p)}
                      onPointerDown={(e) => {
                        touched.current = e.pointerType === "touch";
                        down(e, p);
                      }}
                      onPointerEnter={(e) => enter(e, p)}
                      onClick={(e) => {
                        // A mouse painted on the way down. A screen reader sends a click with no pointer (detail 0).
                        if (touched.current || e.detail === 0) tapCell(p);
                      }}
                      className={cn("relative h-11 cursor-pointer border border-border bg-card p-0 text-center text-[12px] tabular-nums sm:h-[52px] sm:text-sm", INSET_RING)}
                    >
                      <span aria-hidden className="absolute inset-0 bg-foreground" style={{ opacity: ink }} />
                      {numbers ? (
                        // The number changes colour where the square gets close to it. The two themes cross at different shades.
                        <span aria-hidden className={cn("relative", ink > 0.56 ? "text-card" : "text-foreground", ink > 0.43 ? "dark:text-background" : "dark:text-foreground")}>
                          {cellText(v)}
                        </span>
                      ) : null}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        <Sentence>{paintSentence(data, cells, last)}</Sentence>
      </BeatFrame>
    </div>
  );
}
