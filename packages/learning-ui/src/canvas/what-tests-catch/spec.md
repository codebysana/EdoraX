---
artifact: canvas-spec
course: data-engineering
chapter: 07.03-tests-contracts-and-docs
slug: what-tests-catch
version: 2
owner: interaction-designer
renderer: slider (renderers/slider/)
---

# Canvas spec: What the tests on the fact table catch

## Teaching claim
Each test points only at the rows that break its own rule. A row that breaks no written rule passes every test, however wrong it is. A passing build means the written rules held, not that the data is right.

## Why a canvas
The bad rows stay fixed while the learner chooses which tests exist. The learner can see which test catches which rows, that one test catches nothing here, and that two wrong prices survive every test.

## Model
`testOutcome` in `data.ts`. Fixed bad rows (20): 10 duplicated report_id rows, 4 rows with an unknown market code, 4 flour prices typed as 80.0 and 2 typed as 9.0. The shop price was 8.0.

Inputs are four on or off tests: `unique` on report_id (default on), `relationships` to dim_market (on), price above 0 (on), flour price between 4 and 20 (off).

- `unique` points at the 10 duplicates, `relationships` at the 4 rows with an unknown market code, the range test at the 4 prices of 80.0;
- price above 0 points at nothing, and no test points at the 2 prices of 9.0.

| Tests on | Failing | Flagged | Missed |
|---|---|---|---|
| unique, relationships, above 0 (default) | 2 of 3 | 14 | 6 |
| all four | 3 of 4 | 18 | 2 |
| none | 0 of 0 | 0 | 20 |

Stats: tests failing, bad rows flagged, bad rows missed. Bars (scale 0 to 10): the four kinds of bad row, marked flagged or missed.

## Copy
- What this shows: each test points only at the rows that break its own rule.
- Try this: defaults flag 14 of 20; the range test adds the four prices of 80.0; removing price above 0 changes no row.
- What changed: `describeTestsChange` names the test added or removed and how the flagged count moved.
- Limits: a simple illustration with made-up faults and a made-up range.

## QA
Tests in `frontend/tests/unit/canvas/what-tests-catch.test.ts`: defaults, the try-this values, no tests at all and the `describeChange` sentences. The registry test also checks that every corner of the model is finite.
