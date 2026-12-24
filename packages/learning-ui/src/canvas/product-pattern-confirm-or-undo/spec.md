# Canvas spec: product-pattern-confirm-or-undo

- **Course and chapter:** product-sense, 7.5 "Save, undo and confirm".
- **Renderer:** custom, on the reusable `Sorter` primitive (`primitives/sorter.tsx`, model `models/sorter.ts`). This folder holds only data. Reason: the learner must choose for each case and get a reason after a wrong choice.
- **Claim:** Confirm serious actions, above all ones that cannot be taken back, and name what will happen. Where an action can be restored, do it and offer undo [D15, D16, D17]. The order of the three questions is course practice.
- **Model:** Nine cards into Just do it (way back in view), Offer undo (gone, restorable) or Confirm first (serious or final). Ask in order: serious or final means confirm; else a way back still on screen means just do it; else the item has left the screen, so offer undo. Just do it: save a group, mute a chat, close the member list. Offer undo: leave a group, remove a file from your saved list, delete your own draft that is kept for 30 days. Confirm first: delete a group with 23 files for 9 members with no restore, change the meeting time for all 9 members, send a room change message. Cards whose surface points the wrong way: "delete" a kept draft (undo), sending (confirm) and "close" (just do it). Seed 0 keeps the data order.
- **Inputs:** tap a tray (a real button over each tray), or drag the card onto it.
- **What changes:** the tray counts; a wrong card shakes and the reason appears; the end note shows once every card is sorted.
- **What the learner should notice:** how serious it is and whether the way back is in view decide, not how strong the verb sounds.
- **Accessibility:** tray buttons are labelled with name, gloss and count; a polite live region reads each result and reason; the SVG has a label with the current card; focus rings on every button.
- **Limits (fold):** confirm is also advised for serious actions that could be reversed, such as a time change. Undo is only honest if the app keeps the old state. Where autosave or a Save button is better is not settled here.
- **Sources:** NN/g, Confirmation dialogs [D15]; NN/g, User control and freedom [D16]; NN/g, 10 heuristics [D17].
