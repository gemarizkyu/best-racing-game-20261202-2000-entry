// Everything the player sees: the circuit from above, the cars, the HUD (lap,
// speed, position, timer, minimap), and the title, countdown and finish
// screens. All drawing is plain canvas 2D, no images, no network.

import { CAR_LENGTH, CAR_WIDTH, SCENERY_SEED, TOTAL_LAPS, TRACK_HALF_WIDTH, VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { makeRng, range } from './random.js';
import { CENTRELINE, TRACK_LENGTH, pointAt, trackBounds } from './track.js';
import { racePosition, speedKmh, STATE_COUNTDOWN, STATE_FINISHED, STATE_RACING, STATE_TITLE } from './world.js';

// ---- deterministic scenery: trees, tyre stacks and grandstands near the track ----

function scatterScenery() {
  const rng = makeRng(SCENERY_SEED);
  const bounds = trackBounds();
  const trees = [];
  const tyres = [];
  for (let i = 0; i < 260; i += 1) {
    const x = range(rng, bounds.minX - 260, bounds.maxX + 260);
    const y = range(rng, bounds.minY - 260, bounds.maxY + 260);
    let nearest = Infinity;
    for (const [px, py] of CENTRELINE) {
      const d = (px - x) * (px - x) + (py - y) * (py - y);
      if (d < nearest) nearest = d;
    }
    if (Math.sqrt(nearest) < TRACK_HALF_WIDTH + 90) continue;
    if (rng() < 0.12) tyres.push({ x, y, r: range(rng, 12, 20) });
    else trees.push({ x, y, r: range(rng, 14, 30), shade: range(rng, 0, 1) });
  }
  return { trees, tyres };
}

const SCENERY = scatterScenery();
const BOUNDS = trackBounds();

function formatTime(seconds) {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return '--:--.--';
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  return `${minutes}:${rest.toFixed(2).padStart(5, '0')}`;
}

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function strokeCentreline(ctx, width, style) {
  ctx.beginPath();
  ctx.moveTo(CENTRELINE[0][0], CENTRELINE[0][1]);
  for (let i = 1; i < CENTRELINE.length; i += 1) ctx.lineTo(CENTRELINE[i][0], CENTRELINE[i][1]);
  ctx.closePath();
  ctx.lineWidth = width;
  ctx.strokeStyle = style;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
}

// ---- the circuit ----

function drawTrack(ctx) {
  // Kerbs first, slightly wider than the asphalt, in red and white dashes.
  ctx.save();
  ctx.setLineDash([46, 46]);
  strokeCentreline(ctx, TRACK_HALF_WIDTH * 2 + 16, '#e63946');
  ctx.setLineDash([46, 46]);
  ctx.lineDashOffset = 46;
  strokeCentreline(ctx, TRACK_HALF_WIDTH * 2 + 16, '#f8f9fa');
  ctx.restore();
  // Asphalt.
  strokeCentreline(ctx, TRACK_HALF_WIDTH * 2, '#3a3f4a');
  // Centre dashes.
  ctx.save();
  ctx.setLineDash([26, 34]);
  strokeCentreline(ctx, 3, 'rgba(255,255,255,0.55)');
  ctx.restore();
  // Solid white edge lines, offset to each side of the centreline.
  ctx.save();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#f1f3f5';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    CENTRELINE.forEach(([px, py], i) => {
      const next = CENTRELINE[(i + 1) % CENTRELINE.length];
      const angle = Math.atan2(next[1] - py, next[0] - px);
      const ex = px + Math.cos(angle + Math.PI / 2) * side * (TRACK_HALF_WIDTH - 5);
      const ey = py + Math.sin(angle + Math.PI / 2) * side * (TRACK_HALF_WIDTH - 5);
      if (i === 0) ctx.moveTo(ex, ey);
      else ctx.lineTo(ex, ey);
    });
    ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();
  drawStartLine(ctx);
}

