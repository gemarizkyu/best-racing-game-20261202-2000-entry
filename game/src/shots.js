// The screenshot scenes behind ?shot=start|play|battle|end. Each one plays the
// real race forward from a fresh start for a fixed number of steps, steered by
// an autopilot that chases the racing line, so every frame is what a real race
// looks like and the same seed always gives the same frame.

import { SHOT_SEED } from './config.js';
import { createRace, playerCar, racePosition, startCountdown, stepRace, STEP } from './world.js';
import { STATE_FINISHED, STATE_RACING } from './world.js';

const START_STEPS = 1;
const PLAY_SECONDS = 38;
const BATTLE_SECONDS = 30;
const END_LIMIT_SECONDS = 420;

/** Steer the player car toward a point ahead on the racing line, like a driver. */
function autopilot(race) {
  const player = playerCar(race);
  const { locate, pointAt, headingAt } = autopilotDeps;
  const spot = locate(player.x, player.y, player.segIndex);
  player.segIndex = spot.index;
  const lookAhead = 120 + Math.abs(player.speed) * 0.5;
  const target = pointAt(spot.along + lookAhead);
  const heading = headingAt(spot.along);
  const aimX = target[0] + Math.cos(heading + Math.PI / 2) * 6;
  const aimY = target[1] + Math.sin(heading + Math.PI / 2) * 6;
  const wantAngle = Math.atan2(aimY - player.y, aimX - player.x);
  let diff = wantAngle - player.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, diff * 2.6));
  // Brake for the corner ahead so the car stays on the asphalt at speed.
  const aheadHeading = headingAt(spot.along + 170);
  let bend = aheadHeading - headingAt(spot.along);
  while (bend > Math.PI) bend -= Math.PI * 2;
  while (bend < -Math.PI) bend += Math.PI * 2;
  const cornerSpeed = Math.max(210, 560 - Math.abs(bend) * 380);
  const brake = Math.abs(player.speed) > cornerSpeed + 25;
  return { steer, throttle: !brake, brake, reverse: false };
}

// Bound lazily so this module stays importable without a cycle.
import * as track from './track.js';
const autopilotDeps = track;

/**
 * Set `race` to the named scene (start, play, battle or end; any other name is
 * start) and return the state the frame should show.
 */
export function stageShot(name, race) {
  const fresh = createRace(SHOT_SEED);
  Object.assign(race, fresh);
  if (name !== 'play' && name !== 'battle' && name !== 'end') {
    for (let index = 0; index < START_STEPS; index += 1) stepRace(race, autopilot(race), STEP);
    return { state: race.state };
  }
  startCountdown(race);
  // Run the countdown out.
  for (let index = 0; index < 3.2 / STEP; index += 1) {
    stepRace(race, autopilot(race), STEP);
    if (race.state === STATE_RACING) break;
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : name === 'battle' ? BATTLE_SECONDS : PLAY_SECONDS;
  for (let index = 0; index < limit / STEP; index += 1) {
    stepRace(race, autopilot(race), STEP);
    if (race.state === STATE_FINISHED) break;
  }
  return { state: race.state, place: racePosition(race, playerCar(race)) };
}
