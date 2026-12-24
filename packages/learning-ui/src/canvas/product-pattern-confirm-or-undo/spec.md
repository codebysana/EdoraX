# Canvas spec: product-pattern-confirm-or-undo

- **Course and chapter:** product-sense, 7.5 "Save, undo and confirm".
- **Renderer:** custom, on the reusable `Sorter` primitive (`primitives/sorter.tsx`, model `models/sorter.ts`). This folder holds only data. Reason: the learner must choose for each case and get a reason after a wrong choice.
- **Claim:** Where an action can be restored, do it and offer undo. Confirm serious actions, above all ones that cannot be taken back, and name what will happen. Small reversible actions need neither [D15, D16, D17].
- **Model:** Nine cards into Just do it (no question), Offer undo (act, then undo) or Confirm first (name the loss). Just do it: save a group, mute a chat, close the member list. Offer undo: leave a group, remove a member, delete your own draft that is kept for 30 days. Confirm first: delete a group with 23 files for 9 members, change the meeting time for all 9 members, send a room change message. Mute is judged as just do it, and the undo reason concedes that an undo bar would also work. Cards whose surface points the wrong way: "delete" a kept draft (undo), sending (confirm) and "close" (just do it). Seed 0 keeps the data order.
- **Inputs:** tap a tray (a real button over each tray), or drag the card onto it.
- **What changes:** the tray counts; a wrong card shakes and the reason appears; the end note shows once every card is sorted.
- **What the learner should notice:** the question is what is lost and whether it can come back, not how strong the verb sounds.
- **Accessibility:** tray buttons are labelled with name, gloss and count; a polite live region reads each result and reason; the SVG has a label with the current card; focus rings on every button.
- **Limits (fold):** confirm is also advised for serious actions that could be reversed, such as a time change. Undo is only honest if the app keeps the old state. Where autosave or a Save button is better is not settled here.
- **Sources:** NN/g, Confirmation dialogs [D15]; NN/g, User control and freedom [D16]; NN/g, 10 heuristics [D17].
