// stamina.js — sprint drains stamina; tired players run slower and fumble first touches.
// Pure functions over a player object: { stamina, sprinting }.

import {
  STAMINA_MAX,
  STAMINA_REGEN_PER_SECOND,
  STAMINA_SPRINT_DRAIN_PER_SECOND,
  STAMINA_TIRED_BELOW,
  STAMINA_TIRED_FUMBLE_CHANCE,
} from './config.js';

export function drainStaminaOnSprint(player, dt) {
  if (!player.sprinting) return;
  player.stamina = Math.max(0, player.stamina - STAMINA_SPRINT_DRAIN_PER_SECOND * dt);
}

export function regenerateStamina(player, dt) {
  if (player.sprinting) return;
  player.stamina = Math.min(STAMINA_MAX, player.stamina + STAMINA_REGEN_PER_SECOND * dt);
}

export function isTired(player) {
  return player.stamina < STAMINA_TIRED_BELOW;
}

// Speed multiplier from stamina: tired players are clearly slower.
export function staminaSpeedFactor(player) {
  if (player.stamina <= 0) return 0.6;
  if (isTired(player)) return 0.72;
  return 1;
}

// Chance a receiver fumbles the first touch (ball pops loose instead of trapping).
export function firstTouchFumbleChance(player) {
  return isTired(player) ? STAMINA_TIRED_FUMBLE_CHANCE : 0;
}

// Bar state for the stamina bar drawn above a player: width fraction + colour.
export function staminaBarState(player) {
  const fraction = Math.max(0, Math.min(1, player.stamina / STAMINA_MAX));
  const color = fraction > 0.55 ? '#37d67a' : fraction > 0.3 ? '#ffc93c' : '#ff5a4e';
  return { fraction, color };
}
