// main.js — boots Harbour Cup 5s: the loop, the shot mode, the sounds.
// Live play runs on requestAnimationFrame; ?shot=N renders one frozen frame
// and sets window.__shotReady so the capture page can take the screenshot.

import { CANVAS_HEIGHT, CANVAS_WIDTH } from './config.js';
import { createMatch, stepMatch } from './world.js';
import { createCrowd, updateCrowdExcitement } from './crowd.js';
import { renderGame } from './pitch-renderer.js';
import {
  fullTimeRestartButtonRect,
  renderControlsHint,
  renderFullTimeScreen,
  renderMatchMessage,
  renderScoreboard,
} from './scoreboard-hud.js';
import {
  bindInput,
  clearInputActions,
  createInputState,
  tickInputCharges,
} from './input.js';
import { AudioSynth } from './audio-synth.js';
import { applyShotState } from './shots.js';
import { drawShotLabels } from './shot-labels.js';

function readUrlParams() {
  const params = new URLSearchParams(window.location.search);
  const shot = Number.parseInt(params.get('shot') || '0', 10);
  const seed = Number.parseInt(params.get('seed') || '7', 10);
  return { shot: Number.isFinite(shot) ? shot : 0, seed: Number.isFinite(seed) ? seed : 7 };
}

function renderFrame(ctx, state, input, crowd, t) {
  renderGame(ctx, state, input, crowd, t);
  renderScoreboard(ctx, state);
  if (state.phase === 'goal' || state.phase === 'halftime') {
    renderMatchMessage(ctx, state);
  }
  if (state.phase === 'fulltime') {
    renderFullTimeScreen(ctx, state);
  } else {
    renderControlsHint(ctx);
  }
  // Judge-facing labels: only in screenshot mode, never during normal play.
  drawShotLabels(ctx, state);
}

export function bootGame() {
  const canvas = document.getElementById('game');
  canvas.width = CANVAS_WIDTH;
  canvas.height = CANVAS_HEIGHT;
  const ctx = canvas.getContext('2d');
  const { shot, seed } = readUrlParams();

  let state = createMatch(seed);
  const crowd = createCrowd(seed);
  const input = createInputState();
  const audio = new AudioSynth();
  bindInput(canvas, input);

  // Audio needs a user gesture first; unlock it on the first press.
  const unlockAudio = () => audio.ensureContext();
  window.addEventListener('pointerdown', unlockAudio, { once: true });
  window.addEventListener('keydown', unlockAudio, { once: true });

  // Clicking PLAY AGAIN restarts a finished match.
  canvas.addEventListener('click', (event) => {
    if (state.phase !== 'fulltime') return;
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * (canvas.width / rect.width);
    const y = (event.clientY - rect.top) * (canvas.height / rect.height);
    const button = fullTimeRestartButtonRect();
    if (x >= button.x && x <= button.x + button.width && y >= button.y && y <= button.y + button.height) {
      audio.playClick();
      state = createMatch(seed);
    }
  });

  // Screenshot mode: one frozen frame, then signal the capture page.
  if (shot >= 1 && shot <= 4 && applyShotState(state, shot)) {
    updateCrowdExcitement(crowd, state.crowdExcite, 10);
    renderFrame(ctx, state, input, crowd, 2.0);
    window.__shotReady = true;
    return { state, input, crowd, audio };
  }

  let lastTime = performance.now();
  let elapsed = 0;

  function frame(now) {
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    elapsed += dt;

    tickInputCharges(input, dt);
    const hadPass = input.actions.some((a) => a.type === 'pass');
    const hadShoot = input.actions.some((a) => a.type === 'shoot');
    const hadRestart = input.actions.some((a) => a.type === 'restart');
    const events = stepMatch(state, input, dt);
    clearInputActions(input);

    if (hadPass || hadShoot) audio.playKick(hadShoot ? 0.8 : 0.4);
    for (const event of events) {
      if (event === 'goal-home' || event === 'goal-away') audio.playGoalCheer();
      if (event === 'whistle-half') audio.playWhistle(1);
      if (event === 'whistle-full') audio.playWhistle(2);
      if (event === 'kickoff') audio.playWhistle(1);
    }
    audio.setCrowdExcitement(state.crowdExcite);
    updateCrowdExcitement(crowd, state.crowdExcite, dt);

    // R restarts a finished match.
    if (state.phase === 'fulltime' && hadRestart) {
      state = createMatch(seed);
    }

    renderFrame(ctx, state, input, crowd, elapsed);
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
  return { state, input, crowd, audio };
}

bootGame();
