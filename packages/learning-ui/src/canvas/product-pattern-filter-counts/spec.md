# Canvas spec: product-pattern-filter-counts

- **Course and chapter:** product-sense, 7.2 "Search and filters".
- **Renderer:** custom, on the reusable `SpecimenCompare` primitive (`primitives/specimen-beats.tsx`), which draws the screens with the specimen kit. This folder holds only data. Reason: the learner compares versions of one screen under the same facts.
- **Claim:** A filter choice should not end in a silent empty screen. Show counts where you can, and when a result is empty say why and offer a way back [D4, D6].
- **Model:** One group list filtered by Faculty of Arts, Saturday and Evening. No counts: the three filters and the words "No groups". Counts: Arts and Evening chosen, each day shows how many groups it would give (Sunday 2, Monday 1, Wednesday 1, Saturday 0 in faint text) and four groups are listed. Way back: "No evening groups at Arts on Saturday. Remove Saturday to see 4 groups." with a Remove Saturday button.
- **Inputs:** buttons that switch the version.
- **What changes:** the screen and the verdict banner.
- **What the learner should notice:** a blank screen does not say which choice emptied it; a count warns before the tap; the message and button give one step out.
- **Accessibility:** real buttons with text labels choose the version; each screen has an alt sentence; a polite live region reads the version name, the screen and the verdict. The verdict is words and an icon, not colour alone.
- **Limits (fold):** filtering applied in one batch can still give zero, so the duty is to explain and offer a way back, not never to reach zero. Greying a zero choice is one option of several. The evidence is mostly from shops with no study size. Group names in the list are fictional.
- **Sources:** NN/g, User intent affects filter design [D4]; Baymard, ecommerce filter UI [D6].
