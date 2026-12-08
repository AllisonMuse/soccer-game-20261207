// render.js — drawing the match: pitch, players, ball, and the hints
// that make the twist readable (the aim arrow, the BEND prompt).
// The scoreboard, clock and banners live in the DOM, above the canvas.

import { VIEW_W, VIEW_H, PITCH, goalCentreY, RIGHT_GOAL_X } from './pitch.js';
import { paintPitch } from './pitch.js';
import { drawBall, ballSpeed } from './ball.js';
import { PLAYER_R } from './players.js';
import { drawCrowd } from './crowd.js';

let pitchImage = null;

export function getPitchImage() {
  if (!pitchImage) pitchImage = paintPitch();
  return pitchImage;
}

/** Draw one frame of the match. */
export function drawFrame(g, world) {
  const { players, ball, crowd, controlled, time } = world;
  g.clearRect(0, 0, VIEW_W, VIEW_H);
  g.drawImage(getPitchImage(), 0, 0);
  drawCrowd(g, crowd);

  // Aim hint: while the player has the ball, a faint arrow points at
  // the goal they attack, so shooting never feels blind.
  const carrier = ball.owner;
  if (carrier && carrier.team.id === 'ember' && world.phase === 'play') {
    const aimY = goalCentreY();
    g.strokeStyle = 'rgba(255,255,255,0.35)';
    g.lineWidth = 3;
    g.setLineDash([8, 8]);
    g.beginPath();
    g.moveTo(ball.x, ball.y);
    g.lineTo(RIGHT_GOAL_X - 30, aimY);
    g.stroke();
    g.setLineDash([]);
  }

  // Players, sorted so lower ones draw on top.
  const ordered = [...players].sort((a, b) => a.y - b.y);
  for (const p of ordered) drawPlayer(g, p, p === controlled, time);

  drawBall(g, ball);

  // BEND prompt: while the player's shot flies, flash the hint.
  if (ball.shot && ball.bendable && ballSpeed(ball) > 240 && world.phase === 'play') {
    const pulse = 0.6 + 0.4 * Math.sin(time * 10);
    g.font = 'bold 20px system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillStyle = `rgba(250, 204, 21, ${pulse.toFixed(2)})`;
    g.strokeStyle = 'rgba(0,0,0,0.6)';
    g.lineWidth = 4;
    const label = 'HOLD  ◀  ▶  TO BEND IT!';
    g.strokeText(label, VIEW_W / 2, PITCH.y + 34);
    g.fillText(label, VIEW_W / 2, PITCH.y + 34);
  }
}

function drawPlayer(g, p, isControlled, time) {
  // Shadow.
  g.fillStyle = 'rgba(0,0,0,0.28)';
  g.beginPath();
  g.ellipse(p.x + 2, p.y + PLAYER_R - 3, PLAYER_R - 1, 5, 0, 0, Math.PI * 2);
  g.fill();

  // Controlled-player ring: a pulsing white circle under your feet.
  if (isControlled) {
    const pulse = 3 + Math.sin(time * 5) * 1.2;
    g.strokeStyle = 'rgba(255,255,255,0.95)';
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(p.x, p.y, PLAYER_R + 5 + pulse * 0.4, 0, Math.PI * 2);
    g.stroke();
  }

  // Body: kit colour with a darker trim ring.
  g.fillStyle = p.team.kit;
  g.beginPath();
  g.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = p.team.kitDark;
  g.lineWidth = 2.5;
  g.stroke();

  // Facing tick: a small nose showing which way the player runs.
  g.strokeStyle = p.team.trim;
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(p.x, p.y);
  g.lineTo(p.x + Math.cos(p.face) * (PLAYER_R - 2), p.y + Math.sin(p.face) * (PLAYER_R - 2));
  g.stroke();

  // Shirt number.
  g.fillStyle = '#ffffff';
  g.font = 'bold 11px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(String(p.number), p.x, p.y + 0.5);

  // Stamina bar, only for the controlled player, only when it matters.
  if (isControlled && p.stamina < 99) {
    const w = 30;
    g.fillStyle = 'rgba(0,0,0,0.5)';
    g.fillRect(p.x - w / 2, p.y - PLAYER_R - 10, w, 5);
    g.fillStyle = p.stamina > 30 ? '#4ade80' : '#f87171';
    g.fillRect(p.x - w / 2 + 1, p.y - PLAYER_R - 9, (w - 2) * (p.stamina / 100), 3);
  }
}
