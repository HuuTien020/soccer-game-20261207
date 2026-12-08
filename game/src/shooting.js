// shooting.js — shots on goal: power from the charge, aim from the mouse,
// and the lob (Shift) that lifts the ball over the keeper with its own shadow.

import {
  BALL_MAX_SHOT_SPEED,
  BALL_MIN_SHOT_SPEED,
  GOAL_MOUTH_HEIGHT,
  PITCH,
  PITCH_CENTER_Y,
} from './config.js';

// Where a shot is aimed inside the goal mouth: the mouse's height maps onto the
// mouth, so aiming high/low picks a corner. Clamped inside the posts.
export function computeShotTarget(state, shooter, aimPoint) {
  const attackingRight = shooter.team === 'home';
  const goalX = attackingRight ? PITCH.x + PITCH.width : PITCH.x;
  const mouthTop = PITCH_CENTER_Y - GOAL_MOUTH_HEIGHT / 2;
  const mouthBottom = PITCH_CENTER_Y + GOAL_MOUTH_HEIGHT / 2;
  const targetY = Math.max(mouthTop + 12, Math.min(mouthBottom - 12, aimPoint.y));
  return { x: goalX, y: targetY };
}

// Releases a shot. Power 0..1 from the charge. Lob (Shift) sends the ball high
// over the keeper; a ground shot stays low and fast.
export function executeShot(state, shooter, power, lob) {
  const ball = state.ball;
  const target = computeShotTarget(state, shooter, state.aim);
  const dx = target.x - ball.x;
  const dy = target.y - ball.y;
  const distance = Math.hypot(dx, dy) || 1;
  const speed = BALL_MIN_SHOT_SPEED + (BALL_MAX_SHOT_SPEED - BALL_MIN_SHOT_SPEED) * power;
  ball.owner = null;
  ball.vx = (dx / distance) * speed;
  ball.vy = (dy / distance) * speed;
  ball.curve = 0;
  ball.lastTouch = shooter.team;
  ball.intendedReceiver = null;
  ball.leadPoint = null;
  ball.trail.length = 0;
  if (lob) {
    ball.vz = 300 + power * 260;
    ball.z = 2;
  } else {
    ball.vz = 0;
    ball.z = 0;
  }
  ball.isShot = true;
  // The keeper reads this shot once, with a fixed error: a well-placed corner
  // beats them, a shot at the keeper does not. The read is loose (±60px) so
  // a corner shot from distance still beats the dive about half the time.
  ball.diveError = (state.rng() - 0.5) * 120;
  state.stats.shots[shooter.team] += 1;
  return { target, speed, lob };
}

// Is this shot heading inside the goal mouth (before the keeper reacts)?
export function isShotOnTarget(state, shooter) {
  const target = computeShotTarget(state, shooter, state.aim);
  const mouthTop = PITCH_CENTER_Y - GOAL_MOUTH_HEIGHT / 2;
  const mouthBottom = PITCH_CENTER_Y + GOAL_MOUTH_HEIGHT / 2;
  return target.y > mouthTop && target.y < mouthBottom;
}

// The keeper's dive: when a shot is flying at their goal, the keeper bursts
// toward the ball's line — but the read is imperfect, so a well-placed shot
// into a corner beats them. Returns the dive target point.
export function goalkeeperDiveTarget(state, keeper) {
  const ball = state.ball;
  if (!ball.isShot) return null;
  // Home shoots at the right goal (away's keeper defends it); away at the left.
  const attackingRight = ball.lastTouch === 'home';
  const keeperGoalX = attackingRight ? PITCH.x + PITCH.width : PITCH.x;
  const goalIsKeepers = Math.abs(keeper.x - keeperGoalX) < 160;
  if (!goalIsKeepers) return null;
  const timeToGoal = Math.abs((keeperGoalX - ball.x) / (ball.vx || 1));
  const interceptY = ball.y + ball.vy * Math.min(timeToGoal, 0.6);
  // The keeper guessed the corner when the shot was taken; the error is fixed
  // for this shot, so the dive is committed, not jittering.
  const diveError = ball.diveError || 0;
  return { x: keeperGoalX + (attackingRight ? -26 : 26), y: interceptY + diveError };
}

// A shot is saved when the keeper gets a body on the ball right at the line —
// not anywhere on the pitch: a shot the keeper meets 200px out is not a save,
// it is a ball the keeper happened to run into.
export function goalkeeperSavesShot(state, keeper) {
  const ball = state.ball;
  if (!ball.isShot) return false;
  // Home shoots at the right goal, away at the left.
  const defendingGoalX = ball.lastTouch === 'home' ? PITCH.x + PITCH.width : PITCH.x;
  if (Math.abs(ball.x - defendingGoalX) > 60) return false;
  const distance = Math.hypot(keeper.x - ball.x, keeper.y - ball.y);
  return distance < 30 && ball.z < 30;
}
