// Sunset Grand Prix — entry point: the game loop, the ?shot= staging used for
// screenshots, and the wiring between input, race, audio and renderer.

import { RACE_SEED, SHOT_SEED, TOTAL_LAPS, VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { render } from './render.js';
import { stageShot } from './shots.js';
import { createRace, resetRace, showMessage, startCountdown, stepRace, tickMessage, STATE_COUNTDOWN, STATE_FINISHED, STATE_RACING, STATE_TITLE } from './world.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_WIDTH;
canvas.height = VIEW_HEIGHT;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number(params.get('seed'));
const seed = Number.isFinite(seedParam) && seedParam > 0 ? seedParam : RACE_SEED;

const race = createRace(seed);
const input = createInput(canvas);
input.attach();
const audio = createAudio();

let lastLap = 1;
let lastCountdownShown = 3;

function bannerForLap(lap) {
  if (lap === TOTAL_LAPS) return 'FINAL LAP';
  return `LAP ${lap}`;
}

function frame() {
  if (shotName) {
    // Screenshot mode: the frame is staged once, then it sits still.
    return;
  }
  const drive = input.drive();
  if (race.state === STATE_TITLE && input.consumeConfirm()) {
    audio.ensure();
    startCountdown(race);
  } else if (race.state === STATE_FINISHED && input.consumeConfirm()) {
    resetRace(race);
    lastLap = 1;
  }
  if (input.keys.has('m')) {
    input.keys.delete('m');
    audio.toggleMute();
  }
  const events = stepRace(race, drive, 1 / 60);
  if (events.go) audio.beep(true);
  if (race.state === STATE_COUNTDOWN && race.countdownShown !== lastCountdownShown) {
    lastCountdownShown = race.countdownShown;
    if (race.countdownShown > 0) audio.beep(false);
  }
  const player = race.cars[race.playerIndex];
  if (events.lap && player.lap <= TOTAL_LAPS) {
    showMessage(race, bannerForLap(player.lap));
  }
  if (events.finished) {
    showMessage(race, 'FINISH!');
    audio.fanfare();
  }
  tickMessage(race, 1 / 60);
  audio.engine(Math.abs(player.speed) / 560, race.state === STATE_RACING);
  lastLap = player.lap;
  render(ctx, race);
  requestAnimationFrame(frame);
}

function stageAndRender() {
  const staged = stageShot(shotName, race);
  render(ctx, race);
  // The screenshot script waits for this flag before it captures.
  window.__shotReady = true;
  window.__shotState = staged.state;
}

if (shotName) {
  stageAndRender();
} else {
  render(ctx, race);
  requestAnimationFrame(frame);
}
