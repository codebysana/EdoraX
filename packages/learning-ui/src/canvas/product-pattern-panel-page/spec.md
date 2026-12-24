# Canvas spec: product-pattern-panel-page

- **Course and chapter:** product-sense, 7.4 "Detail in a panel or a page".
- **Renderer:** custom, on the reusable `SpecimenCompare` primitive (`primitives/specimen-beats.tsx`), which draws the screens with the specimen kit. This folder holds only data. Reason: the learner compares versions of one screen under the same facts.
- **Claim:** A side panel suits a quick look on a wide screen. A sheet does not suit a long form; a page does [D10, D11, D14].
- **Model:** Side panel: a browser window with the list and a panel with the next meeting and a Close button (a different, short task). Form: sheet and Form: page hold the same 12-field edit form with the same values in one column, so only the box around it changes. The sheet shows 4 fields and "Scroll inside for 8 more fields". The page shows the address halaqa.app/groups/stats-101/edit, Back, all 12 fields and Save. It is drawn taller than the sheet because the whole page scrolls.
- **Inputs:** buttons that switch the version.
- **What changes:** the screen and the verdict banner.
- **What the learner should notice:** a short look can sit beside the list; a long form needs room.
- **Accessibility:** real buttons with text labels choose the version; each screen has an alt sentence; a polite live region reads the version name, the screen and the verdict. The verdict is words and an icon, not colour alone.
- **Limits (fold):** the pictures do not scroll, close or go back. A modal side sheet on a phone is fine for a short look; what fails is long content in a sheet.
- **Sources:** Material 3, Side sheets [D10]; NN/g, Bottom sheets [D11]; W3C, Mobile Web Application Best Practices [D14].
