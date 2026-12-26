# Canvas spec: product-pattern-layout-compare

- **Course and chapter:** product-sense, 7.3 "Lists, cards or a table".
- **Renderer:** custom, on the reusable `SpecimenCompare` primitive (`primitives/specimen-beats.tsx`), which draws the screens with the specimen kit. This folder holds only data. Reason: the learner compares versions of one screen under the same facts.
- **Claim:** On a phone a table still helps a comparison when it shows few columns and keeps the names in view. Squeezing every column makes the text too small [D8, D9, D38].
- **Model:** Five groups and the task "Find the group with the most free seats on Wednesday". The answer is Arabic literature reading (5); Data structures exam Thursday has 2, Physics lab prep has 1, and Statistics 101 revision has 6 but meets on Monday. Cards hold all six facts, with day and seats in different places (a choice made for the drawing; tidy cards could keep one order). The phone table shows Group, Day and Seats with a line that says more columns are one swipe away. The third version squeezes six columns at 7.5 units of text.
- **Inputs:** buttons that switch the version.
- **What changes:** the screen and the verdict banner.
- **What the learner should notice:** where a fact sits and how big it is change how hard the comparison is. The phone table moves time, place and level one swipe away.
- **Accessibility:** real buttons with text labels choose the version; each screen has an alt sentence; a polite live region reads the version name, the screen and the verdict. The verdict is words and an icon, not colour alone.
- **Limits (fold):** the drawing cannot swipe or stick a header while scrolling, so the kept header and name column are only implied. Nobody was timed.
- **Sources:** NN/g, Data tables [D8]; NN/g, Comparison tables [D9]; NN/g, Mobile tables [D38].
