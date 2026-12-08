// shots.js — the four frozen screenshot states, reached as ?shot=1..4.
// Each one is a real render of the game's own code at a fixed, deterministic
// state: the clock is frozen and window.__shotReady is set once drawn.
// 1 = cover (full match view), 2 = full time (the match has ended),
// 3 = lobbed shot, 4 = goal moment with the crowd celebrating.

function realClockFor(minute, second, half) {
  const totalMatchSeconds = minute * 60 + second;
  if (half === 1) return totalMatchSeconds / 30;
  return (totalMatchSeconds - 45 * 60) / 30;
}

function playerByRole(state, team, role) {
  return state.players.find((p) => p.team === team && p.role === role);
}

function placePlayers(state, positions) {
  for (const [team, roles] of Object.entries(positions)) {
    for (const [role, pos] of Object.entries(roles)) {
      const player = playerByRole(state, team, role);
      player.x = pos[0];
      player.y = pos[1];
      player.vx = 0;
      player.vy = 0;
      player.facing = team === 'home' ? 0 : Math.PI;
    }
  }
}

function setBallFlight(state, from, to, speed, trailPoints) {
  const ball = state.ball;
  ball.owner = null;
  ball.x = from[0];
  ball.y = from[1];
  ball.z = 0;
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const distance = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / distance) * speed;
  ball.vy = (dy / distance) * speed;
  ball.vz = 0;
  ball.curve = 0;
  ball.trail = trailPoints.map(([x, y]) => ({ x, y, z: 0 }));
}

// 1 — cover: a lead pass in flight, both teams in shape, scoreboard + clock
// readable, stamina bars and a pressing ring visible.
function applyCoverShot(state) {
  state.half = 1;
  state.clock = realClockFor(34, 12, 1);
  state.score = { home: 1, away: 0 };
  state.crowdExcite = 0.3;
  placePlayers(state, {
    home: {
      GK: [120, 358],
      DF: [330, 400],
      MF: [590, 330],
      FW1: [870, 245],
      FW2: [880, 470],
    },
    away: {
      GK: [1140, 358],
      DF: [900, 430],
      MF: [648, 366],
      FW1: [420, 250],
      FW2: [430, 480],
    },
  });
  // The away midfielder is pressing the passer: his ring shows.
  state.pressers = [playerByRole(state, 'away', 'MF').id];
  state.pressure = 0.55;
  // The home defender just sprinted back: his stamina bar reads yellow.
  playerByRole(state, 'home', 'DF').stamina = 42;
  playerByRole(state, 'home', 'FW2').stamina = 68;
  const receiver = playerByRole(state, 'home', 'FW1');
  state.ball.leadPoint = { x: 870, y: 245 };
  state.ball.intendedReceiver = receiver.id;
  setBallFlight(state, [700, 302], [870, 245], 520, [
    [600, 328],
    [630, 320],
    [660, 312],
    [700, 302],
  ]);
  state.ball.lastTouch = 'home';
}

// 2 — full time: the match has ended. Final score 2-0, Cobalt Bay take the
// Harbour Cup, and the PLAY AGAIN button is on screen. Consistent with the
// goal shot (2-0 at 78:20): no more goals after that one.
function applyFullTimeShot(state) {
  state.half = 2;
  state.clock = realClockFor(90, 0, 2);
  state.score = { home: 2, away: 0 };
  state.phase = 'fulltime';
  state.phaseTimer = 0;
  state.result = { home: 2, away: 0, winner: 'home' };
  state.crowdExcite = 0.9;
  state.message = null;
  state.pressers = [];
  state.celebratingId = null;
  state.shake = 0;
  placePlayers(state, {
    home: {
      GK: [120, 358],
      DF: [340, 380],
      MF: [640, 300],
      FW1: [1080, 330],
      FW2: [900, 470],
    },
    away: {
      GK: [1140, 358],
      DF: [1020, 420],
      MF: [700, 360],
      FW1: [450, 260],
      FW2: [470, 480],
    },
  });
  const ball = state.ball;
  ball.owner = null;
  ball.x = 640;
  ball.y = 358;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.curve = 0;
  ball.isShot = false;
  ball.lastTouch = 'home';
  ball.leadPoint = null;
  ball.intendedReceiver = null;
  ball.trail = [];
}

// 3 — a lobbed shot: ball high with its own shadow, keeper diving at the line.
function applyLobShot(state) {
  state.half = 2;
  state.clock = realClockFor(71, 5, 2);
  state.score = { home: 1, away: 0 };
  state.crowdExcite = 0.6;
  placePlayers(state, {
    home: {
      GK: [120, 358],
      DF: [340, 380],
      MF: [620, 300],
      FW1: [950, 330],
      FW2: [900, 470],
    },
    away: {
      GK: [1150, 322],
      DF: [1020, 420],
      MF: [700, 360],
      FW1: [450, 260],
      FW2: [470, 480],
    },
  });
  const keeper = playerByRole(state, 'away', 'GK');
  keeper.diving = true;
  keeper.facing = Math.PI;
  state.pressers = [];
  const ball = state.ball;
  ball.owner = null;
  ball.x = 1080;
  ball.y = 330;
  ball.z = 72;
  ball.vx = 300;
  ball.vy = -18;
  ball.vz = 0;
  ball.curve = 0;
  ball.isShot = true;
  ball.lastTouch = 'home';
  ball.trail = [
    { x: 960, y: 330, z: 10 },
    { x: 1000, y: 330, z: 38 },
    { x: 1040, y: 330, z: 60 },
    { x: 1080, y: 330, z: 72 },
  ];
}

// 4 — goal moment: net rippling, crowd erupting, scorer celebrating, GOAL! banner.
function applyGoalShot(state) {
  state.half = 2;
  state.clock = realClockFor(78, 20, 2);
  state.score = { home: 2, away: 0 };
  state.phase = 'goal';
  state.phaseTimer = 1.2;
  state.goalScorer = 'home';
  state.crowdExcite = 1;
  state.shake = 0.5;
  state.netRipple.right = 1;
  state.message = { text: 'GOAL!', sub: 'Cobalt Bay score — 2 : 0', until: 2.6 };
  placePlayers(state, {
    home: {
      GK: [120, 358],
      DF: [340, 380],
      MF: [640, 300],
      FW1: [1150, 335],
      FW2: [900, 470],
    },
    away: {
      GK: [1120, 385],
      DF: [1020, 420],
      MF: [700, 360],
      FW1: [450, 260],
      FW2: [470, 480],
    },
  });
  const scorer = playerByRole(state, 'home', 'FW1');
  scorer.facing = -Math.PI / 2;
  state.celebratingId = scorer.id;
  state.pressers = [];
  const ball = state.ball;
  ball.owner = null;
  ball.x = 1236;
  ball.y = 345;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.curve = 0;
  ball.isShot = false;
  ball.lastTouch = 'home';
  ball.trail = [
    { x: 1080, y: 335, z: 0 },
    { x: 1140, y: 338, z: 0 },
    { x: 1200, y: 342, z: 0 },
    { x: 1236, y: 345, z: 0 },
  ];
}

export const SHOT_APPLIERS = {
  1: applyCoverShot,
  2: applyFullTimeShot,
  3: applyLobShot,
  4: applyGoalShot,
};

// Freezes the match at a scripted state for the screenshot at ?shot=N.
export function applyShotState(state, shotNumber) {
  const apply = SHOT_APPLIERS[shotNumber];
  if (!apply) return false;
  state.shotMode = shotNumber;
  state.frozen = true;
  apply(state);
  return true;
}
