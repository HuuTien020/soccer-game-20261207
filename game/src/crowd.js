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

// Draws both stands. `t` is the running clock (seconds); jump height scales
// with excitement, so a goal visibly lifts the crowd.
export function renderCrowd(ctx, crowd, t) {
  const excitement = crowd.excitement;
  for (const member of crowd.members) {
    const jump = Math.max(0, Math.sin(t * member.speed + member.phase)) * excitement * 7;
    const y = member.y - jump;
    // Body: a little dot of shirt colour with a darker head.
    ctx.fillStyle = member.shirt;
    ctx.beginPath();
    ctx.arc(member.x, y, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2b2118';
    ctx.beginPath();
    ctx.arc(member.x, y - 3.4, 2.1, 0, Math.PI * 2);
    ctx.fill();
    // Flag bearers wave their flags harder when the crowd is up.
    if (member.hasFlag) {
      const wave = Math.sin(t * 5 + member.flagPhase) * (2 + excitement * 5);
      ctx.strokeStyle = '#e8e2d4';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(member.x, y - 2);
      ctx.lineTo(member.x, y - 15);
      ctx.stroke();
      ctx.fillStyle = member.flagColor;
      ctx.beginPath();
      ctx.moveTo(member.x, y - 15);
      ctx.lineTo(member.x + 9, y - 12 + wave * 0.4);
      ctx.lineTo(member.x, y - 9);
      ctx.closePath();
      ctx.fill();
    }
  }
}

// A goal makes the whole stand jump at once for a beat.
export function crowdGoalBurst(crowd) {
  crowd.excitement = 1;
}
