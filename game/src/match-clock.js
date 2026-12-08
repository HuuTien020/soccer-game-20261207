// match-clock.js — the match clock: 3 real minutes play as 90 match minutes.
// Half 1 runs 0:00-45:00, half 2 runs 45:00-90:00. Pure functions over state.

import { HALF_REAL_SECONDS, MATCH_MINUTES_PER_REAL_SECOND } from './config.js';

export function matchSecondsPlayed(state) {
  const base = state.half === 1 ? 0 : HALF_REAL_SECONDS * MATCH_MINUTES_PER_REAL_SECOND * 60;
  return base + state.clock * MATCH_MINUTES_PER_REAL_SECOND * 60;
}

export function formatMatchClock(state) {
  const totalMatchSeconds = Math.floor(matchSecondsPlayed(state));
  const minutes = Math.floor(totalMatchSeconds / 60);
  const seconds = totalMatchSeconds % 60;
  const halfLabel = state.half === 1 ? '1H' : '2H';
  return `${halfLabel} ${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function formatScoreboardClock(state) {
  // Big clock for the scoreboard: "67:32" plus the half.
  const totalMatchSeconds = Math.floor(matchSecondsPlayed(state));
  const minutes = Math.floor(totalMatchSeconds / 60);
  const seconds = totalMatchSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

// Advances the clock by dt (real seconds). Returns 'halftime' | 'fulltime' | null.
export function tickMatchClock(state, dt) {
  if (state.phase !== 'play') return null;
  state.clock += dt;
  if (state.clock >= HALF_REAL_SECONDS) {
    if (state.half === 1) {
      state.half = 2;
      state.clock = 0;
      state.phase = 'halftime';
      state.phaseTimer = 0;
      return 'halftime';
    }
    state.clock = HALF_REAL_SECONDS;
    state.phase = 'fulltime';
    state.phaseTimer = 0;
    state.result = {
      home: state.score.home,
      away: state.score.away,
      winner:
        state.score.home > state.score.away
          ? 'home'
          : state.score.away > state.score.home
            ? 'away'
            : 'draw',
    };
    return 'fulltime';
  }
  return null;
}
