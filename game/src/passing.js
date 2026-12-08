// passing.js — lead passes: the ball is played to where the receiver WILL be,
// not where they are. The receiver runs to the lead point to trap it.

import {
  BALL_MAX_PASS_SPEED,
  BALL_MIN_PASS_SPEED,
  BALL_TRAP_MAX_SPEED,
  PITCH_CENTER_X,
  TRAP_RADIUS,
} from './config.js';
import { firstTouchFumbleChance } from './stamina.js';
import { popBallLoose, transferBallOwnership } from './pressing.js';

// Where the receiver will be when the ball arrives: their position plus their
// velocity times the flight time. This is the point the pass is aimed at.
export function computeLeadPassTarget(passer, receiver, passSpeed) {
  const dx = receiver.x - passer.x;
  const dy = receiver.y - passer.y;
  const distance = Math.hypot(dx, dy);
  const flightTime = distance / Math.max(passSpeed, 200);
  return {
    x: receiver.x + receiver.vx * flightTime,
    y: receiver.y + receiver.vy * flightTime,
    flightTime,
  };
}

// The teammate nearest the aim point (mouse), excluding the passer and the keeper
// unless the aim is right on the keeper. This is who a pass goes to.
export function choosePassReceiver(state, passer, aimPoint) {
  let best = null;
  let bestDistance = Infinity;
  for (const player of state.players) {
    if (player.team !== passer.team || player.id === passer.id) continue;
    if (player.role === 'GK' && Math.hypot(player.x - aimPoint.x, player.y - aimPoint.y) > 120) {
      continue;
    }
    const d = Math.hypot(player.x - aimPoint.x, player.y - aimPoint.y);
    if (d < bestDistance) {
      bestDistance = d;
      best = player;
    }
  }
  return best;
}

// Plays the pass: ball leaves the passer toward the receiver's lead point with
// a slight curve, so a good pass bends around a defender.
export function executeLeadPass(state, passer, receiver, power) {
  const speed = BALL_MIN_PASS_SPEED + (BALL_MAX_PASS_SPEED - BALL_MIN_PASS_SPEED) * power;
  const lead = computeLeadPassTarget(passer, receiver, speed);
  const ball = state.ball;
  const dx = lead.x - ball.x;
  const dy = lead.y - ball.y;
  const distance = Math.hypot(dx, dy) || 1;
  ball.owner = null;
  ball.vx = (dx / distance) * speed;
  ball.vy = (dy / distance) * speed;
  ball.vz = 0;
  ball.z = 0;
  // A gentle bend: the pass curves a little toward the receiver's run.
  ball.curve = (state.rng() - 0.5) * 60;
  ball.lastTouch = passer.team;
  ball.intendedReceiver = receiver.id;
  ball.leadPoint = { x: lead.x, y: lead.y };
  ball.trail.length = 0;
  state.stats.passes[passer.team] += 1;
  return lead;
}

// A loose ball arriving at a player: trap it, or fumble it if tired.
// Returns 'trapped' | 'fumbled' | 'too-fast'.
export function tryTrapBall(state, player) {
  const ball = state.ball;
  if (ball.owner !== null) return 'owned';
  const distance = Math.hypot(player.x - ball.x, player.y - ball.y);
  if (distance > TRAP_RADIUS) return 'far';
  if (ball.z > 24) return 'high';
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > BALL_TRAP_MAX_SPEED && ball.intendedReceiver !== player.id) return 'too-fast';
  if (state.rng() < firstTouchFumbleChance(player)) {
    popBallLoose(state, player, null);
    return 'fumbled';
  }
  transferBallOwnership(state, player);
  ball.intendedReceiver = null;
  ball.leadPoint = null;
  return 'trapped';
}

// The intended receiver runs to the lead point while the pass is in the air.
export function receiverRunsToLeadPoint(state) {
  const ball = state.ball;
  if (!ball.intendedReceiver || !ball.leadPoint) return null;
  const receiver = state.players.find((p) => p.id === ball.intendedReceiver);
  if (!receiver) return null;
  return { receiver, x: ball.leadPoint.x, y: ball.leadPoint.y };
}

export function passTargetIsForward(passer, leadPoint) {
  const direction = passer.team === 'home' ? 1 : -1;
  return (leadPoint.x - passer.x) * direction > 0;
}

export { PITCH_CENTER_X };
