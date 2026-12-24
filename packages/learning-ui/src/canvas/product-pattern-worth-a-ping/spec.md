# Canvas spec: product-pattern-worth-a-ping

- **Course and chapter:** product-sense, 7.7 "Long jobs and notifications".
- **Renderer:** custom, on the reusable `Sorter` primitive (`primitives/sorter.tsx`, model `models/sorter.ts`). This folder holds only data. Reason: the learner must choose for each case and get a reason after a wrong choice.
- **Claim:** Interrupt only for things the person cares about that lose value by waiting; bundle the rest or stay quiet [D26, D27, C8].
- **Model:** Nine cards into Tell now (time matters), Daily summary (can wait) or Stay quiet (no message). Tell now: a seat tonight, a room change an hour before, two partner matches he asked for, who may join others today. Daily summary: chat messages, new files, a post marked URGENT about next week's snacks. Stay quiet: a profile view, a weekly tip he did not ask for (the summary reason concedes it could work if he asked), a marketing offer marked important. Cards whose surface points the wrong way: URGENT snacks, the "important" offer and the long search. Seed 0 keeps the data order.
- **Inputs:** tap a tray (a real button over each tray), or drag the card onto it.
- **What changes:** the tray counts; a wrong card shakes and the reason appears; the end note shows once every card is sorted.
- **What the learner should notice:** a word like urgent does not decide; timing and whether he asked do.
- **Accessibility:** tray buttons are labelled with name, gloss and count; a polite live region reads each result and reason; the SVG has a label with the current card; focus rings on every button.
- **Limits (fold):** people differ, so settings must let them change this. Apple guidance binds Apple platforms only. Building the partner search message first for Halaqa is course practice.
- **Sources:** NN/g, Five mistakes in push notifications [D26, C8]; Apple, Managing notifications [D27].
