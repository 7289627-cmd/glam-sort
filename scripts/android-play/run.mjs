// Plays the installed Android app on the running emulator with real taps, the way a tester would.
// node scripts/android-play/run.mjs <package> <folder for pictures> <ads|phone|board>
// board: only looks at the running game, also in a build with real ads.
// ads: two stages and the ad between them. phone: back, home, a full tray with its video ad, and no network.
// Two halves, so two emulators can work at the same time.
// The halves are only for builds with test ads. scripts/android-launch.sh installs the app and has to run first.
import { adComes, answerConsent, clumsy, leaveAd, playStage, take, wise } from './hands.mjs';
import { connect, has, look, press, until } from './page.mjs';
import { alive, check, failed, front, keepLog, launch, nap, PKG, say, sh, shot, sounds } from './phone.mjs';

const onBoard = (s) => s.tiles.length > 0 && s.card === '';

async function board() {
  await connect();
  const s = await until(onBoard, 20);
  check(s !== null, `The board is there: ${s?.left} tiles, ${s?.tiles.length} of them open`);
}
async function firstStart() {
  // The same layout with a quarter of the points: emulators draw without a graphics card and fall behind otherwise.
  sh('wm size 540x1200; wm density 210');
  // Android's own note about full screen would lie on top of the first ad.
  sh('settings put secure immersive_mode_confirmations confirmed');
  sh(`am force-stop ${PKG}`);
  sh(`pm clear ${PKG}`);
  launch();
  await connect();
  check((await until(onBoard, 60)) !== null, 'First start: the board is there');
  await nap(9000);
  shot('first-start');
  await answerConsent();
}
async function firstStage() {
  const end = await playStage();
  shot('stage-1-end');
  check(has(end, 'nextStage'), 'Stage 1 cleared by tapping');
}

/** Plays on until an ad comes between two stages. The first possible one is after stage 5: cg-navigation.ts. */
async function adBetweenStages() {
  let ad = false;
  for (let stage = 2; stage <= 7 && !ad; stage += 1) {
    await press('nextStage');
    ad = await adComes(stage > 5 ? 20 : 5);
    if (stage <= 5) check(!ad, `No ad before stage ${stage}`);
    if (ad) break;
    const end = await playStage();
    shot(`stage-${stage}-end`);
    check(has(end, 'nextStage'), `Stage ${stage} cleared by tapping`);
    if (!has(end, 'nextStage')) return;
  }
  check(ad, 'A test ad came between two stages');
  if (!ad) return;
  check(await leaveAd('between-stages'), 'The ad between stages can be closed');
  check((await until(onBoard, 20)) !== null, 'The next board is there after the ad');
  shot('after-between-ad');
}

async function backButton() {
  await press('pause');
  check((await until((s) => s.card !== '', 15)) !== null, 'Settings open');
  shot('settings');
  sh('input keyevent KEYCODE_BACK');
  check((await until(onBoard, 15)) !== null && front().includes(PKG), 'Back closes the settings and stays in the game');
  for (const tab of ['map', 'boutique']) {
    await press('switchTab', tab);
    check((await until((s) => s.tab === tab, 15)) !== null, `${tab} opens`);
    await nap(700);
    shot(tab);
    sh('input keyevent KEYCODE_BACK');
    const back = await until((s) => s.tab === 'play' && onBoard(s), 15);
    check(back !== null && front().includes(PKG), `Back goes from ${tab} to the board`);
  }
}

async function homeAndReturn() {
  const before = await look();
  say(`      Sounds playing in the game: ${sounds()}`);
  sh('input keyevent KEYCODE_HOME');
  await nap(5000);
  check(!front().includes(PKG), 'The home button leaves the game');
  check(sounds() === 0, 'Nothing plays while the game is in the background');
  launch();
  await nap(4000);
  await connect();
  const after = await look();
  check(after.left === before.left && after.stage === before.stage, `Same board after coming back: ${after.stage}`);
  shot('back-from-home');
}

async function goOnAfterFullTray() {
  const lost = await playStage(clumsy);
  shot('tray-full');
  check(has(lost, 'reviveAd'), `A full tray offers a video ad: ${lost.card.slice(0, 80)}`);
  if (!has(lost, 'reviveAd')) return;
  await press('reviveAd');
  const ad = await adComes(30);
  check(ad, 'The video ad opens');
  if (ad) check(await leaveAd('go-on'), 'The video ad can be closed');
  const on = await until((s) => s.card === '', 20);
  check(on !== null && on.tray < 7, `The game goes on, ${on?.tray} of 7 places taken`);
  shot('after-go-on');
}

async function noNetwork() {
  const { stage } = await look();
  sh('cmd connectivity airplane-mode enable');
  sh(`am force-stop ${PKG}`);
  await nap(3000);
  launch();
  await connect();
  const s = await until((n) => n.left > 0, 60);
  check(s?.stage === stage, `Closed and opened without a network: ${s?.stage}, before ${stage}`);
  await nap(4000);
  shot('no-network');
  // Without a network nobody can watch an ad, so going on is free.
  if (has(await look(), 'reviveFree')) await press('reviveFree');
  check((await until(onBoard, 15)) !== null, 'The board is there without a network');
  check(await take(wise((await look()).tiles)), 'Tiles can be taken without a network');
  sh('cmd connectivity airplane-mode disable');
}

const readLog = keepLog();
const PARTS = {
  board: [board],
  ads: [firstStart, firstStage, adBetweenStages],
  phone: [firstStart, backButton, homeAndReturn, goOnAfterFullTray, noNetwork],
};
for (const part of PARTS[process.argv[4]]) {
  say(`\n${part.name}`);
  try {
    await part();
  } catch (e) {
    check(false, `${part.name} stopped: ${e.message.slice(0, 200)}`);
    if (!alive()) {
      check(false, 'The virtual phone itself has frozen, the rest was not played');
      break;
    }
    shot(`${part.name}-stopped`);
  }
}
const crashes = readLog().split('FATAL EXCEPTION').slice(1);
check(!crashes.some((part) => part.slice(0, 600).includes(PKG)), 'No crash in the phone log');
say(failed.length ? `\n${failed.length} FAILED:\n${failed.join('\n')}` : '\nAll passed');
process.exit(failed.length ? 1 : 0);
