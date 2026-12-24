# Canvas spec: product-pattern-browse-search-filter

- **Course and chapter:** product-sense, 7.2 "Search and filters".
- **Renderer:** custom, on the reusable `Sorter` primitive (`primitives/sorter.tsx`, model `models/sorter.ts`). This folder holds only data. Reason: the learner must choose for each case and get a reason after a wrong choice.
- **Claim:** Browsing shows what exists, search serves a person who knows what they want and its name, and filters narrow a long list by known facts. They work together [D1, D2, D3].
- **Model:** Nine cards, one at a time, into Browse (see what is there), Search (you know the name) or Filter (narrow by facts). Answers: browse for 12 groups for one course, an empty search box with no word to type, and a first-year who does not know the groups; search for an exact name, a group whose name Lina told Amal, and one named group among 400; filter for 400 groups compared by day and place, any evening group out of 400, and a Monday library group out of 200. Cards whose surface points the wrong way: the search box case (browse), "looking for" (filter) and "400 groups" with a known name (search). Seed 0 keeps the data order.
- **Inputs:** tap a tray (a real button over each tray), or drag the card onto it.
- **What changes:** the tray counts; a wrong card shakes and the reason appears; the end note shows once every card is sorted.
- **What the learner should notice:** the size of the list matters less than what the person already knows.
- **Accessibility:** tray buttons are labelled with name, gloss and count; a polite live region reads each result and reason; the SVG has a label with the current card; focus rings on every button.
- **Limits (fold):** most real screens offer more than one way in. No checked source gives a list size where filters start to help, so no card rests on a threshold; "filters only add steps" on a short list is course practice.
- **Sources:** NN/g, Filters vs. facets [D1]; NN/g, Search is not enough [D2]; Baymard, promoting filters [D3].
