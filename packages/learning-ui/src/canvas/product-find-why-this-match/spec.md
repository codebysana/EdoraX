# Canvas spec: product-find-why-this-match

- **Course and chapter:** product-sense, 8.3 "Say why, and how sure", beat 3.
- **Renderer:** custom, on the reusable `SpecimenSpot` primitive (`primitives/specimen-beats.tsx`). This folder holds only data.
- **Claim:** A suggestion card should let the person check it. Four common parts cannot be checked: a bare score, a badge that is on every card, a line that sounds sure but names nothing, and an empty field that hides what is missing [C1 G2 and G11, C2, A67].
- **Model:** Tariq's need on top, one Halaqa suggestion card (Statistics 101 revision) and a second card that also says Top pick. Four tappable problem parts on the first card; the group name, the Join button and the second card are fine parts with their own reply. Tap areas are at least 28 units tall. When all four are found, a switch shows the card rebuilt: why suggested, when it meets, the source with a date, and what is missing.
- **Inputs:** tap or press Enter on a part; switch between Problems and Checkable; Start again.
- **What the learner should notice:** nothing on the first card can be checked against his need, and the rebuilt card is no taller.
- **Accessibility:** each region is a labelled button with a focus ring; messages are read in a polite live region.
- **Limits (fold):** the four parts come from guidelines checked with designers, not from tests of learning. Halaqa is fictional.
- **Sources:** Amershi et al., CHI 2019 [C1]; Google PAIR, Explainability + Trust [C2]; NN/g heuristic 8 [A67].
