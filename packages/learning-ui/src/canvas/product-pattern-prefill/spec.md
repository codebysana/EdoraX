# Canvas spec: product-pattern-prefill

- **Course and chapter:** product-sense, 7.6 "Start from what they have".
- **Renderer:** custom, on the reusable `SpecimenCompare` primitive (`primitives/specimen-beats.tsx`), which draws the screens with the specimen kit. This folder holds only data. Reason: the learner compares versions of one screen under the same facts.
- **Claim:** Fill in what you have, mark where it came from and let people change it. Never tick a box for a choice the person must make [D19, D20, D21, D22].
- **Model:** Blank: empty course, free days, campus, level and language. Filled: course, free days and campus have a value, their source and a Change link; level and language stay empty because only Tariq knows them. Pre-ticked: the filled form plus a box, already ticked, "Share my phone number with group members", with "You added it at sign-up". The box is composed from a check icon and text because the kit has no checkbox.
- **Inputs:** buttons that switch the version.
- **What changes:** the screen and the verdict banner.
- **What the learner should notice:** filling in a fact helps him; filling in a consent decides for him.
- **Accessibility:** real buttons with text labels choose the version; each screen has an alt sentence; a polite live region reads the version name, the screen and the verdict. The verdict is words and an icon, not colour alone.
- **Limits (fold):** the consent point is UK guidance and UK retained law (D22 is under review), not a rule for every country. A default is only worth setting when you have reason to think it is right.
- **Sources:** NN/g, EAS framework [D19]; W3C, Understanding 3.3.7 [D20]; NN/g, Radio button defaults [D21]; ICO, What is valid consent [D22].
