// ball-physics.js — the ball: rolling friction, curved passes, lob height + shadow,
// wall bounces, and goal detection. Pure functions over state.ball.

import {
  BALL_FRICTION,
  BALL_GROUND_BOUNCE_DAMPING,
  BALL_LOB_GRAVITY,
  BALL_WALL_DAMPING,
  GOAL_BAR_HEIGHT,
  GOAL_MOUTH_HEIGHT,
  PITCH,
  PITCH_CENTER_Y,
} from './config.js';

export function goalMouthTop() {
  return PITCH_CENTER_Y - GOAL_MOUTH_HEIGHT / 2;
}

export function goalMouthBottom() {
  return PITCH_CENTER_Y + GOAL_MOUTH_HEIGHT / 2;
}

export function isBallInsideGoalMouth(ball) {
  return ball.y >= goalMouthTop() && ball.y <= goalMouthBottom();
}

// One physics step for a loose ball. Returns 'goal-home' | 'goal-away' | null.
export function stepBallPhysics(ball, dt) {
  // Rolling friction: exponential decay of horizontal speed.
  const decay = Math.exp(-BALL_FRICTION * dt);
  ball.vx *= decay;
  ball.vy *= decay;

  // A curved pass carries a sideways push that fades as the ball travels.
  if (ball.curve) {
    const speed = Math.hypot(ball.vx, ball.vy) || 1;
    const px = -ball.vy / speed;
    const py = ball.vx / speed;
    ball.vx += px * ball.curve * dt;
    ball.vy += py * ball.curve * dt;
    ball.curve *= Math.exp(-2.2 * dt);
    if (Math.abs(ball.curve) < 4) ball.curve = 0;
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  // Lob height: vertical velocity, gravity, bounce on the ground.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.vz -= BALL_LOB_GRAVITY * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = -ball.vz * BALL_GROUND_BOUNCE_DAMPING;
      if (Math.abs(ball.vz) < 40) ball.vz = 0;
    }
  }

  // Top / bottom walls bounce.
  if (ball.y < PITCH.y + 6) {
    ball.y = PITCH.y + 6;
    ball.vy = Math.abs(ball.vy) * BALL_WALL_DAMPING;
  }
  if (ball.y > PITCH.y + PITCH.height - 6) {
    ball.y = PITCH.y + PITCH.height - 6;
    ball.vy = -Math.abs(ball.vy) * BALL_WALL_DAMPING;
  }

  // End walls: a goal only inside the mouth and below the bar; otherwise bounce.
  if (ball.x < PITCH.x + 6) {
    if (isBallInsideGoalMouth(ball) && ball.z < GOAL_BAR_HEIGHT) return 'goal-away';
    ball.x = PITCH.x + 6;
    ball.vx = Math.abs(ball.vx) * BALL_WALL_DAMPING;
  }
  if (ball.x > PITCH.x + PITCH.width - 6) {
    if (isBallInsideGoalMouth(ball) && ball.z < GOAL_BAR_HEIGHT) return 'goal-home';
    ball.x = PITCH.x + PITCH.width - 6;
    ball.vx = -Math.abs(ball.vx) * BALL_WALL_DAMPING;
  }

  if (Math.hypot(ball.vx, ball.vy) < 6) {
    ball.vx = 0;
    ball.vy = 0;
  }
  return null;
}

// Pushes the ball's trail (for the visible pass/shot line). Keeps the last N points.
export function pushBallTrail(ball, maxPoints = 14) {
  ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > maxPoints) ball.trail.shift();
}

export function clearBallTrail(ball) {
  ball.trail.length = 0;
}

// Where the ball's shadow sits on the ground while the ball is up in the air.
export function ballShadowPosition(ball) {
  return { x: ball.x, y: ball.y, height: ball.z };
}
