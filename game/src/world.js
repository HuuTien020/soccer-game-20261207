// world.js — the match itself: pure logic, no DOM, no canvas.
// createMatch builds the state; stepMatch advances it one frame and returns events
// (sounds / banners for the main loop). Headless tests play whole matches through it.

import {
  FORMATION,
  GOAL_CELEBRATION_SECONDS,
  HALFTIME_SECONDS,
  PITCH,
  PITCH_CENTER_X,
  PITCH_CENTER_Y,
  ROLES,
  SHIRT_NUMBERS,
  TEAMS,
} from './config.js';
import { createSeededRandom } from './random.js';
import { tickMatchClock } from './match-clock.js';
import { drainStaminaOnSprint, regenerateStamina } from './stamina.js';
import { clearBallTrail, pushBallTrail, stepBallPhysics } from './ball-physics.js';
import {
  applyPressingPressure,
  popBallLoose,
  stealChanceThisFrame,
  transferBallOwnership,
} from './pressing.js';
import { tryTrapBall } from './passing.js';
import { goalkeeperSavesShot } from './shooting.js';
import { updateOpponentAI, updateTeammateAI } from './team-ai.js';
import { controlledPlayer, updateControlledPlayer } from './player-controller.js';

let nextPlayerId = 0;

function createPlayer(team, role) {
  const id = nextPlayerId;
  nextPlayerId += 1;
  return {
    id,
    team,
    role,
    number: SHIRT_NUMBERS[role],
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    facing: team === 'home' ? 0 : Math.PI,
    stamina: 100,
    sprinting: false,
    tackleCooldown: 0,
    diving: false,
  };
}

function formationPosition(team, role) {
  const base = FORMATION[role];
  const dir = team === 'home' ? 1 : -1;
  return {
    x: PITCH_CENTER_X + dir * (base.x - 0.5) * PITCH.width * 0.92,
    y: PITCH.y + base.y * PITCH.height,
  };
}

export function createMatch(seed = 7) {
  nextPlayerId = 0;
  const rng = createSeededRandom(seed);
  const state = {
    seed,
    rng,
    phase: 'play',
    half: 1,
    clock: 0,
    phaseTimer: 0,
    score: { home: 0, away: 0 },
    players: [],
    ball: {
      x: PITCH_CENTER_X,
      y: PITCH_CENTER_Y,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      curve: 0,
      owner: null,
      lastTouch: 'home',
      intendedReceiver: null,
      leadPoint: null,
      isShot: false,
      trail: [],
    },
    controlledId: 0,
    aim: { x: PITCH_CENTER_X + 200, y: PITCH_CENTER_Y },
    pressure: 0,
    pressers: [],
    netRipple: { left: 0, right: 0 },
    shake: 0,
    crowdExcite: 0.25,
    message: null,
    celebratingId: null,
    stats: { passes: { home: 0, away: 0 }, shots: { home: 0, away: 0 } },
    pendingPass: null,
    pendingShot: null,
    gkHoldTimer: 0,
    teammateHoldTimer: 0,
    shotMode: 0,
    frozen: false,
    autoplay: false,
    result: null,
  };
  for (const team of ['home', 'away']) {
    for (const role of ROLES) {
      const player = createPlayer(team, role);
      const pos = formationPosition(team, role);
      player.x = pos.x;
      player.y = pos.y;
      state.players.push(player);
    }
  }
  state.controlledId = state.players.find((p) => p.team === 'home' && p.role === 'MF').id;
  resetForKickoff(state, 'home');
  return state;
}

// Players back to formation, ball at the centre with the kicking team's midfielder.
export function resetForKickoff(state, kickingTeam) {
  for (const player of state.players) {
    const pos = formationPosition(player.team, player.role);
    player.x = pos.x + (state.rng() - 0.5) * 10;
    player.y = pos.y + (state.rng() - 0.5) * 10;
    player.vx = 0;
    player.vy = 0;
    player.sprinting = false;
    player.tackleCooldown = 0;
    player.diving = false;
    player.facing = player.team === 'home' ? 0 : Math.PI;
  }
  const kicker = state.players.find((p) => p.team === kickingTeam && p.role === 'MF');
  const ball = state.ball;
  ball.x = PITCH_CENTER_X;
  ball.y = PITCH_CENTER_Y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.curve = 0;
  ball.owner = kicker.id;
  ball.lastTouch = kickingTeam;
  ball.intendedReceiver = null;
  ball.leadPoint = null;
  ball.isShot = false;
  ball.diveError = 0;
  state.pressure = 0;
  state.gkHoldTimer = 0;
  state.teammateHoldTimer = 0;
  clearBallTrail(ball);
  state.pressers = [];
  state.celebratingId = null;
  state.message = null;
}

