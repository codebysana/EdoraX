# Canvas spec: product-pattern-panel-or-page

- **Course and chapter:** product-sense, 7.4 "Detail in a panel or a page".
- **Renderer:** custom, on the reusable `Sorter` primitive (`primitives/sorter.tsx`, model `models/sorter.ts`). This folder holds only data. Reason: the learner must choose for each case and get a reason after a wrong choice.
- **Claim:** A panel or sheet fits a short look while the list still matters. Long reading and long tasks need a page, and things people share need their own address [D10, D11, D13, D14, D16].
- **Model:** Eight cards into Panel or sheet (back to the list) or Own page (leaves the list). One question decides: does the person go straight back to the list? Panel: one meeting time, who runs a group, free seats on a phone, the 3 newest file names. Page: long rules read for 5 minutes, a friend arriving from a link in a chat, a 12-field form, a 20-line meeting plan. Cards whose surface points the wrong way: the phone (a modal sheet is fine for a short look), the link in a chat and the files. Seed 0 keeps the data order.
- **Inputs:** tap a tray (a real button over each tray), or drag the card onto it.
- **What changes:** the tray counts; a wrong card shakes and the reason appears; the end note shows once every card is sorted.
- **What the learner should notice:** whether the person goes straight back to the list decides, not the size of the device.
- **Accessibility:** tray buttons are labelled with name, gloss and count; a polite live region reads each result and reason; the SVG has a label with the current card; focus rings on every button.
- **Limits (fold):** a panel with its own address can also be shared, so the real need is an address. Some cases could go either way. Back and Close behaviour is not drawn.
- **Sources:** Material 3, Side sheets [D10]; NN/g, Bottom sheets [D11]; NN/g, Accidental dismissal of overlays [D13]; W3C, Mobile Web Application Best Practices 3.5.5 [D14]; NN/g, User control and freedom [D16].
