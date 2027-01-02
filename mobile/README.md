# Edorax mobile app

One app for iPhone and Android, for learners. Built with Expo (React Native), SDK 58.

- **Five tabs:** Learn, Practice, Listen, Ranks and You. Highlights open from Learn and You.
- **Lessons** open in the website's own lesson reader, inside the app. A chapter's blocks, quizzes and
  videos work the same as on the web, and progress is saved by the same code.
- **Puzzles, mock interviews and tutor calls** open the website's own page inside the app too, without the
  website's menus. The lists, scores and reports around them are the app's own screens.
- **No server of its own.** It uses the API the website uses, through `https://www.edorax.com/api/v1`.
- **Listen has two parts:** audiobooks, which are for everyone, and the recordings of the learner's own courses.

## Run it

```
pnpm install
pnpm start        # then scan the code with Expo Go on a phone
pnpm web          # in a browser, for quick checks
pnpm test
pnpm typecheck
```

It talks to the live site by default. To use a local one, set `EXPO_PUBLIC_WEB_URL` (for example
`http://localhost:3000`) before `pnpm start`. On a real phone, `localhost` is the phone, so use the
computer's own network address.

In a browser, the live audio server does not answer requests from `localhost`. Set
`EXPO_PUBLIC_NARRATION_URL` to a local copy to hear audio there. Phones do not have this limit. A lesson from the
live site stays blank in a browser too, because the site does not open inside a frame on another address. Phones
open it as a full page.

## Android test file

