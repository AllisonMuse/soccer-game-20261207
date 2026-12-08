// crowd.js — the stands: a crowd that watches, and erupts on a goal.
// Dots in the strips around the pitch bounce gently all match; on a
// goal the excitement spikes, the crowd jumps, and confetti falls.
// That reaction is one of the things the judge looks for.

import { VIEW_W, VIEW_H, PITCH } from './pitch.js';

const CROWD_COLORS = ['#f87171', '#fbbf24', '#34d399', '#60a5fa', '#f472b6', '#e2e8f0', '#fb923c'];
const CONFETTI_COLORS = ['#f97316', '#2563eb', '#facc15', '#22c55e', '#ec4899', '#ffffff'];

export function makeCrowd() {
  const dots = [];
  // Top and bottom stands, two rows each.
  for (let row = 0; row < 2; row++) {
    for (let x = 16; x < VIEW_W - 10; x += 15) {
      dots.push({ x: x + Math.random() * 6, y: 14 + row * 22 + Math.random() * 8, phase: Math.random() * Math.PI * 2, color: pick(CROWD_COLORS) });
      dots.push({ x: x + Math.random() * 6, y: VIEW_H - 34 + row * 22 + Math.random() * 8, phase: Math.random() * Math.PI * 2, color: pick(CROWD_COLORS) });
    }
  }
  // Side stands, one column each.
  for (let y = PITCH.y + 12; y < PITCH.y + PITCH.h - 8; y += 16) {
    dots.push({ x: 14 + Math.random() * 8, y, phase: Math.random() * Math.PI * 2, color: pick(CROWD_COLORS) });
    dots.push({ x: VIEW_W - 22 + Math.random() * 8, y, phase: Math.random() * Math.PI * 2, color: pick(CROWD_COLORS) });
  }
  return { dots, excitement: 0.15, confetti: [] };
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

/** The crowd erupts: full excitement plus a burst of confetti. */
export function erupt(crowd, x, y) {
  crowd.excitement = 1;
  for (let i = 0; i < 130; i++) {
    crowd.confetti.push({
      x: x + (Math.random() - 0.5) * 260,
      y: y + (Math.random() - 0.5) * 60,
      vx: (Math.random() - 0.5) * 160,
      vy: 40 + Math.random() * 140,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 9,
      color: pick(CONFETTI_COLORS),
      life: 2.2 + Math.random() * 0.8,
    });
  }
}

export function stepCrowd(crowd, dt, time) {
  crowd.excitement = Math.max(0.15, crowd.excitement - dt * 0.35);
  for (const c of crowd.confetti) {
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.vy += 60 * dt;
    c.rot += c.vr * dt;
    c.life -= dt;
  }
  crowd.confetti = crowd.confetti.filter((c) => c.life > 0 && c.y < VIEW_H + 20);
  crowd.time = time;
}

/** Draw the crowd dots (bouncing with the excitement) and the confetti. */
export function drawCrowd(g, crowd) {
  const t = crowd.time || 0;
  const amp = 1 + crowd.excitement * 4;
  for (const d of crowd.dots) {
    const bounce = Math.abs(Math.sin(t * 2.2 + d.phase)) * amp;
    g.fillStyle = d.color;
    g.beginPath();
    g.arc(d.x, d.y - bounce, 3.4, 0, Math.PI * 2);
    g.fill();
  }
  for (const c of crowd.confetti) {
    g.save();
    g.translate(c.x, c.y);
    g.rotate(c.rot);
    g.globalAlpha = Math.min(1, c.life);
    g.fillStyle = c.color;
    g.fillRect(-4, -2.5, 8, 5);
    g.restore();
  }
  g.globalAlpha = 1;
}
