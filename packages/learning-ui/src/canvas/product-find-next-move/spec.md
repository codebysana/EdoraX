# Canvas spec: product-find-next-move

- **Course and chapter:** product-sense, 8.2 "No dead ends".
- **Renderer:** custom, on the reusable Sorter primitive (`primitives/sorter`). This folder holds only data.
- **Claim:** An empty or locked screen can offer a next move, and the right move depends on what exists and how much time the person has [A22, C9].
- **Model:** eight moments and four trays: widen it, near matches, start one, tell me later. Each card holds the fact that separates its tray. Three cards point the wrong way on the surface.
- **Inputs:** tap a tray or drag the card.
- **What changes:** the card moves to its tray, or stays with a short reason.
- **What the learner should notice:** "no results" has several causes, and each wants a different move.
- **Accessibility:** real buttons for trays; reasons are read in a polite live region.
- **Limits (fold):** one screen can offer two moves. A failed load is not in this deck; chapter 8.2 covers it in its own section. The locked page case is course practice.
- **Sources:** NN/g, empty states [A22]; Baymard, no-results pages [C9].
