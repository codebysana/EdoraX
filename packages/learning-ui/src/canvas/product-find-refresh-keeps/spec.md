# Canvas spec: product-find-refresh-keeps

- **Course and chapter:** product-sense, 8.5 "Let people steer, and keep their work".
- **Renderer:** custom, on the reusable `SpecimenCompare` primitive. This folder holds only data.
- **Claim:** A refresh should keep what the person saved, respect what they dismissed, mark what is new and say what the button will do [C1 G8, G9, G12, G16; C3; course practice].
- **Model:** "Before" has two saved groups and one "Not for me: wrong time". "Lost" and "Kept" receive the same three new groups. "Lost" drops the saved ones and brings the dismissed one back. "Kept" ends with "You said this time is wrong. We now hide groups on Mondays at 9 pm." and an Undo button.
- **Inputs:** buttons that switch the moment.
- **What changes:** the list, the button words and the verdict banner.
- **What the learner should notice:** the new groups are the same; only what happens to his own choices changes.
- **Accessibility:** real buttons with text labels; each screen has an alt sentence; a polite live region reads it with the verdict. Saved and New are words, not colour alone.
- **Limits (fold):** a person may sometimes want a fresh list. The picture does not show delayed effects.
- **Sources:** Amershi et al., CHI 2019 [C1]; Google PAIR, Feedback + Controls [C3].
