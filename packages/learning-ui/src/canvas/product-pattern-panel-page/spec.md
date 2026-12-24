# Canvas spec: product-pattern-panel-page

- **Course and chapter:** product-sense, 7.4 "Detail in a panel or a page".
- **Renderer:** custom, on the reusable `SpecimenCompare` primitive (`primitives/specimen-beats.tsx`), which draws the screens with the specimen kit. This folder holds only data. Reason: the learner compares versions of one screen under the same facts.
- **Claim:** A side panel suits a quick look on a wide screen, a sheet does not suit a long form, and a page with its own address suits sharing [D10, D11, D14].
- **Model:** Side panel: a browser window with the list and a panel with the next meeting and a Close button. Long sheet: a phone bottom sheet with a long edit form and the line "Scroll inside for 8 more fields". Own page: the address halaqa.app/groups/stats-101, the group facts, Share and Join. Address line, sheet and scrolling are composed from boxes and text because the kit has no such blocks.
- **Inputs:** buttons that switch the version.
- **What changes:** the screen and the verdict banner.
- **What the learner should notice:** the container should fit the task: look, long work, or share.
- **Accessibility:** real buttons with text labels choose the version; each screen has an alt sentence; a polite live region reads the version name, the screen and the verdict. The verdict is words and an icon, not colour alone.
- **Limits (fold):** the pictures do not scroll, close or go back. A modal side sheet on a phone is fine for a short look; what fails is long content in a sheet.
- **Sources:** Material 3, Side sheets [D10]; NN/g, Bottom sheets [D11]; W3C, Mobile Web Application Best Practices [D14].
