# Canvas spec: product-pattern-scene

- **Course and chapter:** product-sense, 7.1 "Set the scene: one list, three ways".
- **Renderer:** custom, on the reusable `SpecimenCompare` primitive (`primitives/specimen-beats.tsx`), which draws the screens with the specimen kit. This folder holds only data. Reason: the learner compares versions of one screen under the same facts.
- **Claim:** The layout should follow the task. When the task compares facts across items, cards make it harder than a table does [D5, D8].
- **Model:** Eight fictional groups with the same facts in all three versions, under the task "Which evening groups still have seats?". Cards put name, day and time, and seats in a different order on different cards, with a search field on top. The list shows names with day and time only. The table has Group, When and Seats. Evening means 6 pm or later; the answer is three groups (Data structures, exam Thursday; Algorithms and data structures; Statistics 101 problem sets). Verdicts: cards, you have to read every card; list, names are easy and seats are hidden; table, it answers at a glance.
- **Inputs:** buttons that switch the version.
- **What changes:** the screen and the verdict banner.
- **What the learner should notice:** the facts are the same, but only one layout lines them up for this task.
- **Accessibility:** real buttons with text labels choose the version; each screen has an alt sentence; a polite live region reads the version name, the screen and the verdict. The verdict is words and an icon, not colour alone.
- **Limits (fold):** nobody was timed, so no claim of speed is measured. The verdicts are a reading of the picture. The list could show seats too; it is drawn without them to show what a names-only list costs.
- **Sources:** NN/g, Cards component [D5]; NN/g, Data tables [D8].
