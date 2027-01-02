// Walks a signed-in learner through the whole app on a test phone, against the made-up server beside this file.
//   node e2e/walk.mjs <apk built for that server> <folder for pictures>
import { writeFileSync } from "node:fs";
import { adb, APP, find, key, keyboardTop, keyboardUp, look, media, picture, pictures, shell, size, sleep, swipe, tap, tapAt, type } from "./phone.mjs";
import { asked, EMAIL, pace, PASSWORD, PORT, start } from "./server.mjs";

const [apk, out] = process.argv.slice(2);
pictures(out);
const report = [];
const say = (line) => (console.log(line), report.push(line), writeFileSync(`${out}/report.txt`, `${report.join("\n")}\n`));
const must = (truth, words) => {
  if (!truth) throw new Error(words);
};
let failed = 0;
async function step(name, work) {
  const began = Date.now();
  try {
    const note = await work();
    say(`ok    ${name}${typeof note === "string" ? `: ${note}` : ""} (${Math.round((Date.now() - began) / 1000)}s)`);
  } catch (error) {
    failed += 1;
    say(`FAIL  ${name}: ${error.message}`);
    try {
      picture(`fail-${name.replace(/\W+/g, "-").slice(0, 40)}`);
    } catch {}
  }
}

const online = () => adb("reverse", `tcp:${PORT}`, `tcp:${PORT}`);
const offline = () => adb("reverse", "--remove-all");
const open = () => shell(`monkey -p ${APP} -c android.intent.category.LAUNCHER 1`);
const close = () => shell(`am force-stop ${APP}`);
const running = () => shell(`pidof ${APP}`).trim() !== "";
const tab = async (name) => {
  const { height } = size();
  const button = (look() ?? []).filter((node) => node.y > height * 0.88 && node.words.includes(name)).at(-1);
  must(button, `The ${name} tab is not there`);
  await tapAt(button);
};
/** Back to the tabs, wherever the walk ended up. */
async function home() {
  close();
  open();
  await find("Ports and connections", { seconds: 40 });
}

const server = await start();
adb("root");
await sleep(3000);
adb("wait-for-device");
online();
adb("install", "-r", apk);
shell(`pm clear ${APP}`);
// Still pictures: the app keeps Dot from blinking, and the phone can be read at once.
for (const scale of ["window_animation_scale", "transition_animation_scale", "animator_duration_scale"]) shell(`settings put global ${scale} 0`);
adb("logcat", "-c");
open();

/** Fails when the keyboard is not there, or covers one of these. */
function above(...nodes) {
  must(keyboardUp(), "The keyboard did not open");
  const top = keyboardTop();
  must(top, "The keyboard's place is not known");
  for (const node of nodes) must(node.bottom <= top, `The keyboard begins at ${top} and covers "${node.words}", which ends at ${node.bottom}`);
}