function drawStartLine(ctx) {
  const [sx, sy] = pointAt(0);
  const ahead = pointAt(10);
  const angle = Math.atan2(ahead[1] - sy, ahead[0] - sx);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(angle);
  const rows = 2;
  const cols = 8;
  const cell = (TRACK_HALF_WIDTH * 2) / cols;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#ffffff';
      ctx.fillRect(-7 + r * 7, -TRACK_HALF_WIDTH + c * cell, 7, cell);
    }
  }
  ctx.restore();
}

function drawScenery(ctx) {
  for (const tree of SCENERY.trees) {
    ctx.beginPath();
    ctx.arc(tree.x, tree.y, tree.r, 0, Math.PI * 2);
    ctx.fillStyle = tree.shade > 0.5 ? '#2d6a2e' : '#3a7d33';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(tree.x - tree.r * 0.25, tree.y - tree.r * 0.25, tree.r * 0.55, 0, Math.PI * 2);
    ctx.fillStyle = tree.shade > 0.5 ? '#40913c' : '#52a34a';
    ctx.fill();
  }
  for (const tyre of SCENERY.tyres) {
    ctx.beginPath();
    ctx.arc(tyre.x, tyre.y, tyre.r, 0, Math.PI * 2);
    ctx.fillStyle = '#212529';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(tyre.x, tyre.y, tyre.r * 0.45, 0, Math.PI * 2);
    ctx.fillStyle = '#6c757d';
    ctx.fill();
  }
  // Grandstand along the start straight, above the track.
  ctx.save();
  ctx.fillStyle = '#e9c46a';
  roundRect(ctx, 1050, 1860, 900, 46, 8);
  ctx.fill();
  ctx.fillStyle = '#264653';
  for (let i = 0; i < 16; i += 1) {
    ctx.fillRect(1070 + i * 55, 1868, 38, 30);
  }
  ctx.fillStyle = '#f4a261';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SUNSET GRAND PRIX', 1500, 1852);
  ctx.restore();
}

// ---- the cars ----

function drawCar(ctx, car, isPlayer, highlight) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  if (highlight) {
    ctx.beginPath();
    ctx.arc(0, 0, CAR_LENGTH * 0.85, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 210, 63, 0.25)';
    ctx.fill();
  }
  // Shadow.
  ctx.beginPath();
  roundRect(ctx, -CAR_LENGTH / 2 + 2, -CAR_WIDTH / 2 + 3, CAR_LENGTH, CAR_WIDTH, 7);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fill();
  // Tyres.
  ctx.fillStyle = '#141414';
  ctx.fillRect(-CAR_LENGTH / 2 + 2, -CAR_WIDTH / 2 - 3, 9, 5);
  ctx.fillRect(-CAR_LENGTH / 2 + 2, CAR_WIDTH / 2 - 2, 9, 5);
  ctx.fillRect(CAR_LENGTH / 2 - 11, -CAR_WIDTH / 2 - 3, 9, 5);
  ctx.fillRect(CAR_LENGTH / 2 - 11, CAR_WIDTH / 2 - 2, 9, 5);
  // Body.
  ctx.beginPath();
  roundRect(ctx, -CAR_LENGTH / 2, -CAR_WIDTH / 2, CAR_LENGTH, CAR_WIDTH, 7);
  ctx.fillStyle = car.driver.color;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = car.driver.dark;
  ctx.stroke();
  // Nose stripe and cockpit.
  ctx.fillStyle = car.driver.dark;
  ctx.fillRect(CAR_LENGTH / 2 - 8, -CAR_WIDTH / 2 + 3, 4, CAR_WIDTH - 6);
  ctx.beginPath();
  roundRect(ctx, -6, -CAR_WIDTH / 2 + 4, 13, CAR_WIDTH - 8, 4);
  ctx.fillStyle = '#1b263b';
  ctx.fill();
  // Race number on the roof.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(car.driver.number), 0, 0.5);
  // Player marker.
  if (isPlayer) {
    ctx.beginPath();
    ctx.moveTo(0, -CAR_WIDTH / 2 - 16);
    ctx.lineTo(-7, -CAR_WIDTH / 2 - 26);
    ctx.lineTo(7, -CAR_WIDTH / 2 - 26);
    ctx.closePath();
    ctx.fillStyle = '#ffd23e';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#7a5200';
    ctx.stroke();
  }
  ctx.restore();
}

