// config.js — every constant of Harbour Cup 5s in one place.
// Canvas is 1280x720. The pitch sits between two crowd stands, HUD bar on top.

export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;

export const HUD_HEIGHT = 64;
export const STAND_TOP_HEIGHT = 44;
export const STAND_BOTTOM_HEIGHT = 44;

// Pitch rectangle (playable area).
export const PITCH = {
  x: 56,
  y: 108,
  width: 1168,
  height: 500,
};

export const PITCH_CENTER_X = PITCH.x + PITCH.width / 2; // 640
export const PITCH_CENTER_Y = PITCH.y + PITCH.height / 2; // 358

// Goals: mouths on the left (home defends) and right (away defends) edges.
export const GOAL_MOUTH_HEIGHT = 132;
export const GOAL_DEPTH = 30;
export const GOAL_BAR_HEIGHT = 36; // ball must be below this height (z) to count

export const PLAYER_RADIUS = 17;
export const BALL_RADIUS = 8;
export const TRAP_RADIUS = 30;
export const GK_DIVE_RANGE = 300;

// Match timing: 3 real minutes = 90 match minutes (1 real second = 30 match seconds).
export const HALF_REAL_SECONDS = 90;
export const MATCH_MINUTES_PER_REAL_SECOND = 0.5;
export const GOAL_CELEBRATION_SECONDS = 2.6;
export const HALFTIME_SECONDS = 5;

// Movement (px per second).
export const PLAYER_BASE_SPEED = 168;
export const PLAYER_SPRINT_SPEED = 248;
export const PLAYER_DRIBBLE_FACTOR = 0.92;
export const PLAYER_TIRED_FACTOR = 0.72;
export const AI_SPEED_FACTOR = 0.94;
export const GK_SPEED = 200;
export const GK_DIVE_SPEED = 290;

// Ball.
export const BALL_FRICTION = 1.55; // exponential decay rate while rolling
export const BALL_MIN_PASS_SPEED = 380;
export const BALL_MAX_PASS_SPEED = 640;
export const BALL_MIN_SHOT_SPEED = 560;
export const BALL_MAX_SHOT_SPEED = 860;
export const BALL_LOB_GRAVITY = 950;
export const BALL_TRAP_MAX_SPEED = 430;
export const BALL_WALL_DAMPING = 0.72;
export const BALL_GROUND_BOUNCE_DAMPING = 0.42;

// Stamina.
export const STAMINA_MAX = 100;
export const STAMINA_SPRINT_DRAIN_PER_SECOND = 16;
export const STAMINA_REGEN_PER_SECOND = 8;
export const STAMINA_TIRED_BELOW = 30;
export const STAMINA_TIRED_FUMBLE_CHANCE = 0.25;

// Pressing: opponents close to the carrier build pressure; too much pops the ball loose.
export const PRESSURE_RADIUS = 82;
export const PRESSURE_PER_PRESSER_PER_SECOND = 0.55;
export const PRESSURE_LOOSE_AT = 1.0;
export const TACKLE_RANGE = 34;
export const TACKLE_COOLDOWN_SECONDS = 0.9;
export const STEAL_BASE_CHANCE_PER_SECOND = 0.10;

// Teams: original names, cobalt blue vs turmeric yellow.
export const TEAMS = {
  home: {
    key: 'home',
    name: 'Cobalt Bay',
    short: 'COB',
    shirt: '#2456e0',
    shirtDark: '#173a9e',
    shorts: '#f2f5ff',
    socks: '#2456e0',
    number: '#ffffff',
    attackDirection: 1, // attacks the right goal
  },
  away: {
    key: 'away',
    name: 'Turmeric Town',
    short: 'TUR',
    shirt: '#e8a812',
    shirtDark: '#b97f06',
    shorts: '#3a2a08',
    socks: '#e8a812',
    number: '#2b1d02',
    attackDirection: -1, // attacks the left goal
  },
};

// Formation anchors, as fractions of the pitch (x: 0 = own goal, 1 = enemy goal;
// y: 0 = top, 1 = bottom). Mirrored per team by attack direction.
export const FORMATION = {
  GK: { x: 0.04, y: 0.5 },
  DF: { x: 0.26, y: 0.5 },
  MF: { x: 0.48, y: 0.38 },
  FW1: { x: 0.68, y: 0.26 },
  FW2: { x: 0.68, y: 0.74 },
};

export const ROLES = ['GK', 'DF', 'MF', 'FW1', 'FW2'];
export const SHIRT_NUMBERS = { GK: 1, DF: 4, MF: 8, FW1: 9, FW2: 11 };

export const SHOT_NAMES = ['1-cover.jpg', '2-fulltime.jpg', '3-lob.jpg', '4-goal.jpg'];
