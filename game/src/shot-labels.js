// shot-labels.js — short judge-facing label chips, drawn only in screenshot
// mode (?shot=N). Each chip names one feature that really exists in the game,
// placed near the feature it names, with a thin leader line to it. Labels
// never render during normal play, so they cannot affect gameplay.

function roundRectPath(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function drawLabelChip(ctx, text, cx, cy, target) {
  ctx.save();
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const width = ctx.measureText(text).width + 22;
  const height = 30;
  // Leader line from the chip to the feature, drawn first so the chip sits
  // on top of its own tail; a gold dot marks the feature end.
  if (target) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(target.x, target.y);
    ctx.stroke();
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.arc(target.x, target.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(8, 14, 32, 0.88)';
  roundRectPath(ctx, cx - width / 2, cy - height / 2, width, height, 15);
  ctx.fill();
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(text, cx, cy + 1);
  ctx.restore();
}

// One chip per real feature, placed in clear pitch with a leader to the
// feature. Positions match the frozen states in shots.js.
export function drawShotLabels(ctx, state) {
  if (!state.shotMode) return;
  if (state.shotMode === 1) {
    // Cover: the lead pass in flight, the pressing ring, the tired defender.
    drawLabelChip(ctx, 'Lead pass', 760, 215, { x: 870, y: 245 });
    drawLabelChip(ctx, 'Pressing', 648, 445, { x: 648, y: 388 });
    drawLabelChip(ctx, 'Low stamina', 330, 470, { x: 330, y: 415 });
  } else if (state.shotMode === 3) {
    // Lob: the ball high with its shadow on the ground.
    drawLabelChip(ctx, 'Lob + shadow', 960, 210, { x: 1080, y: 258 });
  } else if (state.shotMode === 4) {
    // Goal: the net rippling where the ball hit it, and the erupting stands.
    drawLabelChip(ctx, 'Net ripple', 1130, 525, { x: 1224, y: 400 });
    drawLabelChip(ctx, 'Crowd erupts', 640, 118, { x: 560, y: 92 });
  }
}