// The net ripples where the ball hit it; the crowd erupts; the board updates.
export function rippleGoalNet(state, scoringTeam) {
  const side = scoringTeam === 'home' ? 'right' : 'left';
  state.netRipple[side] = 1;
}

function onGoal(state, scoringTeam) {
  state.score[scoringTeam] += 1;
  state.phase = 'goal';
  state.phaseTimer = 0;
  state.goalScorer = scoringTeam;
  rippleGoalNet(state, scoringTeam);
  state.shake = 1;
  state.crowdExcite = 1;
  const scorer = state.players
    .filter((p) => p.team === scoringTeam)
    .sort((a, b) => Math.hypot(a.x - state.ball.x, a.y - state.ball.y) - Math.hypot(b.x - state.ball.x, b.y - state.ball.y))[0];
  state.celebratingId = scorer ? scorer.id : null;
  state.message = {
    text: 'GOAL!',
    sub: `${TEAMS[scoringTeam].name} score — ${state.score.home} : ${state.score.away}`,
    until: GOAL_CELEBRATION_SECONDS,
  };
  state.ball.isShot = false;
}

// Headless autoplay: drives the human's player with the same inputs a person
// would give, so tests can play a whole match without a browser.
function driveAutoplayInput(state, input) {
  const me = controlledPlayer(state);
  if (!me) return;
  const ball = state.ball;
  const goalX = PITCH.x + PITCH.width;
  const dirToGoal = Math.atan2(PITCH_CENTER_Y - me.y, goalX - me.x);
  const distToGoal = Math.hypot(goalX - me.x, PITCH_CENTER_Y - me.y);
  const hasBall = ball.owner === me.id;

  // Aim at the enemy goal by default; at the most open teammate when passing.
  // Shots go at the corner farthest from the keeper, like a human aiming.
  const keeper = state.players.find((p) => p.team === 'away' && p.role === 'GK');
  const cornerY = keeper && keeper.y > PITCH_CENTER_Y ? 312 : 404;
  input.mouse.x = goalX;
  input.mouse.y = cornerY;

  if (hasBall) {
    const pressers = state.players.filter(
      (p) => p.team === 'away' && Math.hypot(p.x - me.x, p.y - me.y) < 82,
    ).length;
    if (distToGoal < 280) {
      input.actions.push({ type: 'shoot', holdSeconds: 0.7, lob: state.rng() < 0.3 });
    } else if (pressers >= 2) {
      const open = state.players
        .filter((p) => p.team === 'home' && p.id !== me.id && p.role !== 'GK')
        .sort(
          (a, b) =>
            Math.min(...state.players.filter((q) => q.team === 'away').map((q) => Math.hypot(q.x - b.x, q.y - b.y))) -
            Math.min(...state.players.filter((q) => q.team === 'away').map((q) => Math.hypot(q.x - a.x, q.y - a.y))),
        )[0];
      if (open) {
        input.mouse.x = open.x;
        input.mouse.y = open.y;
        input.actions.push({ type: 'pass', holdSeconds: 0.5 });
      }
    }
    // Dribble toward goal.
    input.keys.right = Math.cos(dirToGoal) > 0.3;
    input.keys.left = Math.cos(dirToGoal) < -0.3;
    input.keys.down = Math.sin(dirToGoal) > 0.3;
    input.keys.up = Math.sin(dirToGoal) < -0.3;
    input.keys.sprint = me.stamina > 55 && distToGoal > 320;
  } else {
    // Chase the ball; tackle when close to the carrier.
    const dirToBall = Math.atan2(ball.y - me.y, ball.x - me.x);
    input.keys.right = Math.cos(dirToBall) > 0.3;
    input.keys.left = Math.cos(dirToBall) < -0.3;
    input.keys.down = Math.sin(dirToBall) > 0.3;
    input.keys.up = Math.sin(dirToBall) < -0.3;
    input.keys.sprint = me.stamina > 55 && Math.hypot(ball.x - me.x, ball.y - me.y) > 200;
    if (ball.owner !== null && Math.hypot(ball.x - me.x, ball.y - me.y) < 40) {
      input.actions.push({ type: 'tackle' });
    }
    // Switch to the teammate nearest the ball every so often.
    if (state.rng() < 0.01) input.actions.push({ type: 'switch' });
  }
}

