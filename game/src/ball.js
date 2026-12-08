// ball.js — the ball: physics, the BEND twist, and its trail.
// The twist lives here. When the player shoots, the ball becomes a
// "live shot": while it flies, holding LEFT or RIGHT bends it sideways
// in the air, spending bend energy. A bent ball beats a keeper who
// dives at where a straight ball would go.

import {
  PITCH,
  LEFT_GOAL_X,
  RIGHT_GOAL_X,
  goalMouthTop,
  goalMouthBottom,
  insideMouth,
} from './pitch.js';

export const BALL_R = 7;
const FRICTION = 0.55; // per-second velocity decay factor (exponential)
const MIN_SPEED = 8;
const BEND_ACCEL = 320; // px/s^2 sideways while bending
const BEND_DRAIN = 45; // energy per second while bending
const BEND_MIN_SPEED = 240; // below this the ball no longer bends
export const BEND_MAX = 100;
const BEND_REFILL = 30; // energy per second while the ball is controlled

export function makeBall() {
  return {
    x: PITCH.x + PITCH.w / 2,
    y: PITCH.y + PITCH.h / 2,
    vx: 0,
    vy: 0,
    owner: null, // the player dribbling it, or null while it travels
    shot: false, // true while a shot is flying
    bendable: false, // true only for the player's own shots
    shotBy: null, // 'ember' | 'azure' while shot is true
    lastTouch: null, // team that last touched it (for restarts)
    bendEnergy: BEND_MAX,
    trail: [], // past positions, drawn as the curve
    spin: 0,
  };
}

export function ballSpeed(b) {
  return Math.hypot(b.vx, b.vy);
}

export function ballAngle(b) {
  return Math.atan2(b.vy, b.vx);
}

/** Put the ball at a spot, dead still, owned by nobody. */
export function placeBall(b, x, y) {
  b.x = x;
  b.y = y;
  b.vx = 0;
  b.vy = 0;
  b.owner = null;
  b.shot = false;
  b.bendable = false;
  b.shotBy = null;
  b.trail.length = 0;
}

/** Kick the ball toward a point. A shot is faster and can be bent. */
export function kickBall(b, tx, ty, speed, opts = {}) {
  const dx = tx - b.x;
  const dy = ty - b.y;
  const len = Math.hypot(dx, dy) || 1;
  b.vx = (dx / len) * speed;
  b.vy = (dy / len) * speed;
  b.owner = null;
  b.shot = !!opts.shot;
  b.bendable = !!opts.bendable;
  b.shotBy = opts.shotBy || null;
  b.lastTouch = opts.shotBy || b.lastTouch;
  b.trail.length = 0;
}

/**
 * Step the ball one frame. Returns an event string when the ball
 * crosses a line: 'goal-left' | 'goal-right' | 'out' | null.
 * `bendDir` is -1, 0 or +1 from the player's held key.
 */
