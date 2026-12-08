// players.js — the footballers: movement, stamina, tackling, and the AI.
// Each team has a keeper and two outfield players (3v3 keeps the game
// readable and fast). The player controls one Ember outfielder; the
// rest are driven by small, honest rules: chase, mark, support, dive.

import { PITCH, clampToPitch, goalCentreY, LEFT_GOAL_X, RIGHT_GOAL_X } from './pitch.js';
import { kickBall, ballSpeed } from './ball.js';

export const PLAYER_R = 13;
const WALK_SPEED = 205;
const SPRINT_SPEED = 295;
const SPRINT_DRAIN = 34; // stamina per second while sprinting
const STAMINA_REGEN = 22;
const TACKLE_RANGE = 26;
const TACKLE_COOLDOWN = 1.4;
const DRIBBLE_SPEED = 0.92; // with the ball you run a touch slower

export const EMBER = {
  id: 'ember',
  name: 'Ember FC',
  short: 'EMBER',
  kit: '#f97316',
  kitDark: '#9a3412',
  trim: '#fff7ed',
};
export const AZURE = {
  id: 'azure',
  name: 'Azure FC',
  short: 'AZURE',
  kit: '#2563eb',
  kitDark: '#1e3a8a',
  trim: '#eff6ff',
};

export function makePlayer(team, role, name, number, homeX, homeY) {
  return {
    team,
    role, // 'keeper' | 'field'
    name,
    number,
    homeX,
    homeY,
    x: homeX,
    y: homeY,
    vx: 0,
    vy: 0,
    face: team.id === 'ember' ? 0 : Math.PI, // facing the goal they attack
    stamina: 100,
    sprinting: false,
    tackleTimer: 0,
    stagger: 0, // seconds of lost control after being tackled
    hasBall: false,
    diveX: 0,
    diveY: 0,
    diving: 0, // seconds left of a keeper dive
  };
}

/** The starting six, in kickoff shape. */
export function makeTeams() {
  const cx = PITCH.x + PITCH.w / 2;
  const cy = PITCH.y + PITCH.h / 2;
  return [
    makePlayer(EMBER, 'keeper', 'Cinder', 1, PITCH.x + 34, cy),
    makePlayer(EMBER, 'field', 'Ash', 9, cx - 90, cy - 70),
    makePlayer(EMBER, 'field', 'Flint', 7, cx - 150, cy + 80),
    makePlayer(AZURE, 'keeper', 'Glacier', 1, PITCH.x + PITCH.w - 34, cy),
    makePlayer(AZURE, 'field', 'Frost', 10, cx + 90, cy + 70),
    makePlayer(AZURE, 'field', 'Mist', 8, cx + 150, cy - 80),
  ];
}

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Move a player toward a target point at a given speed. */
function runToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) {
    p.vx = 0;
    p.vy = 0;
    return;
  }
  p.vx = (dx / d) * speed;
  p.vy = (dy / d) * speed;
  p.face = Math.atan2(dy, dx);
  p.x += p.vx * dt;
  p.y += p.vy * dt;
}

function applyStamina(p, sprinting, dt) {
  p.sprinting = sprinting && p.stamina > 1;
  if (p.sprinting) p.stamina = Math.max(0, p.stamina - SPRINT_DRAIN * dt);
  else p.stamina = Math.min(100, p.stamina + STAMINA_REGEN * dt);
}

function speedOf(p) {
  let s = p.sprinting ? SPRINT_SPEED : WALK_SPEED;
  if (p.stamina < 15) s *= 0.8; // exhausted players jog
  if (p.hasBall) s *= DRIBBLE_SPEED;
  return s;
}

