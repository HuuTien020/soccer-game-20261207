// team-ai.js — formation AI: teammates hold shape and run into space, opponents
// press the carrier and play their own passes. The keeper tracks the ball.

import { FORMATION, GK_DIVE_SPEED, GK_SPEED, PITCH, PITCH_CENTER_X, PITCH_CENTER_Y } from './config.js';
import { staminaSpeedFactor } from './stamina.js';
import { executeShot, goalkeeperDiveTarget } from './shooting.js';
import { choosePassReceiver, executeLeadPass } from './passing.js';

// A player's formation anchor, shifted toward the ball so the shape breathes.
export function formationAnchor(state, player) {
  const team = player.team;
  const base = FORMATION[player.role];
  const dir = team === 'home' ? 1 : -1;
  // Anchor x: 0 = own goal, 1 = enemy goal, mirrored by attack direction.
  const anchorX = PITCH_CENTER_X + dir * (base.x - 0.5) * PITCH.width * 0.92;
  let anchorY = PITCH.y + base.y * PITCH.height;
  // The shape leans toward the ball: midfielders and forwards drift to its side.
  if (player.role !== 'GK') {
    anchorY += (state.ball.y - PITCH_CENTER_Y) * 0.22;
  }
  return { x: anchorX, y: anchorY };
}

function moveToward(player, target, speed, dt) {
  const dx = target.x - player.x;
  const dy = target.y - player.y;
  const distance = Math.hypot(dx, dy);
  if (distance < 4) {
    player.vx = 0;
    player.vy = 0;
    return;
  }
  const step = Math.min(distance, speed * dt);
  player.vx = (dx / distance) * speed;
  player.vy = (dy / distance) * speed;
  player.x += (dx / distance) * step;
  player.y += (dy / distance) * step;
  player.facing = Math.atan2(dy, dx);
}

function clampToPitch(player) {
  player.x = Math.max(PITCH.x + 20, Math.min(PITCH.x + PITCH.width - 20, player.x));
  player.y = Math.max(PITCH.y + 20, Math.min(PITCH.y + PITCH.height - 20, player.y));
}

// How open a teammate is: distance to the nearest opponent. Open players get the ball.
export function opennessOfTeammate(state, player) {
  let nearest = Infinity;
  for (const other of state.players) {
    if (other.team === player.team) continue;
    nearest = Math.min(nearest, Math.hypot(other.x - player.x, other.y - player.y));
  }
  return nearest;
}

function mostOpenTeammate(state, carrier, forwardWeight = 0.4) {
  let best = null;
  let bestScore = -1;
  for (const player of state.players) {
    if (player.team !== carrier.team || player.id === carrier.id || player.role === 'GK') continue;
    const forward = (player.x - carrier.x) * (carrier.team === 'home' ? 1 : -1);
    const score = opennessOfTeammate(state, player) + forward * forwardWeight;
    if (score > bestScore) {
      bestScore = score;
      best = player;
    }
  }
  return best;
}

// Teammates of the human: hold formation, run to the lead point for a pass,
// and push forward when a teammate carries the ball.
export function updateTeammateAI(state, dt) {
  const ball = state.ball;
  const carrier = ball.owner !== null ? state.players.find((p) => p.id === ball.owner) : null;
  // A loose, slow ball gets chased by the nearest outfield teammate.
  const looseBall = ball.owner === null && Math.hypot(ball.vx, ball.vy) < 220;
  // A teammate with the ball plays it on after a short hold: pass to the most
  // open teammate, so the ball keeps moving when the human doesn't switch to
  // the carrier. Without this the carrier just stands on the ball until pressed
  // and the ball ping-pongs back to the keeper. The hold is long enough that
  // two pressers (1.1 pressure/s) pop the ball loose first, so pressing a
  // teammate still wins the ball; one presser (0.55/s) does not.
  const homeCarrier =
    carrier && carrier.team === 'home' && carrier.role !== 'GK' && carrier.id !== state.controlledId
      ? carrier
      : null;
  if (homeCarrier) {
    state.teammateHoldTimer += dt;
    if (state.teammateHoldTimer > 1.2) {
      state.teammateHoldTimer = 0;
      const open = mostOpenTeammate(state, homeCarrier, 0.6);
      if (open) executeLeadPass(state, homeCarrier, open, 0.6);
    }
  } else {
    state.teammateHoldTimer = 0;
  }
  let chaserId = null;
  if (looseBall) {
    let bestDistance = Infinity;
    for (const p of state.players) {
      if (p.team !== 'home' || p.role === 'GK' || p.id === state.controlledId) continue;
      const d = Math.hypot(p.x - ball.x, p.y - ball.y);
      if (d < bestDistance) {
        bestDistance = d;
        chaserId = p.id;
      }
    }
  }
  for (const player of state.players) {
    if (player.team !== 'home') continue;
    if (player.id === state.controlledId) continue;
    if (player.role === 'GK') {
      updateGoalkeeper(state, player, dt);
      distributeFromGoalkeeper(state, player, dt);
      continue;
    }
    const speed = 168 * 0.94 * staminaSpeedFactor(player);
    // Chase a loose ball at full tilt.
    if (player.id === chaserId) {
      player.sprinting = true;
      moveToward(player, ball, speed * 1.08, dt);
      clampToPitch(player);
      continue;
    }
    // Run to the lead point when a pass is coming to you.
    if (ball.intendedReceiver === player.id && ball.leadPoint) {
      player.sprinting = true;
      moveToward(player, ball.leadPoint, speed * 1.08, dt);
      clampToPitch(player);
      continue;
    }
    player.sprinting = false;
    const anchor = formationAnchor(state, player);
    // Forwards push up when a teammate has the ball; everyone drops when defending.
    if (carrier && carrier.team === 'home' && player.role.startsWith('FW')) {
      anchor.x += (player.team === 'home' ? 1 : -1) * 70;
    }
    if (carrier && carrier.team === 'away') {
      anchor.x -= (player.team === 'home' ? 1 : -1) * 30;
    }
    moveToward(player, anchor, speed, dt);
    clampToPitch(player);
  }
}