// ---- HUD ----

function drawMinimap(ctx, race, x, y, width, height) {
  const pad = 8;
  const scaleX = (width - pad * 2) / (BOUNDS.maxX - BOUNDS.minX);
  const scaleY = (height - pad * 2) / (BOUNDS.maxY - BOUNDS.minY);
  const scale = Math.min(scaleX, scaleY);
  const offsetX = x + (width - (BOUNDS.maxX - BOUNDS.minX) * scale) / 2;
  const offsetY = y + (height - (BOUNDS.maxY - BOUNDS.minY) * scale) / 2;
  const toMap = (wx, wy) => [offsetX + (wx - BOUNDS.minX) * scale, offsetY + (wy - BOUNDS.minY) * scale];
  ctx.save();
  ctx.fillStyle = 'rgba(10, 14, 20, 0.72)';
  roundRect(ctx, x, y, width, height, 10);
  ctx.fill();
  ctx.beginPath();
  CENTRELINE.forEach(([px, py], i) => {
    const [mx, my] = toMap(px, py);
    if (i === 0) ctx.moveTo(mx, my);
    else ctx.lineTo(mx, my);
  });
  ctx.closePath();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#adb5bd';
  ctx.stroke();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#f8f9fa';
  ctx.stroke();
  for (const car of race.cars) {
    const [mx, my] = toMap(car.x, car.y);
    ctx.beginPath();
    ctx.arc(mx, my, car === race.cars[race.playerIndex] ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fillStyle = car.driver.color;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
  }
  ctx.restore();
}

function drawHud(ctx, race) {
  const player = race.cars[race.playerIndex];
  const place = racePosition(race, player);
  ctx.save();
  ctx.textBaseline = 'alphabetic';
  // Top-left: lap and position.
  ctx.fillStyle = 'rgba(10, 14, 20, 0.72)';
  roundRect(ctx, 16, 14, 210, 92, 12);
  ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`LAP ${Math.min(player.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 30, 50);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(`P${place} / ${race.cars.length}`, 30, 82);
  ctx.fillStyle = '#ced4da';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(formatTime(race.raceTime), 132, 82);
  // Top-right: speed.
  ctx.fillStyle = 'rgba(10, 14, 20, 0.72)';
  roundRect(ctx, VIEW_WIDTH - 226, 14, 210, 92, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(String(speedKmh(player)), VIEW_WIDTH - 78, 62);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('km/h', VIEW_WIDTH - 30, 62);
  ctx.fillStyle = '#ced4da';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(player.bestLap === null ? 'BEST --:--.--' : `BEST ${formatTime(player.bestLap)}`, VIEW_WIDTH - 30, 90);
  // Bottom-right: minimap of the whole circuit.
  drawMinimap(ctx, race, VIEW_WIDTH - 246, VIEW_HEIGHT - 168, 230, 152);
  // Bottom-left: controls.
  ctx.fillStyle = 'rgba(10, 14, 20, 0.55)';
  roundRect(ctx, 16, VIEW_HEIGHT - 52, 330, 36, 10);
  ctx.fill();
  ctx.fillStyle = '#e9ecef';
  ctx.font = '14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('↑ / W accelerate    ↓ / S brake    ← → steer    M mute', 28, VIEW_HEIGHT - 29);
  // Banner message (LAP 2, FINAL LAP, FINISH!).
  if (race.messageTime > 0 && race.message) {
    ctx.globalAlpha = Math.min(1, race.messageTime);
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.strokeText(race.message, VIEW_WIDTH / 2, 190);
    ctx.fillStyle = '#ffd23e';
    ctx.fillText(race.message, VIEW_WIDTH / 2, 190);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawCountdown(ctx, race) {
  ctx.save();
  ctx.textAlign = 'center';
  const shown = race.countdownShown;
  ctx.font = 'bold 150px system-ui, sans-serif';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(0,0,0,0.65)';
  ctx.strokeText(String(shown), VIEW_WIDTH / 2, VIEW_HEIGHT / 2 + 50);
  ctx.fillStyle = '#ff7a1a';
  ctx.fillText(String(shown), VIEW_WIDTH / 2, VIEW_HEIGHT / 2 + 50);
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('GET READY', VIEW_WIDTH / 2, VIEW_HEIGHT / 2 + 110);
  ctx.restore();
}

function drawTitle(ctx, race) {
  ctx.save();
  const gradient = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
  gradient.addColorStop(0, 'rgba(20, 8, 40, 0.25)');
  gradient.addColorStop(0.55, 'rgba(20, 8, 40, 0.05)');
  gradient.addColorStop(1, 'rgba(20, 8, 40, 0.55)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.textAlign = 'center';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  ctx.strokeText('SUNSET GRAND PRIX', VIEW_WIDTH / 2, 150);
  const titleGradient = ctx.createLinearGradient(0, 80, 0, 160);
  titleGradient.addColorStop(0, '#ffd23e');
  titleGradient.addColorStop(1, '#ff7a1a');
  ctx.fillStyle = titleGradient;
  ctx.fillText('SUNSET GRAND PRIX', VIEW_WIDTH / 2, 150);
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('4 LAPS  •  6 DRIVERS  •  ONE SUNSET CIRCUIT', VIEW_WIDTH / 2, 196);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#e9ecef';
  ctx.fillText('Out-drive five rivals around the Sunset Circuit. Stay on the asphalt —', VIEW_WIDTH / 2, 560);
  ctx.fillText('the grass is slow. First across the line after 4 laps takes the win.', VIEW_WIDTH / 2, 588);
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23e';
  const pulse = 0.65 + 0.35 * Math.sin(performance.now() / 350);
  ctx.globalAlpha = pulse;
  ctx.fillText('PRESS ENTER OR CLICK TO RACE', VIEW_WIDTH / 2, 648);
  ctx.globalAlpha = 1;
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#ced4da';
  ctx.fillText('↑ / W accelerate   •   ↓ / S brake   •   ← → / A D steer   •   M mute', VIEW_WIDTH / 2, 686);
  ctx.restore();
}

function drawFinish(ctx, race) {
  const player = race.cars[race.playerIndex];
  const place = racePosition(race, player);
  const ordered = [...race.cars].sort((a, b) => {
    if (a.finished && b.finished) return (a.finishTime ?? 0) - (b.finishTime ?? 0);
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.totalProgress - a.totalProgress;
  });
  ctx.save();
  ctx.fillStyle = 'rgba(8, 10, 18, 0.62)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.fillStyle = 'rgba(10, 14, 20, 0.92)';
  roundRect(ctx, VIEW_WIDTH / 2 - 300, 84, 600, 470, 16);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillStyle = place === 1 ? '#ffd23e' : '#ffffff';
  ctx.fillText(place === 1 ? 'YOU WIN!' : 'RACE OVER', VIEW_WIDTH / 2, 150);
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillStyle = '#e9ecef';
  ctx.fillText(`You finished P${place} of ${race.cars.length}  •  ${formatTime(player.finishTime)}`, VIEW_WIDTH / 2, 190);
  ctx.fillText(`Best lap ${formatTime(player.bestLap)}`, VIEW_WIDTH / 2, 222);
  // Results table.
  ctx.textAlign = 'left';
  ctx.font = 'bold 17px system-ui, sans-serif';
  let y = 268;
  ctx.fillStyle = '#868e96';
  ctx.fillText('POS', VIEW_WIDTH / 2 - 260, y);
  ctx.fillText('DRIVER', VIEW_WIDTH / 2 - 200, y);
  ctx.fillText('TIME', VIEW_WIDTH / 2 + 60, y);
  ctx.fillText('BEST LAP', VIEW_WIDTH / 2 + 170, y);
  y += 12;
  ctx.strokeStyle = '#495057';
  ctx.beginPath();
  ctx.moveTo(VIEW_WIDTH / 2 - 260, y);
  ctx.lineTo(VIEW_WIDTH / 2 + 260, y);
  ctx.stroke();
  y += 30;
  ordered.forEach((car, index) => {
    const isPlayer = car === player;
    ctx.fillStyle = isPlayer ? '#ffd23e' : '#f8f9fa';
    ctx.font = (isPlayer ? 'bold ' : '') + '18px system-ui, sans-serif';
    ctx.fillText(`P${index + 1}`, VIEW_WIDTH / 2 - 260, y);
    ctx.fillStyle = car.driver.color;
    ctx.fillRect(VIEW_WIDTH / 2 - 208, y - 13, 14, 14);
    ctx.fillStyle = isPlayer ? '#ffd23e' : '#f8f9fa';
    ctx.fillText(`${car.driver.name}  #${car.driver.number}`, VIEW_WIDTH / 2 - 186, y);
    ctx.fillText(car.finished ? formatTime(car.finishTime) : 'DNF', VIEW_WIDTH / 2 + 60, y);
    ctx.fillText(formatTime(car.bestLap), VIEW_WIDTH / 2 + 170, y);
    y += 32;
  });
  ctx.textAlign = 'center';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23e';
  const pulse = 0.65 + 0.35 * Math.sin(performance.now() / 350);
  ctx.globalAlpha = pulse;
  ctx.fillText('PRESS ENTER OR CLICK TO RACE AGAIN', VIEW_WIDTH / 2, 524);
  ctx.globalAlpha = 1;
  ctx.restore();
}