await step("the email field stays above the keyboard", async () => {
  await tap("Email", { seconds: 60, field: true });
  await sleep(1500);
  picture("sign-in-email");
  type(EMAIL);
  above(await find("Email", { field: true }));
});
await step("the password field stays above the keyboard", async () => {
  await tap("Password", { field: true });
  await sleep(1500);
  type(PASSWORD);
  await sleep(500);
  picture("sign-in-password");
  above(await find("Password", { field: true }));
});
await step("Sign in can be reached with the keyboard open", async () => {
  swipe(0.2);
  await sleep(1000);
  picture("sign-in-button");
  above((look() ?? []).filter((node) => node.words === "Sign in").at(-1));
});
await step("the keyboard signs in", async () => {
  await tap("Password", { field: true });
  key(66);
  await find("Ports and connections", { seconds: 40 });
});
const signedIn = () => (look() ?? []).some((node) => node.words.includes("Ports and connections"));
if (!signedIn()) {
  // Another way in, so that the rest can still be walked: each field with the keyboard closed.
  close();
  open();
  await sleep(6000);
  for (const [name, words] of [["Email", EMAIL], ["Password", PASSWORD]]) {
    await tap(name, { field: true, seconds: 40 }).catch(() => undefined);
    await sleep(1500);
    type(words);
    await sleep(500);
    if (name === "Email") key(4);
    await sleep(1000);
  }
  key(66);
  await sleep(8000);
}
if (!signedIn()) {
  say("Not signed in, so the rest cannot be walked.");
  writeFileSync(`${out}/log.txt`, adb("logcat", "-d"));
  process.exit(1);
}
await step("Learn", async () => {
  await find("Networking");
  await sleep(1200);
  picture("learn");
  swipe(0.5);
  await sleep(1000);
  picture("learn-lower");
  swipe(0.5);
  await sleep(1000);
  picture("learn-end");
});
for (const [name, words] of [["Practice", "Two Dozen"], ["Listen", "Signals, Out Loud"], ["Ranks", "Hamza"], ["You", "Highlights and notes"]]) {
  await step(name, async () => {
    await tab(name);
    await find(words);
    await sleep(800);
    picture(name.toLowerCase());
  });
}
await step("the daily reminder asks once, then waits in the phone's alarms", async () => {
  // Before its hour, whatever the time is where this runs. After it, the reminder is rightly for tomorrow.
  shell("settings put global auto_time 0");
  shell(`date ${shell("date +%m%d").trim()}1700${shell("date +%Y").trim()}.00`);
  shell("am broadcast -a android.intent.action.TIME_SET");
  await tap("Daily reminder", { scroll: true });
  const node = (look() ?? []).find((item) => /^allow$/i.test(item.words));
  if (node) await tapAt(node);
  await sleep(2500);
  picture("reminder-on");
  must(shell("dumpsys alarm").includes(APP), "No alarm is set");
});
await step("the reminder arrives, and opens the app", async () => {
  key(3);
  // The phone's own clock is moved to just before the hour that is chosen from the start.
  const today = shell("date +%m%d").trim();
  shell(`date ${today}1759${shell("date +%Y").trim()}.50`);
  shell("am broadcast -a android.intent.action.TIME_SET");
  const shows = () => shell("dumpsys notification --noredact").includes("Time for a short lesson");
  let there = false;
  for (let tries = 0; tries < 30 && !there; tries++) {
    await sleep(2000);
    there = shows();
  }
  let note = "within a minute of its hour";
  if (!there) {
    // Without the permission for exact alarms, Android may hold a reminder back for up to an hour to save power.
    writeFileSync(`${out}/alarm.txt`, shell(`dumpsys alarm | grep -A 8 ${APP}`));
    note = "held back by Android, and there once its hour of grace is over";
    shell(`date @${Number(shell("date +%s").trim()) + 62 * 60}`);
    shell("am broadcast -a android.intent.action.TIME_SET");
    for (let tries = 0; tries < 30 && !there; tries++) {
      await sleep(2000);
      there = shows();
    }
  }
  must(there, `No reminder by ${shell("date").trim()}`);
  shell("cmd statusbar expand-notifications");
  await sleep(1500);
  picture("reminder");
  await tap("Time for a short lesson");
  // The app comes back on the screen it was left on.
  await find("Daily reminder", { seconds: 30 });
  must(/mCurrentFocus=.*com\.edorax\.app/.test(shell("dumpsys window")), "The app is not in front");
  return note;
});
await step("a course", async () => {
  await home();
  await tap("Open Networking");
  await find("Start here");
  await sleep(800);
  picture("course");
});
await step("finding a chapter keeps the field and the finds above the keyboard", async () => {
  await tap("Find a chapter", { scroll: true, field: true });
  await sleep(1500);
  type("slow");
  await sleep(1200);
  picture("course-search");
  above(await find("Find a chapter", { field: true, seconds: 6 }), await find("Why some paths are slow", { seconds: 6 }));
});
await step("a lesson of the website, and the link to the next one", async () => {
  await home();
  await tap("Continue", { scroll: true });
  await find("The lesson as the website shows it", { seconds: 40 });
  picture("lesson");
  must(!(look() ?? []).some((node) => node.words.includes("Buy more")), "A link to buy something shows");
  await tap("Next lesson");
  await find("What a packet carries", { seconds: 20 });
});
await step("an answer typed low in a lesson stays above the keyboard", async () => {
  // More than once: the page and the keyboard move at the same moment, and the field was once left out of view.
  for (let round = 1; round <= 4; round++) {
    await home();
    await tap("Continue", { scroll: true });
    await find("The lesson as the website shows it", { seconds: 40 });
    await tap("", { field: true });
    await sleep(2000);
    picture(`lesson-typing-${round}`);
    above(await find("", { field: true, seconds: 8 }));
  }
});
await step("a puzzle signs in by itself, and its keyboard does not cover it", async () => {
  await home();
  await tab("Practice");
  await tap("Sudoku Six");
  await find("/puzzles/sudoku-six", { seconds: 40 });
  await tap("", { field: true });
  await sleep(1500);
  picture("puzzle");
  above(await find("", { field: true }));
});
const recordings = () => Number(shell(`ls -R /data/data/${APP}/files/courses 2>/dev/null | grep -c "mp3$"`).trim());
await step("a download that is cut off carries on by itself", async () => {
  await home();
  await tap("Open Networking");
  pace.recording = 2500;
  await tap("Download, about", { scroll: true });
  await sleep(6000);
  picture("downloading");
  close();
  const before = recordings();
  pace.recording = 0;
  await home();
  await tap("Open Networking");
  await find("On this phone", { seconds: 90 });
  must(before > 0 && before < recordings(), `It had ${before} recordings when it was cut off, and ${recordings()} at the end`);
  return `${before} recordings when it was cut off, ${recordings()} at the end`;
});
await step("a downloaded course", async () => {
  picture("downloaded");
  must(shell(`ls -R /data/data/${APP}/files/courses | grep -c mp3`).trim() !== "0", "No recordings on the phone");
});
await step("listening", async () => {
  await tap("Listen to it", { scroll: true });
  await find("Start listening");
  picture("listen");
  await tap("Start listening");
  await sleep(4000);
  picture("listening");
  const now = media();
  must(now, "The phone does not know that the app plays");
  must(now.playing, `It does not play: ${now.raw}`);
  return now.words;
});
await step("it plays on with the screen off", async () => {
  const before = media();
  key(26);
  await sleep(8000);
  const after = media();
  picture("screen-off");
  key(82);
  shell("wm dismiss-keyguard");
  await sleep(1500);
  must(after?.playing, "It stopped");
  return `from ${before?.position}s to ${after.position}s`;
});
await step("the player", async () => {
  // The clock on it moves all the time, so it is paused from the phone's side to be read.
  key(127);
  await sleep(1500);
  must(!media()?.playing, "The pause button of a headset does nothing");
  await tap("Open the player");
  await sleep(1200);
  picture("player");
  await tap("Speed, 1 times", { scroll: true });
  picture("player-speed");
  await tap("1.5x");
  await find("1.5x speed");
  await tap("Sleep timer, off");
  await tap("15 min");
  await find("15 min left");
  picture("player-sleep");
});
await step("the sleep timer stops the sound with the screen off", async () => {
  key(126);
  await sleep(2500);
  must(media()?.playing, "It does not play");
  key(26);
  await sleep(1500);
  shell(`date @${Number(shell("date +%s").trim()) + 15 * 60}`);
  await sleep(5000);
  const after = media();
  key(82);
  shell("wm dismiss-keyguard");
  await sleep(1500);
  must(!after?.playing, "It still plays after 15 minutes");
});
await step("the small player can be put away once it is paused", async () => {
  await home();
  await tap("Carry on listening");
  await sleep(3000);
  key(127);
  await sleep(1500);
  await tap("Put the player away");
  await sleep(1000);
  must(!(look() ?? []).some((node) => node.words.includes("Open the player")), "It is still there");
  must(!media()?.playing, "It still plays");
});
/** A made-up audiobook. Found by its author, whom nothing else on a page names. It has the name of the Networking course on the server. */
const AUTHOR = "Omar Farooq";
/** What the Networking course offers to carry on with. */
async function courseResume() {
  await home();
  await tab("Listen");
  await tap("Courses");
  await find("Networking");
  picture("listen-courses");
  await tap("Networking");
  return (await find("Resume: ")).words;
}
let courseWas = "";
await step("an audiobook: its page, and its sound", async () => {
  courseWas = await courseResume();
  await home();
  await tab("Listen");
  await find(AUTHOR);
  await sleep(1000);
  picture("audiobooks");
  await tap(AUTHOR);
  await find("Start listening");
  await find("Chapter 3, 1 min", { scroll: true });
  await sleep(800);
  picture("audiobook");
  await tap("Start listening");
  await sleep(5000);
  const now = media();
  must(now?.playing, `It does not play: ${now?.raw}`);
  must(now.words.includes("The first signal"), `The lock screen says: ${now.words}`);
  return now.words;
});
await step("an audiobook keeps its place after the app was closed", async () => {
  key(127);
  await sleep(1500);
  await tap("Play Noise on the line", { scroll: true });
  await sleep(9000);
  key(127);
  await sleep(1500);
  const before = media()?.position ?? 0;
  must(before > 4, `It only got to ${before}s`);
  await home();
  await tab("Listen");
  picture("audiobooks-started");
  await tap(AUTHOR);
  await find("Resume: Noise on the line");
  await find("stopped at", { scroll: true });
  picture("audiobook-resume");
  await tap("Resume: Noise on the line");
  await sleep(4000);
  const after = media();
  key(127);
  must(after?.words.includes("Noise on the line"), `It plays: ${after?.words}`);
  must(after.position >= before - 1, `It was at ${before}s, and began again at ${after.position}s`);
  return `from ${before}s to ${after.position}s`;
});
await step("an audiobook in the player goes on to the next chapter by itself", async () => {
  await sleep(1500);
  await tap("Open the player");
  await find("2 of 3");
  picture("audiobook-player");
  must(!(look() ?? []).some((node) => node.words.includes("Read this chapter")), "It offers a text, and a book has none");
  await tap("Forward 30 seconds");
  key(126);
  await sleep(26_000);
  key(127);
  await sleep(1500);
  await find("3 of 3");
  key(4);
  await sleep(1000);
});
await step("the course with the same name kept its own place", async () => {
  const now = await courseResume();
  must(courseWas && now === courseWas, `It said "${courseWas}" before the book, and "${now}" after`);
  return now;
});
await step("an audiobook on the phone plays without internet", async () => {
  const kept = () => shell(`ls -R /data/data/${APP}/files/courses`).split(/\r?\n/).filter((name) => /^networking-t\d\.mp3$/.test(name)).length;
  const courses = recordings();
  await home();
  await tab("Listen");
  await tap(AUTHOR);
  await tap("Download, about", { scroll: true });
  await find("On this phone", { seconds: 60 });
  picture("audiobook-downloaded");
  must(kept() === 3, `${kept()} of its 3 chapters are on the phone`);
  must(recordings() === courses + 3, `There were ${courses} recordings, and now ${recordings()}`);
  offline();
  close();
  open();
  await sleep(6000);
  await tab("Listen");
  await find("On this phone", { seconds: 40 });
  await sleep(1000);
  picture("offline-audiobooks");
  await tap("Signals, Out Loud", { scroll: true });
  await tap("Play The first signal", { scroll: true, seconds: 40 });
  await sleep(4000);
  const now = media();
  picture("offline-audiobook");
  key(127);
  online();
  must(now?.playing && now.words.includes("The first signal"), `It plays: ${now?.raw}`);
});
await step("without internet: the course, its text and its sound", async () => {
  offline();
  close();
  open();
  await sleep(6000);
  picture("offline-learn");
  await tap("Networking", { seconds: 40 });
  await find("copy on your phone", { seconds: 40 });
  picture("offline-course");
  await tap("Continue");
  await find("Saved copy", { seconds: 40 });
  await find("Why ports exist");
  picture("offline-lesson");
  await tap("Listen instead");
  await sleep(4000);
  must(media()?.playing, "The saved recording does not play");
  picture("offline-listening");
  key(127);
});
online();
/** Words that run off the right side. The phone cuts what it lists at the edge of the screen, so they end exactly there. */
function cutOff(where) {
  const { width } = size();
  // Words that start at the left edge fill a whole row on purpose.
  return (look() ?? []).filter((node) => node.text && node.left > width * 0.03 && node.right >= width).map((node) => `"${node.text}" on ${where}`);
}
for (const scale of ["1.3", "2.0"]) {
  await step(`letters at ${scale} times the size`, async () => {
    const off = [];
    shell(`settings put system font_scale ${scale}`);
    // The largest letters are looked at on a narrow phone, 360 wide, where they have the least room.
    if (scale === "2.0") shell(`wm density ${Math.round((size().width / 360) * 160)}`);
    await home();
    await sleep(1000);
    picture(`letters-${scale}-learn`);
    swipe(0.5);
    await sleep(900);
    picture(`letters-${scale}-learn-lower`);
    for (const name of ["Practice", "Listen", "Ranks", "You"]) {
      await tab(name);
      await sleep(1500);
      picture(`letters-${scale}-${name.toLowerCase()}`);
      // The interviews in Practice are a shelf that is meant to go on past the edge.
      if (name !== "Practice") off.push(...cutOff(name));
    }
    await tab("Ranks");
    await find("Career step", { scroll: true, seconds: 40 });
    picture(`letters-${scale}-ranks-lower`);
    off.push(...cutOff("the lower half of Ranks"));
    await tab("Listen");
    await tap(AUTHOR, { scroll: true });
    await sleep(2500);
    picture(`letters-${scale}-audiobook`);
    off.push(...cutOff("an audiobook"));
    swipe(0.5);
    await sleep(900);
    picture(`letters-${scale}-audiobook-lower`);
    off.push(...cutOff("the lower half of an audiobook"));
    await home();
    await tab("Listen");
    await tap("Courses", { scroll: true });
    await sleep(900);
    picture(`letters-${scale}-listen-courses`);
    off.push(...cutOff("the courses in Listen"));
    await tap("Communication", { scroll: true });
    await sleep(2500);
    picture(`letters-${scale}-course-audio`);
    off.push(...cutOff("a course's audio"));
    await home();
    await tab("Learn");
    swipe(-0.5);
    swipe(-0.5);
    await tap("Open Networking");
    await find("How a page reaches you", { scroll: true });
    picture(`letters-${scale}-course`);
    off.push(...cutOff("a course"));
    must(off.length === 0, `Off the right side: ${off.join(", ")}`);
  });
}
shell("settings put system font_scale 1.0");
shell("wm density reset");
await step("signing out takes the downloads off the phone", async () => {
  await home();
  await tab("You");
  await tap("Sign out", { scroll: true });
  await sleep(1500);
  const again = (look() ?? []).filter((node) => /sign out/i.test(node.words)).at(-1);
  if (again && !(look() ?? []).some((node) => node.words.includes("Password"))) await tapAt(again);
  await find("Password", { seconds: 20 });
  await sleep(1500);
  picture("signed-out");
  must(!shell(`ls -R /data/data/${APP}/files/courses 2>/dev/null`).includes(".mp3"), "Recordings are still there");
});

const log = adb("logcat", "-d", "*:W");
writeFileSync(`${out}/log.txt`, log);
writeFileSync(`${out}/asked.txt`, asked.join("\n"));
// The tool that reads the screen can crash too, and that is not the app.
const crashes = (log.match(/FATAL EXCEPTION[\s\S]{0,1500}/g) ?? []).filter((words) => words.includes(`Process: ${APP}`));
if (crashes.length > 0) say(`FAIL  the app crashed ${crashes.length} times:\n${crashes[0]}`);
if (!running()) say("FAIL  the app is not running at the end");
say(failed + crashes.length === 0 ? "Everything worked." : `${failed} steps failed.`);
server.close();
process.exit(failed + crashes.length === 0 && running() ? 0 : 1);