// Opponents: press the carrier with the nearest two, hold shape otherwise;
// with the ball, dribble up, pass when pressed, shoot in range.
export function updateOpponentAI(state, dt) {
  const ball = state.ball;
  const carrier = ball.owner !== null ? state.players.find((p) => p.id === ball.owner) : null;
  const awayPlayers = state.players.filter((p) => p.team === 'away');
  // A loose, slow ball gets chased by the nearest away outfielder.
  const looseBall = ball.owner === null && Math.hypot(ball.vx, ball.vy) < 220;
  let awayChaserId = null;
  if (looseBall) {
    let bestDistance = Infinity;
    for (const p of awayPlayers) {
      if (p.role === 'GK') continue;
      const d = Math.hypot(p.x - ball.x, p.y - ball.y);
      if (d < bestDistance) {
        bestDistance = d;
        awayChaserId = p.id;
      }
    }
  }

  // The away carrier thinks: shoot in range, pass when pressed, else dribble up.
  if (carrier && carrier.team === 'away' && carrier.role !== 'GK') {
    const goalX = PITCH.x;
    const distanceToGoal = Math.hypot(carrier.x - goalX, carrier.y - PITCH_CENTER_Y);
    const pressers = state.players.filter(
      (p) => p.team === 'home' && Math.hypot(p.x - carrier.x, p.y - carrier.y) < 82,
    ).length;
    if (distanceToGoal < 340 && state.rng() < 0.5) {
      state.pendingShot = { player: carrier, power: 0.65 + state.rng() * 0.3, lob: state.rng() < 0.3 };
    } else if (pressers >= 2 && state.rng() < 0.35) {
      const open = mostOpenTeammate(state, carrier);
      if (open) {
        state.pendingPass = { player: carrier, receiver: open, power: 0.55 };
      }
    } else if (pressers >= 1 && state.rng() < 0.5) {
      // One presser right on top of the carrier: lay it off quickly to the
      // most open teammate instead of dribbling into the tackle.
      const nearestPresser = Math.min(
        ...state.players
          .filter((p) => p.team === 'home')
          .map((p) => Math.hypot(p.x - carrier.x, p.y - carrier.y)),
      );
      if (nearestPresser < 55) {
        const open = mostOpenTeammate(state, carrier);
        if (open) {
          state.pendingPass = { player: carrier, receiver: open, power: 0.5 };
        }
      }
    }
    // Dribble toward the goal, steering around the nearest defender.
    const nearestDefender = state.players
      .filter((p) => p.team === 'home' && p.role !== 'GK')
      .sort((a, b) => Math.hypot(a.x - carrier.x, a.y - carrier.y) - Math.hypot(b.x - carrier.x, b.y - carrier.y))[0];
    let targetX = goalX + 40;
    let targetY = PITCH_CENTER_Y + (carrier.y - PITCH_CENTER_Y) * 0.4;
    if (nearestDefender && Math.hypot(nearestDefender.x - carrier.x, nearestDefender.y - carrier.y) < 90) {
      targetY += carrier.y < PITCH_CENTER_Y ? 120 : -120;
    }
    const speed = 168 * 0.9 * staminaSpeedFactor(carrier);
    moveToward(carrier, { x: targetX, y: targetY }, speed, dt);
    clampToPitch(carrier);
  }

  for (const player of awayPlayers) {
    if (player.role === 'GK') {
      updateGoalkeeper(state, player, dt);
      distributeFromGoalkeeper(state, player, dt);
      continue;
    }
    if (carrier && carrier.id === player.id) continue; // carrier handled above
    const speed = 168 * 0.94 * staminaSpeedFactor(player);
    // Chase a loose, slow ball.
    if (looseBall && player.id === awayChaserId) {
      player.sprinting = true;
      moveToward(player, ball, speed * 1.08, dt);
      clampToPitch(player);
      continue;
    }
    // Press: the two nearest outfielders chase the carrier's path.
    if (carrier && carrier.team === 'home') {
      const ranked = awayPlayers
        .filter((p) => p.role !== 'GK')
        .sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y));
      const pressIndex = ranked.indexOf(player);
      if (pressIndex === 0 || pressIndex === 1) {
        const intercept = {
          x: ball.x + ball.vx * 0.25,
          y: ball.y + ball.vy * 0.25,
        };
        // Only sprint while still closing in: standing on the ball at full
        // sprint would drain stamina to zero without moving.
        player.sprinting = Math.hypot(player.x - intercept.x, player.y - intercept.y) > 30;
        moveToward(player, intercept, speed * 1.06, dt);
        clampToPitch(player);
        continue;
      }
    }
    // Run to the lead point for an incoming away pass.
    if (ball.intendedReceiver === player.id && ball.leadPoint) {
      player.sprinting = true;
      moveToward(player, ball.leadPoint, speed * 1.08, dt);
      clampToPitch(player);
      continue;
    }
    player.sprinting = false;
    const anchor = formationAnchor(state, player);
    // Away forwards push up when their team has the ball, stretching the defence.
    if (carrier && carrier.team === 'away' && player.role.startsWith('FW')) {
      anchor.x -= 70;
    }
    moveToward(player, anchor, speed, dt);
    clampToPitch(player);
  }

  // Execute the away carrier's queued pass / shot (world.js steps AI before this).
  if (state.pendingPass) {
    const { player, receiver, power } = state.pendingPass;
    if (state.ball.owner === player.id) {
      executeLeadPass(state, player, receiver, power);
    }
    state.pendingPass = null;
  }
  if (state.pendingShot) {
    const { player, power, lob } = state.pendingShot;
    if (state.ball.owner === player.id) {
      // Aim at the corner farthest from the keeper, like a human aiming —
      // shots at the middle get saved.
      const keeper = state.players.find((p) => p.team === 'home' && p.role === 'GK');
      const cornerY = keeper && keeper.y > PITCH_CENTER_Y ? 312 : 404;
      state.aim = { x: PITCH.x, y: cornerY };
      executeShot(state, player, power, lob);
    }
    state.pendingShot = null;
  }
}

