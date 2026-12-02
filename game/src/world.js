// The race itself: six cars, arcade physics, AI rivals that follow the racing
// line, lap counting across the start line, and the race state machine
// (title -> countdown -> racing -> finished). Everything here steps on a fixed
// timestep with seeded randomness, so a staged run always plays out the same.

import {
  CAR_COUNT,
  CAR_LENGTH,
  CAR_WIDTH,
  DRIVERS,
  GRASS_TOP_SPEED,
  PLAYER_ACCEL,
  PLAYER_BRAKE,
  PLAYER_REVERSE_TOP,
  PLAYER_TOP_SPEED,
  STEER_RATE,
  TOTAL_LAPS,
  TRACK_HALF_WIDTH,
} from './config.js';
import { makeRng, range } from './random.js';
import { TRACK_LENGTH, headingAt, locate, pointAt } from './track.js';

export const STEP = 1 / 60;
export const STATE_TITLE = 'title';
export const STATE_COUNTDOWN = 'countdown';
export const STATE_RACING = 'racing';
export const STATE_FINISHED = 'finished';

const COUNTDOWN_SECONDS = 3;

/** A car on the grid: its driver, its pose, and its race progress. */
function makeCar(driver, gridSlot, rng) {
  // Grid slots sit two abreast behind the start line, player at the back so the
  // opening laps have cars to chase and pass.
  const row = Math.floor(gridSlot / 2);
  const side = gridSlot % 2 === 0 ? -1 : 1;
  const startDistance = TRACK_LENGTH - 40 - row * 52;
  const startPoint = pointAt(startDistance);
  const startHeading = headingAt(startDistance);
  const lateral = side * 26;
  const x = startPoint[0] + Math.cos(startHeading + Math.PI / 2) * lateral;
  const y = startPoint[1] + Math.sin(startHeading + Math.PI / 2) * lateral;
  return {
    driver,
    x,
    y,
    angle: startHeading,
    speed: 0,
    steer: 0,
    lap: 1,
    progress: 0,
    totalProgress: 0,
    lastAlong: startDistance,
    finished: false,
    finishTime: null,
    bestLap: null,
    lapStartTime: 0,
    racingLine: range(rng, -30, 30),
    aggression: range(rng, 0.85, 1.05),
    wobble: range(rng, 0, Math.PI * 2),
    segIndex: undefined,
    // The grid sits behind the start line, so the first crossing is the race
    // start, not a completed lap: only crossings after that one count laps.
    started: false,
    distance: 0,
  };
}

export function createRace(seed) {
  const rng = makeRng(seed);
  // Shuffle the grid order (player last) with the seeded generator.
  const order = DRIVERS.map((driver, index) => index);
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const playerIndex = order.indexOf(0);
  [order[playerIndex], order[CAR_COUNT - 1]] = [order[CAR_COUNT - 1], order[playerIndex]];
  const cars = order.map((driverIndex, slot) => makeCar(DRIVERS[driverIndex], slot, rng));
  return {
    state: STATE_TITLE,
    cars,
    playerIndex: CAR_COUNT - 1,
    countdown: COUNTDOWN_SECONDS,
    countdownShown: 3,
    raceTime: 0,
    message: '',
    messageTime: 0,
    winner: null,
    rng,
    seed,
  };
}

export function playerCar(race) {
  return race.cars[race.playerIndex];
}

/** 1st place is the car with the most total progress (laps count first). */
export function racePosition(race, car) {
  let place = 1;
  for (const other of race.cars) {
    if (other !== car && other.totalProgress > car.totalProgress) place += 1;
  }
  return place;
}

