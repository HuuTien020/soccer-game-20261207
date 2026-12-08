// pitch-renderer.js — every pixel of the match: stands, pitch, goals with nets,
// players with stamina bars and pressing rings, the ball with its trail, shadow
// and lob height, and the charge bar. Reads state only; never mutates it.

import {
  BALL_RADIUS,
  CANVAS_WIDTH,
  GOAL_DEPTH,
  PITCH,
  PITCH_CENTER_X,
  PITCH_CENTER_Y,
  PLAYER_RADIUS,
  TEAMS,
} from './config.js';
import { goalMouthBottom, goalMouthTop } from './ball-physics.js';
import { staminaBarState } from './stamina.js';
import { renderCrowd } from './crowd.js';

function drawPitchStripes(ctx) {
  // Mowed stripes across the pitch.
  const stripeWidth = PITCH.width / 12;
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#3aa53a' : '#329631';
    ctx.fillRect(PITCH.x + i * stripeWidth, PITCH.y, stripeWidth + 1, PITCH.height);
  }
}

function drawPitchMarkings(ctx) {
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = 3;
  // Boundary.
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
  // Halfway line + centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(PITCH_CENTER_X, PITCH.y);
  ctx.lineTo(PITCH_CENTER_X, PITCH.y + PITCH.height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH_CENTER_X, PITCH_CENTER_Y, 72, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(PITCH_CENTER_X, PITCH_CENTER_Y, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes + goal areas + spots, both ends.
  for (const side of [-1, 1]) {
    const boxX = side === -1 ? PITCH.x : PITCH.x + PITCH.width - 150;
    ctx.strokeRect(boxX, PITCH_CENTER_Y - 130, 150, 260);
    const areaX = side === -1 ? PITCH.x : PITCH.x + PITCH.width - 70;
    ctx.strokeRect(areaX, PITCH_CENTER_Y - 82, 70, 164);
    const spotX = side === -1 ? PITCH.x + 108 : PITCH.x + PITCH.width - 108;
    ctx.beginPath();
    ctx.arc(spotX, PITCH_CENTER_Y, 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    for (const cornerY of [PITCH.y, PITCH.y + PITCH.height]) {
      ctx.beginPath();
      ctx.arc(side === -1 ? PITCH.x : PITCH.x + PITCH.width, cornerY, 14, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawGoalNet(ctx, side, ripple, t) {
  const mouthTop = goalMouthTop();
  const mouthBottom = goalMouthBottom();
  const isLeft = side === 'left';
  const lineX = isLeft ? PITCH.x : PITCH.x + PITCH.width;
  const netOuterX = isLeft ? lineX - GOAL_DEPTH : lineX + GOAL_DEPTH;
  const rippleOffset = ripple * 5;

  // Net: a white mesh box behind the line, rippling when the ball hits it.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i <= 6; i++) {
    const y = mouthTop + ((mouthBottom - mouthTop) * i) / 6;
    const wave = Math.sin(y * 0.09 + t * 22) * rippleOffset;
    ctx.moveTo(lineX, y);
    ctx.lineTo(netOuterX + wave, y);
  }
  for (let i = 0; i <= 4; i++) {
    const x = isLeft ? lineX - (GOAL_DEPTH * i) / 4 : lineX + (GOAL_DEPTH * i) / 4;
    ctx.moveTo(x, mouthTop);
    ctx.lineTo(x, mouthBottom);
  }
  ctx.stroke();
  // Posts: thick white bars.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(lineX, mouthTop - 4);
  ctx.lineTo(lineX, mouthBottom + 4);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(lineX, mouthTop - 4);
  ctx.lineTo(netOuterX, mouthTop - 4);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(lineX, mouthBottom + 4);
  ctx.lineTo(netOuterX, mouthBottom + 4);
  ctx.stroke();
}

function drawPassTrail(ctx, ball) {
  if (ball.trail.length < 2) return;
  ctx.save();
  for (let i = 1; i < ball.trail.length; i++) {
    const alpha = i / ball.trail.length;
    ctx.strokeStyle = `rgba(255, 255, 255, ${(alpha * 0.55).toFixed(2)})`;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(ball.trail[i - 1].x, ball.trail[i - 1].y);
    ctx.lineTo(ball.trail[i].x, ball.trail[i].y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawLeadPointMarker(ctx, ball, t) {
  if (!ball.leadPoint) return;
  const pulse = 1 + Math.sin(t * 6) * 0.15;
  const size = 12 * pulse;
  ctx.save();
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(ball.leadPoint.x, ball.leadPoint.y - size);
  ctx.lineTo(ball.leadPoint.x + size, ball.leadPoint.y);
  ctx.lineTo(ball.leadPoint.x, ball.leadPoint.y + size);
  ctx.lineTo(ball.leadPoint.x - size, ball.leadPoint.y);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

function drawStaminaBar(ctx, player) {
  const bar = staminaBarState(player);
  const width = 38;
  const height = 6;
  const x = player.x - width / 2;
  const y = player.y - PLAYER_RADIUS - 14;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.fillRect(x - 1, y - 1, width + 2, height + 2);
  ctx.fillStyle = bar.color;
  ctx.fillRect(x, y, width * bar.fraction, height);
}

function drawPlayer(ctx, state, player, t) {
  const team = TEAMS[player.team];
  const isControlled = player.id === state.controlledId;
  const isPresser = state.pressers.includes(player.id);
  const isCelebrating = player.id === state.celebratingId && state.phase === 'goal';

  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.beginPath();
  ctx.arc(player.x + 2, player.y + 4, PLAYER_RADIUS * 0.95, 0, Math.PI * 2);
  ctx.fill();

  // Pressing ring: a red pulsing ring on every presser crowding the carrier.
  if (isPresser) {
    const pulse = 1 + Math.sin(t * 8) * 0.12;
    ctx.strokeStyle = 'rgba(255, 70, 50, 0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, (PLAYER_RADIUS + 8) * pulse, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Controlled-player ring + chevron.
  if (isControlled) {
    const pulse = 1 + Math.sin(t * 5) * 0.08;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, (PLAYER_RADIUS + 7) * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(player.x - 7, player.y - PLAYER_RADIUS - 24);
    ctx.lineTo(player.x + 7, player.y - PLAYER_RADIUS - 24);
    ctx.lineTo(player.x, player.y - PLAYER_RADIUS - 15);
    ctx.closePath();
    ctx.fill();
  }

  // Body: shirt circle, darker ring, number.
  const radius = isCelebrating ? PLAYER_RADIUS + 2 : PLAYER_RADIUS;
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(player.x, player.y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.shirtDark;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = team.number;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), player.x, player.y + 1);

  // Facing tick.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(player.x + Math.cos(player.facing) * (radius - 2), player.y + Math.sin(player.facing) * (radius - 2));
  ctx.lineTo(player.x + Math.cos(player.facing) * (radius + 6), player.y + Math.sin(player.facing) * (radius + 6));
  ctx.stroke();

  // Celebration star above the scorer.
  if (isCelebrating) {
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('★', player.x, player.y - PLAYER_RADIUS - 34);
  }

  drawStaminaBar(ctx, player);
}

function drawBall(ctx, ball, t) {
  // The ball is drawn ~30% bigger than its physics radius and grows with
  // its height, so it reads clearly at contact-sheet size and a lobbed ball
  // reads clearly bigger than a ground ball. Physics is untouched — only
  // the drawn size and outline change.
  const drawnRadius = BALL_RADIUS * 1.3 * (1 + ball.z / 120);

  // Shadow on the ground: a dark, bold ellipse that stays obvious while the
  // ball is up, so the height reads even in a still image.
  const shadowScale = Math.max(0.6, 1 - ball.z / 300);
  ctx.fillStyle = `rgba(0, 0, 0, ${(0.5 * shadowScale).toFixed(2)})`;
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y, drawnRadius * 1.3, drawnRadius * 0.7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Motion blur: fading ghost circles along the ball's recorded trail, so a
  // fast ball reads as moving even in a frozen frame.
  if (ball.trail.length >= 2) {
    for (let i = 0; i < ball.trail.length; i++) {
      const point = ball.trail[i];
      const alpha = (i / ball.trail.length) * 0.22;
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(point.x, point.y - point.z, drawnRadius * 0.75, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // The ball itself, lifted by its height (z). Bold black outline so it
  // stays unmistakable against the pitch at contact-sheet size.
  const ballY = ball.y - ball.z;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, ballY, drawnRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 3;
  ctx.stroke();
  // Pentagon dot, spinning with travel so height and spin read at a glance.
  const spin = (t * 3 + ball.x * 0.02) % (Math.PI * 2);
  ctx.fillStyle = '#1c1c1c';
  ctx.beginPath();
  ctx.arc(ball.x + Math.cos(spin) * drawnRadius * 0.44, ballY + Math.sin(spin) * drawnRadius * 0.44, drawnRadius * 0.33, 0, Math.PI * 2);
  ctx.fill();

  // Height tag on a lobbed ball so the height reads even in a still image.
  if (ball.z > 26) {
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('▲', ball.x, ballY - drawnRadius - 10);
  }
}

function drawChargeBar(ctx, state, input) {
  const charging = input.chargingPass || input.chargingShoot;
  if (!charging) return;
  const player = state.players.find((p) => p.id === state.controlledId);
  if (!player) return;
  const power = input.chargingPass ? input.passCharge : input.shootCharge;
  const label = input.chargingPass ? 'PASS' : 'SHOT';
  const width = 64;
  const height = 9;
  const x = player.x - width / 2;
  const y = player.y + PLAYER_RADIUS + 12;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
  ctx.fillRect(x - 2, y - 2, width + 4, height + 4);
  ctx.fillStyle = input.chargingPass ? '#ffd94d' : '#ff8a3c';
  ctx.fillRect(x, y, width * Math.min(1, power), height);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, player.x, y - 8);
}

function drawAimLine(ctx, state, input) {
  const player = state.players.find((p) => p.id === state.controlledId);
  if (!player || state.phase !== 'play') return;
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(player.x, player.y);
  ctx.lineTo(input.mouse.x, input.mouse.y);
  ctx.stroke();
  ctx.setLineDash([]);
  // Crosshair at the mouse.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.beginPath();
  ctx.arc(input.mouse.x, input.mouse.y, 9, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(input.mouse.x - 13, input.mouse.y);
  ctx.lineTo(input.mouse.x + 13, input.mouse.y);
  ctx.moveTo(input.mouse.x, input.mouse.y - 13);
  ctx.lineTo(input.mouse.x, input.mouse.y + 13);
  ctx.stroke();
  ctx.restore();
}

// Renders one frame. `t` is the running clock in seconds (drives pulses).
export function renderGame(ctx, state, input, crowd, t) {
  ctx.save();
  // Screen shake on goals: a small offset that decays with state.shake.
  if (state.shake > 0) {
    const magnitude = state.shake * 6;
    ctx.translate(Math.sin(t * 61) * magnitude, Math.cos(t * 53) * magnitude);
  }

  // Stands background.
  ctx.fillStyle = '#232c47';
  ctx.fillRect(0, 64, CANVAS_WIDTH, 44);
  ctx.fillRect(0, PITCH.y + PITCH.height, CANVAS_WIDTH, 44);
  // Apron around the pitch.
  ctx.fillStyle = '#2c7a2e';
  ctx.fillRect(0, 108, CANVAS_WIDTH, 500);

  renderCrowd(ctx, crowd, t);
  drawPitchStripes(ctx);
  drawPitchMarkings(ctx);
  // A goal flashes a gold border around the pitch, so the goal moment reads
  // as a celebration at a glance instead of looking like any other frame.
  if (state.phase === 'goal') {
    ctx.save();
    ctx.strokeStyle = '#ffd94d';
    ctx.globalAlpha = 0.5 + 0.4 * Math.abs(Math.sin(t * 8));
    ctx.lineWidth = 6;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    ctx.restore();
  }
  drawGoalNet(ctx, 'left', state.netRipple.left, t);
  drawGoalNet(ctx, 'right', state.netRipple.right, t);
  drawPassTrail(ctx, state.ball);
  drawLeadPointMarker(ctx, state.ball, t);

  // Players, sorted so lower ones draw over higher ones.
  const sorted = [...state.players].sort((a, b) => a.y - b.y);
  for (const player of sorted) drawPlayer(ctx, state, player, t);

  drawBall(ctx, state.ball, t);
  drawAimLine(ctx, state, input);
  drawChargeBar(ctx, state, input);

  ctx.restore();
}