// A keeper with the ball at his feet distributes it: hold briefly, then
// play out to the most open teammate, like a goal kick. Without this, a
// keeper who traps a loose ball would stand on it forever.
function distributeFromGoalkeeper(state, keeper, dt) {
  if (state.ball.owner !== keeper.id) {
    state.gkHoldTimer = 0;
    return;
  }
  state.gkHoldTimer += dt;
  if (state.gkHoldTimer > 0.8) {
    state.gkHoldTimer = 0;
    // A keeper under siege boots it long: pick the most open teammate with a
    // strong forward bias, so the ball leaves the defensive third instead of
    // recycling to a defender who loses it straight away.
    const open = mostOpenTeammate(state, keeper, 1.0);
    if (open) {
      // Play out immediately, not through the shared pending-pass slot:
      // the other team's carrier thinks later in the same frame and would
      // overwrite a queued keeper pass, leaving the keeper holding the ball.
      executeLeadPass(state, keeper, open, 0.75);
    }
  }
}

// The keeper: track the ball along the line, dive at shots.
export function updateGoalkeeper(state, keeper, dt) {
  const ball = state.ball;
  const ownGoalX = keeper.team === 'home' ? PITCH.x : PITCH.x + PITCH.width;
  const dive = goalkeeperDiveTarget(state, keeper);
  if (dive && Math.abs(ball.x - ownGoalX) < 420) {
    keeper.diving = true;
    moveToward(keeper, dive, GK_DIVE_SPEED, dt);
    keeper.x = Math.max(PITCH.x - 10, Math.min(PITCH.x + PITCH.width + 10, keeper.x));
    keeper.y = Math.max(PITCH.y + 10, Math.min(PITCH.y + PITCH.height - 10, keeper.y));
    return;
  }
  keeper.diving = false;
  // Stay a step off the line, sliding with the ball's height on the pitch.
  const targetX = ownGoalX + (keeper.team === 'home' ? 34 : -34);
  const targetY = PITCH_CENTER_Y + (ball.y - PITCH_CENTER_Y) * 0.42;
  moveToward(keeper, { x: targetX, y: targetY }, GK_SPEED, dt);
}

export { choosePassReceiver };