/** The human's controlled Ember outfielder. */
export function controlledPlayer(players, ball) {
  const fields = players.filter((p) => p.team.id === 'ember' && p.role === 'field');
  if (ball.owner && ball.owner.team.id === 'ember') return ball.owner;
  let best = fields[0];
  let bestD = Infinity;
  for (const p of fields) {
    const d = dist(p, ball);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

/**
 * One AI tick for a single player. `ctx` carries the ball, the
 * opponent goal x, and a callback to request a pass or shot.
 * Returns 'pass' | 'shoot' | null when the AI wants the ball moved.
 */
export function aiThink(p, players, ball, dt) {
  const myGoalX = p.team.id === 'ember' ? LEFT_GOAL_X : RIGHT_GOAL_X;
  const oppGoalX = p.team.id === 'ember' ? RIGHT_GOAL_X : LEFT_GOAL_X;
  const oppGoalY = goalCentreY();
  const weHaveIt = ball.owner && ball.owner.team.id === p.team.id;
  const iHaveIt = ball.owner === p;

  // ---- Keeper: guard the line, dive at straight shots ----
  if (p.role === 'keeper') {
    if (p.diving > 0) {
      p.diving -= dt;
      runToward(p, p.diveX, p.diveY, 370, dt);
      return null;
    }
    // Dive when a fast shot is heading at my goal: predict where a
    // straight ball crosses my line, and dive there. A bent ball
    // crosses somewhere else — that is exactly how the player scores.
    if (
      ball.shot &&
      ball.shotBy !== p.team.id &&
      ballSpeed(ball) > 300 &&
      ((p.team.id === 'ember' && ball.vx < 0) || (p.team.id === 'azure' && ball.vx > 0))
    ) {
      const t = (myGoalX - ball.x) / ball.vx;
      if (t > 0 && t < 0.9) {
        const crossY = ball.y + ball.vy * t;
        if (crossY > PITCH.y - 40 && crossY < PITCH.y + PITCH.h + 40) {
          p.diveX = myGoalX + (p.team.id === 'ember' ? -14 : 14);
          // The keeper is good, not perfect: his dive point carries an
          // error, so a well-placed straight shot to a corner can still
          // beat him — and a bent ball beats him far more often.
          p.diveY = Math.max(
            PITCH.y + 30,
            Math.min(PITCH.y + PITCH.h - 30, crossY + (Math.random() - 0.5) * 90),
          );
          p.diving = 0.55;
          runToward(p, p.diveX, p.diveY, 370, dt);
          return null;
        }
      }
    }
    // Otherwise shuffle along the line, tracking the ball.
    const guardX = myGoalX + (p.team.id === 'ember' ? 22 : -22);
    const guardY = Math.max(PITCH.y + 60, Math.min(PITCH.y + PITCH.h - 60, ball.y * 0.55 + goalCentreY() * 0.45));
    runToward(p, guardX, guardY, 190, dt);
    return null;
  }

  // ---- Outfield AI ----
  if (p.stagger > 0) {
    p.stagger -= dt;
    return null;
  }

  if (iHaveIt) {
    // With the ball: dribble toward the goal, shoot in range.
    const dGoal = Math.hypot(oppGoalX - p.x, oppGoalY - p.y);
    if (dGoal < 320 && Math.random() < dt * 2.2) return 'shoot';
    // Pass if a defender is breathing down my neck.
    const nearestFoe = players
      .filter((q) => q.team.id !== p.team.id && q.role === 'field')
      .reduce((bestQ, q) => (dist(q, p) < dist(bestQ, p) ? q : bestQ));
    if (nearestFoe && dist(nearestFoe, p) < 34 && Math.random() < dt * 2.2) return 'pass';
    const tx = oppGoalX + (p.team.id === 'ember' ? -70 : 70);
    const ty = goalCentreY() + (p.y > goalCentreY() ? -40 : 40);
    runToward(p, tx, ty, speedOf(p), dt);
    return null;
  }

  if (weHaveIt) {
    // Support: drift into space ahead of the ball.
    const ahead = p.team.id === 'ember' ? 130 : -130;
    const tx = Math.max(PITCH.x + 40, Math.min(PITCH.x + PITCH.w - 40, ball.x + ahead));
    const ty = p.y > goalCentreY() ? PITCH.y + PITCH.h - 90 : PITCH.y + 90;
    runToward(p, tx, ty, speedOf(p) * 0.75, dt);
    return null;
  }

  // Defending: the nearest outfielder presses the carrier, the other
  // drops back between ball and goal.
  const carrier = ball.owner;
  const mates = players.filter((q) => q.team.id === p.team.id && q.role === 'field');
  const presser = mates.reduce((a, b) => (dist(a, ball) < dist(b, ball) ? a : b));
  if (p === presser && carrier) {
    runToward(p, carrier.x, carrier.y, speedOf(p), dt);
  } else if (carrier) {
    const mx = (carrier.x + myGoalX) / 2;
    const my = (carrier.y + goalCentreY()) / 2;
    runToward(p, mx, my, speedOf(p) * 0.85, dt);
  } else {
    runToward(p, ball.x, ball.y, speedOf(p), dt);
  }
  return null;
}

/**
 * Try a tackle: a defender close to the carrier, off cooldown, knocks
 * the ball loose — seven times in ten. A mistimed tackle leaves the
 * defender overcommitted and stumbling instead.
 */
export function tryTackle(defender, ball, dt) {
  defender.tackleTimer -= dt;
  if (!ball.owner || ball.owner.team.id === defender.team.id) return false;
  if (defender.tackleTimer > 0) return false;
  if (dist(defender, ball.owner) > TACKLE_RANGE) return false;
  defender.tackleTimer = TACKLE_COOLDOWN;
  if (Math.random() >= 0.7) {
    defender.stagger = 0.45;
    return false;
  }
  const carrier = ball.owner;
  carrier.stagger = 0.5;
  carrier.hasBall = false;
  ball.owner = null;
  const angle = Math.atan2(ball.y - defender.y, ball.x - defender.x) + (Math.random() - 0.5) * 1.2;
  ball.vx = Math.cos(angle) * 260;
  ball.vy = Math.sin(angle) * 260;
  ball.lastTouch = defender.team.id;
  return true;
}

/** A keeper save: the ball is smothered at the line and pops out. */
export function keeperSave(keeper, ball) {
  ball.shot = false;
  ball.bendable = false;
  const dir = keeper.team.id === 'ember' ? 1 : -1;
  ball.vx = dir * (180 + Math.random() * 120);
  ball.vy = (Math.random() - 0.5) * 320;
  ball.lastTouch = keeper.team.id;
  keeper.diving = 0;
}

/** Pass to the best-placed teammate: forward and open. */
export function choosePassTarget(passer, players, ball) {
  const mates = players.filter(
    (q) => q.team.id === passer.team.id && q !== passer && q.role === 'field',
  );
  if (mates.length === 0) return null;
  const fwd = passer.team.id === 'ember' ? 1 : -1;
  let best = mates[0];
  let bestScore = -Infinity;
  for (const m of mates) {
    const forward = ((m.x - passer.x) * fwd) / PITCH.w;
    let nearestFoe = Infinity;
    for (const q of players) {
      if (q.team.id !== passer.team.id) nearestFoe = Math.min(nearestFoe, dist(q, m));
    }
    const openness = Math.min(1, nearestFoe / 160);
    const score = forward * 0.7 + openness * 0.5 + Math.random() * 0.1;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

/** Shoot at the opponent goal from a player's spot. Returns the aim point. */
export function shootAim(shooter) {
  const oppGoalX = shooter.team.id === 'ember' ? RIGHT_GOAL_X : LEFT_GOAL_X;
  const spread = 46;
  const aimY = goalCentreY() + (Math.random() - 0.5) * 2 * spread;
  return { x: oppGoalX, y: aimY };
}

/** Keep every player inside the pitch and apart from each other. */
export function separatePlayers(players) {
  for (const p of players) {
    const c = clampToPitch(p.x, p.y, PLAYER_R + 2);
    p.x = c.x;
    p.y = c.y;
  }
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER_R * 2 - 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

/** Give the ball to a player (kickoff, restart, trap). */
export function giveBall(p, ball) {
  if (ball.owner) ball.owner.hasBall = false;
  ball.owner = p;
  p.hasBall = true;
  ball.shot = false;
  ball.bendable = false;
  ball.lastTouch = p.team.id;
}

/** A pass or shot from the carrier. `bendable` marks the player's own shots. */
export function releaseBall(p, ball, tx, ty, speed, opts) {
  p.hasBall = false;
  kickBall(ball, tx, ty, speed, {
    shot: !!opts.shot,
    bendable: !!opts.bendable,
    shotBy: p.team.id,
  });
}

/** Sprint bookkeeping for the human-controlled player. */
export function updateStamina(p, sprinting, dt) {
  applyStamina(p, sprinting, dt);
}
