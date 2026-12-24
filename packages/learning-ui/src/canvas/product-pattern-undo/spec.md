# Canvas spec: product-pattern-undo

- **Course and chapter:** product-sense, 7.5 "Save, undo and confirm".
- **Renderer:** custom, on the reusable `SpecimenCompare` primitive (`primitives/specimen-beats.tsx`), which draws the screens with the specimen kit. This folder holds only data. Reason: the learner compares versions of one screen under the same facts.
- **Claim:** A vague "Are you sure?" names no loss. An undo bar fits leaving a group; a confirm that names the loss and puts the action on the button fits a delete that cannot be undone [D15].
- **Model:** Sure?: a box over the group list with Cancel and OK. Undo bar: the group is gone from the list and a bar says "You left Statistics 101 revision." with Undo. Delete group: "Delete Statistics 101 revision and its 23 files for all 9 members?", "This cannot be undone.", a button "Delete group and files" and Cancel.
- **Inputs:** buttons that switch the version.
- **What changes:** the screen and the verdict banner.
- **What the learner should notice:** two of the three fit their action; the vague question fits neither.
- **Accessibility:** real buttons with text labels choose the version; each screen has an alt sentence; a polite live region reads the version name, the screen and the verdict. The verdict is words and an icon, not colour alone.
- **Limits (fold):** a clear confirm does not make sure anyone reads it. "People click through" describes a risk of dialogs shown too often, not a measured rate here.
- **Sources:** NN/g, Confirmation dialogs [D15].
