// match.js — the match itself: score, clock, kickoffs, and endings.
// A match lasts 120 seconds. Tied at full time? Golden goal: the
// next goal wins, up to 60 seconds of overtime, then a draw.
// The match always ends — that is part of the brief.

import { PITCH, goalCentreY } from './pitch.js';
import { placeBall } from './ball.js';
import { giveBall, EMBER, AZURE } from './players.js';

export const MATCH_SECONDS = 120;
export const OVERTIME_SECONDS = 60;

export function makeMatch() {
  return {
    scoreEmber: 0,
    scoreAzure: 0,
    clock: MATCH_SECONDS, // counts down in regulation
    overtime: false,
    otClock: 0, // counts up in golden-goal overtime
    phase: 'title', // title | play | goal | fulltime
    phaseTimer: 0,
    lastScorer: null, // { team, name } for the banner
    winner: null, // 'ember' | 'azure' | 'draw'
    outTimer: 0, // pause after the ball goes out
    outTeam: null, // team that gets the restart
    shots: { ember: 0, azure: 0 },
    saves: { ember: 0, azure: 0 },
  };
}

/** Clock text for the scoreboard: "02:00", or "GG 00:37" in overtime. */
export function clockText(m) {
  if (m.overtime) {
    const s = Math.floor(m.otClock);
    return `GG ${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }
  const s = Math.max(0, Math.ceil(m.clock));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** Kickoff positions: everyone home, ball at the centre spot. */
export function kickoff(m, players, ball, teamWithBall) {
  const cx = PITCH.x + PITCH.w / 2;
  const cy = goalCentreY();
  for (const p of players) {
    p.x = p.homeX;
    p.y = p.homeY;
    p.vx = 0;
    p.vy = 0;
    p.stagger = 0;
    p.diving = 0;
    p.hasBall = false;
  }
  placeBall(ball, cx, cy);
  const taker = players.find(
    (p) => p.team.id === teamWithBall && p.role === 'field' && p.number === 9,
  );
  const carrier = taker || players.find((p) => p.team.id === teamWithBall && p.role === 'field');
  if (carrier) {
    carrier.x = cx - (teamWithBall === 'ember' ? 24 : -24);
    carrier.y = cy;
    giveBall(carrier, ball);
  }
  m.phase = 'play';
  m.phaseTimer = 0;
}

/** Record a goal and switch to the celebration phase. */
export function registerGoal(m, scoringTeam, scorerName) {
  if (scoringTeam === 'ember') m.scoreEmber += 1;
  else m.scoreAzure += 1;
  m.lastScorer = { team: scoringTeam, name: scorerName };
  m.phase = 'goal';
  m.phaseTimer = 1.9;
  if (m.overtime) {
    // Golden goal: the celebration is the ending.
    m.winner = scoringTeam;
  }
}

/** Step the clock. Returns 'fulltime' when regulation ends with a winner,
 *  'overtime' when regulation ends tied, or null. */
export function stepClock(m, dt) {
  if (m.overtime) {
    m.otClock += dt;
    if (m.otClock >= OVERTIME_SECONDS && !m.winner) {
      m.winner = 'draw';
      m.phase = 'fulltime';
      return 'fulltime';
    }
    return null;
  }
  m.clock -= dt;
  if (m.clock <= 0) {
    m.clock = 0;
    if (m.scoreEmber !== m.scoreAzure) {
      m.winner = m.scoreEmber > m.scoreAzure ? 'ember' : 'azure';
      m.phase = 'fulltime';
      return 'fulltime';
    }
    m.overtime = true;
    m.otClock = 0;
    return 'overtime';
  }
  return null;
}

/** The team name for a team id. */
export function teamName(id) {
  return id === 'ember' ? EMBER.name : AZURE.name;
}

export function teamShort(id) {
  return id === 'ember' ? EMBER.short : AZURE.short;
}
