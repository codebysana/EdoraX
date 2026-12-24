# Canvas spec: product-pattern-which-layout

- **Course and chapter:** product-sense, 7.3 "Lists, cards or a table".
- **Renderer:** custom, on the reusable `Sorter` primitive (`primitives/sorter.tsx`, model `models/sorter.ts`). This folder holds only data. Reason: the learner must choose for each case and get a reason after a wrong choice.
- **Claim:** Lists fit finding or scanning many items of one kind, cards fit browsing a mix of different things, and tables fit comparing several facts. A table on a phone needs a plan [D5, D8, D9, D38].
- **Model:** Nine cards into List (find or scan), Cards (a mix of things) or Table (compare facts). List: 30 similar groups by name, pick one of 8 similar groups by the day alone, find one of 20 files, read 25 members. Cards: a home screen with a group, a file and a poll, and browsing what is new. Table: day, time and seats across 5 groups; 12 facts about 3 groups on a phone (the reason gives the phone plan: keep names in view and pick columns); seats and times across groups that have photos. Cards whose surface points the wrong way: "pick one group to join" (list), group photos (table) and the phone table. Seed 0 keeps the data order.
- **Inputs:** tap a tray (a real button over each tray), or drag the card onto it.
- **What changes:** the tray counts; a wrong card shakes and the reason appears; the end note shows once every card is sorted.
- **What the learner should notice:** the kind of content and the task decide, not what looks modern.
- **Accessibility:** tray buttons are labelled with name, gloss and count; a polite live region reads each result and reason; the SVG has a label with the current card; focus rings on every button.
- **Limits (fold):** real screens can mix layouts. NN/g advises up to about 5 items in comparison tables, and its table article covers large work tables. No speed claim is measured.
- **Sources:** NN/g, Cards component [D5]; NN/g, Data tables [D8]; NN/g, Comparison tables [D9]; NN/g, Mobile tables [D38].
