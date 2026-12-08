// crowd.js — the stands: rows of tiny supporters who bounce with excitement,
// wave flags, and erupt when a goal goes in. Positions are seeded, so the
// frozen shot states render the same crowd every time.

import { CANVAS_WIDTH, PITCH } from './config.js';
import { createSeededRandom } from './random.js';

const FLAG_COLORS = ['#ff5a4e', '#ffc93c', '#37d67a', '#4ea8ff', '#ff8fd1', '#ffffff'];
const SHIRT_COLORS = ['#e8e8e8', '#ffd166', '#7fb3ff', '#ff9d76', '#9be37e', '#d1a6ff'];

// Builds the crowd once per match: two stands, top and bottom, ~340 people.
export function createCrowd(seed = 7) {
  const rng = createSeededRandom(seed * 13 + 5);
  const members = [];
  const rows = 3;
  for (const stand of ['top', 'bottom']) {
    const standTop = stand === 'top' ? 66 : PITCH.y + PITCH.height + 2;
    for (let row = 0; row < rows; row++) {
      const count = 58 - row * 4;
      for (let i = 0; i < count; i++) {
        const x = 30 + (i + 0.5) * ((CANVAS_WIDTH - 60) / count) + (rng() - 0.5) * 6;
        const y = standTop + 8 + row * 12 + (rng() - 0.5) * 3;
        members.push({
          x,
          y,
          phase: rng() * Math.PI * 2,
          speed: 6 + rng() * 5,
          shirt: SHIRT_COLORS[Math.floor(rng() * SHIRT_COLORS.length)],
          hasFlag: rng() < 0.14,
          flagColor: FLAG_COLORS[Math.floor(rng() * FLAG_COLORS.length)],
          flagPhase: rng() * Math.PI * 2,
        });
      }
    }
  }
  return { members, excitement: 0.25 };
}

// Excitement 0..1: 0.25 is the normal murmur, 1.0 is a goal eruption.
export function updateCrowdExcitement(crowd, target, dt) {
  crowd.excitement += (target - crowd.excitement) * Math.min(1, dt * 1.4);
}

// Deterministic 0..1 hash, so confetti lands the same way every render.
function hash01(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

// Draws both stands. `t` is the running clock (seconds); jump height scales
// with excitement, so a goal visibly lifts the crowd.
export function renderCrowd(ctx, crowd, t) {
  const excitement = crowd.excitement;
  for (const member of crowd.members) {
    // A goal lifts the whole stand: up to ~16px jumps at full excitement,
    // so the erupting stand reads clearly taller than a murmuring one.
    const jump = Math.max(0, Math.sin(t * member.speed + member.phase)) * (1.5 + excitement * 14.5);
    const y = member.y - jump;
    // Bodies swell a little with excitement, so an erupting stand reads
    // denser and brighter than a murmuring one.
    const bodyScale = 1 + excitement * 0.25;
    // Body: a little dot of shirt colour with a darker head.
    ctx.fillStyle = member.shirt;
    ctx.beginPath();
    ctx.arc(member.x, y, 3.4 * bodyScale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2b2118';
    ctx.beginPath();
    ctx.arc(member.x, y - 3.4 * bodyScale, 2.1 * bodyScale, 0, Math.PI * 2);
    ctx.fill();
    // Flag bearers wave their flags harder — and bigger — when the crowd is
    // up; at a goal, extra supporters join in, so the stand visibly fills
    // with flags. (member.phase is seeded, so who waves is deterministic.)
    const showFlag = member.hasFlag || (excitement > 0.7 && (member.phase % 1.7) < 0.2);
    if (showFlag) {
      const flagScale = 1 + excitement;
      const wave = Math.sin(t * 5 + member.flagPhase) * (2 + excitement * 5);
      ctx.strokeStyle = '#e8e2d4';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(member.x, y - 2);
      ctx.lineTo(member.x, y - 15 * flagScale);
      ctx.stroke();
      ctx.fillStyle = member.flagColor;
      ctx.beginPath();
      ctx.moveTo(member.x, y - 15 * flagScale);
      ctx.lineTo(member.x + 9 * flagScale, y - 12 * flagScale + wave * 0.4);
      ctx.lineTo(member.x, y - 9 * flagScale);
      ctx.closePath();
      ctx.fill();
    }
  }
  // A goal erupts confetti over the stands and the pitch: ~64 pieces falling
  // with the clock, deterministic so the frozen goal shot renders the same
  // confetti every time.
  if (excitement > 0.7) {
    for (let i = 0; i < 64; i++) {
      const x = 40 + hash01(i) * (CANVAS_WIDTH - 80);
      const y = 60 + ((hash01(i + 1000) * 480 + t * 55) % 520);
      ctx.fillStyle = FLAG_COLORS[i % FLAG_COLORS.length];
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(hash01(i + 2000) * Math.PI + t * (hash01(i + 3000) > 0.5 ? 1 : -1));
      ctx.fillRect(-3, -2, 6, 4);
      ctx.restore();
    }
  }
}

// A goal makes the whole stand jump at once for a beat.
export function crowdGoalBurst(crowd) {
  crowd.excitement = 1;
}
