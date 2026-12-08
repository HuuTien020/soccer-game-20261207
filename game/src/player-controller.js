// player-controller.js — the human's player: WASD movement, sprint, switching
// (Q), tackling (E), and charged pass / shot releases.

import { PITCH, PLAYER_BASE_SPEED, PLAYER_DRIBBLE_FACTOR, PLAYER_SPRINT_SPEED } from './config.js';
import { drainStaminaOnSprint, regenerateStamina, staminaSpeedFactor } from './stamina.js';
import { choosePassReceiver, executeLeadPass } from './passing.js';
import { executeShot } from './shooting.js';
import { attemptTackle } from './pressing.js';

export function controlledPlayer(state) {
  return state.players.find((p) => p.id === state.controlledId);
}

// Switch control to the outfield teammate nearest the ball (Q).
export function switchControlledPlayer(state) {
  const ball = state.ball;
  let best = null;
  let bestDistance = Infinity;
  for (const player of state.players) {
    if (player.team !== 'home' || player.role === 'GK') continue;
    const d = Math.hypot(player.x - ball.x, player.y - ball.y);
    if (d < bestDistance) {
      bestDistance = d;
      best = player;
    }
  }
  if (best && best.id !== state.controlledId) {
    state.controlledId = best.id;
    return best;
  }
  return null;
}

// Charge power from hold time: 0 at tap, 1 at a full second held.
export function chargePower(holdSeconds) {
  return Math.max(0.15, Math.min(1, holdSeconds));
}

function clampPlayerToPitch(player) {
  player.x = Math.max(PITCH.x + 20, Math.min(PITCH.x + PITCH.width - 20, player.x));
  player.y = Math.max(PITCH.y + 20, Math.min(PITCH.y + PITCH.height - 20, player.y));
}

// One frame of the controlled player. Consumes input.actions (pass/shoot/tackle/switch).
export function updateControlledPlayer(state, input, dt) {
  const player = controlledPlayer(state);
  if (!player) return;
  const ball = state.ball;
  const hasBall = ball.owner === player.id;

  // Movement: WASD, sprint on Shift while moving.
  let mx = (input.keys.right ? 1 : 0) - (input.keys.left ? 1 : 0);
  let my = (input.keys.down ? 1 : 0) - (input.keys.up ? 1 : 0);
  const moving = mx !== 0 || my !== 0;
  if (moving) {
    const len = Math.hypot(mx, my);
    mx /= len;
    my /= len;
  }
  player.sprinting = Boolean(input.keys.sprint && moving && player.stamina > 1);
  drainStaminaOnSprint(player, dt);
  regenerateStamina(player, dt);
  let speed = player.sprinting ? PLAYER_SPRINT_SPEED : PLAYER_BASE_SPEED;
  speed *= staminaSpeedFactor(player);
  if (hasBall) speed *= PLAYER_DRIBBLE_FACTOR;
  player.vx = mx * speed;
  player.vy = my * speed;
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  if (moving) player.facing = Math.atan2(my, mx);
  clampPlayerToPitch(player);

  // Aim follows the mouse.
  state.aim = { x: input.mouse.x, y: input.mouse.y };

  // Cooldowns tick down.
  if (player.tackleCooldown > 0) player.tackleCooldown -= dt;

  // Actions released this frame.
  for (const action of input.actions) {
    if (action.type === 'switch') {
      switchControlledPlayer(state);
    } else if (action.type === 'tackle') {
      const result = attemptTackle(state, player);
      if (result === 'won' || result === 'loose') state.pressure = 0;
    } else if (action.type === 'pass' && hasBall) {
      const receiver = choosePassReceiver(state, player, state.aim);
      if (receiver) executeLeadPass(state, player, receiver, chargePower(action.holdSeconds));
    } else if (action.type === 'shoot' && hasBall) {
      const lob = Boolean(input.keys.sprint) || action.lob;
      executeShot(state, player, chargePower(action.holdSeconds), lob);
    }
  }

  // The ball rides at the carrier's feet.
  if (state.ball.owner === player.id) {
    state.ball.x = player.x + Math.cos(player.facing) * 20;
    state.ball.y = player.y + Math.sin(player.facing) * 20;
    state.ball.z = 0;
  }
}
