// pressing.js — pressing: opponents crowding the carrier build pressure until the
// ball pops loose, and the tackle (E) that tries to win it at once.

import {
  PRESSURE_LOOSE_AT,
  PRESSURE_PER_PRESSER_PER_SECOND,
  PRESSURE_RADIUS,
  STEAL_BASE_CHANCE_PER_SECOND,
  TACKLE_COOLDOWN_SECONDS,
  TACKLE_RANGE,
} from './config.js';

export function distanceBetween(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// Opponents within pressing range of the carrier. Each one is a presser.
export function countPressers(state, carrier) {
  const pressers = [];
  for (const player of state.players) {
    if (player.team === carrier.team) continue;
    if (player.role === 'GK') continue;
    if (distanceBetween(player, carrier) <= PRESSURE_RADIUS) pressers.push(player);
  }
  return pressers;
}

// Builds pressure on the carrier; returns true the moment the ball pops loose.
// More pressers = faster loss. A tired carrier loses it sooner.
export function applyPressingPressure(state, carrier, dt) {
  const pressers = countPressers(state, carrier);
  state.pressers = pressers.map((p) => p.id);
  if (pressers.length === 0) {
    state.pressure = Math.max(0, state.pressure - dt * 0.8);
    return false;
  }
  let rate = pressers.length * PRESSURE_PER_PRESSER_PER_SECOND;
  if (carrier.stamina < 30) rate *= 1.5;
  state.pressure += rate * dt;
  if (state.pressure >= PRESSURE_LOOSE_AT) {
    state.pressure = 0;
    return true;
  }
  return false;
}

// A presser standing on the carrier also gets a slow per-second steal chance.
export function stealChanceThisFrame(state, carrier, dt) {
  const pressers = countPressers(state, carrier);
  let chance = 0;
  for (const p of pressers) {
    if (distanceBetween(p, carrier) <= 30) chance += STEAL_BASE_CHANCE_PER_SECOND * dt;
  }
  return chance;
}

// The controlled player's tackle (E): lunge at the carrier; in range, usually
// win the ball — but a tackle is a gamble, not a guarantee: sometimes the
// ball only pops loose and both players stumble.
export function attemptTackle(state, tackler) {
  if (tackler.tackleCooldown > 0) return 'cooldown';
  tackler.tackleCooldown = TACKLE_COOLDOWN_SECONDS;
  const ball = state.ball;
  if (ball.owner === null) return 'no-ball';
  const carrier = state.players.find((p) => p.id === ball.owner);
  if (!carrier || carrier.team === tackler.team) return 'no-carrier';
  if (distanceBetween(tackler, carrier) > TACKLE_RANGE) return 'miss';
  const winChance = tackler.stamina < 20 ? 0.5 : 0.7;
  if (state.rng() < winChance) {
    transferBallOwnership(state, tackler);
    return 'won';
  }
  popBallLoose(state, carrier, tackler);
  return 'loose';
}

// The ball pops loose from the carrier in the direction away from the nearest presser.
export function popBallLoose(state, carrier, awayFrom) {
  const ball = state.ball;
  const dx = carrier.x - (awayFrom ? awayFrom.x : 0);
  const dy = carrier.y - (awayFrom ? awayFrom.y : 0);
  const len = Math.hypot(dx, dy) || 1;
  const angle = Math.atan2(dy, dx) + (state.rng() - 0.5) * 0.9;
  ball.owner = null;
  ball.vx = Math.cos(angle) * 230;
  ball.vy = Math.sin(angle) * 230;
  ball.x = carrier.x + Math.cos(angle) * 22;
  ball.y = carrier.y + Math.sin(angle) * 22;
  ball.curve = 0;
  ball.lastTouch = carrier.team;
}

export function transferBallOwnership(state, player) {
  const ball = state.ball;
  ball.owner = player.id;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.z = 0;
  ball.curve = 0;
  ball.isShot = false;
  ball.diveError = 0;
  ball.lastTouch = player.team;
  ball.trail.length = 0;
}
