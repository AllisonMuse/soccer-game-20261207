// pitch.js — the field itself: dimensions and the painted pitch.
// One job: know where everything is, and paint the static pitch once
// to an offscreen canvas so the frame loop never redraws the lines.

export const VIEW_W = 960;
export const VIEW_H = 600;

// The playing rectangle. The strips around it are the stands.
export const PITCH = { x: 44, y: 74, w: 872, h: 452 };
export const GOAL_MOUTH = 150; // goal mouth height, centred vertically
export const GOAL_DEPTH = 26;

export function goalMouthTop() {
  return PITCH.y + (PITCH.h - GOAL_MOUTH) / 2;
}
export function goalMouthBottom() {
  return goalMouthTop() + GOAL_MOUTH;
}
export function goalCentreY() {
  return PITCH.y + PITCH.h / 2;
}

// The two goal lines, as x positions. Ember (the player team) attacks
// the right goal; Azure attacks the left goal.
export const LEFT_GOAL_X = PITCH.x;
export const RIGHT_GOAL_X = PITCH.x + PITCH.w;

/** True when (x, y) is inside the goal mouth opening of a goal line. */
export function insideMouth(y) {
  return y >= goalMouthTop() && y <= goalMouthBottom();
}

/** Clamp a point into the pitch, leaving a small margin. */
export function clampToPitch(x, y, margin = 14) {
  return {
    x: Math.max(PITCH.x + margin, Math.min(PITCH.x + PITCH.w - margin, x)),
    y: Math.max(PITCH.y + margin, Math.min(PITCH.y + PITCH.h - margin, y)),
  };
}

function stripeGreen(i) {
  return i % 2 === 0 ? '#3da33d' : '#379438';
}

/** Paint the whole static pitch (grass, lines, boxes, goals) once. */
export function paintPitch() {
  const off = document.createElement('canvas');
  off.width = VIEW_W;
  off.height = VIEW_H;
  const g = off.getContext('2d');

  // Surroundings: dark stands base.
  g.fillStyle = '#12241a';
  g.fillRect(0, 0, VIEW_W, VIEW_H);

  // Grass stripes.
  const stripes = 11;
  for (let i = 0; i < stripes; i++) {
    g.fillStyle = stripeGreen(i);
    g.fillRect(
      PITCH.x + (PITCH.w / stripes) * i,
      PITCH.y,
      PITCH.w / stripes + 1,
      PITCH.h,
    );
  }

  // Boundary and markings.
  g.strokeStyle = 'rgba(255,255,255,0.92)';
  g.lineWidth = 3;
  g.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  g.beginPath();
  g.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
  g.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
  g.stroke();
  g.beginPath();
  g.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 62, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.95)';
  g.beginPath();
  g.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 4, 0, Math.PI * 2);
  g.fill();

  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const left = side === 0;
    const boxW = 118;
    const boxH = 240;
    const sixW = 52;
    const sixH = 150;
    const bx = left ? PITCH.x : PITCH.x + PITCH.w - boxW;
    const by = PITCH.y + (PITCH.h - boxH) / 2;
    g.strokeRect(bx, by, boxW, boxH);
    const sx = left ? PITCH.x : PITCH.x + PITCH.w - sixW;
    const sy = PITCH.y + (PITCH.h - sixH) / 2;
    g.strokeRect(sx, sy, sixW, sixH);
    // Penalty spot.
    const px = left ? PITCH.x + 82 : PITCH.x + PITCH.w - 82;
    g.beginPath();
    g.arc(px, PITCH.y + PITCH.h / 2, 4, 0, Math.PI * 2);
    g.fill();
    // Corner arcs.
    const cx = left ? PITCH.x : PITCH.x + PITCH.w;
    for (const cy of [PITCH.y, PITCH.y + PITCH.h]) {
      g.beginPath();
      g.arc(cx, cy, 12, 0, Math.PI * 2);
      g.stroke();
    }
  }

  // Goals: white frames standing just outside the pitch lines.
  for (const side of [0, 1]) {
    const left = side === 0;
    const gx = left ? PITCH.x - GOAL_DEPTH : PITCH.x + PITCH.w;
    g.fillStyle = '#e8eef2';
    g.fillRect(gx, goalMouthTop(), GOAL_DEPTH, GOAL_MOUTH);
    g.strokeStyle = '#ffffff';
    g.lineWidth = 4;
    g.strokeRect(gx, goalMouthTop(), GOAL_DEPTH, GOAL_MOUTH);
    // Net mesh.
    g.strokeStyle = 'rgba(120,140,160,0.55)';
    g.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      const ny = goalMouthTop() + (GOAL_MOUTH / 5) * i;
      g.beginPath();
      g.moveTo(gx, ny);
      g.lineTo(gx + GOAL_DEPTH, ny);
      g.stroke();
    }
    for (let i = 1; i < 3; i++) {
      const nx = gx + (GOAL_DEPTH / 3) * i;
      g.beginPath();
      g.moveTo(nx, goalMouthTop());
      g.lineTo(nx, goalMouthBottom());
      g.stroke();
    }
  }

  return off;
}
