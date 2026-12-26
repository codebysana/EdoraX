# Canvas spec: product-find-no-dead-end

- **Course and chapter:** product-sense, 8.2 "No dead ends".
- **Renderer:** custom, on the reusable `SpecimenCompare` primitive. This folder holds only data.
- **Claim:** A search with no exact result should say so and offer a next move. Near matches help only when labelled as near matches [A22, A23, C9].
- **Model:** One search, "Data structures, Thursday", with a line that Tariq is free after 6 pm, so both Wednesday groups (7 pm and 8 pm) are usable. "Dead end" says only "No groups found." "Fake match" lists two Wednesday groups and a Monday Statistics group as results. "Honest" says no group meets on Thursday, shows the same two Wednesday groups labelled, and offers three moves.
- **Inputs:** buttons that switch the version.
- **What changes:** the screen and the verdict banner.
- **What the learner should notice:** the groups that exist are the same; the label and the moves decide whether the screen is true and useful.
- **Accessibility:** real buttons with text labels; each screen has an alt sentence; a polite live region reads the version, screen and verdict. Near matches are marked in words, not colour alone.
- **Limits (fold):** the buttons in the picture do not work. The advice is from experts and shop search, not tests on study groups.
- **Sources:** NN/g, empty states [A22]; NN/g, error messages [A23]; Baymard, no-results pages [C9].
