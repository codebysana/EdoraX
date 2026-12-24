# Canvas spec: product-pattern-job-status

- **Course and chapter:** product-sense, 7.7 "Long jobs and notifications".
- **Renderer:** custom, on the reusable `SpecimenCompare` primitive (`primitives/specimen-beats.tsx`), which draws the screens with the specimen kit. This folder holds only data. Reason: the learner compares versions of one screen under the same facts.
- **Claim:** When a result takes long, keep the state visible on return: what is going on, what was found, or why nothing was, each with a next step [D24, D25, D17].
- **Model:** Blank return (the failing case): the same form as before, with no status. Waiting: a spinner, what Halaqa is checking, "Started 2 hours ago. It can take up to a day.", an offer to message him with a button "Allow a message when we find someone", and Stop. Found: Samir and Amal, each with free time and one button. No match: "The search stopped after one day.", the reason, then Include weekends or Start a group. An error state (the search broke) is different and is not drawn.
- **Inputs:** buttons that switch the version.
- **What changes:** the screen and the verdict banner.
- **What the learner should notice:** the blank return answers neither question; the other states say what is happening and what can be done now.
- **Accessibility:** real buttons with text labels choose the version; each screen has an alt sentence; a polite live region reads the version name, the screen and the verdict. The verdict is words and an icon, not colour alone.
- **Limits (fold):** the waiting, found and no match states are course practice. The 10 second and spinner ranges in D24 and D25 are for waits people watch; a job of a day needs a saved state and a message, which those sources do not test.
- **Sources:** NN/g, Response times [D24]; NN/g, Progress indicators [D25]; NN/g, 10 heuristics, heuristic 1 [D17].
