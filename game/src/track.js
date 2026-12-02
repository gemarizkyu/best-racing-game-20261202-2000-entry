// The circuit: a smoothed closed loop through the config's control points, with
// the queries the race needs — where a car is along the lap, how far it is from
// the racing line, and which way the track points there.

import { TRACK_HALF_WIDTH, TRACK_POINTS } from './config.js';

/** One Catmull-Rom sample between p1 and p2, with p0 and p3 as neighbours. */
function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/** Build the dense centreline: one point about every 12 world pixels. */
function buildCentreline() {
  const points = [];
  const count = TRACK_POINTS.length;
  const perSegment = 24;
  for (let i = 0; i < count; i += 1) {
    const p0 = TRACK_POINTS[(i - 1 + count) % count];
    const p1 = TRACK_POINTS[i];
    const p2 = TRACK_POINTS[(i + 1) % count];
    const p3 = TRACK_POINTS[(i + 2) % count];
    for (let step = 0; step < perSegment; step += 1) {
      points.push(catmullRom(p0, p1, p2, p3, step / perSegment));
    }
  }
  return points;
}

export const CENTRELINE = buildCentreline();

// Cumulative distance along the loop, in world pixels; total is the lap length.
export const SEGMENT_LENGTHS = [];
export const CUMULATIVE = [0];
export let TRACK_LENGTH = 0;
for (let i = 0; i < CENTRELINE.length; i += 1) {
  const a = CENTRELINE[i];
  const b = CENTRELINE[(i + 1) % CENTRELINE.length];
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  SEGMENT_LENGTHS.push(length);
  TRACK_LENGTH += length;
  CUMULATIVE.push(TRACK_LENGTH);
}

/** The segment index holding `distance` along the loop (binary search). */
function segmentAt(distance) {
  const d = ((distance % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH;
  let low = 0;
  let high = CENTRELINE.length - 1;
  while (low < high) {
    const mid = Math.floor((low + high + 1) / 2);
    if (CUMULATIVE[mid] <= d) low = mid;
    else high = mid - 1;
  }
  return { index: low, into: d - CUMULATIVE[low] };
}

/** The point on the loop at `distance` pixels from the start line. */
export function pointAt(distance) {
  const { index, into } = segmentAt(distance);
  const a = CENTRELINE[index];
  const b = CENTRELINE[(index + 1) % CENTRELINE.length];
  const t = SEGMENT_LENGTHS[index] === 0 ? 0 : into / SEGMENT_LENGTHS[index];
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

/** The track's heading (radians) at `distance` pixels from the start line. */
export function headingAt(distance) {
  const ahead = pointAt(distance + 6);
  const behind = pointAt(distance - 6);
  return Math.atan2(ahead[1] - behind[1], ahead[0] - behind[0]);
}

/**
 * Where a world position sits against the loop: the distance along the lap of
 * the nearest centreline point, how far sideways from it, and the heading there.
 * `hint` is the caller's last known segment: the search starts in a window
 * around it and only falls back to a full scan when the car has jumped away
 * (a reset, or the first call), so a race step stays cheap at 60 Hz.
 */
export function locate(x, y, hint) {
  const count = CENTRELINE.length;
  const searchAround = (centre, radius) => {
    let bestIndex = centre;
    let bestDistance = Infinity;
    for (let offset = -radius; offset <= radius; offset += 1) {
      const i = (((centre + offset) % count) + count) % count;
      const dx = CENTRELINE[i][0] - x;
      const dy = CENTRELINE[i][1] - y;
      const squared = dx * dx + dy * dy;
      if (squared < bestDistance) {
        bestDistance = squared;
        bestIndex = i;
      }
    }
    return { index: bestIndex, distance: bestDistance };
  };
  let found;
  if (Number.isInteger(hint)) {
    found = searchAround(hint, 24);
    // The best point sits at the window's edge: the car moved further than the
    // window, so scan the whole loop instead of trusting the edge.
    const raw = ((found.index - hint) % count + count) % count;
    const edge = Math.min(raw, count - raw);
    if (edge >= 24 || found.distance > 400 * 400) found = searchAround(0, count);
  } else {
    found = searchAround(0, count);
  }
  const bestIndex = found.index;
  const bestDistance = found.distance;
  const a = CENTRELINE[bestIndex];
  const b = CENTRELINE[(bestIndex + 1) % CENTRELINE.length];
  const abx = b[0] - a[0];
  const aby = b[1] - a[1];
  const segmentLength = SEGMENT_LENGTHS[bestIndex] || 1;
  let t = ((x - a[0]) * abx + (y - a[1]) * aby) / (segmentLength * segmentLength);
  t = Math.max(0, Math.min(1, t));
  const closestX = a[0] + abx * t;
  const closestY = a[1] + aby * t;
  const along = CUMULATIVE[bestIndex] + segmentLength * t;
  // Sideways offset: positive to the left of the direction of travel.
  const heading = Math.atan2(aby, abx);
  const lateral = -(x - closestX) * Math.sin(heading) + (y - closestY) * Math.cos(heading);
  return {
    index: bestIndex,
    along,
    lateral,
    distance: Math.hypot(x - closestX, y - closestY),
    heading,
    onTrack: Math.abs(lateral) <= TRACK_HALF_WIDTH,
  };
}

/** The world bounds of the whole loop, for the minimap and the scenery scatter. */
export function trackBounds() {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of CENTRELINE) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return { minX, minY, maxX, maxY };
}