// One frame. Returns events for the main loop (sounds, banners).
export function stepMatch(state, input, dt) {
  const events = [];
  if (state.frozen) return events;
  dt = Math.min(dt, 0.05);

  if (state.phase === 'goal') {
    state.phaseTimer += dt;
    state.shake = Math.max(0, state.shake - dt * 1.6);
    state.netRipple.left = Math.max(0, state.netRipple.left - dt * 0.7);
    state.netRipple.right = Math.max(0, state.netRipple.right - dt * 0.7);
    if (state.phaseTimer >= GOAL_CELEBRATION_SECONDS) {
      const conceding = state.goalScorer === 'home' ? 'away' : 'home';
      resetForKickoff(state, conceding);
      state.phase = 'play';
      events.push('kickoff');
    }
    return events;
  }

  if (state.phase === 'halftime') {
    state.phaseTimer += dt;
    if (state.phaseTimer >= HALFTIME_SECONDS) {
      resetForKickoff(state, 'home');
      state.phase = 'play';
      events.push('kickoff');
    }
    return events;
  }

  if (state.phase === 'fulltime') {
    state.crowdExcite = state.result && state.result.winner !== 'draw' ? 0.9 : 0.5;
    return events;
  }

  // Clock: half-time / full-time.
  const clockEvent = tickMatchClock(state, dt);
  if (clockEvent === 'halftime') {
    events.push('whistle-half');
    state.message = { text: 'HALF TIME', sub: `${state.score.home} : ${state.score.away}`, until: HALFTIME_SECONDS };
    return events;
  }
  if (clockEvent === 'fulltime') {
    events.push('whistle-full');
    state.crowdExcite = state.result.winner === 'draw' ? 0.5 : 0.9;
    return events;
  }

  if (state.autoplay) driveAutoplayInput(state, input);

  updateControlledPlayer(state, input, dt);
  updateTeammateAI(state, dt);
  updateOpponentAI(state, dt);

  // Stamina for everyone but the controlled player (handled in the controller).
  for (const player of state.players) {
    if (player.id === state.controlledId) continue;
    if (player.sprinting) drainStaminaOnSprint(player, dt);
    else regenerateStamina(player, dt);
  }

  const ball = state.ball;

  // The keeper gets a body on a shot before it crosses the line.
  if (ball.isShot && ball.owner === null) {
    const defendingTeam = ball.lastTouch === 'home' ? 'away' : 'home';
    const keeper = state.players.find((p) => p.team === defendingTeam && p.role === 'GK');
    if (keeper && goalkeeperSavesShot(state, keeper)) {
      // A save clears the ball: back out toward the wings, with height,
      // instead of dropping it at the goalmouth for a rebound.
      ball.vx = -ball.vx * 0.6;
      ball.vy = (state.rng() - 0.5) * 500;
      ball.vz = 180;
      ball.isShot = false;
      events.push('save');
    }
  }

  if (ball.owner !== null) {
    // The ball rides at the carrier's feet.
    const carrier = state.players.find((p) => p.id === ball.owner);
    if (carrier) {
      ball.x = carrier.x + Math.cos(carrier.facing) * 20;
      ball.y = carrier.y + Math.sin(carrier.facing) * 20;
      ball.z = 0;
      // Pressing builds until the ball pops loose; a close presser may steal it.
      if (applyPressingPressure(state, carrier, dt)) {
        const nearest = state.players
          .filter((p) => p.team !== carrier.team)
          .sort((a, b) => Math.hypot(a.x - carrier.x, a.y - carrier.y) - Math.hypot(b.x - carrier.x, b.y - carrier.y))[0];
        popBallLoose(state, carrier, nearest);
        events.push('pressed-loose');
      } else if (state.rng() < stealChanceThisFrame(state, carrier, dt)) {
        const thief = state.players
          .filter((p) => p.team !== carrier.team && Math.hypot(p.x - carrier.x, p.y - carrier.y) <= 30)
          .sort((a, b) => Math.hypot(a.x - carrier.x, a.y - carrier.y) - Math.hypot(b.x - carrier.x, b.y - carrier.y))[0];
        if (thief) {
          transferBallOwnership(state, thief);
          events.push('steal');
        }
      }
    }
  } else {
    // Loose ball: physics, goals, and traps.
    const goal = stepBallPhysics(ball, dt);
    if (goal === 'goal-home') {
      onGoal(state, 'home');
      events.push('goal-home');
      return events;
    }
    if (goal === 'goal-away') {
      onGoal(state, 'away');
      events.push('goal-away');
      return events;
    }
    if (Math.hypot(ball.vx, ball.vy) > 40) pushBallTrail(ball);
    for (const player of state.players) {
      const result = tryTrapBall(state, player);
      if (result === 'trapped') {
        events.push('trap');
        break;
      }
      if (result === 'fumbled') {
        events.push('fumble');
        break;
      }
    }
  }

  // Decay the juice.
  state.netRipple.left = Math.max(0, state.netRipple.left - dt * 0.7);
  state.netRipple.right = Math.max(0, state.netRipple.right - dt * 0.7);
  state.shake = Math.max(0, state.shake - dt * 1.6);
  const exciteTarget = 0.25;
  state.crowdExcite += (exciteTarget - state.crowdExcite) * Math.min(1, dt * 0.5);

  input.actions.length = 0;
  return events;
}
