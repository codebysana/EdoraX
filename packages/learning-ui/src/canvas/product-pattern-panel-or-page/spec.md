# Canvas spec: product-pattern-panel-or-page

- **Course and chapter:** product-sense, 7.4 "Detail in a panel or a page".
- **Renderer:** custom, on the reusable `Sorter` primitive (`primitives/sorter.tsx`, model `models/sorter.ts`). This folder holds only data. Reason: the learner must choose for each case and get a reason after a wrong choice.
- **Claim:** A panel or sheet fits a short look while the list still matters. Long reading, long tasks and things people share need a page or at least their own address [D10, D11, D13, D14, D16].
- **Model:** Eight cards into Panel or sheet (a short look) or Own page (its own address). Panel: a group's next meeting while scanning, one member's name, a short look at free seats on a phone, the 3 newest files. Page: long rules, Lina sending a group to a friend, a 12-field form, a quick link to post in a chat. Cards whose surface points the wrong way: the phone (a modal sheet is fine for a short look), the "quick" link (page) and the files from a long list (panel). Seed 0 keeps the data order.
- **Inputs:** tap a tray (a real button over each tray), or drag the card onto it.
- **What changes:** the tray counts; a wrong card shakes and the reason appears; the end note shows once every card is sorted.
- **What the learner should notice:** the length of the task and the need to share decide, not the size of the device.
- **Accessibility:** tray buttons are labelled with name, gloss and count; a polite live region reads each result and reason; the SVG has a label with the current card; focus rings on every button.
- **Limits (fold):** a panel with its own address can also be shared, so the real need is an address. Some cases could go either way. Back and Close behaviour is not drawn.
- **Sources:** Material 3, Side sheets [D10]; NN/g, Bottom sheets [D11]; NN/g, Accidental dismissal of overlays [D13]; W3C, Mobile Web Application Best Practices 3.5.5 [D14]; NN/g, User control and freedom [D16].
