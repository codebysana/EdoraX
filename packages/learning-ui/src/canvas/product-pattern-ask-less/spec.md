# Canvas spec: product-pattern-ask-less

- **Course and chapter:** product-sense, 7.6 "Start from what they have".
- **Renderer:** custom, on the reusable `Sorter` primitive (`primitives/sorter.tsx`, model `models/sorter.ts`). This folder holds only data. Reason: the learner must choose for each case and get a reason after a wrong choice.
- **Claim:** Ask only what changes what the person gets, fill in what you already have and let them change it, and drop the rest [D18, D19, D20].
- **Model:** The hint says Halaqa has Tariq's timetable link and student email. Nine cards into Ask it (needed, not known), Fill it in (already known) or Drop it (changes nothing). Ask first whether the answer changes the groups, then whether Halaqa knows it. Ask it: level, language. Fill it in: course, free evenings, campus. Drop it: favourite colour, phone number before joining, date of birth, how he heard about Halaqa. Cards whose surface points the wrong way: course and campus and free evenings sound like they must be asked, and a phone number sounds useful. Seed 0 keeps the data order.
- **Inputs:** tap a tray (a real button over each tray), or drag the card onto it.
- **What changes:** the tray counts; a wrong card shakes and the reason appears; the end note shows once every card is sorted.
- **What the learner should notice:** a question that changes the result still should not be typed again when the app has the answer.
- **Accessibility:** tray buttons are labelled with name, gloss and count; a polite live region reads each result and reason; the SVG has a label with the current card; focus rings on every button.
- **Limits (fold):** WCAG 3.3.7 covers information entered earlier in the same process, so reuse of a timetable link and email goes beyond the standard and rests on GOV.UK and NN/g practice. Using data for a new purpose is a privacy question. Level could be asked as optional.
- **Sources:** GOV.UK, Question pages [D18]; NN/g, EAS framework [D19]; W3C, Understanding 3.3.7 Redundant Entry [D20].