// ---- the frame ----

/** The camera: follow the player while racing, show the whole circuit on title. */
export function cameraFor(race) {
  if (race.state === STATE_TITLE) {
    const pad = 90;
    const scaleX = VIEW_WIDTH / (BOUNDS.maxX - BOUNDS.minX + pad * 2);
    const scaleY = VIEW_HEIGHT / (BOUNDS.maxY - BOUNDS.minY + pad * 2);
    const scale = Math.min(scaleX, scaleY);
    return {
      x: (BOUNDS.minX + BOUNDS.maxX) / 2 - VIEW_WIDTH / 2 / scale,
      y: (BOUNDS.minY + BOUNDS.maxY) / 2 - VIEW_HEIGHT / 2 / scale,
      scale,
    };
  }
  const player = race.cars[race.playerIndex];
  return { x: player.x - VIEW_WIDTH / 2, y: player.y - VIEW_HEIGHT / 2, scale: 1 };
}

export function render(ctx, race) {
  const camera = cameraFor(race);
  ctx.save();
  // Grass with mowing stripes.
  const stripe = 130;
  const originX = -camera.x * camera.scale;
  const originY = -camera.y * camera.scale;
  ctx.fillStyle = '#5da24a';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.fillStyle = '#559347';
  for (let x = Math.floor(originX / stripe) * stripe; x < VIEW_WIDTH; x += stripe * 2) {
    ctx.fillRect(x, 0, stripe, VIEW_HEIGHT);
  }
  for (let y = Math.floor(originY / stripe) * stripe; y < VIEW_HEIGHT; y += stripe * 2) {
    ctx.fillRect(0, y, VIEW_WIDTH, stripe);
  }
  // Warm sunset glow at the edges.
  const glow = ctx.createRadialGradient(VIEW_WIDTH / 2, VIEW_HEIGHT / 2, VIEW_HEIGHT * 0.35, VIEW_WIDTH / 2, VIEW_HEIGHT / 2, VIEW_HEIGHT * 0.95);
  glow.addColorStop(0, 'rgba(255, 190, 90, 0)');
  glow.addColorStop(1, 'rgba(255, 140, 40, 0.16)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  // World space.
  ctx.scale(camera.scale, camera.scale);
  ctx.translate(-camera.x, -camera.y);
  drawScenery(ctx);
  drawTrack(ctx);
  for (const car of race.cars) {
    drawCar(ctx, car, car === race.cars[race.playerIndex], car === race.cars[race.playerIndex]);
  }
  ctx.restore();
  // Screen-space overlays.
  if (race.state === STATE_TITLE) drawTitle(ctx, race);
  if (race.state === STATE_COUNTDOWN) {
    drawHud(ctx, race);
    drawCountdown(ctx, race);
  }
  if (race.state === STATE_RACING) drawHud(ctx, race);
  if (race.state === STATE_FINISHED) drawFinish(ctx, race);
}

export { formatTime };