/** The player's speed in km/h for the speedometer. */
export function speedKmh(car) {
  return Math.round(Math.abs(car.speed) * 0.45);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function angleDifference(from, to) {
  let diff = to - from;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

/** How sharp the track bends ahead: 0 on a straight, up to ~1 in the hairpin. */
function curvatureAhead(along, lookAhead) {
  const a = headingAt(along);
  const b = headingAt(along + lookAhead);
  return Math.abs(angleDifference(a, b));
}

/** One AI rival's steering and throttle for this step. */
function aiDrive(car, race, dt) {
  const spot = locate(car.x, car.y, car.segIndex);
  car.segIndex = spot.index;
  const lookAhead = 130 + car.speed * 0.55;
  const target = pointAt(spot.along + lookAhead);
  const wobble = Math.sin(race.raceTime * 0.7 + car.wobble) * 8;
  const aimX = target[0] + Math.cos(spot.heading + Math.PI / 2) * (car.racingLine + wobble);
  const aimY = target[1] + Math.sin(spot.heading + Math.PI / 2) * (car.racingLine + wobble);
  const wantAngle = Math.atan2(aimY - car.y, aimX - car.x);
  const steer = clamp(angleDifference(car.angle, wantAngle) * 2.4, -1, 1);
  const bend = curvatureAhead(spot.along, 170);
  const cornerSpeed = Math.max(210, 560 - bend * 380);
  const topSpeed = Math.min(PLAYER_TOP_SPEED * car.driver.skill * car.aggression, cornerSpeed);
  return { steer, throttle: car.speed < topSpeed, brake: car.speed > topSpeed + 30 };
}

/** Step one car forward: steering, grip, grass drag, and track limits. */
function stepCar(car, drive, dt) {
  const spot = locate(car.x, car.y, car.segIndex);
  car.segIndex = spot.index;
  const offTrack = !spot.onTrack;
  const topSpeed = offTrack ? GRASS_TOP_SPEED : PLAYER_TOP_SPEED;
  if (drive.throttle) car.speed += PLAYER_ACCEL * dt;
  if (drive.brake) car.speed -= PLAYER_BRAKE * dt;
  if (!drive.throttle && !drive.brake) car.speed -= Math.sign(car.speed) * 120 * dt;
  if (drive.reverse) car.speed -= PLAYER_ACCEL * 0.7 * dt;
  car.speed = clamp(car.speed, -PLAYER_REVERSE_TOP, topSpeed);
  if (Math.abs(car.speed) < 4 && !drive.throttle && !drive.reverse) car.speed = 0;
  const steerAuthority = clamp(Math.abs(car.speed) / 180, 0, 1);
  car.angle += drive.steer * STEER_RATE * steerAuthority * dt * Math.sign(car.speed || 1);
  car.x += Math.cos(car.angle) * car.speed * dt;
  car.y += Math.sin(car.angle) * car.speed * dt;
  if (offTrack) {
    // Grass grabs the car: extra drag and a rumble of lost speed.
    car.speed *= 1 - 0.35 * dt;
  }
  return spot;
}

/** Push two overlapping cars apart and trade a little speed. */
function separateCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const distance = Math.hypot(dx, dy);
  const minDistance = CAR_LENGTH * 0.82;
  if (distance === 0 || distance >= minDistance) return;
  const push = (minDistance - distance) / 2;
  const nx = dx / distance;
  const ny = dy / distance;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
  const swap = a.speed;
  a.speed = a.speed * 0.6 + b.speed * 0.4;
  b.speed = b.speed * 0.6 + swap * 0.4;
}

/** Count laps when a car crosses the start line going forward. */
function updateProgress(car, spot, race) {
  const along = spot.along;
  const crossed = car.lastAlong > TRACK_LENGTH * 0.75 && along < TRACK_LENGTH * 0.25;
  const wentBack = car.lastAlong < TRACK_LENGTH * 0.25 && along > TRACK_LENGTH * 0.75;
  if (crossed) {
    if (!car.started) {
      // First crossing: the race start. The lap clock starts here.
      car.started = true;
      car.lapStartTime = race.raceTime;
    } else {
      car.lap += 1;
      const lapTime = race.raceTime - car.lapStartTime;
      if (car.bestLap === null || lapTime < car.bestLap) car.bestLap = lapTime;
      car.lapStartTime = race.raceTime;
    }
    if (car.started && car.lap > TOTAL_LAPS && !car.finished) {
      car.finished = true;
      car.finishTime = race.raceTime;
      if (race.winner === null) race.winner = car;
    }
  } else if (wentBack && car.started) {
    car.lap = Math.max(1, car.lap - 1);
  }
  // Total distance travelled since the green light, accumulated step by step
  // so it never jumps when the lap wraps around the start line. This is what
  // race position is measured on: laps first, then distance along the lap.
  let delta = along - car.lastAlong;
  if (delta > TRACK_LENGTH / 2) delta -= TRACK_LENGTH;
  if (delta < -TRACK_LENGTH / 2) delta += TRACK_LENGTH;
  car.distance += delta;
  car.lastAlong = along;
  car.progress = along;
  car.totalProgress = car.distance;
}

export function startCountdown(race) {
  if (race.state !== STATE_TITLE) return;
  race.state = STATE_COUNTDOWN;
  race.countdown = COUNTDOWN_SECONDS;
  race.countdownShown = 3;
  race.raceTime = 0;
  for (const car of race.cars) {
    car.lapStartTime = 0;
    car.lap = 1;
  }
}

export function resetRace(race) {
  const fresh = createRace(race.seed);
  Object.assign(race, fresh);
}

/**
 * Advance the race one fixed step. `playerDrive` is {steer, throttle, brake,
 * reverse} from the keyboard; the autopilot passes its own instead.
 * Returns event flags the renderer and audio can react to.
 */
export function stepRace(race, playerDrive, dt) {
  const events = { finished: false, lap: false, go: false };
  if (race.state === STATE_COUNTDOWN) {
    race.countdown -= dt;
    const shown = Math.ceil(race.countdown);
    if (shown !== race.countdownShown && shown > 0) race.countdownShown = shown;
    if (race.countdown <= 0) {
      race.state = STATE_RACING;
      race.countdownShown = 0;
      events.go = true;
    }
    return events;
  }
  if (race.state !== STATE_RACING) return events;
  race.raceTime += dt;
  const player = playerCar(race);
  for (const car of race.cars) {
    const drive = car === player ? playerDrive : aiDrive(car, race, dt);
    const spot = stepCar(car, drive, dt);
    const lapBefore = car.lap;
    updateProgress(car, spot, race);
    if (car === player && car.lap !== lapBefore) events.lap = true;
  }
  for (let i = 0; i < race.cars.length; i += 1) {
    for (let j = i + 1; j < race.cars.length; j += 1) {
      separateCars(race.cars[i], race.cars[j]);
    }
  }
  if (player.finished && race.state === STATE_RACING) {
    race.state = STATE_FINISHED;
    events.finished = true;
    // Project every rival's finish from the gap at the line, so the results
    // table shows a time for the whole field instead of a row of DNFs.
    for (const car of race.cars) {
      if (!car.finished) {
        car.finished = true;
        car.finishTime = race.raceTime + Math.max(0, (player.totalProgress - car.totalProgress) / 450);
      }
    }
  }
  return events;
}

/** A short-lived banner message ("LAP 2", "FINAL LAP", "FINISH!"). */
export function showMessage(race, text) {
  race.message = text;
  race.messageTime = 2.2;
}

export function tickMessage(race, dt) {
  if (race.messageTime > 0) race.messageTime -= dt;
}