The `Mobile app` workflow checks the app on every pull request that changes it, builds an Android file
(`edorax-android-test` on the run's page, kept for 14 days) and opens it on an emulator. The file is signed
with the public debug key, so it is for testers only: a store build needs its own key, and a phone with the test
file must remove it before installing the store one. The You tab shows which build it is, such as `0.3.0 (1a2b3c4)`.

The same run builds a second copy that talks to `e2e/server.mjs`, a small stand-in for Edorax with a made-up learner.
`e2e/walk.mjs` signs in with it and goes through the app on the emulator: every tab, a lesson, a puzzle, downloads,
audiobooks, sound with the screen off, no internet, the reminder and large text. Its report and pictures are in
`edorax-android-screens`. When only the walk changed, start the workflow by hand with the number of an earlier run,
and it uses that run's files instead of building again.

`e2e/scroll.mjs` measures how smoothly pages scroll for an account with 30 courses. Start it by hand on an earlier run's
files, with `-f steps=scroll`. The emulator has no graphics chip, so compare its lines with each other, not with a phone.

## Where things are

| Folder | What |
| --- | --- |
| `src/app` | One file per screen (expo-router). |
| `src/lib` | The rules, without React: sign-in steps, session, links, listening, player. Tested. |
| `src/state` | Joins those rules to the phone: storage, audio, notifications. |
| `src/components` | Shared pieces and the theme. |
| `tests` | Tests, and `contract.test-d.ts`, which stops compiling when the API's answers change shape. |

## Decisions

- **No sign-up, prices or "buy" links in the app.** Google Play does not allow this kind of app to
  link to a purchase, Apple does not outside the US, and an app that creates accounts must also let people
  delete them in it. A course that is not open just says so.
- **Google sign-in on Android only.** On iPhone it also needs "Sign in with Apple", so there someone who joined with
  Google sets a password from the sign-in screen. It opens the website's own Google sign-in in the phone's browser, so the app
  has no Google settings or keys. The browser comes back to `edorax://sign-in` with a one-time code, which only the app that
  started can use (`POST /auth/app/exchange`). A Google address without an Edorax account is refused, not signed up.
  The button stays away when the server does not offer this yet.
- **One session.** The app keeps its session token in the phone's secure storage. Opening a lesson,
  puzzle, interview or tutor asks the API for a one-time code (`POST /auth/web-handoff`), which signs the page
  in to that same session, so signing out ends both. If the server refuses the address, the app falls back to
  the cookie that signing in left behind. The page then says whose account it is on, and the app stops if it is
  not the same one.
- **One alert email per sign-in.** The reader looks like a new browser to the server, so the first lesson
  after signing in sends the learner one "new sign-in" email.
- **Each web page is held to its own kind.** `src/lib/links.ts` decides every link: in a lesson, a lesson stays, a course opens
  the native page, an outside site opens in the browser, and checkout, catalog and admin pages do not open.
  `src/lib/reader-script.ts` runs inside the page, because the website changes pages without loading them. It also hides the website's menus by name;
  `tests/reader-script.test.ts` fails when the website renames one.
- **Ranks follow the learner's own choices.** Joining the leaderboard is a choice, and an account that hides
  levels on the website sees none here.
- **Listening position is saved on the phone, per learner.** The website does the same per browser, so the
  two do not share a position yet.
- **An audiobook is played and kept like a course's recordings, under an id of its own.** `audiobookId(slug)` in
  `src/lib/audiobooks.ts` adds a mark that no course name can have, so a book and a course with the same name never share a
  place or a file. Each chapter is a file named after its own id, because the addresses all end the same.
- **Book covers are drawn, not loaded.** `src/lib/book-cover.ts` is the website's drawing with the phone's fonts, and
  `tests/audiobooks.test.ts` fails when the website changes its covers.
- **A course can be kept on the phone.** One tap saves the audio first, then the lesson text. The rules are in
  `src/lib/downloads.ts`: a cut-off download keeps what arrived and carries on from there, one course downloads at a
  time, and a recording only gets its name once all of it is there. The app has to stay open while it downloads. What was
  cut off carries on by itself when the app opens or comes back; what the learner stopped waits for the learner.
- **Saved lessons are text, and hold no answers.** The website's reader needs the internet, so `src/lib/lesson-text.ts`
  shows a saved lesson as a plain page without scripts. Quizzes, videos, diagrams and labs become a line saying they
  need the internet, and anything that could hold an answer is cut out before the file is written.
- **Reading or listening offline does not mark a lesson as done.** The app says so. Finishing a lesson still needs the
  website's reader.
- **Downloads belong to one learner.** Signing out deletes them, and so does losing access to the course. A session
  that ends by itself, after 30 days or from another device, leaves them: they are back after signing in again, and go
  when someone else signs in.
- **Every screen opens on what it showed last time.** `src/state/use-load.ts` keeps each screen's last answer on the
  phone, per learner, shows it at once and then asks the server. When that fails the old answer stays, with a line that says so.
  Times and streaks from an earlier day are left out until the server answers. Signing out deletes all of it.
- **One cable runs through the app.** Finished things are joined by a cobalt wire: the chapters of a course, today's
  puzzles, the days of the week. The rules are in `src/lib/route.ts` and `src/lib/today.ts`, the drawing in `src/components/cable.tsx`.
- **The phone answers a touch.** `src/state/feel.ts` has three small vibrations: a choice, a press and something
  finished. Movement follows the phone's "reduce motion" setting, through `useStill` in `src/components/motion.tsx`.
- **A screen asks the player only for what it shows.** The player reports twice a second, and a list of 300 chapters must
  not redraw each time. `usePlayer` in `src/state/player.ts` takes one thing at a time for that reason.
- **Android's keyboard covers the page.** The app draws behind it, and nothing moves by itself. `src/components/keyboard.tsx`
  ends a page where the keyboard begins. Every page with something to type in needs it.
- **A screen that breaks says so.** `src/components/broken.tsx` replaces it. "Try again" also throws away the saved
  copies of pages, because one of those may be what broke it.
- **The sleep timer lives in the player.** It stops after 15, 30 or 45 minutes, or at the end of the chapter, and is not
  remembered for the next time.
- **The reminder is set on the phone.** No push service is involved.

## Not in the first version

Labs, instructor and admin tools, sign-up, buying, quizzes and progress without internet, downloads that go on
while the app is closed, dark mode.

## What needs a real phone

The walk in `e2e/` covers sign-in, every tab, search, downloads, sound with the screen off, the sleep timer, no internet,
the reminder, large text and signing out, on an Android emulator with made-up pages. Check these on a phone before any release:

1. A lesson of the real website opens signed in, its audio card is hidden, and the back arrow returns to the course.
2. The emailed sign-in code, and "Forgot or never set a password".
3. A lesson video plays, also full screen, and pauses the app's audio.
4. The controls on the lock screen. This needs a real build: Expo Go cannot do it.
5. A puzzle and a quiz of the real website can be answered, and a solved puzzle shows as solved in Practice.
6. A tutor or interview call hears the learner and can be heard. The microphone needs its own permission.
7. Marking a sentence in a lesson, then finding it under Highlights.
8. VoiceOver or TalkBack, and "Continue with Google" with a real Google account.
9. The small vibrations, and that scrolling and opening screens feel quick on an older phone.
10. Everything on an iPhone: nothing has been tried there yet.

These passed on the emulator, which has no battery saver and only one version of Android (15). They still need a phone:

11. The daily reminder arrives around the chosen hour. The app does not ask for exact alarms, so Android may deliver it up
    to an hour late; on the emulator it once took more than 20 minutes.
12. In airplane mode, a downloaded course opens, plays (also with the screen locked) and reads well.
13. Switching the connection off halfway through a download. It carries on when the connection is back and the app is opened.
14. Signing out gives the storage back.
15. The sleep timer stops the audio while the screen is locked.
16. Text at the phone's largest size.
17. The keyboard on an older Android: fields stay in view, without a gap above the keyboard.
18. A real audiobook plays, goes on to its next chapter with the screen locked, and plays in airplane mode once downloaded.
