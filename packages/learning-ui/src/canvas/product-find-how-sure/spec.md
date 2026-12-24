# Canvas spec: product-find-how-sure

- **Course and chapter:** product-sense, 8.3 "Say why, and how sure", beat 4.
- **Renderer:** custom, on the reusable `SpecimenCompare` primitive (`primitives/specimen-beats.tsx`). This folder holds only data.
- **Claim:** Show how sure a system is only in a form that changes what the person does. A percentage assumes people read probabilities well; a plain label with one thing to check gives a next step; an exact match to a search needs no label [C2].
- **Model:** one suggestion (Arabic literature reading) with the same facts in all three versions (Monday 7 pm, Faculty of Arts, "Room: not set yet"). Only the confidence display changes: Percent ("72% sure"), Label ("Likely fit: ask about the room") and No label (under "Your search: Arabic literature, Monday").
- **Inputs:** a three-way switch.
- **What the learner should notice:** the same group and the same facts; the percentage gives no action, the label gives one, and on his own search no confidence label is needed, while what is missing stays on the card.
- **Accessibility:** a labelled radio group; the screen description and verdict are read in a polite live region.
- **Limits (fold):** PAIR's guidance is practitioner advice, not a controlled test. Halaqa is fictional.
- **Sources:** Google PAIR, Explainability + Trust [C2].