export function stepBall(b, dt, bendDir) {
  // A controlled ball rides at its owner's feet; physics sleeps.
  if (b.owner) {
    b.x = b.owner.x + Math.cos(b.owner.face) * 16;
    b.y = b.owner.y + Math.sin(b.owner.face) * 16;
    b.vx = 0;
    b.vy = 0;
    b.shot = false;
    b.bendEnergy = Math.min(BEND_MAX, b.bendEnergy + BEND_REFILL * dt);
    return null;
  }

  // The BEND: while a live shot flies, a held key pushes the ball
  // sideways, perpendicular to its travel, and spends energy.
  if (b.shot && b.bendable && bendDir !== 0 && b.bendEnergy > 0 && ballSpeed(b) > BEND_MIN_SPEED) {
    const sp = ballSpeed(b);
    const px = -b.vy / sp; // perpendicular unit vector
    const py = b.vx / sp;
    b.vx += px * bendDir * BEND_ACCEL * dt;
    b.vy += py * bendDir * BEND_ACCEL * dt;
    // Keep the speed honest: bending turns the ball, it does not speed it up.
    const sp2 = ballSpeed(b);
    b.vx = (b.vx / sp2) * sp;
    b.vy = (b.vy / sp2) * sp;
    b.bendEnergy = Math.max(0, b.bendEnergy - BEND_DRAIN * dt);
  }

  const decay = Math.exp(-FRICTION * dt);
  b.vx *= decay;
  b.vy *= decay;
  if (ballSpeed(b) < MIN_SPEED) {
    b.vx = 0;
    b.vy = 0;
    b.shot = false;
  }

  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.spin += ballSpeed(b) * dt * 0.02;

  // Trail for the curve: a short ribbon of past positions.
  b.trail.push({ x: b.x, y: b.y });
  if (b.trail.length > 26) b.trail.shift();

  // Goal posts: the ball pings off them.
  for (const postY of [goalMouthTop(), goalMouthBottom()]) {
    for (const postX of [LEFT_GOAL_X, RIGHT_GOAL_X]) {
      const dx = b.x - postX;
      const dy = b.y - postY;
      const d = Math.hypot(dx, dy);
      if (d < BALL_R + 5 && d > 0.01) {
        const nx = dx / d;
        const ny = dy / d;
        const dot = b.vx * nx + b.vy * ny;
        if (dot < 0) {
          b.vx -= 2 * dot * nx;
          b.vy -= 2 * dot * ny;
          b.vx *= 0.72;
          b.vy *= 0.72;
        }
        b.x = postX + nx * (BALL_R + 5);
        b.y = postY + ny * (BALL_R + 5);
        b.shot = false;
      }
    }
  }

  // Goal lines.
  if (b.x - BALL_R <= LEFT_GOAL_X) {
    if (insideMouth(b.y)) return 'goal-left';
    b.x = LEFT_GOAL_X + BALL_R;
    b.vx = Math.abs(b.vx) * 0.55;
    return 'out';
  }
  if (b.x + BALL_R >= RIGHT_GOAL_X) {
    if (insideMouth(b.y)) return 'goal-right';
    b.x = RIGHT_GOAL_X - BALL_R;
    b.vx = -Math.abs(b.vx) * 0.55;
    return 'out';
  }
  // Touchlines.
  if (b.y - BALL_R <= PITCH.y || b.y + BALL_R >= PITCH.y + PITCH.h) {
    b.y = Math.max(PITCH.y + BALL_R, Math.min(PITCH.y + PITCH.h - BALL_R, b.y));
    b.vy = -b.vy * 0.55;
    return 'out';
  }
  return null;
}

/** Draw the ball: trail ribbon, shadow, spinning panels. */
export function drawBall(g, b) {
  // Trail: the visible curve of a bent shot.
  if (b.trail.length > 2) {
    for (let i = 1; i < b.trail.length; i++) {
      const t = i / b.trail.length;
      g.strokeStyle = `rgba(255,255,255,${(t * 0.55).toFixed(2)})`;
      g.lineWidth = 1 + t * 4;
      g.beginPath();
      g.moveTo(b.trail[i - 1].x, b.trail[i - 1].y);
      g.lineTo(b.trail[i].x, b.trail[i].y);
      g.stroke();
    }
  }
  // Shadow.
  g.fillStyle = 'rgba(0,0,0,0.25)';
  g.beginPath();
  g.ellipse(b.x + 3, b.y + 5, BALL_R, BALL_R * 0.55, 0, 0, Math.PI * 2);
  g.fill();
  // The ball itself, with spinning panels so it reads at speed.
  g.fillStyle = '#f8fafc';
  g.beginPath();
  g.arc(b.x, b.y, BALL_R, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#1f2937';
  g.lineWidth = 1.5;
  g.stroke();
  g.fillStyle = '#1f2937';
  g.beginPath();
  g.arc(b.x + Math.cos(b.spin) * 3, b.y + Math.sin(b.spin) * 3, 2.4, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.arc(b.x - Math.cos(b.spin + 1.2) * 3.5, b.y - Math.sin(b.spin + 1.2) * 3.5, 2, 0, Math.PI * 2);
  g.fill();
}
